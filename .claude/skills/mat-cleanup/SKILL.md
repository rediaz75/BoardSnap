---
name: mat-cleanup
description: Free every OpenCV.js Mat: track()/release() scopes and the matsAlive counter. Use when writing or reviewing any code in js/cv/.
---
# Mat cleanup
OpenCV.js Mats live in WebAssembly memory; JavaScript's garbage collector never frees them.
1. Create a scope per request: `const S = BoardCV.scope();` (`js/cv/common.js`).
2. Wrap EVERY allocation: `S.track(new cv.Mat())`, `S.track(cv.matFromArray(...))`, `S.track(contours.get(i))`
   (`MatVector.get` returns a NEW Mat), `S.track(cv.getStructuringElement(...))`.
3. `S.release()` in `finally` (see `js/cv-worker.js`). Reply AFTER releasing, so `matsAlive` is truthful.
4. The UI shows `Mats alive`; it must stay 0 after every request (smoke test checks it).
5. **Detached views:** allocating a Mat can grow wasm memory and detach every `mat.data` view taken before.
   Allocate outputs first, then take views (`cleanup.js` step 6).
6. `mat.data` is a `Uint8Array` (wraps at 256). Write computed pixels through
   `new Uint8ClampedArray(m.data.buffer, m.data.byteOffset, m.data.length)`.
