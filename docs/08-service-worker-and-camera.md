# 08 · Service Worker, Cache API and camera input

Labels as in doc 06. Sources: MDN [Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers), MDN [Cache](https://developer.mozilla.org/en-US/docs/Web/API/Cache), MDN [MediaDevices.getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), MDN [HTML attribute: capture](https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/capture).

## 1. Service Worker lifecycle
**Official (MDN):**
- Works only in **secure contexts** (HTTPS, or `localhost`). Netlify serves HTTPS.
- `navigator.serviceWorker.register('/sw.js')`; scope is the folder of the script by default.
- `install`: `event.waitUntil(caches.open(name).then(c => c.addAll(urls)))`. If `addAll` rejects (any one URL fails), **install fails** and the old worker stays.
- After install the new worker **waits** while pages using the old one are open. `self.skipWaiting()` skips that.
- `activate`: the place to **delete old caches**. Pages already open are only controlled after reload, or after `clients.claim()`.
- `fetch`: `event.respondWith(…)`. Cache-first pattern: try `caches.match(req)`, else `fetch`, and store `response.clone()` with `event.waitUntil(cache.put(…))` (a body can be read only once).

## 2. Cache API
**Official (MDN Cache):**
- Items "do not get updated unless explicitly requested" and "don't expire unless deleted". The app owns versioning.
- Pattern from MDN: versioned names (`…-v${CACHE_VERSION}`); in `activate`, `caches.keys()` and `caches.delete()` every name not in the current list.
- Storage counts against origin quota; check with `navigator.storage.estimate()` (doc 03).

## 3. BoardSnap caching plan (project rules)
| What | Strategy | Why |
|---|---|---|
| `index.html`, `how-it-works.html`, `css/*`, `js/*.js` (app code) | **network-first**, fall back to cache | new deploys show up at once; offline still works |
| `js/vendor/<lib>-<version>/*` (opencv.js, Tesseract core + lang, docx, jsPDF) | **cache-first** | huge, never change (version in folder name, `immutable` header) |
| `sw.js` itself | never cached by SW; `Cache-Control: no-cache` (doc 04) | browser must see updates |
- Cache names `boardsnap-app-v<N>` and `boardsnap-vendor-v<N>`; bump N on each release; delete others in `activate`.
- Pre-cache the app shell at install; vendor files are cached on first use (precaching 25+ MB at install would make install fragile).
- "Reset app data" (doc 03) also deletes these caches and unregisters the SW.
- Show the user when a new version is ready ("Reload to update"), never reload under them (HIG feedback, doc 09).
- **Open:** test offline in DevTools → Application → Service Workers → Offline; test the update flow twice.

## 4. Camera: `getUserMedia`
**Official (MDN):**
- Only in secure contexts; on plain HTTP `navigator.mediaDevices` is `undefined`.
- `navigator.mediaDevices.getUserMedia({ video:{ facingMode:'environment', width:{ ideal:1920 }, height:{ ideal:1080 } }, audio:false })`.
- Plain values and `ideal` are hints; `min`/`max`/`exact` are mandatory and can fail. `{ facingMode:{ exact:'environment' } }` fails on laptops with no back camera.
- `deviceId` from `enumerateDevices()` picks a camera.
- Errors to handle: `NotAllowedError` (user said no, insecure page, or Permissions-Policy), `NotFoundError` (no camera), `NotReadableError` (camera in use / hardware), `OverconstrainedError` (`.constraint` says which), `AbortError`, `SecurityError`.
- Stop with `stream.getTracks().forEach(t => t.stop())` so the camera light goes off.

## 5. Input plan (project rules)
1. **Primary:** `<input type="file" accept="image/*">`. On phones, `capture="environment"` opens the camera app directly (MDN: hint only; browsers may ignore it). The native camera gives the best photo (focus, HDR). Also drag-and-drop and paste.
2. **Optional live camera:** `getUserMedia` with `facingMode:'environment'` (ideal, not exact); grab a frame to canvas on "Capture"; stop tracks right after.
3. Every error above maps to a plain message from Wren's microcopy + the file-picker fallback.
4. Big photos are downscaled for detection (long side ~1000 px) and warped from the full-size image; EXIF rotation is applied by `createImageBitmap(file, { imageOrientation:'from-image' })`. **Open:** verify on iPhone HEIC photos (Safari converts to JPEG for `accept="image/*"`).
