# Transactions, object stores, indexes and Blobs

**Sources (read 2026-12-11):**
- https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Modes: `readonly` (default), `readwrite`, `versionchange` (upgrades only). Many readonly transactions can run at once, but only one `readwrite` per store at a time.
- "Transactions are tied very closely to the event loop": return to the event loop without a pending request and the transaction becomes inactive (`TransactionInactiveError`).
- Events: `complete`, `error`, `abort`; an unhandled request error aborts and rolls back the whole transaction.
- `createObjectStore(name, { keyPath, autoIncrement })`; the key generator never goes down, even after deletes. `store.createIndex(name, keyPath)`; `index.openCursor(range, 'prev')` walks newest first.
- Values are anything structured clone supports, **including `Blob`/`File`**.

## Measured (`examples/idb-crud.html`)
- Three sessions with PNG Blobs saved; list via the `createdAt` index with `'prev'` → `Scan 3, Scan 2, Scan 1`.
- Read back: the Blob came back as a real `Blob` (`image/png`, 895 bytes).
- `await` a 10 ms timer inside a readwrite transaction, then `put` → **`TransactionInactiveError`**.

## Project rule
Make every Blob (`toBlob`/`convertToBlob`) **before** opening the transaction; resolve on `oncomplete`; history list reads metadata + thumbnail only.
