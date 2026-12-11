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
