# Vendored libraries (self-hosted, no runtime CDNs)

Every third-party file the app loads is served from this folder, so the app works
offline and no request ever leaves the site. All were copied from the npm registry
on 2026-12-11 and are pinned to the versions below.

| File | Package @ version (npm) | Licence | SHA-256 |
|---|---|---|---|
| `opencv.js` | `@techstark/opencv-js@4.10.0-release.1` (`dist/opencv.js`, official OpenCV 4.10 Emscripten build, WASM embedded) | Apache-2.0 | `19b46167b59efbef9cc3836264b0b657110833e4b1df84282004b8b3141c048d` |
| `tesseract/tesseract.min.js` | `tesseract.js@5.1.1` (`dist/`) | Apache-2.0 | `a8e29918d098b2b06e1012bdaeffb4aec0445c5d5654709023e0bd1f442a80e8` |
| `tesseract/worker.min.js` | `tesseract.js@5.1.1` (`dist/`) | Apache-2.0 | `aca1229639fc9907d86f96e825955a2b7c5716d17f3bc3acd71f9c7ab66181fc` |
| `tesseract/core/tesseract-core-simd-lstm.wasm.js` | `tesseract.js-core@5.1.1` (LSTM-only, SIMD) | Apache-2.0 | `ce20eda9533cbed1e6c2b4276fbae1e0adc61b6754b5513084be601787b457cf` |
| `tesseract/core/tesseract-core-lstm.wasm.js` | `tesseract.js-core@5.1.1` (LSTM-only, no SIMD fallback) | Apache-2.0 | `8f04aa0cc81e7bde33f80e92fa01a7a665f0b4884d098acf5de9c7104a11dfaa` |
| `tesseract/lang/eng.traineddata.gz` | `@tesseract.js-data/eng@1.0.0` (`4.0.0_best_int/`, from tesseract-ocr/tessdata_best, integer-quantized) | Apache-2.0 (model, tesseract-ocr/tessdata_best); package MIT | `45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91` |
| `docx.iife.js` | `docx@9.5.1` (`dist/index.iife.js`, exposes `window.docx`) | MIT | `bb2908d72ffd8a3d896b455563733d3a2e708e1384a5140e05b3c6dd0b2f676d` |
| `jspdf.umd.min.js` | `jspdf@2.5.2` (`dist/jspdf.umd.min.js`, exposes `window.jspdf`) | MIT | `85ba2cc3ff858a20fa49fe6e457bec863ea40b55a9f3725e58a940e62f6f61a4` |

Notes
- The OpenCV.js build has no `photo` module functions such as `fastNlMeansDenoising`
  or `createCLAHE`; BoardSnap denoises with `bilateralFilter` instead (checked with a
  Node script on 2026-12-11).
- Tesseract.js picks the SIMD or non-SIMD core at runtime (`wasm-feature-detect`).
  Both `.wasm.js` files embed the WebAssembly binary, so no separate `.wasm` file is needed.
- Tesseract.js stores the unpacked language model in IndexedDB (database `keyval-store`)
  after the first run; **Reset app data** deletes it.
- docx and jsPDF are loaded lazily on the first DOCX/PDF export.

Re-create / verify
```bash
npm pack @techstark/opencv-js@4.10.0-release.1 tesseract.js@5.1.1 tesseract.js-core@5.1.1 @tesseract.js-data/eng@1.0.0 docx@9.5.1 jspdf@2.5.2
sha256sum $(find js/vendor -type f ! -name README.md | sort)
```
