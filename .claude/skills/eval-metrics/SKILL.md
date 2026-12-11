---
name: eval-metrics
description: Test-set labels and metrics: corner error, WER/CER, word accuracy, raw vs cleaned.
---
# Evaluation metrics
- Labels (`testset/labels.json`): `{file, source:'real'|'synthetic', width, height, corners[TL,TR,BR,BL], text, conditions[]}`.
  Real photos are labelled with `testset/label.html`; synthetic ones come with exact labels from `make-synthetic.py`.
- Corner error: mean distance detected→true corner, px and % of the diagonal; success < 3 %.
- WER: word-level Levenshtein / number of true words, after lower-casing and stripping punctuation; word accuracy = 1 − WER.
  CER: same on characters. Code: `eval/metrics.js`.
- Three OCR columns: raw photo, after BoardSnap (detected corners), after BoardSnap with true corners.
- `node eval/run-eval.mjs` → `eval/results.json` + overlay images; failure explanations are written by a person in `eval/failures.json`.
