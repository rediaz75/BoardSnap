# Web Workers, importScripts and transferable buffers

**Sources (read 2026-12-11):**
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Workers run script on a background thread; "You can't directly manipulate the DOM from inside a worker". IndexedDB is available in workers.
- `postMessage()` / `onmessage` both ways; "The data is copied rather than shared" (structured clone).
- **Transferable objects** "are transferred from one context to another with a zero-copy operation"; after transfer "the original ArrayBuffer is cleared and no longer usable".
- `importScripts()` loads synchronously in order; a failed load throws `NETWORK_ERROR` and later code does not run.
- `worker.terminate()` stops a worker immediately; runtime errors fire `onerror` with an `ErrorEvent`.

## Measured (`examples/cv-worker-demo/`, headless Chromium)
- opencv.js 4.13.0 loads in a dedicated worker with `self.Module = { onRuntimeInitialized }` + `importScripts`; `{type:'ready'}` arrived in ~500 ms.
- After `postMessage(..., [imageData.data.buffer])` the page's buffer length is **0** (transferred, not copied).
- 5 rapid requests with one-in-flight + "keep only the latest": only requests **1** and **5** ran; `matsAlive` was 0 after each.

## Measured: the thenable trap (`examples/thenable-trap.mjs`)
`await cv` on the real 4.13.0 Module never returns **and freezes the thread**: its `then` calls back synchronously with the Module, which is thenable again, so the microtask queue never empties (timers never fire). In a worker the watchdog must `terminate()` it; on the page it would freeze the UI. Readiness by callback only.
