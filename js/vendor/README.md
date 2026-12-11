# js/vendor: self-hosted third-party files

BoardSnap loads **no library from a CDN at runtime**. Every third-party file lives here, pinned to one version,
so the app works offline and no user image or request leaves the device.

## How to add a row (every owner writes its own)
- One folder per library **and version** (`<name>-<version>/`). A new version gets a new folder: the long
  `immutable` cache header on `/js/vendor/*` depends on that. Bump the Service Worker vendor cache too.
- Download only from the official source (GitHub release, docs site, npm registry tarball). Never a mirror.
- Record: folder/file, version, exact source URL, size in bytes (`stat -c%s`), SHA-256 (`sha256sum`), licence,
  date fetched, owner agent. Paste the real command output; do not type hashes by hand.
- Re-check before a release: `sha256sum js/vendor/*/*.js` must match the table.

| File | Version | Source (official) | Size (bytes) | SHA-256 | Licence | Fetched | Owner |
|---|---|---|---|---|---|---|---|
| `opencv-4.13.0/opencv.js` | 4.13.0 | `https://github.com/opencv/opencv/releases/download/4.13.0/opencv-4.13.0-docs.zip`, the `opencv.js` member of the zip, extracted by `knowledge/_tools/fetch-deps.sh` (path inside the zip, `doc/doxygen/html/opencv.js`, not re-checked) | 10964323 | `63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0` | Apache-2.0 | 2026-12-11 | wasm-expert |

## Notes per library

### OpenCV.js 4.13.0 (wasm-expert)
Measured 2026-12-11 on this file:
- Size: 10,964,323 bytes raw; 3,543,358 bytes with `gzip -9`.
- WebAssembly is **embedded** as base64 (`data:application/octet-stream;base64`); there is no separate `.wasm`.
- Defines `Module["then"]` (thenable). Never `await` the Module; readiness is the `onRuntimeInitialized` callback.
- Embind builds functions with `new Function` (`createNamedFunction`, `makeDynCaller`). Under a CSP the response
  that serves **`js/cv-worker.js`** needs `script-src ... 'unsafe-eval'`; `'wasm-unsafe-eval'` alone fails
  with an EvalError (headless Chromium 158).
- Loaded only by `js/cv-worker.js` via `importScripts`. `cv.getBuildInformation()` reports `OpenCV 4.13.0`.

## Tesseract.js 7.0.0 rows (ocr-expert, fetched 2026-12-11 from the npm tarballs cached in `knowledge/.cache/`)
| File | Version | Source (official) | Size (bytes) | SHA-256 | Licence |
|---|---|---|---|---|---|
| `tesseract-7.0.0/tesseract.min.js` | tesseract.js 7.0.0 | `https://registry.npmjs.org/tesseract.js/-/tesseract.js-7.0.0.tgz` `dist/` | 62961 | `000c27d9cd0def655f77b36c72a389c0ab13793aa31cb4d7aab56d09c0afbc7e` | Apache-2.0 |
| `tesseract-7.0.0/worker.min.js` | tesseract.js 7.0.0 | same tarball, `dist/` | 111307 | `576b7df7e3393e137e51849357c9adb53fe7ac1bb69bfa06cf3d61520f182c6d` | Apache-2.0 |
| `tesseract-7.0.0/core/tesseract-core-relaxedsimd-lstm.wasm.js` | tesseract.js-core 7.0.0 | `https://registry.npmjs.org/tesseract.js-core/-/tesseract.js-core-7.0.0.tgz` | 3905767 | `861a536cf9ef8e63cb644d57bab39c388f37f7d6b6f60024b741c5f6b39a59b3` | Apache-2.0 |
| `tesseract-7.0.0/core/tesseract-core-simd-lstm.wasm.js` | tesseract.js-core 7.0.0 | same tarball | 3899472 | `c58b46a4c796c0b8afccf77591d5b875b6896b45d402bbce8caa6f5362447b38` | Apache-2.0 |
| `tesseract-7.0.0/core/tesseract-core-lstm.wasm.js` | tesseract.js-core 7.0.0 | same tarball | 3896484 | `eef5f8b2f8e20e150680b20adaec4a60babafee3adbe8a94583c81fee46e8680` | Apache-2.0 |
| `tesseract-7.0.0/lang/eng.traineddata.gz` | @tesseract.js-data/eng 1.0.0 (`4.0.0_best_int`) | `https://registry.npmjs.org/@tesseract.js-data/eng/-/eng-1.0.0.tgz` | 2952873 | `45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91` | MIT (package.json) |

Which core files ship (ocr-expert): with `createWorker('eng', 1, ...)` (LSTM only) `getCore.js` loads one of `tesseract-core-{relaxedsimd-,simd-,}lstm.wasm.js` (wasm is embedded; the separate `.wasm` and non-LSTM files are never requested). It checks relaxed-SIMD first, so that file must exist even though only one is loaded per browser; the other two are fallbacks for older engines. Dropped: 3 non-LSTM variants + 6 loose `.wasm/.js` files. Only one core is fetched per visit.

## docx 9.16.2 and jsPDF 4.2.1 rows (export-expert, fetched 2026-12-11 from the npm tarballs cached in `knowledge/.cache/`)
| File | Version | Source (official) | Size (bytes) | SHA-256 | Licence |
|---|---|---|---|---|---|
| `docx-9.16.2/index.iife.js` | docx 9.16.2 | `https://registry.npmjs.org/docx/-/docx-9.16.2.tgz` `dist/index.iife.js` (global `docx`) | 1073322 | `1280b200b7384c883a64e524ec9281c09e92d3e0016d459d1f58a2c30b62ec0a` | MIT (`docx-9.16.2/LICENSE`) |
| `jspdf-4.2.1/jspdf.umd.min.js` | jsPDF 4.2.1 | `https://registry.npmjs.org/jspdf/-/jspdf-4.2.1.tgz` `dist/jspdf.umd.min.js` (global `jspdf`) | 420165 | `e6551fcdc32f09d6853b2c5126d18d01d9447e0da618a41a11ebeee0f6c20d54` | MIT (`jspdf-4.2.1/LICENSE`) |

Loaded lazily by `js/export/docs.js` on the first DOCX/PDF export; one file each, no other parts of the packages are shipped.
