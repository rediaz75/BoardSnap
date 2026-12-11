# indexeddb-expert: knowledge notes
History, settings, reset.

## Notes
Lesson from Coin Counter: close your own connection before deleteDatabase, cancel pending saves first. 'Refresh survives ≠ permanent backup' → History export/import JSON.

## Sources
- [Using IndexedDB (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB)
- [IDBFactory.deleteDatabase and the blocked event](https://developer.mozilla.org/en-US/docs/Web/API/IDBFactory/deleteDatabase)
- [Storage quotas and eviction (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)

## Runnable example
```bash
In DevTools → Application → IndexedDB → boardsnap-db → sessions
```
