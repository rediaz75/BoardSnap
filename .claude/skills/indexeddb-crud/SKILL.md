---
name: indexeddb-crud
description: IndexedDB schema, CRUD, history export/import and a safe Reset.
---
# IndexedDB CRUD
- DB `boardsnap-db` v1: `sessions` (keyPath `id`, autoIncrement, index `createdAt`), `settings` (keyPath `key`).
- Update = read + put in ONE readwrite transaction (`updateSession`), so a concurrent delete is detected (returns false).
- Saves carry a `loadToken`; if another photo was opened meanwhile, the stale save is dropped.
- Reset: cancel pending saves, terminate the OCR worker, **close our own connection** (or `deleteDatabase` is blocked),
  delete `boardsnap-db` and Tesseract's `keyval-store`, delete all Cache Storage, unregister the SW, reload.
- History export: JSON with blobs as data URLs; import re-creates blobs.
