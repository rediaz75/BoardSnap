# samples/ — SYNTHETIC whiteboard photos

**Both images here are SYNTHETIC.** They are drawn by a script (Python + Pillow + numpy), not photographed. They are not real whiteboards and show no people. They exist so "Try a sample" works before the owner supplies real photos (decision D7). Real photos from the owner will replace or extend them, and any accuracy number measured on these images must say "synthetic".

| File | Size | Bytes | Corners (TL, TR, BR, BL), px | Alt text |
|---|---|---|---|---|
| `synthetic-board-01.jpg` | 1600 x 1200 | 164227 | (227.8,189.8) (1365.0,135.4) (1418.4,978.7) (172.9,906.6) | "Synthetic (computer-drawn) photo of a whiteboard seen at an angle from the left, with lecture notes on sorting in blue, black and red marker and a small green array diagram, soft glare and a shadow gradient." |
| `synthetic-board-02.jpg` | 1600 x 1200 | 158889 | (148.0,148.9) (1471.5,240.1) (1417.1,1025.4) (193.0,938.7) | "Synthetic (computer-drawn) photo of a whiteboard seen from the right and slightly above, with a project plan in blue and red marker and a green three-box flow diagram, soft glare and a shadow gradient." |

True board corners (the writable white area, inside the aluminium frame) are in `synthetic-labels.json` (order TL, TR, BR, BL; image pixel coordinates), together with the drawn text. These are exact by construction, not hand-clicked.

## Text drawn
- 01: "Lecture 7 - Sorting" (blue); "1. Bubble sort: O(n^2)", "2. Merge sort: O(n log n)", "3. Quick sort: pivot + split" (black); "Exam review Monday" (red); diagram boxes "5 2 9 1" with a red arrow to "sorted" (green).
- 02: "Project plan" (black); "Week 1: collect photos", "Week 2: build detector" (blue); "Week 3: test + write up" (red); flow diagram "Photo" -> "Flatten" -> "Text" (green boxes, red arrows).

## How they were made
```
python3 testset/tools/make-synthetic.py --fonts /usr/share/fonts --out samples
```
- Seed: 2840 (numpy `default_rng`; per-image noise seeds 2841 and 2842). Re-running gave identical files (md5 checked, same Pillow 13.0.0 / numpy 2.5.3).
- Steps: draw a flat board, add an aluminium frame, warp it with a perspective transform onto a dark wall gradient, then add a shadow gradient, a soft glare spot, sensor noise and a light blur. JPEG quality 88 (limits: long side <= 1600 px, <= 400 KB).
- Not modelled: hand-written strokes (the fonts are clean type), motion blur, real marker smear. Detection and OCR on these will be easier than on real photos.

## Fonts and licences (installed on the build machine, not shipped in the repo)
- DejaVu Sans Bold (image 01): Bitstream Vera licence with public-domain DejaVu changes (`/usr/share/doc/fonts-dejavu-core/copyright`).
- FreeSans Bold Oblique (image 02): GPL-3+ with the Special Font Exception, so documents made with it are not GPL-bound (`/usr/share/doc/fonts-freefont-ttf/copyright`).
- Inter is installed but not used.
The generated images are the author's own synthetic output.
