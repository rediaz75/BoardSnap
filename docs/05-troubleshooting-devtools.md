# 05 · Why a browser app like BoardSnap can hang, and how to fix it in Chrome DevTools

BoardSnap has no server to restart. Everything lives in the user's browser: the Wasm runtime, a worker thread, an IndexedDB database and a Service Worker cache. When something gets stuck, the fix is also in the browser.

## 1. Why it can hang (cause → symptom → prevention in the app)

| # | Cause | What the user sees | How BoardSnap prevents or recovers (project rule) |
|---|---|---|---|
| 1 | **Thenable trap**: code `await`s the Emscripten Module (see [01](01-opencv-js.md#the-thenable-trap-and-how-it-fits-the-official-snippet)) | "Loading OpenCV…" forever; no error in the console | Readiness by callback only; the worker posts `{type:'ready'}` |
| 2 | **Worker failed to load** opencv.js: `importScripts` throws `NETWORK_ERROR` and the code after it does not run ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)) | Controls never enable | `worker.onerror` shows a message and a **Retry** button; a ready timeout (for example 60 s) |
| 3 | **Stuck or crashed worker**: an exception mid-pipeline, or a huge image | A spinner that never stops | One request in flight with a request `id`; a watchdog `terminate()`s and restarts the worker; errors are posted back as `{type:'error'}` |
| 4 | **Memory**: `cv.Mat`s never deleted, so the Wasm heap only grows ([02](02-webassembly-and-workers.md#3-why-every-cvmat-must-be-deleted)) | Gets slower each scan; the phone tab reloads or crashes ("Aw, Snap!") | `track()`/`release()` in `finally`; `matsAlive` shown and must be 0; preview downscaled to ≤ 1600 px |
| 5 | **Stale typed-array view** after Wasm memory grows ("Detaches the previous buffer", [MDN](https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory)) | Black, garbled or empty output, no error | Allocate all Mats first, then take `.data` views |
| 6 | **Blocked database upgrade**: an old BoardSnap tab still holds the DB open while a new version calls `open(name, 2)`; `onblocked` fires and the upgrade waits ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB)) | The library never loads after an update | Every connection closes itself on `versionchange`; `onblocked` tells the user to close other tabs |
| 7 | **`VersionError`**: the stored DB version is higher than the code asks for (for example after a rollback) | The library fails to open | Handle `onerror`; offer **Reset app data** |
| 8 | **Inactive transaction**: an `await` on other work inside a transaction gives `TRANSACTION_INACTIVE_ERR` | Save silently fails | Build Blobs first, then one short transaction |
| 9 | **Quota full**: `QuotaExceededError` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)) | Save fails | Catch it; show storage used; offer to delete old scans |
| 10 | **Old Service Worker** serving stale app code that doesn't match a newer DB or worker | An old UI, or errors after a deploy | Versioned caches, old caches deleted on `activate`, `sw.js` sent with `no-cache` (see [04](04-netlify-deploy.md)) |
| 11 | **Wrong MIME type for `.wasm`** | Wasm fails with a `TypeError` | `Content-Type: application/wasm` header on Netlify |

## 2. How a user fixes it in Chrome DevTools

Open DevTools with **F12**, or **Ctrl+Shift+I** (Windows/Linux) / **Cmd+Option+I** (Mac). Then open the **Application** tab.

### A. Look at the BoardSnap database
**Official** ([View and change IndexedDB data](https://developer.chrome.com/docs/devtools/storage/indexeddb)):
1. **Application** → expand **IndexedDB**. You will see `boardsnap-db - https://boardsnap.netlify.app` (database name, then origin). Under it are the stores `sessions` and `settings`, and the `createdAt` index.
2. Click the database to see its **origin and version number**. This helps when diagnosing causes 6 and 7.
3. Click `sessions` to see the key-value pairs: **Total entries**, and the **Key generator value** (the next id).
4. Click a **Value** cell to expand it.
5. DevTools does **not** update live. Click **Refresh** (or **Refresh database**).
6. Keys and values **cannot be edited** in the panel; use a **Snippet** in DevTools to run JavaScript that edits IndexedDB.

### B. Delete data, from smallest to largest fix
**Official** (same page):
- **One scan:** select the row, then press `Delete` or click **Delete Selected**.
- **All scans:** open the store, then click **Clear object store**.
- **The whole database:** select `boardsnap-db`, then click **Delete database**.
  If it doesn't go away, close the other BoardSnap tabs first; an open connection keeps it blocked.
- **Everything for the site:** open the **Clear storage** (Storage) pane, check that **IndexedDB** is ticked, then click **Clear site data**.

### C. Service Worker and offline cache
**Official** ([Debug Progressive Web Apps](https://developer.chrome.com/docs/devtools/progressive-web-apps)):
- **Application → Service Workers:**
  - **Update on reload** forces the new service worker on every load.
  - **Bypass for network** skips the service worker.
  - **Offline** tests offline mode.
  - **Unregister** removes the service worker.
  - The **Status** line shows whether it is running.
- **Application → Cache Storage**: a read-only list of the cached files. Reload if a new cache doesn't appear.
- **Clear storage**: "unregister service workers and clear all caches and storage with a single button click."

### D. Hangs and memory
- **Console:** look for red errors from `cv-worker.js` and `sw.js`. The worker's context can be chosen from the Console's context drop-down.
- **Task Manager** (Chrome menu → More tools → Task manager): if the BoardSnap tab's memory keeps rising scan after scan, that suggests cause 4.
- **Network:** check that `opencv.js` loaded with status 200 (or from the Service Worker), and check its `content-type`.

## 3. Help text for users (copy for the app's Help / Reset section)

> **BoardSnap seems stuck?**
> 1. Reload the page.
> 2. Close any other BoardSnap tabs, then reload. An old tab can block an update.
> 3. Still stuck: use **Reset app data** in BoardSnap. *This deletes your saved scans. Export the ones you want first.*
> 4. If the app won't even open: in Chrome press F12 → **Application** → **Storage** → **Clear site data**, then reload.
> Your scans live only in this browser. Clearing site data or using a private window removes them.

## Open
- Check the exact DevTools label for the storage pane on the current Chrome version. The IndexedDB page says "Clear storage pane"; newer Chrome versions may call it "Storage". Note this in the help text after checking on the owner's Chrome.
