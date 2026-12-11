# BoardSnap: CAI 2840 Final Project (MDC)
Whiteboard photo → flattened, cleaned image → selectable/editable text (OCR) → export PNG/JPG/WebP/SVG/TXT/MD/DOCX/PDF.
Runs 100 % in the browser: OpenCV.js 4.13.0 + Tesseract.js 7 (WebAssembly) in Web Workers, IndexedDB, Service Worker; static site on Netlify; GitHub `main`.
Live: https://boardsnap.netlify.app · Repo: https://github.com/rediaz75/BoardSnap

**Read `PROJECT-SCOPE.md` first.** It holds the full rubric (§16), architecture rules (§7), milestones (§11) and evaluation plan (§8). Research notes are in `docs/` (index: `docs/README.md`); the team is defined in `docs/expert-roster.md`.

## Decisions (owner, 2026-12-11)
- The owner works **alone**. Named user: **Jonathan**, who spends **~20 minutes** re-typing board notes after class.
- **Everything is due Dec 13, 2026.** Stretch goals are out unless the required work is done.
- Push to `main` after each milestone (owner approved). Netlify site: `boardsnap.netlify.app`.
- Self-host the **official OpenCV 4.13.0 `opencv.js`**.
- Course PDFs stay local (`docs/course/*.pdf` is git-ignored) until the owner agrees to publish them.

## The team
14 project subagents in `.claude/agents/`, 32 project skills in `.claude/skills/<skill-name>/SKILL.md`. Each agent's `skills:` field preloads its skills (roster §3). Every skill has one owner; every file has one owner (roster §4). Names, models and personalities: `docs/agent-brains.md`.

**Knowledge.** Every agent has `knowledge/<agent>/docs/` (notes from the official documentation, each with its source link) and `knowledge/<agent>/examples/` (small worked examples that were run). Each agent file's **Before you answer** section says: read every file in that folder first and prefer it over memory. Index and how to re-run the examples: `knowledge/README.md`.

| Agent (name, model) | Role | Owns |
|---|---|---|
| `orchestrator` (Morgan, opus) | Runs the team: plans, briefs, routes handoffs, reviews, logs, pushes | `docs/orchestrator-log.md`, `docs/handoff-log.md` |
| `meta-agent` (Quinn, sonnet) | Builds and audits agents, skills, knowledge folders | `.claude/agents/`, `.claude/skills/`, `docs/agent-brains.md` |
| `opencv-expert` (Iris, opus) | Detection, warp, clean-up, filters, vectorizing | `js/cv/*` |
| `wasm-expert` (Rex, opus) | opencv.js loading in the worker, protocol, memory, timings | `js/cv-worker.js`, `js/cv-client.js`, `js/vendor/opencv-4.13.0/` |
| `indexeddb-expert` (Hazel, sonnet) | Schema, sessions, history, Reset, quota | `js/db.js` |
| `ocr-expert` (Lexi, sonnet) | Tesseract.js, preprocessing, text layer | `js/ocr/*`, `js/vendor/tesseract-7.0.0/` |
| `export-expert` (Felix, sonnet) | PNG/JPG/WebP/SVG/TXT/MD/DOCX/PDF | `js/export/*`, `js/vendor/docx-*`, `js/vendor/jspdf-*` |
| `pwa-offline-expert` (Otto, sonnet) | Service Worker, caches, manifest, offline | `sw.js`, `manifest.webmanifest`, `icons/` |
| `ui-designer-apple-liquid-glass` (Sable, sonnet) | Apple-style visual design, builds the UI layer | `index.html`, `how-it-works.html`, `resources.html`, `css/style.css`, `js/app.js` |
| `ux-designer-apple-hig` (Wren, sonnet) | HIG flows, states, copy, accessibility; reviews Sable | `docs/ux-spec.md`, help text |
| `eval-analyst` (Vera, sonnet) | Test set, metrics, `results.json`, failure cases | `testset/`, `eval/`, `samples/` |
| `qa-tester` (Tom, haiku) | Skeptic; read-only outside `tests/`; smoke test + rubric | `tests/` |
| `netlify-deploy` (Dex, haiku) | `netlify.toml`, headers, live check | `netlify.toml` |
| `pitch-and-paper-writer` (Nora, opus) | 2-page paper, 10-slide pitch | `deliverables/` |

## How the team works
- **Work goes through the orchestrator.** Start each milestone with `@orchestrator` (or run the whole session as it: `claude --agent orchestrator`). It plans from scope §11, briefs the owners, reviews, has `qa-tester` verify, logs and pushes.
- **The orchestrator runs experts in parallel.** Briefs that touch different files and don't depend on each other go out together (several Agent calls in one message), for example `opencv-expert` + `indexeddb-expert` + Sable at once. Work that depends on another agent's output waits for that agent's handoff.
- **Agents hand work to each other through the orchestrator.** A specialist never calls or messages another specialist. It ends its task with a HANDOFF note (skill `handoff-protocol`); if the note says "Needs from others", the orchestrator briefs that agent with the request. Notes are kept in `docs/handoff-log.md`.
- **Honest log.** `docs/orchestrator-log.md` says, for every step, which work ran as separate subagents, which the main session did itself, which batches ran in parallel, and the QA result.
- One milestone at a time (§11). Each ends with `node tests/smoke.mjs` passing, a log entry, and a push to `main`.
- Never invent the named user's costs, test results, or "one thing I fixed myself". Synthetic test images are always labelled synthetic.

## Non-negotiable technical rules
- OpenCV.js only inside `js/cv-worker.js`; never `await cv` (thenable trap); post `{type:'ready'}`; controls disabled until ready.
- Every cv.Mat/MatVector through `scope.track()` + `release()` in `finally`; `matsAlive` must be 0 (shown in the UI).
- Allocate Mats **before** taking `mat.data` views (Wasm memory growth detaches old views); write pixels through `Uint8ClampedArray`.
- Transfer ImageData buffers; one request in flight; coalesce slider input; UI never freezes (fps meter visible).
- Self-host every library and model (no runtime CDNs; see `js/vendor/README.md`). No user image leaves the device.
- Show per-stage timings. Console clean in Chrome. Works on laptop + phone first try.
- Liquid Glass only on controls, never on the board image; contrast ≥ 4.5:1 and 44 px targets (docs/09).

## Commands (available once the milestones that add them are done)
- Local server: `node tests/serve.mjs 8080` → http://127.0.0.1:8080/
- Smoke test: `node tests/smoke.mjs` (or `BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs`)
- Evaluation: `node eval/run-eval.mjs` → `eval/results.json` (shown on `how-it-works.html`)
