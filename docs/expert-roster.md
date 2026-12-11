# BoardSnap expert roster (step 2: the team)

**Decision (owner, Dec 11, 2026):** everything runs in the browser and is deployed on **Netlify as a static site**. There are no servers, no API keys and no build step.
- **OpenCV.js** (the official 4.13.0 file, self-hosted) does the computer vision.
- **WebAssembly** makes it fast, and it runs in a **Web Worker**.
- **IndexedDB** keeps the scan library.
- Also in the app: **Tesseract.js** OCR (Wasm, its own worker), the **export libraries** (docx, jsPDF, plus native canvas/Blob), and a **Service Worker + Cache API** for offline use.

This roster is based on [`PROJECT-SCOPE.md`](../PROJECT-SCOPE.md) §9 (agent team) and the research in this folder.
Personalities and models are set in the next step (`docs/agent-brains.md`), so they are not repeated here.

## Who is on the team, and why only these roles

A browser-only static app needs **no** backend engineer, database administrator, API/auth engineer, cloud or DevOps platform engineer, or ML-training engineer.
- There is no server to build, no key to protect, and no model to train.
- "Ops" here is just Netlify headers and a live check.

What it **does** need:
- people for each browser technology (CV, Wasm/workers, storage, OCR, file formats, offline)
- design (UI and UX)
- proof (evaluation and QA)
- deploy
- the graded deliverables (paper and pitch)
- someone to run the team, and someone to build the team

| # | Agent (`.claude/agents/<name>.md`) | Group | Required by prompt? | In scope §9? |
|---|---|---|---|---|
| 1 | `orchestrator` | Lead | **Required** | yes |
| 2 | `meta-agent` | Lead | **Required** | new |
| 3 | `opencv-expert` | Build | **Required** | yes |
| 4 | `wasm-expert` | Build | **Required** | yes |
| 5 | `indexeddb-expert` | Build | **Required** | yes |
| 6 | `ocr-expert` | Build | added (OCR) | yes |
| 7 | `export-expert` | Build | added (export libraries) | yes |
| 8 | `pwa-offline-expert` | Build | added (Service Worker) | new: takes the Service Worker from `wasm-expert` |
| 9 | `ui-designer-apple-liquid-glass` (**Sable**) | Design | **Required** | replaces `ui-designer` |
| 10 | `ux-designer-apple-hig` (**Wren**) | Design | **Required** | new |
| 11 | `eval-analyst` | Test | needed for rubric 1.4 | yes |
| 12 | `qa-tester` | Test | needed for every milestone | yes |
| 13 | `netlify-deploy` | Deploy | needed (static site on Netlify) | yes |
| 14 | `pitch-and-paper-writer` | Deliverables | needed (rubric parts 2 and 3) | yes |

## 1. The roles, one line each

### Lead
1. **`orchestrator`**: runs the team. It plans each milestone from scope §11, writes the briefs, delegates to the right expert, reviews the work, has `qa-tester` verify it, and logs honestly who did what in `docs/orchestrator-log.md` and `docs/handoff-log.md` before pushing to `main`.
2. **`meta-agent`**: builds and maintains the team itself. It writes and audits every agent file, skill (`SKILL.md`) and `knowledge/<agent>/` folder, so that roles, skills and sources stay consistent with this roster and the scope.

### Build
3. **`opencv-expert`**: the computer-vision engineer. It owns `js/cv/*`: board detection (Canny → contours → approxPolyDP, Hough fallback), perspective warp, shadow and glare clean-up, the B/W and colour scan, the editor filters, and tracing ink to SVG paths.
4. **`wasm-expert`**: the performance and memory hawk. It owns `js/cv-worker.js` and the worker client: loading the official opencv.js 4.13.0 in the worker, the `ready` handshake (no thenable trap), the message protocol with transferred buffers, Mat cleanup (`matsAlive` = 0), the watchdog, and per-stage timings.
5. **`indexeddb-expert`**: the careful data steward. It owns `js/db.js`: the schema and versions, sessions holding image Blobs, settings, the history list, delete, Reset app data, storage estimate and persistence, and history export.
6. **`ocr-expert`**: the text-recognition specialist. It owns `js/ocr/*`: self-hosted Tesseract.js in its own worker, preprocessing for OCR, word boxes and confidence, the selectable text layer aligned over the image, and the editable text.
7. **`export-expert`**: the file-format craftsman. It owns `js/export/*`: PNG, JPG, WebP, SVG, TXT, Markdown, DOCX (`docx`), and PDF including the searchable PDF (`jsPDF` / Tesseract PDF), all produced on the device.
8. **`pwa-offline-expert`**: the offline specialist. It owns `sw.js` and `manifest.webmanifest`: a versioned Cache API pre-cache of HTML, JS, Wasm and traineddata, old caches cleaned up on `activate`, update flow, reopen-offline, and its part of Reset.

### Design
9. **`ui-designer-apple-liquid-glass` (Sable)**: the Apple-style visual designer who also builds the UI layer. Sable owns `index.html`, `how-it-works.html`, `css/style.css` and the UI wiring in `js/app.js`: Liquid Glass materials (translucency, depth, with readable fallbacks), type, colour, motion, the corner handles and the before/after toggle.
10. **`ux-designer-apple-hig` (Wren)**: the Apple Human Interface Guidelines interaction designer. Wren owns the user flow from photo to library (Jonathan's ~20-minute problem down to seconds), feedback and loading states, microcopy, error and help text, accessibility (keyboard, screen reader, contrast, reduced motion), and the phone-first touch layout. Wren reviews every screen Sable builds.

### Test
11. **`eval-analyst`**: honest about the numbers. It owns `testset/` (at least 20 labelled photos, synthetic ones clearly marked), the labelling page, `eval/` (corner error, WER/CER raw vs cleaned, timings), `results.json`, and the two failure-case write-ups on the How-it-works page.
12. **`qa-tester`**: the skeptic, and **read-only**. At the end of each milestone it runs `tests/smoke.mjs` (Playwright, locally and against the live site), walks the rubric and acceptance criteria item by item, and checks the phone, offline mode and a clean console.

### Deploy
13. **`netlify-deploy`**: terse static-hosting DevOps. It owns `netlify.toml` (publish root, no build), the headers (`application/wasm`, immutable cache for `js/vendor/*`, `no-cache` for app code and `sw.js`, security headers), the GitHub → Netlify link, and the live check.

### Deliverables
14. **`pitch-and-paper-writer`**: a clear storyteller for a smart non-expert. It owns `deliverables/paper/` (exactly 2 pages plus references, real numbers from the evaluation) and `deliverables/pitch/` (10 slides, 7 minutes, demo kit). It never invents user facts or results.

## 2. Skills, and which agents share each one

Skills live in `.claude/skills/<name>/SKILL.md` and are listed in each agent's `skills:` field.
**Bold** marks the skill's *owner*, who writes and maintains it; the other agents use it.
The 12 skills from scope §9 are kept under the same names. ★ marks a new skill.

### Team and process

| Skill | What it covers | Shared by |
|---|---|---|
| ★ `agent-authoring` | How to write an agent file (front-matter, tools, `skills:`), a `SKILL.md`, and a `knowledge/<agent>/` folder with cited sources | **meta-agent**, orchestrator |
| ★ `handoff-protocol` | Brief → work → handoff note → review; logging in `docs/orchestrator-log.md` and `docs/handoff-log.md`; honest about which work ran as a subagent | **orchestrator**, meta-agent, *all specialists* |
| ★ `honest-reporting` | Never invent Jonathan's numbers, test results or "one thing I fixed myself"; synthetic data is always labelled; report failures | **orchestrator**, eval-analyst, qa-tester, pitch-and-paper-writer |
| `rubric-check` | Walk the 300-point rubric and the submission checklist (scope §16) item by item | **qa-tester**, orchestrator, pitch-and-paper-writer |

### Computer vision and WebAssembly

| Skill | What it covers | Shared by |
|---|---|---|
| ★ `opencv-loading` | Self-host the **official 4.13.0** opencv.js; load it in the worker; the two readiness conditions; check functions exist ("build-dependent") | **wasm-expert**, opencv-expert, netlify-deploy, pwa-offline-expert |
| `opencv-thenable-trap` | Never `await` or resolve with the Emscripten Module; readiness by callback only | **wasm-expert**, opencv-expert, ocr-expert |
| `mat-cleanup` | `track()`/`release()` in `finally`; `matsAlive` = 0; allocate before taking `.data` views; `Uint8ClampedArray` writes | **wasm-expert**, opencv-expert, qa-tester |
| `worker-messaging` | `{type:'ready'}`, request ids, transferred `ImageData`, one request in flight, coalesced sliders, watchdog, `{type:'error'}` | **wasm-expert**, opencv-expert, ocr-expert, ui-designer-apple-liquid-glass |
| ★ `board-detection` | Gray → GaussianBlur → Canny → findContours → approxPolyDP → largest convex quad; Hough fallback; corner ordering | **opencv-expert**, eval-analyst |
| `perspective-warp` | `getPerspectiveTransform` + `warpPerspective`; output size from the edge lengths; corner order TL, TR, BR, BL | **opencv-expert**, ui-designer-apple-liquid-glass (corner handles) |
| ★ `whiteboard-cleanup` | Background division (shadow/glare), auto-levels, `adaptiveThreshold` B/W scan, HSV marker-colour masks, denoise/sharpen | **opencv-expert**, ocr-expert |
| ★ `ink-vectorize` | Ink mask → contours → approxPolyDP → SVG paths | **opencv-expert**, export-expert |
| ★ `image-input` | File upload, `<input capture>`, webcam (`getUserMedia`), samples; EXIF orientation via `createImageBitmap`; downscale to ≤ 1600 px for preview; HEIC error message | **ui-designer-apple-liquid-glass**, opencv-expert, wasm-expert, ux-designer-apple-hig |
| ★ `pipeline-timing` | `performance.now()` per stage (load, detect, warp, clean, OCR, export); fps meter; shown in the UI and the evaluation | **wasm-expert**, opencv-expert, ocr-expert, export-expert, eval-analyst, qa-tester, ux-designer-apple-hig |

### OCR and exports

| Skill | What it covers | Shared by |
|---|---|---|
| `ocr-preprocessing` | What to feed Tesseract: the flattened, background-divided, levelled grayscale image with a white background | **ocr-expert**, opencv-expert, eval-analyst |
| `tesseract-text-layer` | Self-hosted Tesseract.js (worker, core Wasm, `eng.traineddata`, IndexedDB cache); words, boxes, confidence; the selectable overlay aligned to the image | **ocr-expert**, ui-designer-apple-liquid-glass, export-expert |
| `export-formats` | PNG/JPG/WebP (`canvas.toBlob`), SVG, TXT, MD, DOCX (`docx`), PDF and searchable PDF; full-resolution render; download naming | **export-expert**, ocr-expert, ux-designer-apple-hig |

### Storage, offline and deploy

| Skill | What it covers | Shared by |
|---|---|---|
| `indexeddb-crud` | Schema v1 (`sessions` with Blobs + `createdAt` index, `settings`); short transactions (no `await` mid-transaction); add, list, get, delete | **indexeddb-expert**, ui-designer-apple-liquid-glass, export-expert |
| ★ `indexeddb-versioning` | `onupgradeneeded`, `oldVersion` migrations, `onblocked`, `onversionchange` → `close()`, `VersionError` | **indexeddb-expert**, pwa-offline-expert, qa-tester |
| ★ `storage-quota` | `navigator.storage.estimate()` / `persist()`, `QuotaExceededError`, eviction, "refresh survives ≠ backup", so export is the backup | **indexeddb-expert**, pwa-offline-expert, ux-designer-apple-hig |
| ★ `reset-app-data` | Close and `deleteDatabase('boardsnap-db')`, clear Tesseract's language cache, delete the SW caches, reset the UI; with a confirmation | **indexeddb-expert**, pwa-offline-expert, ocr-expert, ux-designer-apple-hig |
| `service-worker-cache` | Versioned pre-cache, cache-first for `js/vendor/*`, network-first for app code, cleanup on `activate`, update prompt, offline reopen | **pwa-offline-expert**, wasm-expert, netlify-deploy, qa-tester |
| ★ `self-hosted-vendor` | No runtime CDNs; versioned folder names; version, SHA-256 and licence in `js/vendor/README.md`; no image ever leaves the device | **netlify-deploy**, wasm-expert, ocr-expert, export-expert, pwa-offline-expert, qa-tester |
| `netlify-deploy` | `netlify.toml`, `application/wasm`, cache headers, security/CSP headers, GitHub `main` → Netlify, checking headers on the live site | **netlify-deploy**, pwa-offline-expert, qa-tester |
| ★ `devtools-troubleshooting` | The 11 hang causes and the Chrome DevTools fixes (Application → IndexedDB, Service Workers, Cache Storage, Clear site data); user help text | **qa-tester**, wasm-expert, indexeddb-expert, pwa-offline-expert, netlify-deploy, ux-designer-apple-hig |

### Design

| Skill | What it covers | Shared by |
|---|---|---|
| ★ `apple-liquid-glass-ui` | Liquid Glass look in plain CSS: translucent layers (`backdrop-filter`) with solid fallbacks, depth, rounded geometry, system font stack, restrained colour, motion | **ui-designer-apple-liquid-glass**, ux-designer-apple-hig |
| ★ `apple-hig-ux` | HIG principles for a one-task tool: clarity, deference, feedback; progressive disclosure of the editor; empty/loading/error states; microcopy | **ux-designer-apple-hig**, ui-designer-apple-liquid-glass, pitch-and-paper-writer |
| ★ `accessibility` | Labels, `aria-live` status, keyboard-operable corner handles, contrast ≥ 4.5:1 **including on glass**, `prefers-reduced-motion` / `prefers-reduced-transparency`, focus order | **ux-designer-apple-hig**, ui-designer-apple-liquid-glass, qa-tester |
| ★ `responsive-touch` | Phone-first layout, touch targets ≥ 44 pt, pointer events for dragging corners, safe areas, the camera input on iOS and Android | **ui-designer-apple-liquid-glass**, ux-designer-apple-hig, qa-tester |

### Test and deliverables

| Skill | What it covers | Shared by |
|---|---|---|
| `eval-metrics` | Corner error (% of the diagonal), WER/CER and word accuracy raw vs cleaned, timing summary, failure cases | **eval-analyst**, opencv-expert, ocr-expert, pitch-and-paper-writer |
| ★ `smoke-testing` | Playwright smoke test (local server and `BASE_URL` live): ready, detect, matsAlive 0, OCR, all exports, refresh survives, offline reopen, clean console | **qa-tester**, eval-analyst, netlify-deploy |
| ★ `paper-and-pitch` | 2-page paper format; a 10-slide, 7-minute pitch; the before/after story of Jonathan; every number traced to `eval/results.json` | **pitch-and-paper-writer**, orchestrator |

**Totals:** 14 agents and 32 skills (the 12 from scope §9 plus 20 new). Every skill has exactly one owner, and every agent owns at least one skill.

## 3. The same mapping, agent by agent

| Agent | Skills (`skills:` field) |
|---|---|
| orchestrator | handoff-protocol, honest-reporting, rubric-check, agent-authoring, paper-and-pitch |
| meta-agent | agent-authoring, handoff-protocol |
| opencv-expert | board-detection, perspective-warp, whiteboard-cleanup, ink-vectorize, opencv-loading, opencv-thenable-trap, mat-cleanup, worker-messaging, image-input, pipeline-timing, ocr-preprocessing, eval-metrics, handoff-protocol |
| wasm-expert | opencv-loading, opencv-thenable-trap, mat-cleanup, worker-messaging, pipeline-timing, image-input, service-worker-cache, self-hosted-vendor, devtools-troubleshooting, handoff-protocol |
| indexeddb-expert | indexeddb-crud, indexeddb-versioning, storage-quota, reset-app-data, devtools-troubleshooting, handoff-protocol |
| ocr-expert | ocr-preprocessing, tesseract-text-layer, whiteboard-cleanup, opencv-thenable-trap, worker-messaging, pipeline-timing, export-formats, reset-app-data, self-hosted-vendor, eval-metrics, handoff-protocol |
| export-expert | export-formats, ink-vectorize, tesseract-text-layer, indexeddb-crud, pipeline-timing, self-hosted-vendor, handoff-protocol |
| pwa-offline-expert | service-worker-cache, opencv-loading, indexeddb-versioning, storage-quota, reset-app-data, self-hosted-vendor, netlify-deploy, devtools-troubleshooting, handoff-protocol |
| ui-designer-apple-liquid-glass (Sable) | apple-liquid-glass-ui, responsive-touch, image-input, apple-hig-ux, accessibility, worker-messaging, perspective-warp, tesseract-text-layer, indexeddb-crud, handoff-protocol |
| ux-designer-apple-hig (Wren) | apple-hig-ux, accessibility, apple-liquid-glass-ui, responsive-touch, image-input, pipeline-timing, storage-quota, reset-app-data, export-formats, devtools-troubleshooting, handoff-protocol |
| eval-analyst | eval-metrics, smoke-testing, board-detection, ocr-preprocessing, pipeline-timing, honest-reporting, handoff-protocol |
| qa-tester | rubric-check, smoke-testing, devtools-troubleshooting, mat-cleanup, indexeddb-versioning, service-worker-cache, self-hosted-vendor, netlify-deploy, accessibility, responsive-touch, pipeline-timing, honest-reporting, handoff-protocol |
| netlify-deploy | netlify-deploy, self-hosted-vendor, opencv-loading, service-worker-cache, smoke-testing, devtools-troubleshooting, handoff-protocol |
| pitch-and-paper-writer | paper-and-pitch, eval-metrics, rubric-check, apple-hig-ux, honest-reporting, handoff-protocol |

## 4. Who owns which files (no two agents own the same file)

| Agent | Owns |
|---|---|
| orchestrator | `docs/orchestrator-log.md`, `docs/handoff-log.md`, milestone plans, README summary |
| meta-agent | `.claude/agents/*`, `.claude/skills/*`, `knowledge/*/README.md` structure, `docs/expert-roster.md`, `docs/agent-brains.md` |
| opencv-expert | `js/cv/*` |
| wasm-expert | `js/cv-worker.js`, `js/cv-client.js`, `js/vendor/opencv-4.13.0/`, `js/vendor/README.md` (OpenCV entry) |
| indexeddb-expert | `js/db.js` |
| ocr-expert | `js/ocr/*`, `js/vendor/tesseract-*` |
| export-expert | `js/export/*`, `js/vendor/docx-*`, `js/vendor/jspdf-*` |
| pwa-offline-expert | `sw.js`, `manifest.webmanifest`, `icons/` |
| Sable | `index.html`, `how-it-works.html`, `css/style.css`, `js/app.js` |
| Wren | `docs/ux-spec.md` (flows, states, microcopy, accessibility checklist), help text; reviews Sable's screens |
| eval-analyst | `testset/`, `eval/`, `samples/` |
| qa-tester | `tests/` (read-only on everything else) |
| netlify-deploy | `netlify.toml` |
| pitch-and-paper-writer | `deliverables/` |

## 5. Changes from scope §9 (for the log)
- **Added `meta-agent`, Sable and Wren** (the owner asked for them). `ui-designer` is replaced by the Sable/Wren pair: Sable builds the visual layer, Wren designs and reviews the experience.
- **Added `pwa-offline-expert`.** The Service Worker moves from `wasm-expert` to its own owner, because offline, caching and update are a separate concern, and wasm-expert already owns loading, messaging, memory and timings.
- **20 new skills** fill the gaps in scope §9: OpenCV loading, detection, clean-up, vectorizing, input, timing, IndexedDB versioning, quota, reset, vendoring, DevTools troubleshooting, design, accessibility, smoke testing and deliverables.
- **Still to research before the knowledge step:** official docs for Tesseract.js, `docx`, jsPDF, Service Worker / Cache API, `getUserMedia`, and Apple's HIG / Liquid Glass. These become `docs/06`–`docs/09`.
