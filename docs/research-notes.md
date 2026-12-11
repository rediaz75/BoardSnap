# Research notes (cross-cutting)

## Problem and user
- Named user: **Jonathan** (owner's contact). Re-typing the board after a class takes him **about 20 minutes** (reported by the owner, 2026-12-11).
- Current workarounds: email the raw photo, re-type by hand, or use a cloud scanner app (Microsoft Lens, Google Lens, Adobe Scan) that uploads the photo.
- Who else: students who missed class, students with low vision (an unreadable photo is an accessibility barrier), tutors, meeting facilitators.

## Technique choices (why these over alternatives)
| Step | Chosen | Alternatives considered | Why |
|---|---|---|---|
| Find board | Canny + contours + approxPolyDP, Hough fallback | DNN document detector; manual only | No model download, explainable, runs in ~45 ms; manual handles still available |
| Flatten | Perspective transform | Affine / no correction | A board photographed at an angle is a projective distortion; affine cannot undo it |
| Shadows/glare | Divide by estimated background | Global threshold; CLAHE (not in this OpenCV.js build) | Division cancels slowly varying light while keeping stroke contrast |
| Ink mask | Adaptive threshold + global gate | Otsu (global) | Local threshold copes with leftover gradients; gate removes faint ghosting |
| Colours | HSV hue/saturation ranges | k-means colour clustering | Fixed marker colours; HSV is fast and explainable |
| OCR | Tesseract.js LSTM (local) | Cloud OCR APIs; TrOCR (ONNX) | No upload (privacy); TrOCR is much larger and line-level only (stretch) |

## Privacy
- All processing in the browser (OpenCV.js + Tesseract.js in Web Workers); no server, no analytics, no CDNs at runtime.
- Test photos must not show faces; synthetic photos contain none.

## Deployment
- Netlify static hosting from `main`, publish `.`; `netlify.toml` headers; Service Worker for offline.
- The owner links the GitHub repo to the Netlify site `boardsnap` once in the Netlify dashboard (cannot be done from the build container).
