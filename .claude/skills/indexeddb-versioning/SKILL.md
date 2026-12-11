---
name: indexeddb-versioning
description: "Open and upgrade the BoardSnap database safely: onupgradeneeded with oldVersion migrations, onblocked, onversionchange closing the connection, VersionError handling."
when_to_use: "Changing the schema; the app hangs on open; testing two tabs; a rollback opens an older version."
user-invocable: false
---
# indexeddb-versioning

**Owner:** indexeddb-expert · **Also used by:** pwa-offline-expert, qa-tester

Source: MDN Using IndexedDB ("Version changes while a web app is open in another tab"); `docs/03-indexeddb.md` §2.

- Versions are integers; bump by 1 for each schema change.
- `onupgradeneeded(e)`: `if (e.oldVersion < 1) {…create v1…}; if (e.oldVersion < 2) {…v2…}`: cumulative, never edit an old step.
- Changing a store's keyPath = delete + recreate: copy data first.
- **Every** connection sets `db.onversionchange = () => { db.close(); show('BoardSnap was updated. Please reload.'); }`.
- The opener handles `onblocked` → "Close other BoardSnap tabs to finish updating."
- `VersionError` (stored version higher than code) → explain + offer Reset app data.
- QA: open two tabs, bump version in one, confirm the other closes and the first proceeds.
