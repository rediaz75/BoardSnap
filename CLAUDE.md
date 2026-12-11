# BoardSnap: CAI 2840 Final Project (MDC)
Whiteboard photo → flattened, cleaned image → selectable/editable text (OCR) → export PNG/JPG/WebP/SVG/TXT/MD/DOCX/PDF.
Runs 100 % in the browser: OpenCV.js + Tesseract.js (WebAssembly) in Web Workers, IndexedDB, Service Worker; Netlify; GitHub `main`.
Live: https://boardsnap.netlify.app · Repo: https://github.com/rediaz75/BoardSnap

**Read `PROJECT-SCOPE.md` first.** It holds the full rubric (§16), architecture rules (§7), milestones (§11) and evaluation plan (§8).

## Decisions (owner, 2026-12-11)
- Owner works **alone**. Named user: **Jonathan**, who spends **~20 minutes** re-typing board notes after class.
- **Everything is due Dec 13, 2026.** Stretch goals are out unless the required work is done.
- Push to `main` after each milestone (owner approved). Netlify site: `boardsnap.netlify.app`.
- Course PDFs stay local (`docs/course/*.pdf` is git-ignored) until the owner agrees to publish them.

## How this project must be built
- Work through the **orchestrator** agent (`.claude/agents/orchestrator.md`); it delegates to specialists and logs who did what in `docs/orchestrator-log.md` (honestly: say which work ran as separate subagents and which the main session did itself).
- One milestone at a time (§11). Each ends with `node tests/smoke.mjs` passing, a log entry, and a push to `main`.
- Never invent the named user's costs, test results, or "one thing I fixed myself". Synthetic test images are always labelled synthetic.

## Non-negotiable technical rules
- OpenCV.js only inside `js/cv-worker.js`; never `await cv` (thenable trap); post `{type:'ready'}`; controls disabled until ready.
- Every cv.Mat/MatVector through `scope.track()` + `release()` in `finally`; `matsAlive` must be 0 (shown in the UI).
- Allocate Mats **before** taking `mat.data` views (wasm memory growth detaches old views); write pixels through `Uint8ClampedArray`.
- Transfer ImageData buffers; one request in flight; coalesce slider input; UI never freezes (fps meter visible).
- Self-host every library and model (no runtime CDNs; see `js/vendor/README.md`). No user image leaves the device.
- Show per-stage timings. Console clean in Chrome. Works on laptop + phone first try.

## Commands
- Local server: `node tests/serve.mjs 8080` → http://127.0.0.1:8080/
- Smoke test: `node tests/smoke.mjs` (or `BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs`)
- Evaluation: `node eval/run-eval.mjs` → `eval/results.json` (shown on `how-it-works.html`)
- Synthetic photos: `python3 testset/tools/make-synthetic.py --fonts <ttf dir> --out testset/images`
