# Storage quotas, eviction, and the Chrome DevTools IndexedDB panel

**Sources (read 2026-12-11):**
- https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- https://developer.chrome.com/docs/devtools/storage/indexeddb

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official (MDN quotas)
- Best-effort by default; `navigator.storage.persist()` asks for persistent storage (Chrome/Safari decide automatically, no prompt).
- Chrome: an origin may use up to **60 % of total disk**; Firefox best-effort min(10 % of disk, 10 GiB group); Safari ~60 % for browser apps and **proactively evicts** script data for origins without user interaction in the last **7 days** of browser use.
- Over quota → `QuotaExceededError`. `navigator.storage.estimate()` gives usage and quota.
- Eviction removes **all** of an origin's data at once (IndexedDB and Cache API together). Private windows usually clear at the end.

## Measured
`navigator.storage.estimate()` in headless Chromium: usage 73,728 bytes, quota reported 10,240 MB (a test machine; real devices differ).

## Official (Chrome DevTools, "View and change IndexedDB data")
- Application → IndexedDB → `boardsnap-db - <origin>`; click the DB for origin + version; a store shows entries, **Total entries** and the **Key generator value**.
- The view does not update live: use **Refresh**. Keys/values can't be edited in the panel (use a Snippet).
- Delete one row (Delete Selected), **Clear object store**, **Delete database**, or Storage → **Clear site data**. An open connection in another tab can block deleting the DB.
