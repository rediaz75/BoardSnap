# BoardSnap

**Turn a whiteboard photo into a flat, clean scan and editable text, right in your browser.**

CAI 2840 Computer Vision final project (Miami Dade College).
- Live site: https://boardsnap.netlify.app
- Repo: https://github.com/rediaz75/BoardSnap

## The user and the problem
**Jonathan** takes a phone photo of the whiteboard at the end of class. The photo is taken at an angle, with glare and shadow, and the notes can't be searched. He spends about **20 minutes** after class re-typing the board notes. BoardSnap's goal is to find the board in the photo, flatten it, clean it up and turn it into text he can copy, edit and export. It all runs on his own device: **images never leave it**.

## What it does
1. **Photo in:** take a photo (phone camera), upload, webcam, paste, or a sample.
2. **Find and flatten the board:** BoardSnap finds the board's four corners (you can drag them) and flattens it.
3. **Clean up:** removes shadow and glare, in Colour or Black & white mode, with Whiten, Ink and Colour sliders.
4. **Read the text (OCR):** selectable, editable text over the scan, with low-confidence words marked.
5. **Export:** PNG, JPG, SVG (traced ink), TXT, Markdown, Word (.docx) and PDF (searchable after Read text).
6. **History:** saves scans on the device (IndexedDB), so they survive a refresh. You can open, rename, delete and export them. **Reset app data** clears everything.
7. **Offline:** after the first visit the app reopens and reads text with no internet (Service Worker).

Everything runs in the browser (OpenCV.js and Tesseract.js as WebAssembly, in Web Workers). **No image leaves the device**, and there are no CDNs: every library is self-hosted.

## Computer-vision techniques and where they live (rubric 1.6)
All OpenCV code is in `js/cv/pipeline.js` and runs only inside `js/cv-worker.js`.

| Group | Technique (course lab) | What it does in BoardSnap | File, function |
|---|---|---|---|
| A | Colour conversion, Gaussian blur, Canny edges (Labs 01, 08) | Prepare the photo and find board edges | `js/cv/pipeline.js`, `detect()` |
| B | Contours + polygon approximation (Lab 05) | Largest convex 4-corner contour = the board | `js/cv/pipeline.js`, `detect()` |
| B | Hough lines (Lab 09) | Fallback when the board edge is broken | `js/cv/pipeline.js`, `detect()` |
| B | Perspective transform (Lab 11) | Flatten the board (`getPerspectiveTransform`, `warpPerspective`) | `js/cv/pipeline.js`, `warp()` |
| A | Pixel arithmetic: background division, morphology (Labs 01–02) | Remove shadow and glare (Whiten slider) | `js/cv/pipeline.js`, `clean()` |
| A | Thresholding: Otsu + adaptive (Lab 02) | Black & white mode, ink mask (Ink slider) | `js/cv/pipeline.js`, `clean()` |
| A | Colour (HSV) masks, lookup-table levels, median denoise (Labs 03, 10) | Keep marker colours (Colour slider), ink darkness | `js/cv/pipeline.js`, `clean()` |
| B | Contours to vector paths (Lab 05) | Trace marker ink per colour to SVG | `js/cv/pipeline.js`, `vectorize()` |
| C | Text recognition, Tesseract LSTM (Lab 19) | Words, boxes and confidence → editable text and searchable PDF | `js/ocr/ocr-client.js` |

Other parts:
- **Worker and memory:** `js/cv-worker.js` and `js/cv-client.js` (one job in flight, every `cv.Mat` freed, "Mats alive: 0" shown).
- **Exports:** `js/export/text.js` (TXT/MD) and `js/export/docs.js` (DOCX/PDF).
- **Saved scans:** `js/db.js` (IndexedDB).
- **Offline:** `sw.js` and `js/sw-register.js`.
- **Interface:** `js/app.js`, `index.html`, `css/style.css`.

## How well it works (test set and results)
- **Test set** (`testset/`, details in `testset/README.md`): 20 images plus 2 synthetic samples. **Honest note:**
  - **5 are the owner's own photos** (board-02, 04, 10, 11, 20; Pixel 8a);
  - **15 are web images** whose sources were not recorded;
  - 1 of those (board-01) is a drawn graphic, not a photo.

  The owner is replacing the web images with their own photos. The ground truth (text, and corners once clicked in `testset/label.html`) is in `testset/labels.json`.
- **Run:** `node eval/run-eval.mjs` runs the real app pipeline in headless Chromium and writes `eval/results.json`. The How it works page reads that file, so the page always shows the latest run.
- **Latest run (2026-12-12, after 3 own photos replaced web images; headless Chromium in a Linux container, not a phone).** OCR word accuracy (1 − WER, each image floored at 0), raw photo → after BoardSnap:

  | Source | n | Word accuracy | Character error rate |
  |---|---|---|---|
  | Owner's own photos | 5 | 12 % → 38 % | 2.54 → 0.28 |
  | Web images | 15 | 21 % → 28 % | 0.44 → 0.41 |
  | Synthetic | 2 | 72 % → 83 % | 0.22 → 0.14 |
  | **All, mixed set** | 22 | **23 % → 35 %** | **0.90 → 0.35** |

  - Clean-up helped OCR on 16 of 22 images and hurt it on 5.
  - Median times (all 22): detect ≈ 30 ms, warp ≈ 23 ms, clean ≈ 36 ms, OCR ≈ 250 ms (own 12 MP photos are slower: warp ≈ 70 ms, clean ≈ 104 ms).
  - Corner accuracy: only the synthetic images are labelled so far (2/2 detected, 0.21 % of the diagonal). The others show "not labelled yet".
  - These numbers will change when the corners are labelled and real photos replace the web images: see `eval/results.json` for the current values.
- **Failure cases** (shown on the How it works page):
  - **board-10:** the detected corners hug the yellow plastic frame, plus glare and handwriting, so the OCR is poor.
  - **board-19:** Hough lines gave wrong corners, so the warp distorted the text and OCR got worse.

## Run it locally
You need Node.js 18 or newer. No install or build step is needed.
```bash
node tests/serve.mjs 8080
```
Open http://127.0.0.1:8080/. The labelling page is at http://127.0.0.1:8080/testset/label.html. This server sends the same headers as Netlify, including the Content-Security-Policy, so problems show up locally.

Run the smoke test (Playwright and Chromium must be installed). It checks about 80 things in a real browser: loading, detection, "Mats alive: 0", OCR, every export, history, offline and Reset:
```bash
node tests/smoke.mjs
```
Run the same test against the live site after a deploy:
```bash
BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs
```

## Deploy on Netlify
BoardSnap is a static site. It uses plain HTML, CSS and ES modules, with no bundler and **no build command**. `netlify.toml` in the repo root sets everything.

1. Sign in at https://app.netlify.com and choose **Add new site → Import an existing project → GitHub**. Pick `rediaz75/BoardSnap`.
2. Branch to deploy: `main`. Build command: **leave empty**. Publish directory: **`.`** (the repo root). Both are already set in `netlify.toml`.
3. Click **Deploy**. Under **Site configuration → Change site name**, set the name to `boardsnap` so the URL is https://boardsnap.netlify.app.
4. From then on, every push to `main` deploys automatically.
5. Check the live headers and run the smoke test:
   ```bash
   bash knowledge/netlify-deploy/examples/check-live.sh https://boardsnap.netlify.app
   ```
   Expect the following:
   - `/` has `cache-control: no-cache`.
   - `/js/vendor/opencv-4.13.0/opencv.js` has `cache-control: public, max-age=31536000, immutable`.
   - `/js/app.js` carries the Content-Security-Policy.
   - `/sw.js` has `cache-control: no-cache`.

   Then run `BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs`.

What `netlify.toml` does:
- **No-cache files:** HTML, app JS/CSS and samples are revalidated (`no-cache`), so a new deploy shows up at once.
- **Long-cached files:** versioned files under `js/vendor/<lib>-<version>/` are cached for a year (`immutable`). A new version gets a new folder name, so the cache is never stale.
- **Wasm:** `.wasm` is served as `application/wasm`.
- **Security headers:** `nosniff`, `Referrer-Policy`, `Permissions-Policy` (camera allowed for this site only), and a strict Content-Security-Policy. It allows only this site's own files, with no CDNs and no inline scripts.
  - **Known trade-off:** the CSP must include `'unsafe-eval'`. The official opencv.js 4.13.0 builds functions at runtime (`new Function` in Emscripten's embind). With only `'wasm-unsafe-eval'`, it fails with an `EvalError`. Both wasm-expert and netlify-deploy measured this in headless Chromium.

## How it was built (AI-use summary)
- **Owner decisions:** the owner chose the problem, the named user (Jonathan), the scope (`PROJECT-SCOPE.md`), every milestone review, the test images and their transcripts.
- **Who wrote the code:** the code, tests and documents were written by a team of Claude Code subagents (Anthropic), each with one area:
  - OpenCV, the WebAssembly worker, OCR, exports, IndexedDB and offline;
  - UI design, UX, evaluation and QA;
  - deployment, and the paper and pitch.
- **How the team worked:** a main session acting as orchestrator planned each milestone, briefed the experts (in parallel where possible), reviewed their work, made small fixes itself and ran the smoke test before every push.
- **The honest record:** `docs/orchestrator-log.md` says which work each agent did and what the main session fixed itself; `docs/handoff-log.md` has every handoff note.
- **Sources:** each agent's reference notes, from the official documentation, are in `knowledge/<agent>/`.
- **Not done by AI:** taking or choosing photos, clicking ground-truth corners, and anything presented as the owner's own work. Those are the owner's.

## Credits
- OpenCV.js 4.13.0 (Apache 2.0)
- Tesseract.js 7.0.0 (Apache 2.0), docx 9.16.2 (MIT), jsPDF 4.2.1 (MIT); versions, sources and SHA-256 are in `js/vendor/README.md`
- Test images: see `testset/README.md` (5 own photos; 15 web images, sources not recorded)
- The links the project relies on are listed in `resources.html`.
