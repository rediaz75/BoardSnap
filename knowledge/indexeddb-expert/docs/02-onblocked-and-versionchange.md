# Blocked upgrades: onblocked and onversionchange

**Sources (read 2026-12-11):**
- https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official ("Version changes while a web app is open in another tab")
- When `open()` asks for a higher version, every other open connection must close first; until they do, `onblocked` fires and the upgrade waits.
- Every connection should handle `db.onversionchange` by calling `db.close()` and telling the user to reload.
- The opener handles `onblocked` by telling the user to close other tabs.

## Measured (`examples/idb-versionchange.html`)
| Case | Events seen by the v2 opener |
|---|---|
| old connection closes in `onversionchange` | `upgradeneeded 1->2` only |
| old connection has no handler | `blocked`, then `upgradeneeded 1->2` only after it closed |

## Project rule (copy from Wren)
`onversionchange` → close + "BoardSnap was updated. Please reload."; `onblocked` → "Close other BoardSnap tabs to finish updating."
