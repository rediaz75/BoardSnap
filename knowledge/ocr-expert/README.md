# ocr-expert: knowledge notes
Tesseract.js setup and OCR quality.

## Notes
Choices: LSTM-only engine (smaller core), `best_int` English model (2.9 MB gzipped), PSM AUTO. Alternatives considered: cloud OCR (rejected: uploads photos), TrOCR via ONNX Runtime Web (better on handwriting but ~60+ MB and line-level only; stretch).

## Sources
- [Tesseract.js API (v5)](https://github.com/naptha/tesseract.js/blob/v5.1.1/docs/api.md)
- [Tesseract: improving the quality of the output](https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html)
- [tessdata_best models](https://github.com/tesseract-ocr/tessdata_best)
- [TrOCR (handwriting transformer, stretch option)](https://huggingface.co/microsoft/trocr-small-handwritten)

## Runnable example
```bash
node eval/run-eval.mjs   # OCR raw vs cleaned per image
```
