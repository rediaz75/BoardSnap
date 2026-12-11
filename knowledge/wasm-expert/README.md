# wasm-expert: knowledge notes
Workers, memory, timings, offline.

## Notes
Measured (headless Chromium, 2000×1500 photo): OpenCV runtime ready ≈ 0.6 s; detect ≈ 45 ms; warp + clean-up at full resolution ≈ 300 ms; OCR ≈ 330 ms per board after the model is loaded.

## Sources
- [WebAssembly concepts (MDN)](https://developer.mozilla.org/en-US/docs/WebAssembly/Concepts)
- [Transferable objects (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects)
- [Emscripten Module object / onRuntimeInitialized](https://emscripten.org/docs/api_reference/module.html)
- [Service Worker API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)

## Runnable example
```bash
node tests/smoke.mjs   # checks matsAlive 0, slider burst, offline reload
```
