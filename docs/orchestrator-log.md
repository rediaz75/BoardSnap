# Orchestrator log

Honest record of who did what. "Main session" = the Claude Code session acting as orchestrator and doing the work
itself; "subagent" = work run as a separate Claude Code subagent from `.claude/agents/`.

## 2026-12-11: M0–M6 compressed (deadline Dec 13)
Owner decisions: working alone; named user **Jonathan** (~20 min re-typing per class); everything due **Dec 13, 2026**;
push to `main` approved; Netlify site `boardsnap.netlify.app`. Because of the two-day deadline the milestones were
compressed and the main session did the build itself, using the agent definitions and skills as checklists.

| Milestone | What was done | Who | Verified by |
|---|---|---|---|
| M0 | `CLAUDE.md`, 11 agents, 12 skills, `knowledge/<agent>/` notes with sources, `docs/research-notes.md`; decisions recorded in `PROJECT-SCOPE.md` §2 | Main session | File review |
| M1 | Vendored OpenCV.js 4.10, Tesseract.js 5.1.1 + core + eng model, docx 9.5.1, jsPDF 2.5.2 with SHA-256 + licences; page skeleton, worker `ready`, upload/camera/webcam/sample | Main session (wasm-expert, ui-designer roles) | Smoke test |
| M2 | Board detection (Canny contours, bright-region contours, Hough fallback, inner-frame snap), perspective warp, background-division clean-up, auto-levels, adaptive threshold, HSV colour labels, before/after, timings, `matsAlive` | Main session (opencv-expert role) | Node harness on 25 synthetic photos: detection 21/25 → tuned → 25/25 |
| M3 | Tesseract worker (self-hosted), selectable text layer, editable text, TXT/MD | Main session (ocr-expert role) | Smoke test |
| M4 | DOCX, searchable PDF, text PDF, SVG trace, image exports; mini editor (levels, brightness/contrast, saturation, sharpen, blur, bilateral denoise, rotate) | Main session (export-expert role) | Smoke test downloads every format |
| M5 | IndexedDB history (open/delete/export/import), Reset (DB + Tesseract cache + caches + SW), Service Worker offline | Main session (indexeddb-expert role) | Smoke test: refresh survives, reopen restores text, offline reload |
| M6 | Synthetic test-set generator (25 labelled photos), labelling tool for real photos, `eval/run-eval.mjs`, `results.json`, How-it-works page, two failure cases written after inspecting outputs | Main session (eval-analyst role) | Eval run 2026-12-11 |

Bugs found and fixed during the build
- `mat.data` views taken before allocating new Mats could be detached by wasm memory growth; allocation reordered (cleanup.js).
- `Uint8Array` pixel writes wrapped above 255; writes now go through a `Uint8ClampedArray` view.
- The worker reported `matsAlive` before releasing the request's Mats (smoke test showed 25); now it releases first.
- Bright-region detection leaked into bright walls (4/25 wrong); added photo-corner/two-side penalties and inner-frame snapping.

Open items for the owner
- ≥ 20 **real** whiteboard photos (label with `testset/label.html`) so results are not synthetic-only.
- Link the repo to the Netlify site `boardsnap` (Netlify dashboard → Add new site → Import from GitHub → `rediaz75/BoardSnap`, branch `main`, publish directory `.`).
- Phone test (camera + upload) on the live URL.
- "One thing I fixed or changed myself" for the paper.
