---
name: opencv-thenable-trap
description: "The Emscripten thenable trap: never await, resolve or return the OpenCV (or any Emscripten) Module from a promise; detect readiness by callback."
when_to_use: "Writing any code that waits for OpenCV.js or another Emscripten Wasm module; reviewing a Loading forever bug."
user-invocable: false
---
# opencv-thenable-trap

**Owner:** wasm-expert · **Also used by:** opencv-expert, ocr-expert

Source: `docs/01-opencv-js.md` §2 (official snippet + measurement).

- The Emscripten `Module` defines `then` (measured on 4.10: `Module["then"]` present). It is a **thenable, not a Promise**.
- `await cv`, `resolve(cv)`, `return cv` inside `.then`, `Promise.resolve(cv)` all call `cv.then(...)`, which hands back the Module, which is again thenable → the code after it **never runs**, with no error.
- The official form `cv = (cv instanceof Promise) ? await cv : cv;` is safe only because it never awaits a non-Promise.
- **Rule:** readiness = `Module.onRuntimeInitialized` callback (or `cv.Mat` already present) → `postMessage({type:'ready'})`. If you must wrap it in a promise, resolve with `true`, never the Module.
- Review check: `grep -n "await cv\|resolve(cv)\|return cv" js/` must print nothing.
- Same caution for Tesseract.js? No: its `createWorker` returns a real Promise of a worker object; awaiting that is correct.
