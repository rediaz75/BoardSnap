# 02 · WebAssembly, Mat memory, and Web Workers

## 1. What WebAssembly is, and why it makes OpenCV.js fast

**Official** ([webassembly.org](https://webassembly.org/)):
- "WebAssembly (abbreviated *Wasm*) is a binary instruction format for a stack-based virtual machine … a portable compilation target for programming languages."
- It is "encoded in a size- and load-time-efficient binary format" and "aims to execute at native speed by taking advantage of common hardware capabilities".
- It is "a memory-safe, sandboxed execution environment". On the web it "will enforce the same-origin and permissions security policies of the browser".

**Official** ([MDN, WebAssembly concepts](https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts)):
- Wasm runs "with near-native performance" and gives "languages with low-level memory models such as C++" a compilation target.
- It is designed to run **alongside** JavaScript: the JS API wraps exported Wasm functions so JavaScript can call them normally (the masterclass calls this "JavaScript + Wasm, not JavaScript vs. Wasm").
- **Emscripten** is "a full toolchain". It compiles C/C++ through clang+LLVM to a Wasm binary, plus "JavaScript glue code", because "WebAssembly cannot currently directly access the DOM; it can only call JavaScript". OpenCV.js is exactly this: OpenCV C++ → Emscripten → Wasm + JS bindings.
- The four key objects:
  - **Module**: compiled code, stateless, can be shared with workers via `postMessage`.
  - **Memory**: "a growable buffer that contains the linear array of bytes".
  - **Table**.
  - **Instance**: a Module plus its state.

**Why it matters for BoardSnap:**
- Canny, findContours and warpPerspective are tight loops over millions of pixels. They run as compiled OpenCV C++ code, not as JavaScript loops.
- **Measure the pipeline, not the slogan** (masterclass). Start-up (download plus compile) and copying pixels in and out also cost time. BoardSnap shows a time for each stage (detect, warp, clean-up, OCR, export) rather than claiming "Wasm is fast".

**Official** ([MDN, Loading and running](https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Loading_and_running)):
- `WebAssembly.instantiateStreaming()` "perform[s] their actions directly on the raw stream of bytes coming from the network" and is the most efficient way to load.
- It needs `.wasm` served as `application/wasm`. See [04](04-netlify-deploy.md).

## 2. Wasm memory: why views go stale

**Official** ([MDN, WebAssembly.Memory](https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory)):
- `Memory` is "a resizable `ArrayBuffer`". `Memory.prototype.grow()` "increases the size of the memory instance by a specified number of WebAssembly pages (each one is 64KiB in size). **Detaches the previous `buffer`.**"

**Consequence for OpenCV.js (project rule, scope):**
- `mat.data`, `mat.data32S` and similar are typed-array **views into the Wasm heap**.
- If a later `new cv.Mat(...)` makes the heap grow, every view taken earlier is **detached**: it is empty, or reads the wrong bytes.
- So **allocate all the Mats first, then take the `.data` views**, use them right away, and never keep them across calls.
- Write pixels through a `Uint8ClampedArray` view, so values above 255 clamp instead of wrapping around.

## 3. Why every `cv.Mat` must be deleted

**Official:**
- OpenCV usage page: "You have to call delete method of cv.Mat to free memory allocated in Emscripten's heap."
- Emscripten Embind: objects "constructed from the JavaScript side as well as those returned from C++ methods must be explicitly deleted". The JavaScript garbage collector does not free them. `FinalizationRegistry` cleanup is "not guaranteed to be called", so it is no substitute.

**What happens if you forget:** the Wasm heap grows with every frame or slider move. Memory climbs, the tab gets slow, and on a phone the tab can be killed.

**Project rule (scope §7.3):** every Mat goes through a scope tracker:
```js
// sketch, not final code
let matsAlive = 0;
function scope() {
  const list = [];
  return {
    track(m) { list.push(m); matsAlive++; return m; },
    release() { while (list.length) { const m = list.pop(); if (!m.isDeleted()) m.delete(); matsAlive--; } }
  };
}
// usage
const s = scope();
try { /* … all cv work, every Mat via s.track(...) … */ }
finally { s.release(); }          // runs even if cv throws
postMessage({ ..., matsAlive });  // must be 0, shown in the UI
```
This includes `MatVector`s, every `contours.get(i)`, and the Mats returned by `getPerspectiveTransform` and `matFromArray`.

## 4. Running the heavy work in a Web Worker

**Official** ([MDN, Using Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)):
- A worker runs script on a background thread. "You can't directly manipulate the DOM from inside a worker". IndexedDB **is** available in workers.
- Messages go both ways with `postMessage()` and `onmessage`. "The data is copied rather than shared" (structured clone).
- **Transferable objects** "are transferred from one context to another with a zero-copy operation". After an `ArrayBuffer` is transferred, "the original `ArrayBuffer` is cleared and no longer usable".
- `importScripts()` loads scripts **synchronously**, in order. If a script fails to load, `NETWORK_ERROR` is thrown and the code after it does not run.
- `worker.terminate()` stops a worker immediately. A runtime error in the worker fires `onerror` with an `ErrorEvent`.

**BoardSnap design (project rules, scope §7):**

| Rule | Why |
|---|---|
| opencv.js is loaded **only** in `js/cv-worker.js` via `importScripts` | Downloading and compiling ~10 MB (see 04) and the heavy pixel loops never block the page. The CSS animation and fps meter keep moving. |
| The worker posts `{type:'ready'}` (callback, not `await`; see [01](01-opencv-js.md#the-thenable-trap-and-how-it-fits-the-official-snippet)); controls stay disabled until then | Readiness is explicit, which avoids the thenable trap |
| Page → worker: `postMessage({id, op, imageData}, [imageData.data.buffer])` | Transfer gives a zero-copy hand-off of a 12 MP photo instead of a ~48 MB copy |
| Worker → page: the result's `ImageData` is transferred back the same way, plus `{timings, matsAlive}` | The page draws it with `putImageData`, and the UI shows the timings |
| **One request in flight**; slider input is **coalesced** (keep only the latest pending request) | Avoids a backlog of stale frames that freezes the UI |
| Preview runs on a downscaled image (long side ≤ 1600 px); full resolution is used only for export and OCR | Keeps interaction fast |
| `worker.onerror` plus a watchdog timeout: if no reply arrives within N seconds, `terminate()` and start a new worker | Recovers from a stuck worker (see [05](05-troubleshooting-devtools.md)) |

Message protocol sketch:
```
page → worker  {type:'detect'|'warp'|'clean'|'edit', id, imageData, params}   (buffer transferred)
worker → page  {type:'ready'} | {type:'result', id, imageData?, corners?, timings, matsAlive} | {type:'error', id, message}
```

## Open
- Measure the real start-up time (download, compile, `ready`) on a phone, and show it with the other timings.
- Decide the watchdog timeout from measured worst-case timings on the test set.
