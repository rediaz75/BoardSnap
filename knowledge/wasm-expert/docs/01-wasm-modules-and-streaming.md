# WebAssembly modules and streaming instantiation

**Sources (read 2026-12-11):**
- https://webassembly.org/
- https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts
- https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Loading_and_running
- https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- webassembly.org: Wasm is "a binary instruction format for a stack-based virtual machine … a portable compilation target"; "encoded in a size- and load-time-efficient binary format"; aims "to execute at native speed"; "a memory-safe, sandboxed execution environment" that enforces the browser's same-origin and permission policies.
- MDN concepts: four key objects. **Module** (compiled, stateless code; can be shared with workers via `postMessage`), **Memory** ("a growable buffer that contains the linear array of bytes"), **Table**, **Instance** (a Module plus its state).
- Emscripten compiles C/C++ to a `.wasm` plus "JavaScript glue code", because Wasm "cannot currently directly access the DOM; it can only call JavaScript". OpenCV.js and Tesseract.js core are both built this way.
- MDN loading: `WebAssembly.instantiateStreaming(fetch(url), imports)` compiles "directly on the raw stream of bytes coming from the network"; it is the most efficient way to load.

## Measured
- **opencv.js 4.13.0** embeds its Wasm as base64 in the .js file (no `.wasm` to stream); 10.96 MB raw, 3.53 MB gzip.
- **tesseract.js-core 7.0.0** ships separate `.wasm` files *and* `.wasm.js` builds for 6 variants: plain, `simd`, `relaxedsimd`, each with and without `-lstm` (`ls knowledge/.cache/tesseract-core-7.0.0`). Tesseract.js picks the variant the device supports when `corePath` is a folder.

## Project rule
Measure start-up (download + compile + ready) and show it; don't claim "Wasm is fast" without timings.
