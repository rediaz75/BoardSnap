---
name: ocr-preprocessing
description: "What to feed Tesseract: the flattened, background-divided, levelled grayscale image with a white background and dark text, upscaled if text is small."
when_to_use: "Preparing images for OCR; comparing raw vs cleaned OCR accuracy; OCR returns garbage."
user-invocable: false
---
# ocr-preprocessing

**Owner:** ocr-expert · **Also used by:** opencv-expert, eval-analyst

Sources: Tesseract.js docs/faq.md, docs/image-format.md; `docs/06-tesseract-ocr.md` §4.

1. Start from the **warped** full-resolution board (not the raw photo).
2. Gray + background division (whiteboard-cleanup) → white background, dark ink. Light auto-levels.
3. Do **not** binarize by default; test grayscale vs B/W on the test set and keep the better one (record it).
4. Text height ~20–40 px works well: upscale ×1.5–2 with `INTER_CUBIC` if letters are small; cap the long side (~3000 px) for phone memory.
5. Give Tesseract a canvas or PNG Blob; set `user_defined_dpi:'300'`.
6. PSM: `SINGLE_BLOCK` ('6') for one text block; `SPARSE_TEXT` ('11') for scattered notes and diagrams; pick per test set result.
The eval compares **raw photo vs this preprocessing**: that is the key result (scope §8).
