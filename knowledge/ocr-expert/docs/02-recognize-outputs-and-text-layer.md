# recognize(): outputs, word boxes and the text layer

**Sources (read 2026-12-11):**
- https://github.com/naptha/tesseract.js/blob/master/docs/api.md
- https://github.com/naptha/tesseract.js/blob/master/src/worker-script/index.js

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- `worker.recognize(image, options, output)`. `options.rectangle = {top,left,width,height}` limits the area. (`rotateAuto`, `rotateRadians`, `pdfTitle`, `pdfTextOnly` are accepted options in `src/worker-script/index.js`, not described in api.md.)
- api.md tip: "the same image will get much better results if you upscale it before calling `recognize`."
- If no text is found, `recognize` still resolves (empty outputs); **no exception**. So "no words" must be handled as a normal result in the UI.
- Since v6 only `text` is returned by default; ask for more in `output`: api.md lists `blocks` (json), `hocr`, `tsv`; the source also has `pdf`. `blocks` is parsed from Tesseract's JSON output; `confidence` is the mean text confidence.
- `worker.setParameters({ tessedit_pageseg_mode, preserve_interword_spaces, user_defined_dpi, … })`. PSM values include `'3'` AUTO, `'4'` SINGLE_COLUMN, `'6'` SINGLE_BLOCK, `'11'` SPARSE_TEXT.

## Measured (`examples/ocr-selfhosted.html`, closes the Open item in docs/06)
- Nesting: **`blocks[].paragraphs[].lines[].words[]`**, each word `{ text, confidence, bbox: { x0, y0, x1, y1 } }` in image pixels.
- Synthetic 2-line canvas, PSM 6 → text exactly right, mean confidence 95; first word `Homework` at `{x0:43, y0:62, x1:306, y1:100}`.
- A layer of transparent absolutely positioned `<span>`s (left = x0, top = y0, font-size = box height) selected as exactly the OCR text.

## Project rule
Scale boxes by displayed width / OCR image width; keep the edited text separately from the boxes; low-confidence words get a non-colour cue.
