---
name: perspective-warp
description: Corner ordering and perspective flattening with getPerspectiveTransform/warpPerspective.
---
# Perspective warp
- Order corners TL, TR, BR, BL (`orderCorners`: sort by angle around the centroid, start at min x+y).
- Output size: width = max(top, bottom edge), height = max(left, right edge), capped at `maxSide` (3000 px).
- `cv.getPerspectiveTransform(src4, dst4)` (both `CV_32FC2`, 4x1) → 3x3 homography;
  `cv.warpPerspective(src, dst, M, size, cv.INTER_LINEAR, cv.BORDER_REPLICATE)`.
- Corners are stored normalized (0..1) so the same corners work for the 1280 px preview and the full-resolution export.
- Code: `js/cv/warp.js`. Detection: `js/cv/detect-board.js` (contours first, Hough fallback, whole image last).
