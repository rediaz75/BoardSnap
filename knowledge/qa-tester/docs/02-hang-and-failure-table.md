# What can go wrong and what QA checks for each (project troubleshooting table)

**Sources (read 2026-12-11):**
- ../../../docs/05-troubleshooting-devtools.md (project research; its own MDN sources are linked there)

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Project rule: one check per row of docs/05
| Cause | QA check |
|---|---|
| Thenable trap (`await cv`) | OpenCV `ready` arrives within 60 s; controls enabled after it |
| Worker failed to load | No 4xx on `/js/vendor/*`; `worker.onerror` UI path exists |
| Stuck worker | Each request gets a reply or an error with its id |
| Mat leak | UI `matsAlive` reads **0** after every run |
| Stale `.data` view | Output not all-black/empty (mean pixel between 5 and 250) |
| Blocked DB upgrade / VersionError | Second tab + version bump shows a message, not a hang |
| Inactive transaction / quota | Save then reload: the scan is in History |
| Old Service Worker | After deploy, `sw.js` served `no-cache`; offline reload works |
| Wrong `.wasm` MIME | `content-type: application/wasm` on every `.wasm` |

## Rules
QA writes only inside `tests/`. Report PASS/FAIL with the command and its output; never mark something PASS that was not run.
