# 01 · OpenCV.js: loading, readiness, and the functions BoardSnap needs

OpenCV.js is OpenCV's C++ library compiled to WebAssembly by Emscripten, with JavaScript bindings. All its objects and functions sit on one global object, `cv`.

## 1. Getting and loading opencv.js

**Official** ([Using OpenCV.js](https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html)):
- You get `opencv.js` from the `opencv-{VERSION}-docs.zip` in a GitHub release, from the documentation site (`https://docs.opencv.org/{VERSION}/opencv.js`), or by building it yourself.
- The tutorial hosts `opencv.js` in the **same folder as the page** and recommends serving the page from a local web server rather than opening it as a file.
- Synchronous load: `<script src="opencv.js"></script>`. Async load: `<script async src="opencv.js" onload="onOpenCvReady();"></script>`.

**Project rule (scope §7.1):** BoardSnap does **not** load opencv.js on the page. It loads it **inside a dedicated Web Worker** with `importScripts('…/opencv.js')`, and self-hosts it under `js/vendor/` (no CDN). See [02](02-webassembly-and-workers.md) for the worker side.

## 2. Knowing when OpenCV.js is ready

**Official** (same page). The final example sets an Emscripten `Module` object **before** the script loads:

```js
var Module = {
  // https://emscripten.org/docs/api_reference/module.html#Module.onRuntimeInitialized
  onRuntimeInitialized() {
    document.getElementById('status').innerHTML = 'OpenCV.js is ready.';
  }
};
```
Then it unwraps `cv` before use:
```js
imgElement.onload = async function() {
  cv = (cv instanceof Promise) ? await cv : cv;
  let mat = cv.imread(imgElement);
  cv.imshow('canvasOutput', mat);
  mat.delete();
};
```
The official text says: "The promise-typed `cv` object should be unwrap with `await` operator." It also notes that `cv.Mat` creation has to wait for the image's own `onload`, because "image loading is asynchronous".
That makes **two** readiness conditions: the runtime is ready, and the image has loaded. The masterclass gives the same rule.

### The thenable trap, and how it fits the official snippet

- **Measured** (on the npm build `@techstark/opencv-js@4.10.0-release.1`): the Emscripten `Module` object in opencv.js defines `Module["then"]`.
  `grep -o 'Module\["then"\]' opencv.js` finds 1 match. So in that build `cv` is a **thenable but not a `Promise`**.
- In JavaScript, `await x` (or resolving a Promise with `x`) calls `x.then(...)` whenever `x` has a `then` method. Emscripten's `then` passes the Module itself back, and the Module is still a thenable, so the unwrapping can loop and the code after it **never runs**. This is the "thenable trap" in the scope (§7.2). Coin Counter learned it the hard way.
- The official snippet only `await`s `cv` when `cv instanceof Promise` is **true**, so it never awaits a thenable Module. That snippet is safe. A bare `await cv` (or `resolve(cv)`, or `return cv` from a `.then`) is the trap.

**Project rule:** in the worker, wait for readiness with a **callback**, never `await`:
```js
// cv-worker.js (sketch, not final code)
self.Module = { onRuntimeInitialized: onReady };      // official hook
importScripts('vendor/opencv.js');
if (self.cv && self.cv.Mat) onReady();                // already initialised (build-dependent)
else if (self.cv) self.cv.onRuntimeInitialized = onReady;
function onReady() { if (onReady.done) return; onReady.done = true; postMessage({ type: 'ready' }); }
```
The page keeps every control disabled until `{type:'ready'}` arrives.

## 3. The ten functions, with exact signatures (OpenCV.js 4.13.0 tutorials)

| Step | Function (official signature) | Notes for BoardSnap | Source |
|---|---|---|---|
| Read | `cv.imread(imageSource)` → `cv.Mat` | Reads from an `<img>` or `<canvas>` (or its id). **Main thread only**: a worker has no DOM, so there we build the Mat with `cv.matFromImageData(imageData)` instead. *Project rule.* | [usage](https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html) |
| Gray | `cv.cvtColor(src, dst, code, dstCn = 0)` | Canvas pixels are RGBA, so use `cv.COLOR_RGBA2GRAY`. OpenCV has "more than 150" conversion codes; HSV is used for the marker-colour masks. | [colorspaces](https://docs.opencv.org/4.13.0/db/d64/tutorial_js_colorspaces.html) |
| Smooth | `cv.GaussianBlur(src, dst, ksize, sigmaX, sigmaY = 0, borderType = cv.BORDER_DEFAULT)` | `ksize` is a `cv.Size`. The docs recommend specifying `ksize`, `sigmaX` **and** `sigmaY`. Typical setting: 5×5 before Canny. | [filtering](https://docs.opencv.org/4.13.0/dd/d6a/tutorial_js_filtering.html) |
| Edges | `cv.Canny(image, edges, threshold1, threshold2, apertureSize = 3, L2gradient = false)` | Needs an 8-bit input. Hysteresis: gradients above `threshold2` are sure edges, those below `threshold1` are dropped, and those in between are kept only if connected to a sure edge. Canny itself starts with a 5×5 Gaussian. | [canny](https://docs.opencv.org/4.13.0/d7/de1/tutorial_js_canny.html) |
| Contours | `cv.findContours(image, contours, hierarchy, mode, method, offset = new cv.Point(0, 0))` | `contours` is a `cv.MatVector` and `hierarchy` is a `cv.Mat`. Input is a binary 8-bit image: "object to be found should be white and background should be black". `cv.CHAIN_APPROX_SIMPLE` keeps only end points. The source image is not modified (since 3.2). | [contours](https://docs.opencv.org/4.13.0/d5/daa/tutorial_js_contours_begin.html) |
| Quad | `cv.approxPolyDP(curve, approxCurve, epsilon, closed)` | Douglas-Peucker. Set `epsilon` as a fraction (for example 0.02) of `cv.arcLength(curve, closed)`. Keep results with 4 points, `cv.isContourConvex(cnt)` true, and the largest `cv.contourArea(contour, oriented = false)`. `cv.convexHull(points, hull, clockwise=false, returnPoints=true)` helps when the frame edge is broken. | [contour features](https://docs.opencv.org/4.13.0/dc/dcf/tutorial_js_contour_features.html) |
| Homography | `cv.getPerspectiveTransform(src, dst)` | Takes 4 point pairs, "3 of them should not be collinear", and returns a 3×3 matrix. Build `src`/`dst` with `cv.matFromArray(4, 1, cv.CV_32FC2, [x0,y0, …])`. Corner order must match: TL, TR, BR, BL. *Project rule.* | [geometric transformations](https://docs.opencv.org/4.13.0/dd/d52/tutorial_js_geometric_transformations.html) |
| Warp | `cv.warpPerspective(src, dst, M, dsize, flags = cv.INTER_LINEAR, borderMode = cv.BORDER_CONSTANT, borderValue = new cv.Scalar())` | `M` is 3×3 `CV_64FC1`. Output size `dsize` = the board's width × height, estimated from the longest opposite edges. *Project rule.* For downscaling elsewhere, use `cv.resize` with `cv.INTER_AREA` (official advice for shrinking). | same |
| Binarize | `cv.adaptiveThreshold(src, dst, maxValue, adaptiveMethod, thresholdType, blockSize, C)` | `src` must be 8-bit single-channel. `adaptiveMethod` is `cv.ADAPTIVE_THRESH_MEAN_C` or `_GAUSSIAN_C`. `thresholdType` is `THRESH_BINARY` or `_INV`. `blockSize` is odd (3, 5, 7…). `C` is subtracted from the local mean. Chosen over global `cv.threshold` because "image has different lighting conditions in different areas". | [thresholding](https://docs.opencv.org/4.13.0/d7/dd0/tutorial_js_thresholding.html) |
| Show | `cv.imshow(canvasOrId, mat)` | **Main thread only.** In BoardSnap the worker returns `ImageData` and the page draws it with `ctx.putImageData`. *Project rule.* | [usage](https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html) |

Related functions that appear on the same official pages and that the scope uses:
- `cv.medianBlur` and `cv.bilateralFilter` (edge-preserving denoise; the docs recommend `d = 5` for real-time use).
- `cv.threshold` with `cv.THRESH_OTSU` (single-channel input only).
- `cv.inRange` for colour masks.
- `cv.minAreaRect` and `cv.boundingRect`.

## 4. Memory: delete every Mat

**Official** (usage page note): "You have to call delete method of cv.Mat to free memory allocated in Emscripten's heap."
**Official** (Emscripten Embind): "Both C++ objects constructed from the JavaScript side as well as those returned from C++ methods must be explicitly deleted", and "The `try` … `finally` JavaScript construct can be used to guarantee" it.
This covers `cv.Mat`, `cv.MatVector`, each `contours.get(i)` result, and the Mats made by `matFromArray`/`getPerspectiveTransform`.
The full pattern (`track()`/`release()`, `matsAlive`) is in [02](02-webassembly-and-workers.md#3-why-every-cvmat-must-be-deleted).

## 5. Sketch: one board-detection pass (for the opencv-expert; not final code)

```js
function detectBoard(imageData, s /* scope with track()/release() */) {
  const src = s.track(cv.matFromImageData(imageData));
  const gray = s.track(new cv.Mat()), blur = s.track(new cv.Mat()), edges = s.track(new cv.Mat());
  cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
  cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0, 0, cv.BORDER_DEFAULT);
  cv.Canny(blur, edges, 50, 150);
  const contours = s.track(new cv.MatVector()), hier = s.track(new cv.Mat());
  cv.findContours(edges, contours, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
  let best = null, bestArea = 0;
  for (let i = 0; i < contours.size(); i++) {
    const c = s.track(contours.get(i)), approx = s.track(new cv.Mat());
    cv.approxPolyDP(c, approx, 0.02 * cv.arcLength(c, true), true);
    const a = cv.contourArea(approx);
    if (approx.rows === 4 && cv.isContourConvex(approx) && a > bestArea) { bestArea = a; best = Array.from(approx.data32S); }
  }
  return best; // 8 numbers, or null → Hough fallback / full-frame default
}
```

## Open
- **Build: decided by the owner (Dec 11, 2026): self-host the official OpenCV 4.13.0 `opencv.js`** (from `https://docs.opencv.org/4.13.0/opencv.js` or the `opencv-4.13.0-docs.zip` on the GitHub release page). The size and thenable measurements above came from an older npm build (4.10), so they must be repeated on the 4.13.0 file. The wasm-expert must also check that every function above exists in the chosen file (`typeof cv.adaptiveThreshold === 'function'` and so on), because "available functions are build-dependent". Note: in this cloud session, docs.opencv.org can only be read through the Firecrawl scraper, while npm is reachable directly.
- Pick the Canny thresholds, approxPolyDP epsilon and adaptiveThreshold `blockSize`/`C` on the test set, not by guessing (scope §8).
