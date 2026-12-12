// sw.js (owner: pwa-offline-expert). Scope: whole site. Bump V when the SHELL list or a cache rule changes.
// Shell = network-first (a deploy shows at once, offline falls back to the cache).
// Vendor = cache-first (versioned folders, so a cached file is never stale), pre-cached at install for offline OCR/export.
const V = 2;
const SHELL_CACHE = `boardsnap-shell-v${V}`;
const VENDOR_CACHE = `boardsnap-vendor-v${V}`;
const CURRENT = [SHELL_CACHE, VENDOR_CACHE];

const SHELL = [
  './', 'index.html', 'how-it-works.html', 'resources.html', 'css/style.css', 'js/how-it-works.js', 'eval/results.json',
  'js/app.js', 'js/cv-client.js', 'js/cv-worker.js', 'js/db.js', 'js/sw-register.js',
  'js/cv/pipeline.js', 'js/ocr/ocr-client.js', 'js/export/docs.js', 'js/export/text.js',
  'samples/synthetic-board-01.jpg', 'samples/synthetic-board-02.jpg',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];
// Vendor files the app needs offline. Tesseract picks ONE core build by CPU features at run time; the list is VENDOR_CORES.
const VENDOR = [
  'js/vendor/opencv-4.13.0/opencv.js',
  'js/vendor/tesseract-7.0.0/tesseract.min.js', 'js/vendor/tesseract-7.0.0/worker.min.js',
  'js/vendor/tesseract-7.0.0/lang/eng.traineddata.gz',
  'js/vendor/docx-9.16.2/index.iife.js', 'js/vendor/jspdf-4.2.1/jspdf.umd.min.js',
  ...['relaxedsimd-lstm', 'simd-lstm', 'lstm'].map(n => `js/vendor/tesseract-7.0.0/core/tesseract-core-${n === 'lstm' ? 'lstm' : n}.wasm.js`),
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // Shell must succeed (addAll is all-or-nothing). Vendor is best-effort: a failed file is fetched on first use instead.
    await (await caches.open(SHELL_CACHE)).addAll(SHELL);
    const vc = await caches.open(VENDOR_CACHE);
    await Promise.allSettled(VENDOR.map(async u => {
      if (await vc.match(u)) return;
      const r = await fetch(u); if (r.ok) await vc.put(u, r);
    }));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('boardsnap-') && !CURRENT.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Never auto-skip: the page asks, after the user clicks "Reload".
self.addEventListener('message', e => { if (e.data && e.data.type === 'skip-waiting') self.skipWaiting(); });

self.addEventListener('fetch', event => {
  const req = event.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('/sw.js')) return;                      // always from the network
  if (u.pathname.includes('/js/vendor/')) event.respondWith(cacheFirst(req));
  else event.respondWith(networkFirst(req));
});

async function cacheFirst(req) {
  const c = await caches.open(VENDOR_CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.status === 200) c.put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  const c = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(req);
    if (res.ok && res.status === 200) c.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') { const home = await c.match('index.html') || await c.match('./'); if (home) return home; }
    return Response.error();
  }
}
