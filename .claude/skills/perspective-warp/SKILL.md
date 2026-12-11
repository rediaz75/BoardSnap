---
name: perspective-warp
description: "Flatten the board with getPerspectiveTransform and warpPerspective; output size from edge lengths; corner order TL, TR, BR, BL; draggable corner handles feed it."
when_to_use: "Writing js/cv/warp.js or the corner-handle UI; fixing skewed or mirrored output."
user-invocable: false
---
# perspective-warp

**Owner:** opencv-expert · **Also used by:** ui-designer-apple-liquid-glass

Source: https://docs.opencv.org/4.13.0/dd/d52/tutorial_js_geometric_transformations.html; `docs/01-opencv-js.md` §3.

```js
const [tl,tr,br,bl] = corners;                       // full-resolution pixels
const W = Math.round(Math.max(dist(tl,tr), dist(bl,br)));
const H = Math.round(Math.max(dist(tl,bl), dist(tr,br)));
const srcPts = s.track(cv.matFromArray(4,1,cv.CV_32FC2,[...tl,...tr,...br,...bl]));
const dstPts = s.track(cv.matFromArray(4,1,cv.CV_32FC2,[0,0, W-1,0, W-1,H-1, 0,H-1]));
const M = s.track(cv.getPerspectiveTransform(srcPts, dstPts));
cv.warpPerspective(src, out, M, new cv.Size(W,H), cv.INTER_LINEAR, cv.BORDER_REPLICATE);
```
## Rules
- Same order in src and dst, or the image mirrors/twists. "3 of them should not be collinear".
- Warp from the **full-resolution** image for export and OCR; the preview may use the small one.
- Cap W×H (e.g. 4000 px long side) to protect phone memory.
- Corner handles (Sable): drag with pointer events, move with arrow keys; display↔image coordinates scale both ways; re-warp on release (coalesced while dragging).
