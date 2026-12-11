---
name: board-detection
description: "Find the whiteboard quad: gray, blur, Canny, contours, approxPolyDP, largest convex 4-point contour; Hough-lines fallback; corner ordering TL, TR, BR, BL."
when_to_use: "Writing js/cv/detect.js; tuning detection; evaluating corner error."
user-invocable: false
---
# board-detection

**Owner:** opencv-expert · **Also used by:** eval-analyst

Sources: OpenCV.js 4.13.0 tutorials (colorspaces, filtering, Canny, contours, contour features, Hough); `docs/01-opencv-js.md` §3, §5.

## Pipeline (on a preview image, long side ≤ 1000–1600 px; scale corners back up)
1. `cvtColor(src, gray, COLOR_RGBA2GRAY)` → `GaussianBlur(gray, blur, Size(5,5), 0, 0)`
2. `Canny(blur, edges, t1, t2)` (start 50/150; tune on the test set) → optional `dilate` to close gaps
3. `findContours(edges, contours, hier, RETR_EXTERNAL, CHAIN_APPROX_SIMPLE)`
4. For each contour: `approxPolyDP(c, approx, 0.02*arcLength(c,true), true)`; keep `rows===4 && isContourConvex && area > 20% of image`; take the largest.
5. **Fallback:** `HoughLinesP` on edges → two near-horizontal + two near-vertical extreme lines → intersect. Else default to an inset full frame and let the user drag.
6. **Order corners:** TL = min(x+y), BR = max(x+y), TR = min(y−x), BL = max(y−x).
Return 8 numbers + which method won (`contour` / `hough` / `default`) for the UI and the eval.
Every Mat via mat-cleanup. Parameters are chosen on the test set, not guessed (scope §8).
