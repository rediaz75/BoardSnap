---
name: self-hosted-vendor
description: "Self-host every library and model with versioned folder names and a vendor README (version, source URL, SHA-256, licence); no runtime CDN; no user image leaves the device."
when_to_use: "Adding or updating any third-party file; reviewing network requests; privacy questions."
user-invocable: false
---
# self-hosted-vendor

**Owner:** netlify-deploy · **Also used by:** wasm-expert, ocr-expert, export-expert, pwa-offline-expert, qa-tester

| Folder | Library | Licence |
|---|---|---|
| `js/vendor/opencv-4.13.0/` | official opencv.js | Apache-2.0 |
| `js/vendor/tesseract-7.0.0/` | tesseract.js + core + eng traineddata | Apache-2.0 |
| `js/vendor/docx-9.16.2/` | docx IIFE build | MIT |
| `js/vendor/jspdf-4.2.1/` | jsPDF UMD build | MIT |

- Download from the official source (docs.opencv.org / GitHub release / npm tarball), never a random mirror.
- Record in `js/vendor/README.md`: file, version, source URL, `sha256sum`, size, licence, date. Each owner writes its own row.
- New version = new folder (the `immutable` cache header relies on it). Bump the SW vendor cache version.
- Check: DevTools Network filtered by third-party domains shows **nothing**; `grep -rn "cdn\|unpkg\|jsdelivr" *.html js/ --include=*.js | grep -v vendor` prints nothing.
