const V = 2, APP = `boardsnap-app-v${V}`, VENDOR = `boardsnap-vendor-v${V}`;
const SHELL = ['./', 'index.html', 'app.css'];               // small: addAll fails the whole install if one URL fails
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('boardsnap-') && ![APP, VENDOR].includes(k)).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
async function networkFirst(req) { const c = await caches.open(APP);
  try { const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res; }
  catch { return (await c.match(req)) || Response.error(); } }
async function cacheFirst(req) { const c = await caches.open(VENDOR); const hit = await c.match(req); if (hit) return hit;
  const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res; }
self.addEventListener('fetch', e => { const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(u.pathname.includes('/vendor-') ? cacheFirst(e.request) : networkFirst(e.request)); });
