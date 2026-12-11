---
name: tesseract-text-layer
description: "Self-host Tesseract.js 7 (worker, four core builds, eng.traineddata.gz, IndexedDB cache), run one reused worker, read words with boxes and confidence, and overlay a selectable, editable text layer aligned to the image."
when_to_use: "Writing js/ocr; showing selectable text; using OCR words in PDF or DOCX exports."
user-invocable: false
---
# tesseract-text-layer

**Owner:** ocr-expert · **Also used by:** ui-designer-apple-liquid-glass, export-expert

Sources: https://github.com/naptha/tesseract.js (docs/api.md, local-installation.md, faq.md); `docs/06-tesseract-ocr.md`.

## Files (`js/vendor/tesseract-7.0.0/`)
`tesseract.min.js`, `worker.min.js`, `core/` with all four `tesseract-core{,-simd}{,-lstm}.wasm.js` (+ their `.wasm` if separate), `lang/eng.traineddata.gz`.
```js
const worker = await Tesseract.createWorker('eng', 1, {
  workerPath: 'js/vendor/tesseract-7.0.0/worker.min.js',
  corePath:   'js/vendor/tesseract-7.0.0/core',          // a folder, not one file
  langPath:   'js/vendor/tesseract-7.0.0/lang',          // no trailing slash
  logger: m => onProgress(m) });
await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '300' });
const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
```
- Create once, lazily; reuse; `terminate()` only on Reset. Traineddata is cached in IndexedDB by idb-keyval (`keyval-store`), so later loads are offline.
- v6+ returns only `text` unless `blocks:true` is asked. Words: walk blocks → paragraphs → lines → words; each has `text`, `confidence`, `bbox {x0,y0,x1,y1}` (confirm nesting on first run; record it here).
- Handwriting is weak (official FAQ): say so in the UI.

## Text layer
- Absolutely positioned spans over the image; scale = displayed width / OCR image width; `font-size` from box height; `color: transparent`; `user-select: text`; `::selection` visible.
- Low-confidence words (< 60) get a dotted underline in the edit view.
- The editable textarea holds the edited text; exports use the edited text, word boxes stay for the PDF layer.
