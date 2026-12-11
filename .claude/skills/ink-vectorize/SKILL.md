---
name: ink-vectorize
description: "Trace marker ink to SVG paths: ink mask, findContours, approxPolyDP, path strings with fill colour per marker."
when_to_use: "Writing js/cv/vectorize.js or the SVG export."
user-invocable: false
---
# ink-vectorize

**Owner:** opencv-expert · **Also used by:** export-expert

Sources: OpenCV.js contours tutorials; SVG path syntax (MDN `d` attribute).

1. Ink mask from the cleaned image: `THRESH_BINARY_INV` (+ Otsu) so ink is white; optional per-colour masks via HSV `inRange`.
2. `findContours(mask, contours, hier, RETR_CCOMP, CHAIN_APPROX_SIMPLE)`: outer shapes + holes (letters like o, a, e).
3. Drop contours with area under a few px²; `approxPolyDP(c, a, 0.8–1.5, true)` to simplify.
4. Path: `M x0 y0 L x1 y1 … Z` per contour; holes go into the same `<path>` with `fill-rule="evenodd"`.
5. Return `{width, height, paths:[{d, color}]}` (plain data, Mats released). export-expert wraps it in `<svg viewBox="0 0 W H">` with a white rect.
Check: file opens in a browser and Inkscape; size reasonable (report path count).
