# Tesseract.js 7: createWorker and self-hosting

**Sources (read 2026-12-11):**
- https://github.com/naptha/tesseract.js/blob/master/docs/api.md
- https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md
- https://registry.npmjs.org/tesseract.js/7.0.0

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- `createWorker(langs, oem, options, config)`. Options: `workerPath` (worker script), `corePath`, `langPath` ("do not include `/` at the end"), `cacheMethod` (`write` default / `readOnly` / `refresh` / `none`), `cachePath`, `gzip` (default true), `workerBlobURL` (default true), `logger`, `errorHandler`, `legacyCore`, `legacyLang`.
- `corePath` should be a **directory** holding the core builds; pointing it at one `.js` file "is strongly discouraged", because Tesseract.js picks the build the device supports.
- `oem` is fixed at creation; changing it needs `worker.reinitialize(langs, oem)`. `worker.terminate()` frees the worker.
- Language data is cached in IndexedDB (idb-keyval) so later loads skip the download.

## Measured (npm registry + `examples/ocr-selfhosted.html`)
- `tesseract.js@7.0.0` depends on `tesseract.js-core ^7.0.0` (npm "latest" tag for core is still 6.1.2: pin **7.0.0** explicitly).
- Core 7.0.0 has 6 variants (plain/simd/relaxedsimd × with/without lstm), each `.wasm` + `.wasm.js` + `.js`.
- Language data: npm `@tesseract.js-data/eng@1.0.0` holds `4.0.0/eng.traineddata.gz` and `4.0.0_best_int/eng.traineddata.gz` (the default model).
- With every path pointing at our own server, the page made **0 external requests**; `createWorker` ~305 ms, `recognize` ~210 ms on a 900×260 synthetic canvas (headless Chromium, this machine).
- Progress statuses seen: loading tesseract core → initializing tesseract → loading language traineddata → initializing api → recognizing text.
