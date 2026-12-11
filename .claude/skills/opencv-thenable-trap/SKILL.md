---
name: opencv-thenable-trap
description: The Emscripten thenable trap: never await or resolve a Promise with the OpenCV Module.
---
# OpenCV thenable trap
The OpenCV.js Module object has a `then` method. `await cv`, `resolve(cv)` or `return cv` inside `.then()` makes the
Promise machinery call `cv.then` again and again: the page hangs with no error (cost a full debugging cycle in Coin Counter).
Do this instead (js/cv-worker.js):
```js
importScripts('vendor/opencv.js');
if (self.cv && self.cv.Mat) onReady(); else self.cv.onRuntimeInitialized = onReady;
```
`onReady` posts `{type:'ready'}`. Never wrap `cv` itself in a Promise; resolve with `true` or nothing.
