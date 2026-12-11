---
name: pipeline-timing
description: "Measure and show per-stage timings (load, detect, warp, clean, OCR, export) with performance.now, an fps meter, and the same numbers in the evaluation."
when_to_use: "Adding a pipeline stage; showing timings in the UI; reporting speed in eval, paper or pitch."
user-invocable: false
---
# pipeline-timing

**Owner:** wasm-expert · **Also used by:** opencv-expert, ocr-expert, export-expert, eval-analyst, qa-tester, ux-designer-apple-hig

- Each stage: `const t0 = performance.now(); …; timings.detect = performance.now() - t0;` (ms, 1 decimal).
- Worker replies carry `timings`; the page adds `transfer` (post → reply) and `draw`.
- Also time: OpenCV load→ready, Tesseract worker create, first OCR (includes model fetch) vs later OCR.
- UI: a small timings row under the image ("detect 38 ms · warp 21 ms · clean 64 ms") + fps meter driven by `requestAnimationFrame` to prove the UI never freezes.
- Eval: median per stage over the test set on a laptop; one phone run; record device + browser.
- Never present a timing that was not measured; say which device.
