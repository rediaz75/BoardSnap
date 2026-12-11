# BoardSnap: Project Scope (CAI 2840 Final Project)

> **Whiteboard photo → clean, flattened image → editable text and vector drawing, entirely in the browser.**
> Working name "BoardSnap". Rename it freely (see §2).

This document is the **single source of truth** for a fresh Claude Code session.
It contains the full assignment rubric, the professor's technical guidance, the
product scope, the architecture, the agent team, the milestones and the
evaluation plan. Copy it into the new repository as `PROJECT-SCOPE.md`, and
create `CLAUDE.md` from §17.

---

## Table of contents
1. [How to use this document](#1-how-to-use-this-document)
2. [Open decisions (fill in before or during M0)](#2-open-decisions)
3. [The problem and the named user](#3-the-problem-and-the-named-user)
4. [What the app does: user flow](#4-what-the-app-does-user-flow)
5. [Feature list (MVP vs stretch)](#5-feature-list)
6. [Computer vision pipeline and rubric technique mapping](#6-computer-vision-pipeline-and-technique-mapping)
7. [Architecture and technical rules](#7-architecture-and-technical-rules)
8. [Evaluation plan (test set, metrics, "How it works" page)](#8-evaluation-plan)
9. [Agent team, skills and knowledge folders](#9-agent-team-skills-and-knowledge)
10. [Repository structure](#10-repository-structure)
11. [Milestones with acceptance criteria](#11-milestones)
12. [Paper plan (two pages, six headings)](#12-paper-plan)
13. [Pitch plan (ten slides, seven minutes)](#13-pitch-plan)
14. [Risks and mitigations](#14-risks-and-mitigations)
15. [Lessons carried over from the Coin Counter project](#15-lessons-from-coin-counter)
16. [**Full assignment text and rubric (verbatim requirements)**](#16-full-assignment-requirements)
17. [Starter `CLAUDE.md` for the new repo](#17-starter-claudemd)
18. [First prompts for the new session](#18-first-prompts)

---

## 1. How to use this document
1. Create a new GitHub repository (see §2; the rubric requires a **public** repo).
2. Open a new Claude Code session on that repository.
3. Add this file as `PROJECT-SCOPE.md` and the professor's files under `docs/course/` (see §18).
4. Give the first prompt in §18. The orchestrator creates `CLAUDE.md` from §17, the
   agent team, the skills and the knowledge folders, then builds milestone by milestone.
5. Every milestone ends with: the smoke test passing, an entry in `docs/orchestrator-log.md`, and a push to `main`.

---

## 2. Open decisions
The new session must **ask the owner** about any item still marked `TBD` before the milestone that needs it.

| # | Decision | Default if not answered | Needed by |
|---|---|---|---|
| D1 | App name | **BoardSnap** ✅ decided 2026-12-11 | M0 |
| D2 | GitHub repo name | ✅ `rediaz75/BoardSnap` (public). Owner approved pushing to `main` each milestone | M0 |
| D3 | Student name(s); team members and who built what | ✅ Working **alone** (owner: rediaz75); full name still needed for paper/title slide | M7 paper/pitch |
| D4 | **The named real user** (a real teacher/student the owner knows, first name OK) | ✅ **Jonathan**; re-typing the board notes takes him **about 20 minutes** | M1 README, M7 |
| D5 | Primary language for OCR | English (`eng`) only | M2 |
| D6 | Handwriting upgrade (TrOCR via ONNX Runtime Web)? | **No** (stretch only, after M6) | M6+ |
| D7 | Test-set photos: owner's own whiteboard photos | Owner supplies ≥ 20 real photos; synthetic photos only as a top-up, clearly labelled | M5 |
| D8 | Deadlines | ✅ **Everything (app, pitch slides, paper) due Dec 13, 2026.** Milestones compressed; stretch goals dropped | – |
| D9 | Netlify site name | ✅ `https://boardsnap.netlify.app` | M1 |
| D10 | Business model numbers for the pitch (price, market) | Researched by the pitch agent with dated sources | M7 |
| D11 | Which opencv.js build to self-host | ✅ **Official OpenCV 4.13.0 `opencv.js`** (owner, 2026-12-11) | M1 |
| D12 | Agent team | ✅ See `docs/expert-roster.md` (adds meta-agent, Sable (UI), Wren (UX) and a Service Worker/offline expert to §9) | M0 |

---

## 3. The problem and the named user

**Primary user (persona to be replaced by a real person, D4):**
A community-college instructor (or student) who writes on a whiteboard every class.
At the end of class they snap a phone photo of the board to keep or share the notes.

**What it costs them today:**
- Photos are taken at an angle, with glare from the lights and dim corners, so they are hard to read later.
- Re-typing the notes for students or the LMS takes **~10–20 minutes per class**.
  *(Measure this with the real user; do not invent it. Time one re-typing session.)*
- Students with visual impairments, and students who missed class, get an unreadable photo, or nothing.
- What they do now: email the raw photo, re-type by hand, or use a cloud scanner app that
  uploads the photo to a server (a privacy concern for classroom content).

**The change the app makes (pitch slide 1, max 12 words), draft:**
> "Turn any whiteboard photo into clean, searchable class notes in seconds."

**Secondary users:** students photographing the board, meeting facilitators, tutors.

---

## 4. What the app does: user flow
1. **Open** the Netlify URL on a laptop or phone. No sign-in, no setup, works offline after the first visit.
2. **Input:** upload a photo, take one with the phone camera (`<input capture>`), use the **webcam**, or **Try a sample**.
3. **Auto-detect the board.** The app finds the whiteboard's four corners and shows them as draggable handles.
4. **Flatten.** A perspective warp produces a straight-on, rectangular view.
5. **Clean up.** One click removes shadows and glare, whitens the background, and keeps the marker colours.
   A before/after toggle shows the difference.
6. **Fine-tune (mini editor):** brightness, contrast, saturation, levels, sharpen, blur, denoise, rotate 90°, crop.
7. **Read text (OCR).** Recognized words appear as a **selectable text layer** over the image and in
   an **editable text box** so the user can correct mistakes. Each word shows a confidence highlight.
8. **Export** in any format: PNG, JPG, WebP, **SVG (traced vector)**, **TXT**, **Markdown**,
   **Word (.docx)**, **PDF** (text-only or **searchable PDF** with the image and an invisible text layer).
9. **History:** every session (original, cleaned image, text, settings) is saved in **IndexedDB**;
   it survives a refresh, can be reopened, deleted individually, exported, and cleared
   with **Reset app data**.

---

## 5. Feature list

### MVP (must ship, maps directly to rubric points)
| Feature | Why |
|---|---|
| Upload / camera / webcam / sample input | Rubric 1.3 "Runs on the user's own photo, upload or webcam" (20 pts) |
| Auto board detection + manual corner adjustment | Technique B (Lab 11) + robustness for the failure cases |
| Perspective flatten | Technique B (Lab 11) |
| Shadow/glare removal, adaptive threshold, colour-preserving clean-up | Techniques A (Labs 01–02, 03, 08) |
| OCR with selectable text overlay + editable text | Technique C (Lab 19) |
| Exports: PNG, JPG, TXT, MD, PDF (searchable), DOCX, SVG | The user's "after" picture; the demo's payoff |
| IndexedDB history + Reset app data | Course pillar ("IndexedDB remembers what the tab forgets") |
| "How it works" page with ≥ 20-image test set, scores, 2 failure cases | Rubric 1.4 (25 pts) + paper (20 pts) |
| Works on phone + laptop, first try, offline after first load | Rubric 1.5 (20 pts) + professor's slide 9 |
| Live pipeline timings shown in the UI | Professor's slide 5: "Measure the pipeline, not the slogan" |

### Manual editor (keep small)
Brightness, contrast, saturation, levels (black/white/gamma), sharpen (unsharp mask), blur,
denoise, rotate 90°, crop. All run in the OpenCV worker on a downscaled preview and are
applied at full resolution on export.

### Stretch (only after M6, in this order)
1. Handwriting OCR upgrade (TrOCR-small via ONNX Runtime Web), behind a "Handwriting mode (beta, large download)" toggle.
2. Batch mode: several board photos → one multi-page PDF / DOCX.
3. Markdown structure detection (headings by text height, bullets, numbered lists).
4. Colour-separated SVG layers (one `<g>` per marker colour).
5. Export/import the whole history as a `.zip` (professor's slide 10: "Storage: export it").

### Explicitly out of scope
Accounts, cloud sync, server-side processing, uploading user photos anywhere, math-formula recognition, video.

---

## 6. Computer vision pipeline and technique mapping

```
photo ─► downscale (long side ≤ 1600 px for processing; full-res kept for export)
      ─► [A] grayscale + GaussianBlur + Canny edges               (Lab 08)
      ─► [B] findContours → approxPolyDP → largest convex quad     (Lab 05)
             fallback: [B] HoughLinesP → intersect 4 dominant lines (Lab 09)
      ─► user can drag corners
      ─► [B] getPerspectiveTransform + warpPerspective              (Lab 11)
      ─► [A] background estimation (large-kernel morphology / blur) ÷ image
             = shadow & glare removal (pixel arithmetic)            (Labs 01–02)
      ─► [A] adaptiveThreshold → clean ink mask                     (Labs 01–02)
      ─► [A] HSV colour segmentation → keep blue/red/green/black ink (Lab 03)
      ─► [A] optional denoise (fastNlMeans / median) + unsharp mask  (Labs 08, 10)
      ├─► [C] OCR (Tesseract.js, LSTM) on the cleaned image → words + boxes + confidence (Lab 19)
      ├─► [B] ink mask → findContours → approxPolyDP → SVG paths    (Lab 05)
      └─► exports (PNG/JPG/WebP/SVG/TXT/MD/DOCX/PDF) + IndexedDB
```

### Rubric requirement: "≥ 3 techniques from ≥ 2 groups, each doing real work"
This plan uses techniques from **all three** groups. Each must stay visible in the UI and README.

| Group | Technique (course lab) | Real work it does in BoardSnap | File (planned) |
|---|---|---|---|
| A | Pixel arithmetic, thresholding (global & adaptive) and masks (Labs 01–02) | Shadow/glare removal by background division; adaptive threshold for the ink mask | `js/cv/cleanup.js` (in worker) |
| A | Histograms and colour segmentation (Lab 03) | Auto-levels from the histogram; keep marker colours via HSV masks | `js/cv/cleanup.js` |
| A | Filtering: blur, sharpen and edge detection (Lab 08) | Canny edges to find the board; unsharp mask for the editor | `js/cv/detect-board.js`, `js/cv/editor.js` |
| A | Image restoration: denoising (Lab 10) | Denoise slider / auto-denoise before OCR | `js/cv/editor.js` |
| B | Contours, counting and shape measurement (Lab 05) | Find the board quadrilateral; trace ink to SVG | `js/cv/detect-board.js`, `js/cv/vectorize.js` |
| B | Lines with the Hough transform (Lab 09) | Fallback board detection when the frame edge is broken | `js/cv/detect-board.js` |
| B | Alignment: transforms (Lab 11) | Perspective flatten of the board | `js/cv/warp.js` |
| C | Text detection and recognition (OCR) (Lab 19) | Selectable/editable text, TXT/MD/DOCX/PDF export | `js/ocr/ocr.js` |

> The README **must** list each technique and the file it lives in (rubric 1.6).
> The paper **must** say why each was chosen over alternatives (e.g. contours vs Hough vs a DNN document detector; Tesseract vs TrOCR vs cloud OCR).

---

## 7. Architecture and technical rules

### Stack
- Plain **HTML/CSS/JS (ES modules)**. **No build step**: Netlify publishes the repo root.
- **OpenCV.js** (WebAssembly) in a **dedicated Web Worker** for all OpenCV work.
- **Tesseract.js** (WebAssembly LSTM OCR) for OCR. It runs in its own worker. **Self-host**
  `tesseract.js`, `worker.min.js`, the `tesseract-core` WASM files and `eng.traineddata`
  in the repo (pin versions; record version + SHA-256 in `js/vendor/README.md`).
  Tesseract.js caches the language data in **IndexedDB**; mention this in the paper.
- Export libraries, **self-hosted** (pin versions; prefer ESM/UMD files that need no bundler):
  - DOCX: `docx` (browser build).
  - PDF: `jsPDF` (text PDF) and/or Tesseract.js's built-in PDF output (searchable PDF).
  - SVG/TXT/MD/PNG/JPG/WebP: native (`Blob`, `canvas.toBlob`).
  - Verify each library's licence and record it in `js/vendor/README.md` + the paper's citations.
- **IndexedDB** via a small wrapper `js/db.js`.
- **Service Worker + Cache API** (`sw.js`) caches HTML/JS/WASM/traineddata, so the app reopens **offline**
  (professor's slide 9). Version the cache and clean up old caches on `activate`.
- **Netlify** static hosting from GitHub `main`; `netlify.toml` with long-cache headers for `/js/vendor/*`
  and `application/wasm` for `.wasm`.

### Hard technical rules (verify in QA each milestone)
1. OpenCV.js is loaded **only inside the worker** (`importScripts`). Post `{type:'ready'}`; disable controls until ready.
2. **Emscripten thenable trap:** the OpenCV Module object has a `then` method. **Never** `await cv`,
   resolve a Promise with it, or return it from a `.then()` callback; that loops forever.
   Use a callback (`onRuntimeInitialized` / `cv.then(m => { callback(m); })`). (Learned the hard way in Coin Counter.)
3. Every `cv.Mat` / `cv.MatVector` (and `MatVector.get(i)` results) is created via `track()` and freed with
   `release()` in a `finally`. The worker reports `matsAlive` with every result; it **must be 0**.
4. Pixels go page→worker as `ImageData` with the buffer **transferred**; results come back the same way.
5. At most **one** request in flight per worker; slider input is **coalesced** (latest wins). The UI must never freeze:
   keep a CSS animation + rAF fps meter visible as proof.
6. Process a downscaled **preview** for interactivity; re-run at **full resolution** only for export/OCR.
7. **No user image ever leaves the device.** No analytics that send images; no third-party CDNs at runtime (self-host).
8. **Measure the pipeline:** record per-stage timings (detect, warp, clean-up, OCR, export) and show them in the UI
   and on the How-it-works page; report them in the paper.
9. Works in **Chrome on laptop and Chrome/Safari on phone** on first try; DevTools console clean.
10. Handle large phone photos (12 MP+), EXIF orientation (`createImageBitmap(..., {imageOrientation:'from-image'})`), and HEIC gracefully (clear error message if the browser can't decode).

### IndexedDB schema (v1)
- DB `boardsnap-db`
  - store `sessions` (keyPath `id`, autoIncrement), index `createdAt`
    `{ id, createdAt, title, originalBlob, cleanedBlob, corners:[[x,y]×4], settings:{...},
       ocr:{ text, words:[{text,bbox,conf}], meanConf, lang, ms }, timings:{...} }`
  - store `settings` (keyPath `key`): last-used editor settings, UI prefs.
- **Reset app data**: closes the connection, `deleteDatabase('boardsnap-db')`, **also** clears Tesseract's
  cached language data and the Service Worker caches (`caches.keys()` → delete), then clears the UI.
- Visible in DevTools → Application → IndexedDB.

### Accessibility and UI
Labels on every control, `aria-live` status, keyboard-operable corner handles (arrow keys nudge the selected corner),
contrast ≥ 4.5:1, `prefers-reduced-motion`, large touch targets on phones.

---

## 8. Evaluation plan
**Rubric 1.4:** "Build a test set of at least 20 images with known right answers. Put a 'How it works' page
in the app that lists your techniques, shows how your app scores on that test set … and shows two images
where it gets it wrong and why."

### Test set (`testset/`)
- **≥ 20 real whiteboard photos taken by the owner** (D7), with variety: angle (straight / 20° / 40°), glare, dim
  light, 1–3 marker colours, printed-style block letters, messy handwriting, a diagram, a partially erased board.
  Optionally add 5–10 synthetic photos generated by script; label them **synthetic** everywhere.
- Ground truth per image in `testset/labels.json`:
  ```json
  { "file": "board-07.jpg",
    "corners": [[x,y],[x,y],[x,y],[x,y]],   // clicked once with a small labelling page (testset/label.html)
    "text": "exact transcription of the board text",
    "conditions": ["glare","angle-30","handwriting-neat"] }
  ```
- Photos must show **no people's faces** (or blur them before committing). Use only the owner's own or public-domain images; credit any public ones.

### Metrics (computed by `eval/run-eval.mjs` in headless Chromium, writing `eval/results.json`)
| Metric | Definition | Target to report |
|---|---|---|
| Board detection success | % of images where the mean corner error < 3 % of the image diagonal | e.g. "18/20" |
| Corner error | mean / median distance (px and % diagonal) | number |
| **OCR word accuracy** | 1 − WER vs ground truth (case-insensitive, punctuation stripped) | **raw photo vs after BoardSnap clean-up** (the key result) |
| Character error rate (CER) | Levenshtein / length | same two columns |
| Timing | median ms per stage on a laptop (and one phone run) | table |
| Optional confusion table | detected/not × handwriting/print | small 2×2 |

### "How it works" page (`how-it-works.html`)
- Lists every technique (group, lab, file) with a one-line purpose and a before/after thumbnail.
- Pipeline diagram.
- **Score table loaded from `eval/results.json`** (so numbers always match the latest run), with the date of the run.
- **Two failure cases** with images and explanations (e.g. cursive handwriting → OCR fails; board edge cut off or
  very low light → wrong corners).
- Timings table, privacy statement ("images never leave your device"), credits (OpenCV, Tesseract, libraries, datasets).

---

## 9. Agent team, skills and knowledge
The build must be done **through the orchestrator**, which delegates to specialists and logs who did what in
`docs/orchestrator-log.md`. (The rubric says you must be able to explain, defend and change every part and
the paper must say how AI was used, so keep the log honest: note which work ran as separate subagents.)

| Agent (`.claude/agents/*.md`) | Personality | Model | Owns |
|---|---|---|---|
| `orchestrator` | calm project manager; plans, briefs, reviews, logs | opus (strongest) | plan, briefs, `docs/orchestrator-log.md`, README summary |
| `opencv-expert` | precise CV engineer; explains every parameter | sonnet | `js/cv/*` (detect, warp, clean-up, editor, vectorize) |
| `ocr-expert` | pragmatic text-recognition specialist; obsessed with preprocessing | sonnet | `js/ocr/*`, Tesseract config, text-layer geometry |
| `wasm-expert` | performance & memory hawk | sonnet | worker loading, messaging, Mat cleanup, timings, service worker |
| `indexeddb-expert` | careful data steward | sonnet | `js/db.js`, history, Reset, storage export |
| `export-expert` | file-format craftsman | sonnet | `js/export/*` (SVG, TXT, MD, DOCX, PDF, images) |
| `ui-designer` | calm, accessible minimalist | sonnet | HTML/CSS, `js/app.js`, editor UI, corner handles, how-it-works layout |
| `eval-analyst` | data-driven, honest about failures | sonnet | `testset/`, labelling page, `eval/`, results, failure-case write-ups |
| `netlify-deploy` | terse DevOps | haiku | `netlify.toml`, headers, deploy checks, live smoke test |
| `qa-tester` | skeptical; rubric item by item | haiku | `tests/smoke.mjs`, rubric checklist, phone checks |
| `pitch-and-paper-writer` | clear storyteller for a smart non-expert | opus | `deliverables/paper/`, `deliverables/pitch/` |

**Skills (`.claude/skills/<name>/SKILL.md`):** `mat-cleanup`, `worker-messaging`, `opencv-thenable-trap`,
`perspective-warp`, `ocr-preprocessing`, `tesseract-text-layer`, `export-formats`, `indexeddb-crud`,
`service-worker-cache`, `netlify-deploy`, `eval-metrics` (WER/CER, corner error), `rubric-check`.

**Knowledge (`knowledge/<agent>/`):** for every agent, a README with real notes, **cited sources with URLs**, and
at least one runnable example. `docs/` holds cross-cutting research notes (problem/user research, technique
choices, OCR comparison, privacy, deployment) plus `orchestrator-log.md`.

---

## 10. Repository structure
```
/                         index.html, how-it-works.html, resources.html, sw.js, netlify.toml, README.md,
                          CLAUDE.md, PROJECT-SCOPE.md, LICENSE
css/style.css
js/app.js                 page wiring, state, editor UI
js/cv-worker.js           OpenCV.js worker (importScripts vendor/opencv.js)
js/cv/                    detect-board.js, warp.js, cleanup.js, editor.js, vectorize.js (imported by worker)
js/ocr/ocr.js             Tesseract.js wrapper + text-layer builder
js/export/                svg.js, text.js (txt/md), docx.js, pdf.js, image.js
js/db.js                  IndexedDB wrapper
js/vendor/                opencv.js, tesseract/*, docx, jspdf, README.md (versions, SHA-256, licences)
samples/                  3–5 demo photos (also used by "Try a sample")
testset/                  ≥20 photos, labels.json, label.html (labelling tool), README (sources, consent)
eval/                     run-eval.mjs, metrics.js, results.json
tests/smoke.mjs           Playwright end-to-end smoke test (local or BASE_URL=live)
docs/                     research notes, orchestrator-log.md, course/ (professor's PDFs)
knowledge/<agent>/        notes, sources, examples
.claude/agents/, .claude/skills/
deliverables/paper/       paper.html → paper.pdf (exactly 2 pages + refs page)
deliverables/pitch/       slides (pptx + pdf), speaker notes, backup demo video/screenshots
```

---

## 11. Milestones
Each milestone: delegated by the orchestrator → reviewed → `qa-tester` runs the smoke test → log entry → push to `main` → Netlify deploys → live check.

| # | Milestone | Acceptance criteria |
|---|---|---|
| **M0** | Repo, agent team, skills, knowledge, `CLAUDE.md` | All agents/skills exist with personality + model; `docs/` and `knowledge/<agent>/` have real notes with source URLs; log started |
| **M1** | Skeleton + deploy | Page loads on Netlify; OpenCV worker posts `ready`; upload/camera/webcam/sample show the image; README states user + problem; live URL in README |
| **M2** | Detect + flatten + clean-up + image export | Auto corners (contours, Hough fallback), draggable corners, perspective warp, glare/shadow removal, colour-preserving clean-up, before/after toggle; PNG/JPG download; `matsAlive` 0; timings shown |
| **M3** | OCR + selectable text + TXT/MD | Tesseract self-hosted, cached; selectable text layer aligned to words; editable text box; TXT and MD export; OCR runs off the main thread |
| **M4** | DOCX + PDF + SVG exports, editor sliders | Word file opens in Word/Google Docs; searchable PDF is selectable and Ctrl+F-able; SVG traced ink opens in a browser/Inkscape; editor sliders live with no freezing |
| **M5** | History + offline + Reset | IndexedDB sessions survive refresh; reopen/delete; Reset clears DB + caches; Service Worker: app reopens offline after first load |
| **M6** | Test set + evaluation + How-it-works page | ≥20 labelled photos; `eval/run-eval.mjs` produces `results.json`; page shows scores (raw vs cleaned OCR accuracy), corner accuracy, timings, two failure cases |
| **M7** | Polish, phone QA, README complete | Works first try on laptop + phone (camera + upload); console clean; README lists user, techniques + files, how to run, eval results, AI-use summary |
| **M8** | Paper | `deliverables/paper/paper.pdf`: exactly 2 pages (+ refs), format rules met, real numbers from M6 |
| **M9** | Pitch deck + demo kit | 10 slides as PDF (+ pptx), speaker script timed to 6:30–7:30, backup demo video + screenshots, QR code to live URL |
| M10 (stretch) | Handwriting mode / batch / zip export | Only if time allows; re-run eval and update numbers |

---

## 12. Paper plan
**Format (rubric):** exactly two pages + optional third page for references only; single-spaced; 11 or 12 pt; 1-inch margins; PDF.
Top of page one: **name(s), app title, Netlify URL, GitHub URL**.
Produce it from `deliverables/paper/paper.html` → PDF with headless Chromium (`page.pdf`, Letter, 1in margins) so
page count is exact; check it's exactly 2 pages programmatically.

Six headings, **in this order**:
1. **The problem**: the real named user (D4), measured cost (minutes per class re-typing; unreadable photos), current workaround.
2. **What the app does**: step-by-step flow (§4) and outputs.
3. **The computer vision behind it**: each technique, its course lab, why it beat the alternatives, how the pieces connect;
   one pipeline figure or before/after pair under ¼ page.
4. **How well it works**: test set (n, source), results table (detection rate, corner error, OCR accuracy raw vs cleaned, timings), two failure cases explained.
5. **Limits and responsible use**: handwriting/maths limits; not for legal/medical transcription; who could be harmed by wrong text;
   privacy (on-device, no upload); photos with students' faces; bias (Tesseract trained mostly on printed Latin text).
6. **How I built it**: team roles (if any); Claude Code agent team via orchestrator; what was asked; **one thing the owner fixed or changed themself** (the owner must supply a true example).
**Citations:** OpenCV, Tesseract/Tesseract.js, docx, jsPDF, any dataset, the course labs, sources for any statistic.

---

## 13. Pitch plan
Built with the courselabs.io **"How to Pitch: Present the App You Built, One Slide at a Time"** course (Pitch 00–10).
**7 minutes, timed**; warning at 6:00, cut at 7:30; must land between **6:30 and 7:30**. Present from the owner's laptop in Chrome, using the **live Netlify** version.

| # | Slide (lab) | BoardSnap content (draft) | Time |
|---|---|---|---|
| 1 | What you are selling (Pitch 01) | ≤12 words: "Turn any whiteboard photo into clean, searchable class notes in seconds." Names + URL | 0:20 |
| 2 | The opening (Pitch 02) | Pain first: the unreadable end-of-class photo; one sourced number | 0:40 |
| 3 | App or business? (Pitch 03) | Business Model Canvas; three key blocks (customer segment, value proposition, channels such as instructors and campus IT) | 0:40 |
| 4 | The pain (Pitch 04) | The named real user; counted cost (e.g. X min/class × Y classes/week) | 0:40 |
| 5 | Life after (Pitch 05) | Their day with BoardSnap, tied to a number (minutes saved, accessible notes same day) | 0:30 |
| 6 | **Live demo** (Pitch 06) | ~3 clicks: photo → flatten/clean (**say "perspective transform", "adaptive threshold"**) → OCR text → download DOCX/PDF. Backup video ready | 2:00 |
| 7 | How big is the problem? (Pitch 07) | One person's weekly loss → defensible total with **dated sources** (e.g. number of US instructors) | 0:40 |
| 8 | How it would make money (Pitch 08) | Who pays (freemium for students, campus licence), price, cost per user (~$0 server cost: runs on device) | 0:30 |
| 9 | Why anyone would switch (Pitch 09) | Competition: doing nothing / re-typing; Microsoft Lens, Google Lens, Adobe Scan, Notes apps; edge: private, offline, free, SVG + DOCX | 0:30 |
| 10 | The ask (Pitch 10) | "Scan this QR, photograph a board this week, tell me what broke." | 0:20 |

Prepare answers for: *does it really work?* (show test-set score), *would anyone pay?*, *why not Microsoft Lens / Google Lens?*
Submission: slides **PDF** uploaded, Netlify + GitHub URLs in a submission comment. Rehearse **twice** against a timer.
Backup demo video + screenshots on the laptop.

---

## 14. Risks and mitigations
| Risk | Mitigation |
|---|---|
| Handwriting OCR accuracy is poor | Position as "neat writing & printed text"; report raw-vs-cleaned improvement; failure cases are honest; optional TrOCR stretch |
| Large downloads (OpenCV ~10 MB, Tesseract data ~2–10 MB) slow on phone | Self-host, Netlify compression, long cache, Service Worker; show load progress; use `tessdata_fast` if accuracy is acceptable (measure) |
| Board not detected (no visible frame, cut off, clutter) | Hough fallback + draggable corners + "use whole image" button |
| Two WASM runtimes in memory on low-end phones | Downscale previews; terminate/recreate OCR worker after use if memory is tight; test on a real phone in M7 |
| Library licences / no-bundler builds | `export-expert` verifies a browser-ready file + licence before adopting; record in `js/vendor/README.md` |
| Rubric drift | `qa-tester` runs the §16 checklist at every milestone |
| Privacy (students' faces in test photos) | Exclude or blur faces before committing; state this in the paper |

---

## 15. Lessons from Coin Counter
Carry these over (from `rediaz75/cvCoinCounter`):
- **Self-host OpenCV.js.** docs.opencv.org was blocked from the build sandbox; the copy came from npm `@techstark/opencv-js@4.10.0-release.1` (`dist/opencv.js`), the official Emscripten build. Same approach works for Tesseract.js files (npm `tesseract.js`, `tesseract.js-core`, and the `eng.traineddata` from the tessdata repos).
- **Thenable trap** (§7 rule 2): it cost a full debugging cycle.
- `track()`/`release()` + `matsAlive` counter shown in the UI made the "every Mat deleted" claim provable.
- Coalesced slider requests + rAF fps meter proved "no freezing".
- Reset: close your own IndexedDB connection before `deleteDatabase`, or it's *blocked*; don't reopen the DB afterwards.
- A Playwright smoke test (`tests/smoke.mjs`) that also runs against the live URL (`BASE_URL=...`) caught real bugs.
- A separate read-only `qa-tester` subagent found 6 race conditions the author missed (Reset during save, stale loads).
- Default parameter changes can silently break a sample; re-run the smoke test after any tuning change.
- Commit attribution and push-to-`main` worked; the repo can be reused as a reference for structure.

---

## 16. Full assignment requirements
*(Transcribed from "Final Project and Presentation", CAI 2840 Introduction to Computer Vision, Dr. Ernesto Lee, MDC.
Dates have been extended for this student: treat all dates below as **TBD/extended**.)*

### Overview
Your final is one real computer vision application that runs in the browser and is live on Netlify, plus a
two-page paper about it and a 7-minute pitch to the class. Pick a problem that matters to a real person, solve it
with the techniques from this course, and walk out with something you can put on your resume and show an employer.

| Part | What you hand in | Due (original) | Points |
|---|---|---|---|
| 1. Application | Live Netlify URL and GitHub repository URL in a submission comment (and later on page one of the paper) | Live before class Sat Dec 5, 2026 | 150 |
| 3. Pitch | A 7-minute presentation with a live demo, given in class; upload slides as a PDF | Sat Dec 5, 2026, in class | 75 |
| 2. Paper | A two-page PDF | Fri Dec 11, 2026, 11:59 PM | 75 |
| **Total** | | | **300** |

Resources: example app https://cvfinal-doc-scanner.netlify.app/ ; step-by-step guide *The Browser Is the Computer: CAI 2840 Masterclass* (PDF, see `docs/course/`).

How to submit: upload slides PDF and paste Netlify URL + GitHub URL in a submission comment by the start of the
pitch class; later submit again with the paper PDF added (upload both files). Late work: up to 72 hours late with a
20% penalty. The presentation cannot be made up (documented emergency: email before class).

**Teams:** alone or up to 4. One app, one paper, one 7-minute pitch; **every member speaks**. List every member's name
on page one of the paper and on the title slide, and say who built what under "How I built it". Everyone submits the
same files; everyone gets the same grade.

**AI tools are expected.** You may build with a Claude Code agent team, as in the masterclass guide. **You must be able
to explain, defend and change every part of what you submit, and your paper must say how you used AI tools.**

### Part 1: The Computer Vision Application (150 points)
Build a web application that solves one real problem for one kind of person by seeing: reading images, video or a
live camera and doing something useful with what it finds. It must run in the browser, be live on Netlify, and work
on a stranger's own photo or webcam.

What the app must do:
1. **Solve a real problem for a named user.** "Helps a small warehouse count boxes on a shelf from a phone photo" is a problem. "An edge detector" is a feature. Start from the person.
2. **Use at least three computer vision techniques from this course, drawn from at least two of the three groups in the menu below.** Each one must do real work in the app, not sit in a notebook.
3. **Work on the user's own images.** The user must be able to upload a photo, take one, or use the webcam, and see the result in the page.
4. **Show its own evaluation.** Build a test set of at least 20 images with known right answers. Put a "How it works" page in the app that lists your techniques, shows how your app scores on that test set (accuracy, a count error, or a small confusion table), and shows two images where it gets it wrong and why.
5. **Run in the browser and be deployed on Netlify.** It must open on the first try on a laptop and a phone, with no sign-in and no setup. Images are processed on the device; do not upload users' photos to any server.
6. **Live in a public GitHub repository** with a README that says what the app does, who it is for, which techniques it uses, and which file each technique lives in.

How to run CV in the browser (follow the masterclass guide):
- **OpenCV.js**: the same OpenCV as in Python, compiled to WebAssembly so it runs in the page at close to native speed.
- **MediaPipe Tasks for Web**: face detection and landmarks, pose, hand tracking and person segmentation.
- **ONNX Runtime Web** and **TensorFlow.js** run deep learning models in the page.
- **IndexedDB** stores models, images and results on the user's own device, so the app loads fast the second time and nothing leaves the browser.
- If the app hangs while developing: Chrome → Inspect → Application → clear IndexedDB and Storage for the site, reload.
- Use public, invented or your own photos only, **credit every dataset and model**, and **never publish photos of people who have not agreed to it**.

#### Technique menu
| Group | Technique | Course lab | Example of it doing real work |
|---|---|---|---|
| A. Image fundamentals | Pixel arithmetic, thresholding (global and adaptive) and masks | Labs 01 and 02 | Cleaning up a photographed receipt or form so it can be read |
| A. Image fundamentals | Histograms and color segmentation | Lab 03 | Finding ripe fruit or a colored part by its color |
| A. Image fundamentals | Filtering: blur, sharpen and edge detection | Lab 08 | Finding the edges of a document before straightening it |
| A. Image fundamentals | Image restoration: denoising, inpainting, scratch removal | Lab 10 | Repairing an old family photo |
| B. Shapes, geometry and motion | Reading and processing video frame by frame | Lab 04 | A time-lapse or motion summary from a clip |
| B. Shapes, geometry and motion | Contours, counting and shape measurement | Lab 05 | Counting pills, coins or boxes and measuring their size |
| B. Shapes, geometry and motion | Lines with the Hough transform | Lab 09 | Detecting lanes, shelves or table edges |
| B. Shapes, geometry and motion | Alignment: transforms, feature matching and panoramas | Lab 11 | Straightening a photographed page; stitching a panorama |
| B. Shapes, geometry and motion | Augmented reality with ArUco markers | Lab 12 | Placing a picture or measurement on a printed marker |
| B. Shapes, geometry and motion | Object tracking | Lab 16 | Following one player or car through a video |
| B. Shapes, geometry and motion | Barcodes and QR codes | Lab 21 | Scanning inventory or check-in codes |
| C. Deep learning | Image classification with a DNN | Lab 13 | Naming what is in a photo, with its confidence |
| C. Deep learning | Face detection, privacy blurring and facial landmarks | Lab 14 | Blurring every face in a photo before it is shared |
| C. Deep learning | Object detection (SSD, YOLO) | Lab 15 | Counting people, cars or products in a scene |
| C. Deep learning | Human pose estimation | Lab 17 | Counting squat reps and checking form |
| C. Deep learning | Person segmentation | Lab 18 | Portrait mode or background replacement for a video call |
| C. Deep learning | Text detection and recognition (OCR) | Lab 19 | Reading a sign, label or receipt |
| C. Deep learning | Super resolution | Lab 20 | Enlarging a small product photo for a listing |
| C. Deep learning | Depth from a single image | Lab 23 | Showing what is near and far in a room photo |

The face-control game (Lab 06), Streamlit web apps (Lab 07) and containers (Lab 22) **do not count** as one of the three techniques.

### Part 2: The Two-Page Paper (75 points)
Explain what the app does, how it does it, and how well it works, for a smart reader who never took this course.
**Format:** exactly two pages, plus an optional third page for references only. Single-spaced, 11 or 12 point font,
1-inch margins, PDF. Name, app title, Netlify URL and GitHub URL at the top of page one.
**Six headings, in this order:**
1. **The problem.** Who has it, what it costs them today (time, money or mistakes), and what they do about it now. One real person, described plainly, beats a big statistic.
2. **What the app does.** What a user does, step by step, and what they get back.
3. **The computer vision behind it.** Each technique, the course lab it comes from, why you chose it over the alternatives, and how the pieces connect from input image to result. One before-and-after image pair or a small pipeline diagram is welcome and does not count against the two pages if it is under a quarter page.
4. **How well it works.** Your test set (how many images, where they came from), your results with real numbers, and two failure cases with your explanation of why the app got them wrong (lighting, angle, blur, an object the model never learned…).
5. **Limits and responsible use.** Where the app should not be trusted, who could be harmed by a wrong answer, how it handles faces and other personal images, and any bias in the models or data.
6. **How I built it.** For a team, who built what. The tools used, including Claude Code or any other AI tool, what you asked it to do, and **one thing you had to fix or change yourself**.
Cite every dataset, model and outside source. Any citation style, as long as a reader can find the source.

### Part 3: The 7-Minute Pitch (75 points)
Pitch the app in 7 minutes with a live demo. Build it with the free courselabs.io course
**"How to Pitch: Present the App You Built, One Slide at a Time"** (https://courselabs.io/catalog?program=pitch):
ten slides, one lab per slide, each lab checking the slide and timing it out loud.
**Required:** open Pitch 00 (course slides and speaker script) and write all ten slides. If short on time, do Pitch 01, Pitch 06 and Pitch 10 first.

The ten slides:
1. **What you are selling** (Pitch 01). One line about the change your app makes for somebody, not its features. At most 12 words.
2. **The opening** (Pitch 02). Pain before any feature. Every number you say has a source.
3. **App or business?** (Pitch 03). Your app on the Business Model Canvas; say the three blocks that matter most.
4. **The pain** (Pitch 04). One named person and a cost you can count.
5. **Life after** (Pitch 05). What that person's day looks like once they use your app, tied to a number.
6. **The live demo** (Pitch 06). About three clicks that show the after picture, with clean demo images and a backup video or screenshots in case the internet or camera fails. Run at least one CV technique live on a photo or webcam frame the audience can see, and **name the technique as it runs**.
7. **How big is the problem?** (Pitch 07). From one person's weekly loss to a total you can defend, with dated sources.
8. **How it would make money** (Pitch 08). Who pays, how much, and what each user costs you.
9. **Why anyone would switch** (Pitch 09). Your real competition, starting with doing nothing or doing it by hand.
10. **The ask** (Pitch 10). One clear thing you want the room to do: try it at this link, scan this QR code, tell me which feature to build next.

Timing and logistics: **7 minutes, timed**; one-minute warning at 6:00; stopped at 7:30; then up to 2 minutes of
questions. Present from your own laptop in Chrome; test the projector and camera permission before class. The app must
be the **live Netlify version, not localhost**. Upload slides as PDF by the start of class. Be ready for: *does it really
work, would anyone pay for it, and why not just use an app that already exists?*

### Grading rubric (300 points)
| Part | Criterion | Points |
|---|---|---|
| Application | Solves a real problem for a clearly named user | 20 |
| Application | At least three course techniques from at least two groups, each doing real work | 50 |
| Application | Runs on the user's own photo, upload or webcam | 20 |
| Application | "How it works" page with a 20-image test set, a score and two failure cases | 25 |
| Application | Runs in the browser on Netlify, opens and works on the first try on a laptop and a phone | 20 |
| Application | Public GitHub repository with a complete README | 15 |
| Paper | The problem: a real user and a real cost | 10 |
| Paper | What the app does | 5 |
| Paper | The computer vision behind it: techniques, labs, choices and pipeline | 20 |
| Paper | How well it works: test set, numbers, failure cases | 20 |
| Paper | Limits and responsible use, including faces and personal images | 10 |
| Paper | How I built it, including AI tool use | 5 |
| Paper | Two pages, required format, sources cited | 5 |
| Pitch | Title, opening and pain (slides 1, 2 and 4) | 15 |
| Pitch | Life after and the live demo, with a technique shown working (slides 5 and 6) | 25 |
| Pitch | The business case: canvas, market, money, competition (slides 3, 7, 8 and 9) | 15 |
| Pitch | A clear ask (slide 10) | 5 |
| Pitch | Lands between 6:30 and 7:30 | 10 |
| Pitch | Answers questions clearly and honestly | 5 |
| **Total** | | **300** |

### Submission checklist
- [ ] Netlify URL opens and works in a private Chrome window and on a phone, including the camera or upload
- [ ] GitHub repository is public and the README names each technique and its file
- [ ] "How it works" page shows the test set score and two failure cases
- [ ] Slides PDF uploaded, and Netlify and GitHub URLs in a submission comment, by the start of the pitch class
- [ ] Pitch rehearsed out loud against a 7-minute timer at least twice
- [ ] Backup video or screenshots of the demo saved on the laptop
- [ ] Paper PDF uploaded by the paper deadline

### Professor's masterclass: "The Browser Is the Computer" (key points to honour)
1. *A browser can compute, remember, and see*: **WebAssembly** (compiled runtime) + **IndexedDB** (structured storage) + **OpenCV.js** (vision operations).
2. *Your pixels don't need a round-trip ticket*: process locally, no upload.
3. *An application needs muscle, memory, and eyes.*
4. *JavaScript + Wasm, not JavaScript vs. Wasm*: DOM/UI stays on the JS side; Wasm does the compute.
5. *Measure the pipeline, not the slogan*: benchmark the whole pipeline; copies and startup cost time; performance varies.
6. *OpenCV.js: the vision toolbox*: OpenCV C/C++ → Emscripten → Wasm + JS bindings; **wait for image + runtime readiness**; available functions are build-dependent.
7. *From pixels to edges*: imread → cvtColor → GaussianBlur → Canny → show; **delete every allocated Mat**. "Edges are clues, not understanding."
8. *A database hiding in your browser*: IndexedDB object store with primary key, blobs, an index on `createdAt`, transactions; async, same-origin; "refresh survives ≠ permanent backup".
9. *Zero processing servers. Full local app.*: choose image → OpenCV.js/Wasm compute → preview → IndexedDB → reopen + compare; **Service Worker + Cache API** cache HTML/JS/Wasm so the app reopens **offline**.
10. *The magic, and your mission*: 3 photos, change a threshold, save, reload, **test offline**; Speed: measure it · Storage: **export it** · Edges: question them. "Build the laboratory, then question its vision."

---

## 17. Starter CLAUDE.md
Create this as `CLAUDE.md` in the new repo (the orchestrator may expand it, but keep it short; detail lives in `PROJECT-SCOPE.md`):

```markdown
# BoardSnap: CAI 2840 Final Project (MDC)
Whiteboard photo → flattened, cleaned image → selectable/editable text (OCR) → export PNG/JPG/SVG/TXT/MD/DOCX/PDF.
Runs 100 % in the browser: OpenCV.js + Tesseract.js (WebAssembly) in Web Workers, IndexedDB, Service Worker; Netlify; GitHub `main`.

**Read `PROJECT-SCOPE.md` first.** It holds the full rubric (§16), architecture rules (§7), milestones (§11) and evaluation plan (§8).

## How this project must be built
- Work through the **orchestrator** agent (`.claude/agents/orchestrator.md`); it delegates to specialists and logs who did what in `docs/orchestrator-log.md` (honestly, noting which work ran as separate subagents).
- One milestone at a time (§11). Each ends with `node tests/smoke.mjs` passing, a log entry, and a push to `main`.
- Ask the owner about any `TBD` decision in §2 before the milestone that needs it. Never invent the named user, their costs, or "one thing I fixed myself".

## Non-negotiable technical rules
- OpenCV.js only inside `js/cv-worker.js`; never `await cv` (thenable trap); post `{type:'ready'}`; controls disabled until ready.
- Every cv.Mat/MatVector through `track()` + `release()` in `finally`; `matsAlive` must be 0.
- Transfer ImageData buffers; one request in flight; coalesce slider input; UI never freezes.
- Self-host every library and model (no runtime CDNs). No user image leaves the device.
- Show per-stage timings. Console clean in Chrome. Works on laptop + phone first try.
```

---

## 18. First prompts
**What to put in the new session (in this order):**
1. This file → `PROJECT-SCOPE.md` (repo root).
2. Professor's PDFs → `docs/course/Rubric_for_Final_Project_and_Presentation.pdf` and `docs/course/The_Browser_Is_the_Computer_CAI_2840_Masterclass.pdf`.
3. (Optional but valuable) a link to `https://github.com/rediaz75/cvCoinCounter` as a structural reference.
4. When available: the ≥20 whiteboard photos (M6), the pitch-course slides/script from courselabs.io Pitch 00 (M9), and the real user's details (D4).

**Prompt 1 (setup, M0):**
> @orchestrator Read PROJECT-SCOPE.md and docs/course/. Create CLAUDE.md from §17, then set up the agent team in .claude/agents, the skills in .claude/skills, and the docs/ and knowledge/<agent>/ folders with real research notes and source URLs (§9). Ask me the open decisions in §2 that block M0–M1. Log everything in docs/orchestrator-log.md and push to main.

**Prompt 2 onward (one per milestone):**
> @orchestrator Build milestone M<n> from PROJECT-SCOPE.md §11. Delegate to the right experts, have qa-tester verify the acceptance criteria and run tests/smoke.mjs, log who did what, and push to main. Stop and tell me what to check on the live site.
