# Opening the database, versions and onupgradeneeded

**Sources (read 2026-12-11):**
- https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
- https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- IndexedDB is "a low-level API for client-side storage of significant amounts of structured data, including files/blobs"; transactional, asynchronous, same-origin, available in workers.
- `indexedDB.open(name, version)`; "The version of the database determines the database schema". On first creation or a higher version, `onupgradeneeded` fires; it "is the only place where you can alter the structure of the database".
- Versions are integers ("values of 2.1 and 2.4 are both rounded to 2").
- If the stored version is higher than requested, the open fails with `VersionError`: "an error case that must always be handled".
- Changing a store's `keyPath` means deleting and recreating it (data is lost unless copied first).

## Measured (`examples/idb-versionchange.html`, Chromium)
- Upgrade 1→2 with `if (oldVersion < 2) createObjectStore('settings')` gave stores `sessions, settings`.
- Opening at 1 after the DB is at 2 → **`VersionError`**.

## Project rule
Cumulative migrations: `if (e.oldVersion < 1) {…}; if (e.oldVersion < 2) {…}`; never edit an old step.
