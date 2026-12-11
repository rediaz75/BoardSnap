# knowledge/: what each agent reads before answering

Every agent in `.claude/agents/` has its own folder here:
- **`docs/`**: reference notes taken from the official documentation. Each note starts with its **source links** (pages read on 2026-12-11) and labels every statement **Official** (from the source), **Measured** (we ran it; the command is named), **Project rule** (BoardSnap decision) or **Open** (not yet verified).
- **`examples/`**: small worked examples that show what good looks like. Code examples were **run**; their output is quoted in the notes and summarised below. Markdown examples (briefs, write-ups, specs) are formats, and are marked *illustrative* or *synthetic* where they contain made-up content.

Every agent file has a **"Before you answer"** section: read every file in your folder first, and prefer it over memory.

| Folder | docs | examples | Official sources used |
|---|---|---|---|
| [`eval-analyst/`](eval-analyst/) | 2 | 3 | playwright.dev |
| [`export-expert/`](export-expert/) | 3 | 2 | developer.mozilla.org, docx.js.org, github.com |
| [`indexeddb-expert/`](indexeddb-expert/) | 4 | 2 | developer.chrome.com, developer.mozilla.org |
| [`meta-agent/`](meta-agent/) | 2 | 2 | code.claude.com |
| [`netlify-deploy/`](netlify-deploy/) | 2 | 3 | docs.netlify.com |
| [`ocr-expert/`](ocr-expert/) | 3 | 2 | github.com, registry.npmjs.org |
| [`opencv-expert/`](opencv-expert/) | 6 | 3 | docs.opencv.org, emscripten.org, github.com |
| [`orchestrator/`](orchestrator/) | 2 | 3 | code.claude.com |
| [`pitch-and-paper-writer/`](pitch-and-paper-writer/) | 3 | 2 | playwright.dev |
| [`pwa-offline-expert/`](pwa-offline-expert/) | 3 | 3 | developer.chrome.com, developer.mozilla.org |
| [`qa-tester/`](qa-tester/) | 2 | 2 | playwright.dev |
| [`ui-designer-apple-liquid-glass/`](ui-designer-apple-liquid-glass/) | 3 | 3 | developer.apple.com, developer.mozilla.org |
| [`ux-designer-apple-hig/`](ux-designer-apple-hig/) | 3 | 2 | developer.apple.com |
| [`wasm-expert/`](wasm-expert/) | 4 | 3 | developer.mozilla.org, docs.netlify.com, emscripten.org, webassembly.org |
`_tools/` holds shared helpers: `fetch-deps.sh` (downloads the pinned libraries into the git-ignored `.cache/`), `serve.mjs` (static server, `.wasm` as `application/wasm`), `run-page.mjs` (headless Chromium; PASS needs `window.__result.ok` and a clean console) and `load-opencv-node.mjs`.

## Re-run everything
```bash
bash knowledge/_tools/fetch-deps.sh
```
```bash
for f in knowledge/*/examples/*.mjs; do echo "== $f"; node "$f" || echo "EXIT $?"; done
```
```bash
for p in wasm-expert/examples/cv-worker-demo/index.html indexeddb-expert/examples/idb-crud.html indexeddb-expert/examples/idb-versionchange.html ocr-expert/examples/ocr-selfhosted.html ui-designer-apple-liquid-glass/examples/camera-capture.html; do node knowledge/_tools/run-page.mjs knowledge/$p; done
```
Pinned versions: OpenCV 4.13.0 (official `opencv.js`, SHA-256 `6336651…ca8aa0`), Tesseract.js 7.0.0 + tesseract.js-core 7.0.0 + `@tesseract.js-data/eng` 1.0.0, docx 9.16.2, jsPDF 4.2.1, axe-core 4.14.1.

## Results of the last run (2026-12-11, this build machine, headless Chromium + Node)
All 23 runnable examples exited 0. (`glass-toolbar.html` is a static design page, not a self-test page; it is checked by `qa-tester/examples/smoke-skeleton.mjs` and `ux-designer-apple-hig/examples/a11y-check.mjs`.)

| Example | Result |
|---|---|
| opencv `detect-and-warp.mjs` (synthetic board) | corners found exactly; error 0.00 % of diagonal; matsAlive 0 |
| opencv `cleanup-shadow.mjs` | blank-board std 36.8 → 0.4 after background divide; matsAlive 0 |
| opencv `scope-finally.mjs` | error message read with `cv.exceptionFromPtr`; matsAlive 0 with a scope, 2 Mats leaked without |
| wasm `measure-opencv.mjs` | opencv.js 4.13.0: 10,964,323 bytes, Wasm embedded as base64 |
| wasm `thenable-trap.mjs` | **`await cv` freezes the thread** (no reply after 3 s); callback readiness works; views detach after memory growth |
| wasm `cv-worker-demo` | worker `ready`; transferred buffer length 0 after transfer; requests 2–4 coalesced; matsAlive 0 |
| indexeddb `idb-crud.html` | newest-first index order; Blob round-trip; `await` inside a transaction → `TransactionInactiveError`; storage estimate read |
| indexeddb `idb-versionchange.html` | `versionchange` closes the old tab (no block); a holding tab → `blocked`; lower version → `VersionError` |
| ocr `ocr-selfhosted.html` | text read exactly; mean confidence 95; 0 external requests; selectable layer text matches |
| ocr `text-layer-geometry.mjs` | word boxes scaled to the shown size; low-confidence words dropped |
| export `run-export-demo.mjs` | 8 formats with valid signatures; DOCX text found; PDF text searchable (`pdftotext`) |
| pwa `run-sw-demo.mjs` / `cache-cleanup.mjs` | old caches deleted on activate; offline reload works; cleanup rule 4/4 |
| ui `contrast.mjs` | 4 passes; 3 **intended** fails (too-clear glass 2.80, rejected `#4a9bff` button 2.83, clear glass + 35 % scrim over white 2.44) |
| ui `camera-capture.html` | fake camera 1920×1080; `exact: 'environment'` → `OverconstrainedError` |
| ux `a11y-check.mjs` | axe: 0 violations in light, dark and reduced-motion; 0 targets < 44 px; keyboard moves handle |
| eval `metrics.mjs` / `results-check.mjs` | metric self-checks pass; validator catches an unflagged synthetic row and an inflated score |
| qa `smoke-skeleton.mjs` / `check-mime-and-status.mjs` | 9/9; `.wasm` served as `application/wasm`; a 404 is caught |
| netlify `header-rules.mjs` | 4 rules parsed; expected headers per path (rule-combining is an **Open** assumption) |
| pitch `page-count.mjs` | PDF is Letter 612×792 pt; page count checked with `pdfinfo` |
| meta `audit-team.mjs` | 14 agents, 32 skills: frontmatter, skills, knowledge folders, "Before you answer": PASS |

**Not run:** `netlify-deploy/examples/check-live.sh`. This session's network proxy blocks `boardsnap.netlify.app`, so run it from the owner's laptop.
