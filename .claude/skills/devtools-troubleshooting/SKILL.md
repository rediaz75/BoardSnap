---
name: devtools-troubleshooting
description: "The 11 ways BoardSnap can hang (thenable trap, worker load, stuck worker, memory, stale views, blocked upgrade, VersionError, inactive transaction, quota, old Service Worker, wasm MIME) and the Chrome DevTools fixes and user help text."
when_to_use: "Something hangs, never gets ready, shows stale code or fails to save; writing help text; QA of failure paths."
---
# devtools-troubleshooting

**Owner:** qa-tester · **Also used by:** wasm-expert, indexeddb-expert, pwa-offline-expert, netlify-deploy, ux-designer-apple-hig

Sources: Chrome DevTools IndexedDB and PWA docs; `docs/05-troubleshooting-devtools.md` (full table).

| # | Cause | Symptom | Check / fix |
|---|---|---|---|
| 1 | thenable trap | Loading forever, no error | grep for `await cv` |
| 2 | importScripts fails | controls never enable | Network: opencv.js 200? worker.onerror message |
| 3 | stuck worker | endless spinner | watchdog restarts; Console worker context |
| 4 | Mats leak | slower each scan, tab crash | `matsAlive` ≠ 0; Task Manager memory |
| 5 | detached view | black/garbled output | allocate before `.data` |
| 6 | blocked upgrade | library never opens | close other tabs; `onblocked` message |
| 7 | VersionError | library fails | Reset app data |
| 8 | inactive transaction | save silently fails | no `await` inside tx |
| 9 | quota | save fails | storage estimate; delete old scans |
| 10 | old SW | old UI after deploy | Application → Service Workers → Update on reload / Unregister |
| 11 | wasm MIME | TypeError compiling | `curl -sI` content-type |

DevTools: F12 → **Application** → IndexedDB (`boardsnap-db`, Refresh; Delete database) · Service Workers (Offline, Update on reload, Unregister) · Cache Storage · Storage → **Clear site data**.
User help: reload → close other BoardSnap tabs → Reset app data (export first) → F12 → Application → Storage → Clear site data.
