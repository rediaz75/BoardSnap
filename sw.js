/* BoardSnap Service Worker: "Offline reopening needs cached code."
 * - App shell + OpenCV.js are pre-cached on install.
 * - App code (HTML/CSS/JS): network first, cache fallback (so a new deploy shows up at once).
 * - Vendor files (Tesseract core/model, docx, jsPDF): cache first; cached the first
 *   time they are used, and warmed in the background after install.
 * - Old cache versions are deleted on activate. Images never pass through here:
 *   user photos are never fetched from or sent to any server. */
const VERSION = 'boardsnap-v1';
const SHELL = [
  './', 'index.html', 'how-it-works.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon.svg',
  'js/app.js', 'js/how-it-works.js', 'js/db.js', 'js/cv-worker.js',
  'js/cv/common.js', 'js/cv/detect-board.js', 'js/cv/warp.js', 'js/cv/cleanup.js', 'js/cv/editor.js', 'js/cv/vectorize.js',
  'js/ocr/ocr.js', 'js/export/download.js', 'js/export/image.js', 'js/export/svg.js', 'js/export/text.js',
  'js/export/docx.js', 'js/export/pdf.js',
  'js/vendor/opencv.js', 'js/vendor/tesseract/tesseract.min.js', 'js/vendor/tesseract/worker.min.js',
  'samples/sample-01.jpg', 'samples/sample-02.jpg', 'samples/sample-03.jpg', 'samples/sample-04.jpg',
];
// Fetched in the background after install so OCR and exports also work offline.
const WARM = [
  'js/vendor/tesseract/lang/eng.traineddata.gz', 'js/vendor/docx.iife.js', 'js/vendor/jspdf.umd.min.js',
  'js/vendor/tesseract/core/tesseract-core-simd-lstm.wasm.js', 'js/vendor/tesseract/core/tesseract-core-lstm.wasm.js',
  'eval/results.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(SHELL);
    // warm the rest without blocking install
    Promise.all(WARM.map((u) => cache.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // no third-party requests are made anyway
  const isVendor = url.pathname.includes('/js/vendor/');
  event.respondWith(isVendor ? cacheFirst(req) : networkFirst(req));
});

async function cacheFirst(req) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(req, { ignoreSearch: true }) ||
      (req.mode === 'navigate' ? await cache.match('index.html') : null);
    if (hit) return hit;
    throw e;
  }
}
