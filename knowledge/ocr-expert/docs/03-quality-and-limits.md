# What the official docs say about quality and limits

**Sources (read 2026-12-11):**
- https://github.com/naptha/tesseract.js/blob/master/docs/faq.md
- https://github.com/naptha/tesseract.js/blob/master/docs/performance.md
- https://github.com/naptha/tesseract.js/blob/master/docs/image-format.md

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Tesseract is built for printed text; **handwriting is not supported** well (FAQ).
- Reuse one worker; creating a worker per image is the main slowdown (performance). A `scheduler` can run several workers.
- Supported inputs: bmp, jpg, png, pbm, webp; File/Blob, `<img>`, `<canvas>` (image-format).
- Quality improves with clean input: high contrast, dark text on white, enough pixel height per letter (upscale small text).

## Project rule
OCR runs on the flattened, background-divided image; we compare raw vs cleaned word accuracy on the test set (that is the key result, scope §8) and say plainly in the UI and paper that messy handwriting will fail.
