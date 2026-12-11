---
name: tesseract-text-layer
description: Self-hosting Tesseract.js 5 and placing a selectable text layer over the image.
---
# Tesseract text layer
- `Tesseract.createWorker('eng', OEM.LSTM_ONLY, {workerPath, corePath, langPath, workerBlobURL:false})` with ABSOLUTE URLs
  (corePath/langPath are resolved inside the worker). Files in js/vendor/tesseract/.
- PSM AUTO; `data.words[i].bbox {x0,y0,x1,y1}` and `.confidence`.
- Text layer: one transparent `<span>` per word, positioned in % of the OCR image; font-size = box height;
  `transform: scaleX()` so the span is exactly as wide as the word box. `::selection` stays visible.
- Rotating after OCR makes boxes stale: hide the layer and ask to re-run (app.js `settingsChanged(true)`).
