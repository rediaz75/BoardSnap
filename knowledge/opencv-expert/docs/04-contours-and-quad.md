# Contours, approxPolyDP and the board quad

**Sources (read 2026-12-11):**
- https://docs.opencv.org/4.13.0/d5/daa/tutorial_js_contours_begin.html
- https://docs.opencv.org/4.13.0/dc/dcf/tutorial_js_contour_features.html
- https://docs.opencv.org/4.13.0/d3/de6/tutorial_js_houghlines.html

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- `cv.findContours(image, contours, hierarchy, mode, method, offset = new cv.Point(0, 0))`: `contours` is a `cv.MatVector`, `hierarchy` a `cv.Mat`. Input is binary 8-bit: "object to be found should be white and background should be black".
- Modes: `RETR_EXTERNAL` (outer only: the board), `RETR_CCOMP`/`RETR_TREE` (with holes: letters). `CHAIN_APPROX_SIMPLE` keeps only end points of straight runs.
- `cv.approxPolyDP(curve, approxCurve, epsilon, closed)` (Douglas–Peucker); typical `epsilon = 0.02 * cv.arcLength(cnt, true)`.
- `cv.contourArea(contour, oriented = false)`, `cv.isContourConvex(contour)`, `cv.convexHull(...)`, `cv.boundingRect`, `cv.minAreaRect`.
- `cv.HoughLinesP(image, lines, rho, theta, threshold, minLineLength = 0, maxLineGap = 0)`: probabilistic Hough (Matas et al.), uses a random subset of points, so lower the threshold. Input: "8-bit, single-channel binary source image" (threshold or Canny first; the image may be modified). Output `lines` is CV_32SC4: each line is (x1,y1,x2,y2), read from `lines.data32S`. Hough "can detect the shape even if it is broken or distorted a little bit", which suits a board edge hidden by a hand or a marker tray.

## Worked pattern (see `examples/detect-and-warp.mjs`)
Keep contours where `approx.rows === 4`, convex, area > 20 % of the image; take the largest. Corner order: TL = min(x+y), BR = max(x+y), TR = min(y−x), BL = max(y−x).

## Project rule
Fallback chain: contour quad → Hough lines (two near-horizontal + two near-vertical extremes, intersected) → inset full frame and the user drags. Report which method won (for the eval).
