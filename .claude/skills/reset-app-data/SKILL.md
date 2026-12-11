---
name: reset-app-data
description: "Reset app data: confirm, close and delete the boardsnap-db database, clear Tesseract language cache, delete Service Worker caches and unregister it, reset the UI."
when_to_use: "Building the Reset button; recovering from a stuck or corrupted state; help text about Reset."
user-invocable: false
---
# reset-app-data

**Owner:** indexeddb-expert · **Also used by:** pwa-offline-expert, ocr-expert, ux-designer-apple-hig

Sources: MDN IndexedDB deleteDatabase, Cache API, ServiceWorkerRegistration.unregister; `docs/03-indexeddb.md`, `docs/05-troubleshooting-devtools.md`.

1. Confirm (destructive): "Delete all saved scans and offline files? This can't be undone. Export first if you need them."
2. Terminate the OCR worker (ocr-expert) and the CV worker client.
3. `db.close()` → `indexedDB.deleteDatabase('boardsnap-db')`; `onblocked` → "Close other BoardSnap tabs".
4. Tesseract cache: `indexedDB.deleteDatabase('keyval-store')` (idb-keyval default; confirm name in DevTools).
5. `for (const k of await caches.keys()) if (k.startsWith('boardsnap-')) await caches.delete(k);` then unregister the SW (pwa-offline-expert).
6. Clear in-memory state and reload to a clean start screen; status "App data cleared."
QA: after Reset, DevTools → Application shows no `boardsnap-db`, no `boardsnap-*` caches.
