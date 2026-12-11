# BoardSnap

**Turn a whiteboard photo into a flat, clean scan and editable text, right in your browser.**

CAI 2840 Computer Vision final project (Miami Dade College).
- Live site: https://boardsnap.netlify.app
- Repo: https://github.com/rediaz75/BoardSnap

## The user and the problem
**Jonathan** takes a phone photo of the whiteboard at the end of class. The photo is taken at an angle, with glare and shadow, and the notes can't be searched. He spends about **20 minutes** after class re-typing the board notes. BoardSnap's goal is to find the board in the photo, flatten it, clean it up and turn it into text he can copy, edit and export. It all runs on his own device: **images never leave it**.

## Status: milestone M1 (skeleton + deploy) done locally
Built so far, following `PROJECT-SCOPE.md` §11 and `docs/build-plan.md`:

| Works now (M1) | Coming |
|---|---|
| OpenCV.js 4.13.0 (self-hosted) loads once in a Web Worker; status, load time, Retry; controls stay disabled until it is ready | **M2:** find the board, flatten it, clean it up; PNG/JPG download |
| Photo in: Take photo (phone camera), Upload, webcam, two **synthetic** sample photos; shows the image and its size | **M3:** OCR (Tesseract.js), selectable text, TXT/MD |
| fps meter and "Mats alive: 0" (the UI never freezes, no memory leaks) | **M4:** DOCX, searchable PDF, SVG, editor sliders |
| How it works page and Resources page (every link the project relies on) | **M5:** library of scans in IndexedDB (survives refresh), blocked-upgrade handling, **Reset app data**, offline |
| `netlify.toml` (no build, caching, security headers); smoke test in real headless Chromium | **M6:** test set and scores; **M7:** phone QA; **M8–M9:** paper and pitch |

The two sample photos in `samples/` are **synthetic** (drawn by a script, see `samples/README.md`). Real photos come from the owner in M6.

## Run it locally
You need Node.js 18 or newer. No install or build step is needed.
```bash
node tests/serve.mjs 8080
```
Open http://127.0.0.1:8080/. This server sends the same headers as Netlify, including the Content-Security-Policy, so problems show up locally.

Run the smoke test (Playwright and Chromium must be installed):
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
   - `/sw.js` returns 404 until M5.

   Then run `BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs`.

What `netlify.toml` does:
- **No-cache files:** HTML, app JS/CSS and samples are revalidated (`no-cache`), so a new deploy shows up at once.
- **Long-cached files:** versioned files under `js/vendor/<lib>-<version>/` are cached for a year (`immutable`). A new version gets a new folder name, so the cache is never stale.
- **Wasm:** `.wasm` is served as `application/wasm`.
- **Security headers:** `nosniff`, `Referrer-Policy`, `Permissions-Policy` (camera allowed for this site only), and a strict Content-Security-Policy. It allows only this site's own files, with no CDNs and no inline scripts.
  - **Known trade-off:** the CSP must include `'unsafe-eval'`. The official opencv.js 4.13.0 builds functions at runtime (`new Function` in Emscripten's embind). With only `'wasm-unsafe-eval'`, it fails with an `EvalError`. Both wasm-expert and netlify-deploy measured this in headless Chromium.

## How it is built
- `js/cv-worker.js`: the only place OpenCV runs. It waits for OpenCV with a callback and never `await`s it (the "thenable trap").
- `js/cv-client.js`: the page's interface to that worker, with a ready callback, a 60 s timeout and Retry.
- `js/app.js`, `index.html`, `css/style.css`: the interface, in an Apple-style "Liquid Glass" look. The glass is used only on the controls and never over the photo.
- `js/vendor/`: every library self-hosted, with version, source and SHA-256 recorded in `js/vendor/README.md`.

The work was done by a team of Claude Code subagents, coordinated as described in `CLAUDE.md`. The honest record of who did what is in `docs/orchestrator-log.md` and `docs/handoff-log.md`. Each agent's reference notes are in `knowledge/<agent>/`.

## Credits
- OpenCV.js 4.13.0 (Apache 2.0)
- Planned: Tesseract.js, docx and jsPDF (credited when added)
- The links the project relies on are listed in `resources.html`.
