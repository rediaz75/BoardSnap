# Service Worker lifecycle

**Sources (read 2026-12-11):**
- https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Secure contexts only (HTTPS, or localhost).
- `navigator.serviceWorker.register('/sw.js')`; scope defaults to the script's folder.
- `install`: `event.waitUntil(caches.open(...).then(c => c.addAll(urls)))`; if the promise rejects, **installation fails** and the old worker stays.
- A new worker then **waits** while pages controlled by the old one are open; `self.skipWaiting()` skips the wait.
- `activate` is the place to delete old caches. Existing pages are controlled after a reload, or after `clients.claim()`.
- `fetch`: `event.respondWith(...)`; when caching a network response, store `response.clone()` (a body can be read once), with `event.waitUntil` for the put.

## Measured (`examples/run-sw-demo.mjs`, Chromium)
First visit → controlled → vendor file fetched once → offline reload: page, CSS and vendor script all served from caches.
