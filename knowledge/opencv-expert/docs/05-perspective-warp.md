# Perspective warp (flattening the board)

**Sources (read 2026-12-11):**
- https://docs.opencv.org/4.13.0/dd/d52/tutorial_js_geometric_transformations.html

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- `cv.getPerspectiveTransform(src, dst)`: 4 point pairs, "3 of them should not be collinear"; returns a 3×3 matrix (CV_64FC1).
- `cv.warpPerspective(src, dst, M, dsize, flags = cv.INTER_LINEAR, borderMode = cv.BORDER_CONSTANT, borderValue = new cv.Scalar())`.
- Points are given as `cv.matFromArray(4, 1, cv.CV_32FC2, [x0, y0, …])`.
- `cv.resize(src, dst, dsize, fx, fy, interpolation)`: `INTER_AREA` for shrinking, `INTER_CUBIC`/`INTER_LINEAR` for enlarging.

## Worked pattern (measured in `examples/detect-and-warp.mjs`)
Output width = max(|TL–TR|, |BL–BR|), height = max(|TL–BL|, |TR–BR|); dst = (0,0), (W−1,0), (W−1,H−1), (0,H−1) in the **same order** as src. Warp of 1200×900 → 802×572: ~26 ms in Node.

## Project rule
Warp from the full-resolution image for OCR and export (preview may use the small one); cap the long side (~4000 px) for phone memory; `BORDER_REPLICATE` avoids black edges.
