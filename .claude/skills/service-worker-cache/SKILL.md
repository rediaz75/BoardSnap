---
name: service-worker-cache
description: "Offline support: versioned caches, pre-cached app shell, network-first app code, cache-first versioned vendor files, old caches deleted on activate, update prompt, offline reopen."
when_to_use: "Writing sw.js or the registration code; the app shows stale code; testing offline."
user-invocable: false
---
# service-worker-cache

**Owner:** pwa-offline-expert · **Also used by:** wasm-expert, netlify-deploy, qa-tester

Sources: MDN Using Service Workers, MDN Cache; `docs/08-service-worker-and-camera.md` §1–3.

```js
const V = 1, APP = `boardsnap-app-v${V}`, VENDOR = `boardsnap-vendor-v${V}`;
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks =>
  Promise.all(ks.filter(k => k.startsWith('boardsnap-') && ![APP,VENDOR].includes(k)).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(u.pathname.includes('/js/vendor/') ? cacheFirst(e, VENDOR) : networkFirst(e, APP));
});
```
- `addAll` fails the whole install if one URL fails: keep `SHELL` small (HTML, CSS, app JS, icons, manifest). Vendor files (opencv, tesseract, docx, jspdf) are cached on first use.
- Store `response.clone()`; only cache `ok` responses.
- New version waiting → show "Update ready · Reload"; on click `postMessage('skipWaiting')` then reload. Never reload under the user.
- Register only on HTTPS / localhost. `sw.js` is served `no-cache` (netlify-deploy).
- QA: DevTools → Application → Service Workers → Offline → reload → app opens and processes a sample.
