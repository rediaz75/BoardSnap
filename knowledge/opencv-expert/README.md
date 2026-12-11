# opencv-expert: knowledge notes
Board detection, warp, clean-up, editor, vectorize.

## Notes
Parameters and why: detection runs at 800 px; Canny 30/90 + 2× dilate closes gaps; candidates need hull area ≥ 15 % and ≤ 97 % of the photo and fill ≥ 0.8; quads touching a photo corner are penalised (wall leaking into the bright region); the frame's inner edge is preferred. Clean-up background kernel = 1/40 of the short side on a 480 px copy, then Gaussian blur; adaptive block = 1/20 of the short side, C = 10; gate gray < 205.

## Sources
- [OpenCV.js tutorials](https://docs.opencv.org/4.10.0/d5/d10/tutorial_js_root.html)
- [Contours: approxPolyDP / convexHull](https://docs.opencv.org/4.10.0/dc/dcf/tutorial_js_contour_features.html)
- [Hough line transform](https://docs.opencv.org/4.10.0/d3/de6/tutorial_js_houghlines.html)
- [Geometric transforms (warpPerspective)](https://docs.opencv.org/4.10.0/dd/d52/tutorial_js_geometric_transformations.html)
- [Adaptive threshold](https://docs.opencv.org/4.10.0/d7/dd0/tutorial_js_thresholding.html)
- [Morphological operations (dilate/close) for background estimation](https://docs.opencv.org/4.10.0/d4/d76/tutorial_js_morphological_ops.html)

## Runnable example
```bash
node js/cv/../../tests/serve.mjs 8080  # then open the app; detection results show in step 2
```
