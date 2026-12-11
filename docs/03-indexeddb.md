# 03 · IndexedDB: the scan library, settings and history

## 1. What IndexedDB is

**Official** ([MDN, IndexedDB API](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)):
- "A low-level API for client-side storage of significant amounts of structured data, **including files/blobs**."
- It is "a transactional database system" and "a JavaScript-based object-oriented database". It stores any value the structured clone algorithm supports, under a **key**.
- It is **asynchronous** ("so as not to block applications"), follows the **same-origin policy**, and is **available in Web Workers**.
- The main interfaces:
  - `indexedDB.open()` returns an `IDBOpenDBRequest`.
  - `IDBDatabase`
  - `IDBTransaction` (scope plus mode)
  - `IDBObjectStore`
  - `IDBIndex`
  - `IDBCursor`
  - `IDBKeyRange`
  - `IDBVersionChangeEvent`

Why it fits BoardSnap: `localStorage` only holds strings, up to 5 MiB per origin (see §5). IndexedDB stores real **`Blob`s** (the original and cleaned images) next to structured data (corners, OCR words, settings, timings).

## 2. Versions and schema upgrades

**Official** ([MDN, Using IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB)):
- `indexedDB.open(name, version)`: "The version of the database determines the database schema".
- On first creation, or when the version goes **up**, `onupgradeneeded` fires. `onupgradeneeded` "is the only place where you can alter the structure of the database" (creating or deleting stores and indexes).
- Versions are **integers**: "values of 2.1 and 2.4 are both rounded to 2".
- If the stored version is **greater** than the one requested, the open fails (`VersionError`). "This is an error case that must always be handled."
- To change an existing store's `keyPath`, you must delete the store and create it again, which **deletes its data**. Copy the data out first.
- `autoIncrement: true` gives a key generator that never goes down, even after deletes.

**Blocked upgrades** (same page, "Version changes while a web app is open in another tab"):
- When `open()` asks for a higher version, every other open connection must close first. Until they do, **`onblocked`** fires and the upgrade waits.
- The fix is a two-part handshake:
  1. **Every** connection listens for `db.onversionchange` and calls `db.close()` there, telling the user "A new version of this page is ready. Please reload or close this tab!"
  2. The opener handles `onblocked` by telling the user to close other BoardSnap tabs.
- If neither happens, the app **hangs on open**. See [05](05-troubleshooting-devtools.md).

## 3. Transactions

**Official** (Using IndexedDB):
- There are three modes: `readonly` (the default), `readwrite`, and `versionchange` (only inside an upgrade).
- Many `readonly` transactions can run at once, but "you can have only one `readwrite` transaction for an object store" at a time. So only ask for `readwrite` when you need it.
- **Lifetime:** "Transactions are tied very closely to the event loop". If you return to the event loop without making a request, the transaction becomes **inactive**, and you get `TRANSACTION_INACTIVE_ERR`.
  → **Do not `await` other work (`fetch`, `canvas.toBlob`, worker replies) in the middle of a transaction.** Prepare every Blob first, then open the transaction and `put` straight away.
- Events: `complete`, `error`, `abort`. An unhandled request error **aborts and rolls back the whole transaction**.
- Firefox 40+ uses relaxed durability: `complete` can fire before the data is flushed to disk. That is fine for this app.

## 4. BoardSnap schema v1 (project rule, scope §7)

```
DB "boardsnap-db", version 1
  store "sessions"  { keyPath: "id", autoIncrement: true }   index "createdAt"
     { id, createdAt, title,
       originalBlob, cleanedBlob,                // image Blobs
       corners: [[x,y]×4], settings: {...},
       ocr: { text, words:[{text,bbox,conf}], meanConf, lang, ms },
       timings: {...} }
  store "settings"  { keyPath: "key" }           // last editor settings, UI prefs
```
Sketch (not final code):
```js
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('boardsnap-db', 1);
    req.onupgradeneeded = (e) => {
      const db = req.result;
      if (e.oldVersion < 1) {
        db.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true })
          .createIndex('createdAt', 'createdAt');
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    req.onblocked = () => showStatus('Close other BoardSnap tabs to finish updating.');
    req.onerror = () => reject(req.error);               // includes VersionError
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); showStatus('BoardSnap was updated. Please reload.'); };
      resolve(db);
    };
  });
}
// Save: build Blobs FIRST, then one short readwrite transaction.
async function saveSession(db, record) {
  return new Promise((res, rej) => {
    const tx = db.transaction('sessions', 'readwrite');
    const r = tx.objectStore('sessions').add(record);
    tx.oncomplete = () => res(r.result);
    tx.onerror = tx.onabort = () => rej(tx.error);       // QuotaExceededError lands here
  });
}
```
The library list reads the `createdAt` index with a cursor, newest first (`openCursor(null, 'prev')`). It loads only the metadata and small thumbnails, not the full Blobs, until a scan is opened.

**Reset app data** (scope §7):
1. `db.close()`
2. `indexedDB.deleteDatabase('boardsnap-db')`. Its `onblocked` fires while other tabs keep the database open.
3. Also clear Tesseract's cached language data and the Service Worker caches (`caches.keys()` → `caches.delete`).
4. Clear the UI.

## 5. Storage limits, eviction, persistence

**Official** ([MDN, Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)):
- Data is **best-effort by default**. It persists while the origin is under quota, the disk has room, and the user doesn't clear it.
- `navigator.storage.persist()` asks for **persistent** storage. Chrome and Safari approve or deny it automatically, based on how the user engages with the site, and show no prompt.
- **Chrome/Chromium:** an origin may use up to **60% of total disk size**. The browser uses at most 80% of the disk in total.
- **Firefox:** best-effort is min(10% of disk, 10 GiB group limit); persistent is up to 50%, capped at 8 TiB.
- **Safari** (macOS 14 / iOS 17+): about 60% of disk for browser apps. Safari also **proactively evicts** script-created data for origins with no user interaction in the last **seven days** of browser use, when cross-site tracking prevention is on.
- Going over quota raises **`QuotaExceededError`**. Wrap writes in `try…catch` (or `tx.onerror`), and free space before retrying.
- `navigator.storage.estimate()` returns an estimate of usage and quota.
- Eviction deletes **all** of an origin's data at once: IndexedDB **and** Cache API together.
- Private/Incognito windows usually delete the data when the session ends.
- Web Storage (`localStorage`) is limited to 5 MiB per origin.

**What this means for BoardSnap:**
- Show "Storage used: X MB of Y" from `estimate()` in the library panel.
- Call `persist()` after the first saved scan.
- Catch `QuotaExceededError` and offer to delete old scans.
- The masterclass says "refresh survives ≠ permanent backup". So **export** (images, text, and later a history `.zip`) is the real backup, and the UI says so.
- Downscale the stored original if it is very large, keeping the full-res cleaned scan. The exact size cap is decided later.

## Open
- Thumbnail strategy: a separate small Blob per session, or generated when needed.
- A cap on stored original resolution (affects quota use on phones).
