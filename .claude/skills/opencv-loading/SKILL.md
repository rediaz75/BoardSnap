---
name: opencv-loading
description: "Self-host the official OpenCV.js 4.13.0 and load it in the CV Web Worker; detect readiness by callback; verify the functions the pipeline needs exist."
when_to_use: "Vendoring or updating opencv.js; writing the worker start-up; debugging a never-ready OpenCV; checking headers or caching for opencv.js."
user-invocable: false
---
# opencv-loading

**Owner:** wasm-expert · **Also used by:** opencv-expert, netlify-deploy, pwa-offline-expert

Sources: https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html · `docs/01-opencv-js.md` · `docs/04-netlify-deploy.md`

## Get it (owner decision D11)
- File: `https://docs.opencv.org/4.13.0/opencv.js` or `opencv-4.13.0-docs.zip` from the GitHub release.
- Save as `js/vendor/opencv-4.13.0/opencv.js`; record size, SHA-256, licence (Apache-2.0) in `js/vendor/README.md`.
- Measure: raw + gzip size; is the Wasm embedded (base64) or a separate `.wasm`? does it define `Module["then"]`? (4.10 npm build: 10.4 MB raw, 3.4 MB gzip, embedded, thenable.)

## Load (worker only)
```js
self.Module = { onRuntimeInitialized: onReady };
importScripts('vendor/opencv-4.13.0/opencv.js');   // throws NETWORK_ERROR if missing
if (self.cv && self.cv.Mat) onReady(); else if (self.cv) self.cv.onRuntimeInitialized = onReady;
function onReady(){ if(onReady.done) return; onReady.done=true;
  const need=['matFromImageData','cvtColor','GaussianBlur','Canny','findContours','approxPolyDP','getPerspectiveTransform','warpPerspective','adaptiveThreshold','HoughLinesP'];
  const missing=need.filter(f=>typeof cv[f]!=='function');
  postMessage(missing.length?{type:'error',message:'opencv.js missing: '+missing}:{type:'ready',ms:performance.now()}); }
```
Never `await cv` (see opencv-thenable-trap). The page enables controls only on `{type:'ready'}`; show load time.
