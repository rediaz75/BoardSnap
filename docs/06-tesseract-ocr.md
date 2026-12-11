# 06 · Tesseract.js: OCR in the browser

Labels: **Official** = quoted or paraphrased from the source linked. **Measured** = checked by us. **Project rule** = our decision. **Open** = still to check.

Sources: [README](https://github.com/naptha/tesseract.js), [docs/api.md](https://github.com/naptha/tesseract.js/blob/master/docs/api.md), [docs/local-installation.md](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md), [docs/faq.md](https://github.com/naptha/tesseract.js/blob/master/docs/faq.md), [docs/performance.md](https://github.com/naptha/tesseract.js/blob/master/docs/performance.md), [docs/image-format.md](https://github.com/naptha/tesseract.js/blob/master/docs/image-format.md), source `src/worker-script/index.js`.

## 1. Version and licence
- **Measured** (npm registry, 2026-12-11): `tesseract.js` latest is **7.0.0**, licence **Apache-2.0**. It depends on `tesseract.js-core ^7.0.0` and `idb-keyval`.
- **Project rule:** pin 7.0.0 and self-host it under `js/vendor/tesseract-7.0.0/`. Scope §9 said "Tesseract.js 5"; the skill text uses 7.

## 2. Self-hosting (no CDN)
**Official** (api.md, local-installation.md): `createWorker(langs, oem, options)`.
- `workerPath`: the worker script (`worker.min.js`).
- `corePath`: a **directory** that holds all four core builds: `tesseract-core.wasm.js`, `tesseract-core-simd.wasm.js`, `tesseract-core-lstm.wasm.js`, `tesseract-core-simd-lstm.wasm.js`. Pointing it at one `.js` file is "strongly discouraged"; the library picks the build the device supports.
- `langPath`: folder for language data, **no trailing `/`**. The file fetched is `langPath + '/' + lang + '.traineddata.gz'` when `gzip: true` (default).
- `cacheMethod`: `write` (default), `readOnly`, `refresh`, `none`. Traineddata is cached in **IndexedDB** via idb-keyval (`keyval-store`), so it is fetched once.
- `workerBlobURL` (default `true`) loads the worker from a Blob URL; `logger: m => …` reports progress; `errorHandler`.
- Default model is `4.0.0_best_int`; a smaller `_fast` variant also exists (performance.md).
- **Project rule:** `createWorker('eng', 1, { workerPath:'js/vendor/tesseract-7.0.0/worker.min.js', corePath:'js/vendor/tesseract-7.0.0/core', langPath:'js/vendor/tesseract-7.0.0/lang', workerBlobURL:false, logger })`. **Open:** whether `workerBlobURL:false` is needed with our CSP; measure total download (~15 MB per FAQ/perf notes) on 4G.

## 3. Recognizing and outputs
**Official:**
- `await worker.recognize(image, options, output)`. `image`: File/Blob, `<img>`, `<canvas>`, ImageData-style input, URL; formats bmp, jpg, png, pbm, webp (image-format.md).
- `options.rectangle = {top,left,width,height}` limits the region; `rotateAuto` lets Tesseract correct rotation.
- Since v6 only `text` is returned by default. Ask for more with the third argument: `{ text:true, blocks:true, hocr:true, tsv:true, pdf:true }`.
- `blocks` comes from Tesseract's JSON output (blocks → paragraphs → lines → words, each with `bbox {x0,y0,x1,y1}` and `confidence`). **Measured (2026-12-11, Tesseract.js 7.0.0, `knowledge/ocr-expert/examples/ocr-selfhosted.html`):** nesting confirmed as `blocks[].paragraphs[].lines[].words[]` with `{text, confidence, bbox{x0,y0,x1,y1}}`.
- `confidence` is the mean text confidence (0–100).
- `pdf` output uses Tesseract's own PDF renderer (image + invisible text), options `pdfTitle`, `pdfTextOnly`. **Project rule:** we still build the PDF with jsPDF (doc 07) so the page holds the *cleaned* image and our corrected text.
- `worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces:'1', user_defined_dpi:'300' })`. PSM values: `AUTO '3'`, `SINGLE_COLUMN '4'`, `SINGLE_BLOCK '6'`, `SPARSE_TEXT '11'`.
- `oem` is fixed at `createWorker`; changing it needs `worker.reinitialize`. `worker.terminate()` frees it.

## 4. What the docs say about quality and speed
**Official** (faq.md, performance.md):
- Tesseract was built for **printed** text; handwriting is **not supported** well. → **Project rule:** say this plainly in the UI and the paper; whiteboard marker that is neat block lettering works best.
- Reuse **one** worker for many images; creating a worker per image is the main slowdown.
- Better input gives better output: upscale small text, high contrast, white background, black text. → feeds `ocr-preprocessing` (background division + levels from doc 01).
- A `scheduler` can run several workers; **project rule:** one worker is enough (one image at a time).

## 5. How BoardSnap uses it (project rules)
1. OCR runs on the **flattened, cleaned** image, not the raw photo.
2. One worker, created lazily when the user first asks for text; progress shown from `logger`.
3. Word boxes are scaled from image pixels to display pixels to place a **selectable text layer** (transparent text over the image, `user-select:text`).
4. Edited text is saved with the session in IndexedDB (doc 03) and used by TXT/MD/DOCX/PDF exports.
5. All files are self-hosted; the Service Worker caches them (doc 08), so OCR works offline after the first visit.
6. Never claim accuracy numbers we did not measure; the eval reports WER/CER on the labelled (synthetic, labelled as such) set.
