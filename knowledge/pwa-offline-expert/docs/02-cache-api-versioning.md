# Cache API and cache versioning

**Sources (read 2026-12-11):**
- https://developer.mozilla.org/en-US/docs/Web/API/Cache

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Cached items "do not get updated unless explicitly requested" and "don't expire unless deleted"; the app manages versions.
- MDN's pattern: versioned cache names (e.g. `…-v${CACHE_VERSION}`); in `activate`, `caches.keys()` then `caches.delete()` every name not in the current list.
- Storage counts against origin quota (`StorageManager.estimate()`).

## Measured (`examples/run-sw-demo.mjs`)
An old cache `boardsnap-app-v1` existed before the new worker activated; afterwards `caches.keys()` = `boardsnap-app-v2, boardsnap-vendor-v2` (old one deleted).

## Project rule
`boardsnap-app-v<N>` (network-first: HTML, CSS, app JS) and `boardsnap-vendor-v<N>` (cache-first: `js/vendor/<lib>-<version>/`); small pre-cache; vendor cached on first use; Reset deletes both.
