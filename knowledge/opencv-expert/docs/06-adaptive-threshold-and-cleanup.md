# Adaptive threshold and whiteboard clean-up

**Sources (read 2026-12-11):**
- https://docs.opencv.org/4.13.0/d7/dd0/tutorial_js_thresholding.html
- https://docs.opencv.org/4.13.0/d4/d76/tutorial_js_morphological_ops.html

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- `cv.threshold(src, dst, thresh, maxval, type)`; with `cv.THRESH_OTSU` the threshold is chosen automatically (single-channel 8-bit).
- `cv.adaptiveThreshold(src, dst, maxValue, adaptiveMethod, thresholdType, blockSize, C)`: 8-bit single channel; `ADAPTIVE_THRESH_MEAN_C` or `_GAUSSIAN_C`; `blockSize` odd; `C` is subtracted from the local mean. A threshold per neighbourhood copes with uneven light, where one global threshold fails.
- Morphology ([morphological ops](https://docs.opencv.org/4.13.0/d4/d76/tutorial_js_morphological_ops.html)): `cv.getStructuringElement(shape, ksize, anchor)`; `cv.morphologyEx(src, dst, op, kernel, anchor, iterations, borderType, borderValue)`; `cv.erode`, `cv.dilate`. "Closing is reverse of Opening, Dilation followed by Erosion. It is useful in closing small holes inside the foreground objects, or small black points on the object." The page notes morphology is "normally performed on binary images", but the functions accept grayscale (depth CV_8U etc.).
- **Our reasoning (project rule, not on the page):** on a grayscale board the white board is the "object" and thin marker strokes are "small black points", so a close with a kernel wider than a stroke (31×31) gives the empty board = the background estimate.
- **Measured:** `cv.divide` exists in 4.13.0 and `cv.divide(gray, background, out, 255)` flattened the lighting in `examples/cleanup-shadow.mjs` (its official page was not read in this pass: Open).

## Measured (`examples/cleanup-shadow.mjs`, synthetic board with shadow + glare)
| Method | Blank board marked as ink |
|---|---|
| Otsu global threshold on the raw photo | **50.0 %** (the whole shadowed half goes black) |
| close(31×31) background → divide ×255 → adaptiveThreshold(Gaussian, 31, 12) | **0.00 %** |
Brightness spread on the blank board: std 36.8 raw → 0.4 after division.

## Project rule
Colour mode = background division per channel + auto-levels (keeps marker colours); B/W mode = division + adaptiveThreshold. Both are visible techniques for the rubric (before/after thumbnails on How-it-works).
