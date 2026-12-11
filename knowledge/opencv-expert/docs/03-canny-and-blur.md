# Smoothing and Canny edge detection

**Sources (read 2026-12-11):**
- https://docs.opencv.org/4.13.0/dd/d6a/tutorial_js_filtering.html
- https://docs.opencv.org/4.13.0/d7/de1/tutorial_js_canny.html
- https://docs.opencv.org/4.13.0/db/d64/tutorial_js_colorspaces.html

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- `cv.cvtColor(src, dst, code, dstCn = 0)`; canvas data is RGBA → `cv.COLOR_RGBA2GRAY`; `cv.COLOR_RGB2HSV` for colour masks; "more than 150" codes exist.
- `cv.GaussianBlur(src, dst, ksize, sigmaX, sigmaY = 0, borderType = cv.BORDER_DEFAULT)`; `ksize` is a `cv.Size` with positive **odd** width and height; the docs recommend giving `ksize`, `sigmaX` and `sigmaY`.
- `cv.medianBlur(src, dst, ksize)` (good for salt-and-pepper specks); `cv.bilateralFilter(src, dst, d, sigmaColor, sigmaSpace)` preserves edges, `d = 5` suggested for real-time.
- `cv.Canny(image, edges, threshold1, threshold2, apertureSize = 3, L2gradient = false)`: 8-bit input. Canny first does noise reduction with a 5×5 Gaussian, then finds gradients, non-maximum suppression, and **hysteresis**: gradient > `threshold2` is a sure edge, < `threshold1` is dropped, in between is kept only if connected to a sure edge.

## Measured (`examples/detect-and-warp.mjs`, synthetic 1200×900)
Gray + 5×5 blur + Canny(50,150) + contours + approxPolyDP: **~50 ms** in Node; the board's corners were found exactly (0.0 px error) on the clean synthetic image. Real photos need tuning on the test set (scope §8).

## Project rule
Run detection on a preview (long side ≤ 1000–1600 px) and scale corners back up. Thresholds are chosen on the labelled test set, not guessed.
