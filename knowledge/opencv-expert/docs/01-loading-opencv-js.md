# Loading opencv.js and knowing when it is ready

**Sources (read 2026-12-11):**
- https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
- https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
- https://github.com/opencv/opencv/releases/tag/4.13.0 (opencv-4.13.0-docs.zip)

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- opencv.js comes from the `opencv-{VERSION}-docs.zip` of a GitHub release, from `https://docs.opencv.org/{VERSION}/opencv.js`, or from your own build.
- The tutorial sets an Emscripten `Module` **before** the script loads and uses `onRuntimeInitialized` as the ready signal:
  ```js
  var Module = { onRuntimeInitialized() { document.getElementById('status').innerHTML = 'OpenCV.js is ready.'; } };
  ```
- It unwraps `cv` only if it is a real Promise: `cv = (cv instanceof Promise) ? await cv : cv;`
- Images load asynchronously: create a `cv.Mat` from an image only after the image's own `onload`.

## Measured (official 4.13.0 file, `node knowledge/wasm-expert/examples/measure-opencv.mjs`)
- In the zip at `doc/doxygen/html/opencv.js`; **10,964,323 bytes** raw, **3,526,614** gzip -9, **2,561,432** brotli; SHA-256 `63366510…ca8aa0`.
- Single file: the Wasm is **embedded** as a base64 data URI (no separate `.wasm`).
- UMD wrapper: in a browser/worker it sets `root.cv`; in Node `module.exports`. At the end it does `if (typeof Module === 'undefined') Module = {}; return cv(Module);`, so a **global `Module` set before loading is used**: that is how `onRuntimeInitialized` gets in.
- `cv.then` is a function and `cv instanceof Promise` is false → `cv` is a thenable (see wasm-expert notes: `await cv` freezes the thread).
- All 25 functions BoardSnap needs exist, including `HoughLinesP`, `morphologyEx`, `divide`, `inRange`.
- Ready in ~200 ms in Node on this machine (download not included).

## Project rule
Load only in `js/cv-worker.js` with `importScripts('vendor/opencv-4.13.0/opencv.js')` after `self.Module = { onRuntimeInitialized }`; post `{type:'ready'}`. `cv.imread`/`cv.imshow` need the DOM, so the worker uses `cv.matFromImageData` and returns `ImageData`.
