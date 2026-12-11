---
name: eval-metrics
description: "BoardSnap evaluation: labelled test set (synthetic labelled), corner error as percent of diagonal, detection success, OCR word accuracy and CER raw vs cleaned, timings, two failure cases, results.json."
when_to_use: "Building testset or eval; reporting numbers in How-it-works, README, paper or pitch."
---
# eval-metrics

**Owner:** eval-analyst · **Also used by:** opencv-expert, ocr-expert, pitch-and-paper-writer

Source: `PROJECT-SCOPE.md` §8.

## Test set
≥ 20 images in `testset/images/` + `testset/labels.json` `{file, corners[[x,y]×4], text, conditions[], synthetic:true|false}`. Synthetic ones made by `testset/tools/make-synthetic.py` and named `synthetic-*`. No faces.

## Metrics (`node eval/run-eval.mjs` in headless Chromium → `eval/results.json`)
- **Corner error**: mean distance between matched predicted and true corners, px and % of image diagonal. **Detected** if mean < 3% of diagonal.
- **WER** = word-level Levenshtein / reference words (lowercase, punctuation stripped). Word accuracy = 1 − WER.
- **CER** = character Levenshtein / reference length.
- Report OCR on the **raw photo vs after BoardSnap** (the key result), plus per-condition breakdown.
- Timings: median ms per stage; device + browser named.
- Two failure cases chosen from the worst real results, with images and the reason.

`results.json` carries `date`, `n`, `n_synthetic`, per-image rows and summary; How-it-works reads it directly. Never hand-edit numbers.
