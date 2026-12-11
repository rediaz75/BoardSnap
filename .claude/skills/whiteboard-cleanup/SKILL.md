---
name: whiteboard-cleanup
description: "Make a board photo look scanned: background division for shadow and glare, auto-levels, adaptiveThreshold black-and-white mode, colour-preserving mode with HSV marker masks, light denoise."
when_to_use: "Writing js/cv/clean.js or the editor filters; preparing images for OCR."
user-invocable: false
---
# whiteboard-cleanup

**Owner:** opencv-expert · **Also used by:** ocr-expert

Sources: OpenCV.js tutorials (filtering, thresholding, colorspaces, morphology); `docs/01-opencv-js.md` §3.

## Colour mode (default, keeps marker colours)
1. Background estimate: per channel, large `morphologyEx(MORPH_CLOSE)` or `medianBlur` (k ≈ 1/20 of the width, odd) → the board without ink.
2. **Divide**: `divide(channel, background, out, 255)` → flat white board, shadow and glare gone.
3. Auto-levels: stretch so the 2nd–98th percentile maps to 0–255.
4. Optional saturation boost of ink via HSV masks (`inRange` for red, blue, green, black).

## B/W scan mode
Gray → (divide as above) → `adaptiveThreshold(gray, bw, 255, ADAPTIVE_THRESH_GAUSSIAN_C, THRESH_BINARY, blockSize odd ~ 25–41, C ~ 10–15)` → small `medianBlur(3)` for specks.

## Editor sliders
Brightness/contrast, threshold C, denoise strength: each re-runs only the last stage on the warped image (coalesced, one in flight).
Each technique must do real, visible work (rubric 50 pts): keep before/after thumbnails for How-it-works.
