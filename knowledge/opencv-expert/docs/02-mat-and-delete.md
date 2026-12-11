# cv.Mat, data views and delete()

**Sources (read 2026-12-11):**
- https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html
- https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
- https://emscripten.org/docs/porting/connecting_cpp_and_javascript/embind.html#memory-management

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- "You have to call delete method of cv.Mat to free memory allocated in Emscripten's heap." (usage tutorial)
- Embind: objects "constructed from the JavaScript side as well as those returned from C++ methods must be explicitly deleted"; `try … finally` guarantees it. The JS garbage collector does not free them.
- `cv.Mat` has typed views on its pixels: `data` (Uint8Array), `data8S`, `data16U`, `data16S`, `data32S`, `data32F`, `data64F`; `rows`, `cols`, `type()`, `channels()`; `clone()`, `copyTo()`, `roi(rect)`.
- `cv.MatVector` (from `findContours`) also needs `delete()`, and so does every `contours.get(i)` result.
- `cv.matFromArray(rows, cols, type, array)` and `cv.matFromImageData(imageData)` build Mats from JS data. Constructors: `new cv.Mat()`, `(size, type)`, `(rows, cols, type)`, `(rows, cols, type, new cv.Scalar())`; `cv.Mat.zeros/ones/eye`.
- "Don't forget to delete cv.Mat, cv.MatVector and cnt (the Mat you get from MatVector)" (basic ops page).
- "src.type() is very important while debugging because a large number of errors in OpenCV.js code are caused by invalid data type."
- "Data manipulation is only valid for continuous Mat. You should use isContinuous() to check first." `ucharPtr(i, j)` gives one pixel; `ucharAt` is read-only, single channel.

## Measured (`opencv-expert/examples/scope-finally.mjs`, `wasm-expert/examples/thenable-trap.mjs`)
- A `.data` view taken **before** a large allocation reads **0 bytes** afterwards (heap growth detached it); a fresh `mat.data` is fine.
- When OpenCV throws, it throws a **number** (a pointer). `cv.exceptionFromPtr(e).msg` gives the real text, e.g. `(-215:Assertion failed) ksize.width > 0 && ksize.width % 2 == 1 …`.
- Without a scope, an exception leaves the Mats undeleted (2 leaked in the example); with `track()`/`release()` in `finally`, `matsAlive` is 0.
- The 4.13.0 file tries to add `Symbol.dispose` to `cv.Mat`, but only if `cv.Mat` exists when the script is evaluated; in our load it reported **false**, so don't rely on `using`.

## Project rule
Every Mat through `scope.track()`; `release()` in `finally`; copy results out (`new Uint8ClampedArray(mat.data)`, `Array.from(approx.data32S)`) **before** release; `matsAlive` in every reply.
