---
name: indexeddb-crud
description: "BoardSnap IndexedDB schema v1 and CRUD: sessions with image Blobs and a createdAt index, settings store, short transactions with no await inside, add, list newest first, get, delete, history export."
when_to_use: "Writing js/db.js; saving or listing scans; showing the history library."
user-invocable: false
---
# indexeddb-crud

**Owner:** indexeddb-expert · **Also used by:** ui-designer-apple-liquid-glass, export-expert

Sources: MDN IndexedDB API, Using IndexedDB; `docs/03-indexeddb.md` §3–4.

```
DB "boardsnap-db" v1
  sessions { keyPath:'id', autoIncrement:true }  index createdAt
    { id, createdAt, title, originalBlob, cleanedBlob, thumbBlob, corners, settings,
      ocr:{ text, words:[{text,bbox,conf}], meanConf, lang, ms }, timings }
  settings { keyPath:'key' }   { key, value }
```
## API (`js/db.js`, promise wrappers)
`openDB()`, `addSession(rec)`, `listSessions()` (cursor on `createdAt`, `'prev'`, metadata + thumb only), `getSession(id)`, `updateSession(rec)`, `deleteSession(id)`, `getSetting(k)`, `setSetting(k,v)`, `exportHistory()`.
## Rules
- Build every Blob (`toBlob`) **before** opening the transaction; never `await` other work inside one (it goes inactive: `TRANSACTION_INACTIVE_ERR`).
- `readonly` unless writing; resolve on `tx.oncomplete`, reject on `onerror`/`onabort` (QuotaExceededError arrives here).
- One shared connection; see indexeddb-versioning for open/upgrade handling.
