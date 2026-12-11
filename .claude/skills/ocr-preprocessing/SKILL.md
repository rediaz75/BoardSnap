---
name: ocr-preprocessing
description: What to feed Tesseract: flattened, background-divided, levelled grayscale with a white background.
---
# OCR preprocessing
- Tesseract binarizes internally (Otsu), which fails under uneven light: glare and shadows become blobs or holes.
- BoardSnap's OCR input (`cleaned.ocrRGBA` in `cleanup.js`): background division → auto-levels → ink mask (adaptive threshold
  AND gray < 205) → ink pixels keep their levelled gray (anti-aliased), everything else is pure white. Colour is dropped.
- Flatten first: Tesseract's line finder expects horizontal lines.
- Measured on 25 synthetic boards: word accuracy 80.2 % raw → 94.1 % cleaned (eval/results.json).
- Known failures: diagrams read as junk; slanted lines split (see How-it-works failure cases).
