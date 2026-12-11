# Debugging the Service Worker in Chrome DevTools

**Sources (read 2026-12-11):**
- https://developer.chrome.com/docs/devtools/progressive-web-apps

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Application → **Service Workers**: *Update on reload* (new worker on every load), *Bypass for network*, *Offline*, *Unregister*, and the Status line.
- Application → **Cache Storage**: read-only list of cached files; reload if a new cache doesn't appear.
- **Clear storage**: "unregister service workers and clear all caches and storage with a single button click."

## Project rule (help text, with Wren)
Stale app after a deploy → Update on reload or Unregister → reload. The app itself shows "Update ready · Reload" so users rarely need DevTools.
