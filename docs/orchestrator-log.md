# Orchestrator log

Honest record of who did what. "Main session" = Claude Code working directly, not through a subagent.

## 2026-12-11 · Step 1: research (docs 00–05)
- Done by the **main session itself**; no subagents (the team did not exist yet). Web pages were read through the Firecrawl scraper because this session's network blocks most doc sites.
- Commit `921720d`.

## 2026-12-11 · Step 2: expert roster
- Done by the **main session itself**: `docs/expert-roster.md` (14 agents, 32 skills), `PROJECT-SCOPE.md` added, OpenCV 4.13.0 decision recorded. No subagents.
- Commits `bae9bd8`, `20766c8`.

## 2026-12-11 · Step 3: research 06–09, agents, skills, CLAUDE.md
- Research docs 06–09 (Tesseract.js, docx/jsPDF, Service Worker/Cache/getUserMedia, Apple HIG/Liquid Glass): **main session itself**, no subagents. Commit `511ee1b`.
- Read the official Claude Code docs on subagents and skills; built 14 agents in `.claude/agents/`, 32 skills in `.claude/skills/`, wired by `skills:` exactly as roster §3; wrote `CLAUDE.md`. **Main session itself**, no subagents: this is the meta-agent's job, but the meta-agent is one of the files being created.
- Check run: a script confirmed every `skills:` entry exists, all 32 skills are used, and each skill's owner matches roster §2.
- Not done yet: personalities and models (next step, `docs/agent-brains.md`), `knowledge/<agent>/` folders, milestone M1.

## 2026-12-11 · Step 4: agent brains
- Gave all 14 agents a first name, a personality (in each agent file) and a `model:` (4 opus, 8 sonnet, 2 haiku); table in `docs/agent-brains.md`; names added to `CLAUDE.md`. **Main session itself**, no subagents (the agents are not yet loaded as subagent types in this session).
- Owner decision: `qa-tester` keeps write access only for `tests/`.
- Models follow scope §9 except opencv-expert and wasm-expert (sonnet → opus, owner's rule for this step); new agents get sonnet.

## 2026-12-11 · Step 5: knowledge folders
- Created `knowledge/<agent>/docs/` and `knowledge/<agent>/examples/` for all 14 agents (42 reference notes, 39 example files), plus `knowledge/README.md` and shared helpers in `knowledge/_tools/`. Added a **"Before you answer"** section to every agent file (read the whole knowledge folder first, prefer it over memory) and a Knowledge paragraph to `CLAUDE.md`. **Main session itself**, no subagents.
- Sources: only pages actually read in this session (docs.opencv.org, webassembly.org, MDN, Chrome DevTools, Tesseract.js/docx/jsPDF docs and source, Apple HIG, Netlify, Playwright, Claude Code docs). Pages read through the Firecrawl scraper; libraries downloaded from GitHub releases and npm by `knowledge/_tools/fetch-deps.sh`.
- Checks run: 23 runnable examples (Node + headless Chromium) all exit 0; `meta-agent/examples/audit-team.mjs` PASS (14 agents, 32 skills). Results table in `knowledge/README.md`.
- Problems found and fixed along the way: `await cv` hung the whole test process (now demonstrated safely in a worker thread with a timeout); searchable-PDF text came out scrambled with per-word text (fixed: one text run per line); dark-mode button `#4a9bff` failed axe contrast (2.83:1 → `#0a5bd3`, 6.09:1); `requestfailed` misses 404s (QA checks `response.status()`); several OpenCV notes first cited pages not yet read; those pages were then read and the notes corrected.
- Not done: `netlify-deploy/examples/check-live.sh` was not run (the session's proxy blocks boardsnap.netlify.app). Open: how Netlify combines several matching header rules.
- Resolved an Open item in `docs/06`: the Tesseract.js word nesting is now measured.

## 2026-12-11 · M1 planning (orchestrator Morgan, run as a subagent)
- Wrote `docs/build-plan.md`: the owner's request mapped onto scope §11 M1–M9, owners, inputs, parallel batches, and paste-ready M1 briefs (Wren, wasm-expert, netlify-deploy, eval-analyst, Sable, three peer reviews, qa-tester).
- **M1 not built.** This orchestrator session had no `Agent` tool (tools available: Read, Write, Edit, Bash, Glob, Grep), so no specialist could be spawned. The brief said not to write specialists' files directly, so none were written. Ran as separate subagents: **none** (besides the orchestrator itself). Done by the orchestrator itself: the plan and this entry only.
- Parallel batches planned (not run): [Wren, wasm-expert, netlify-deploy, eval-analyst] then [Sable] then [review: Wren, wasm-expert, netlify-deploy] then [fixes] then [qa-tester].
- QA: not run (no `tests/smoke.mjs` exists yet). Push: not done (no milestone completed).

## 2026-12-11 · M1 Skeleton + deploy: done (local); live check pending
- **Who ran it:** the orchestrator subagent (Morgan) wrote `docs/build-plan.md` with paste-ready briefs, but could not spawn experts: it had no Agent tool when run as a subagent. The **main session dispatched Morgan's briefs**, routed every handoff, and decided conflicts. Every specialist below ran as **its own subagent type** (no general-purpose stand-ins).
- **Batch 1 (parallel):** Wren `docs/ux-spec.md` · wasm-expert `js/cv-worker.js`, `js/cv-client.js`, vendored opencv.js 4.13.0 · netlify-deploy `netlify.toml` · eval-analyst two **synthetic** samples + generator · meta-agent `resources.html` ownership.
- **Batch 2 (parallel):** Sable UI (index, css, app.js, how-it-works, resources) built from the Wren + wasm-expert + eval-analyst + netlify-deploy handoffs · qa-tester `tests/serve.mjs` + `tests/smoke.mjs` (30 PASS first run).
- **Batch 3, peer reviews (parallel):** Wren reviewed Sable (axe ~40 runs, 0 violations; 3 major + 6 minor findings) · wasm-expert reviewed app↔worker use (6 findings; 0 OpenCV long tasks; no leak over 80 loads) · netlify-deploy reviewed headers vs real files (2 cache-rule fixes; 0 CSP violations).
- **Batch 4, fixes (parallel):** Sable fixed 16 findings (from Wren, wasm-expert and QA) · wasm-expert freed the failed worker at once.
- **Decisions by the main session:** (1) controls disabled until ready (CLAUDE.md rule) over Wren's first spec; Wren accepted and updated the spec. (2) `publish = "."` accepted (scope §7; repo is public). (3) CSP keeps `'unsafe-eval'`: wasm-expert and netlify-deploy measured independently that opencv.js 4.13.0 needs it.
- **Done by the main session itself:** dispatching and routing, README.md, these logs, commits. The final qa-tester run was **stopped at the owner's request** (time/credits). Its added regression checks were kept, and the main session ran the smoke test: **39 PASS, 0 FAIL, 1 SKIP**. `audit-team.mjs`: PASS.
- **Not done:** live Netlify check and `BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs` (host blocked from this container); real phone test; Safari/Firefox CSP behaviour.
- **Process change from M2 (owner):** fewer subagents per milestone, one combined review, main session runs the smoke test.

## 2026-12-11 · M2 Detect + flatten + clean-up + image export: done (local)
- Lean process (owner request): 4 subagent runs. Main session set the interface contract up front so batch 1 ran in parallel.
- Batch 1 (parallel): opencv-expert `js/cv/pipeline.js` (contours + Hough fallback, warp, background-division clean-up, color/B&W) · wasm-expert worker detect/process jobs, transfer, coalescing, matsAlive + timings.
- Batch 2: Sable UI (corner handles mouse/touch/keyboard, Original/Scanned, Color/B&W, PNG/JPG download, timings). Started as soon as wasm-expert's API was in, while opencv-expert finished.
- Combined review: qa-tester (10 new smoke checks + Mat/freeze review). One medium finding (full-canvas readback per drag frame) **fixed by the main session itself** in js/app.js.
- Accepted deviation: handles stay draggable during processing (no separate Wren review, to save runs).
- Result: `node tests/smoke.mjs` 49 PASS, 0 FAIL, 1 SKIP. SYNTHETIC sample A corner error worst 0.32 % of diagonal; detect 43 · warp 36 · clean 47 · round trip 103 ms (headless Chromium, this container). matsAlive 0.
- Not done: live Netlify check, real phone, real photos (tuned on 2 synthetic images; M6 test set needed).

## 2026-12-11 · M3 OCR + selectable text + TXT/MD: done (local)
- Lean: 4 subagent runs. Batch 1 (parallel, to a contract set by the main session): ocr-expert (self-hosted Tesseract.js 7.0.0, `js/ocr/ocr-client.js`) · export-expert (`js/export/text.js`). Then Sable (Read text, selectable text layer, editable text, TXT/MD). Then qa-tester (10 smoke checks + review).
- Main session itself: `netlify.toml` no-cache rules for `js/cv/`, `js/ocr/`, `js/export/` (pipeline.js had no cache rule since M2); fixed the OCR worker leak qa-tester found in `js/ocr/ocr-client.js`.
- Result: `node tests/smoke.mjs` 58 PASS, 0 FAIL, 1 SKIP. SYNTHETIC sample A: 27 words, mean confidence 87 %, OCR ~630 ms after a ~1 s first load; all Tesseract files same-host; 1 OCR worker; matsAlive 0.
- Not done: live Netlify check, real phone, real handwriting (Tesseract is weak on handwriting; the UI says so). Long-task check during OCR reads 0 but the observer is not proven to fire there.

## M4: editor sliders, DOCX/PDF/SVG exports (2026-12-11)
- **Process:** lean (2–3 experts, one combined QA review, the main session runs the smoke test).
- **Contract:** written by the main session before briefing.
- **In parallel, as separate subagents:**
  - opencv-expert: clean params and vectorize in `js/cv/pipeline.js`;
  - wasm-expert: params passthrough and the vectorize job;
  - export-expert: `js/export/docs.js` with vendored docx 9.16.2 and jsPDF 4.2.1.
- **Then Sable (subagent):** Adjust sliders and the Export group, in `index.html`, `css/style.css` and `js/app.js`.
- **Then qa-tester (subagent):** one combined review plus the M4 smoke checks. Result: 69 PASS / 1 FAIL / 1 SKIP. The FAIL: a stale OCR result went into the PDF after a slider edit.
- **Main session fixed it itself:** in `js/app.js` the OCR result is now checked against `scan.version`. Smoke re-run: **70 PASS / 0 FAIL / 1 SKIP**. The SKIP is wasm-mime, because there is no `.wasm` file.
- **Numbers:** all on SYNTHETIC samples only.
  - Default output is byte-identical to M2.
  - Slider drag averages 60 fps; worst frame 33 ms.
  - SVG: 112 paths. DOCX and PDF verified, and pdftotext finds the OCR words.
- **Not done:** Wren's copy review (skipped to keep it lean); phone pass; live check (the proxy blocks it); the low finding that an SVG click with a queued process returns silently.

## M5: history, offline, Reset (2026-12-11)
- **Process:** lean. The main session wrote the contract first.
- **In parallel, as separate subagents:**
  - indexeddb-expert: `js/db.js`;
  - pwa-offline-expert: `sw.js`, `js/sw-register.js`, the manifest and icons;
  - Sable: History panel, Save, Reset dialog and update bar, in `index.html`, `css/style.css`, `js/app.js` and `how-it-works.html`.
- **Handoffs routed by the main session:** Hazel's API notes and Otto's wiring notes were forwarded to Sable while she worked.
- **Main session, itself:**
  - netlify.toml: no-cache for `/js/sw-register.js`, plus a `/manifest.webmanifest` rule (no-cache, application/manifest+json). This is Dex's file, edited by the main session to keep it lean.
- **qa-tester (subagent):** one combined review plus the M5 smoke checks. Result: 77 / 1 / 1.
- **Main session ruled on the FAIL:** after Reset the app restarts fresh and may re-create empty storage. The check now asserts 0 saved scans and no OCR cache (`keyval-store`). Smoke re-run: **78 PASS / 0 FAIL / 1 SKIP**.
- **Measured** (headless Chromium, SYNTHETIC samples):
  - offline reload reaches ready and OCR works offline;
  - Tesseract cache DB name: `keyval-store`;
  - first visit caches about 27 MB for offline use.
- **Open:**
  - F2: Open clicked at the same moment History opens is ignored.
  - F3: Reset waits with no retry message if another tab blocks the delete.
  - Not tested: quota, two-tab blocked upgrade, the update bar, Safari and phones.
  - Wren review skipped (lean); live check not possible from here.

## M6: test set, evaluation, How it works scores (2026-12-12)
- **Owner input:** uploaded 20 images plus transcripts.
- **Main session checked them:** only board-10 and board-11 carry camera EXIF (Pixel 8a). Most of the rest look like web images: a © watermark, a Reddit post, an Instagram handle, and one drawn graphic.
  - Reported to the owner. The owner chose option C: evaluate the mixed set now, labelled by source, and swap in the owner's own photos before Dec 13.
- **eval-analyst (subagent):**
  - labelling page, `labels.json` (sources: 2 own-photo, 18 "web (source not recorded)", plus 2 synthetic samples);
  - `eval/run-eval.mjs` and `results.json`;
  - first run: 22 rows, 0 errors.
- **Sable (subagent):** How it works techniques, score table from `results.json`, and two failure cases (board-10, board-19).
- **Main session, itself:**
  - netlify.toml no-cache rules for `/eval/*` and `/testset/*`;
  - `sw.js`: added `js/how-it-works.js` and `eval/results.json` to the shell, bumped V to 2;
  - smoke check m6-scores.
- **Smoke:** 79 PASS / 0 FAIL / 1 SKIP. No separate QA subagent this milestone (lean); m4-burst failed once on timing in Sable's run, so watch it.
- **Results** (headless Chromium in a container):
  - OCR word accuracy raw → BoardSnap, mixed set: 26.9 % → 33.8 % (floored); CER 0.603 → 0.363. Clean better on 15 of 22.
  - Own photos: n = 2 only.
  - Corners: unlabelled except the synthetic images.
- **Open (owner):**
  - click the corners in `testset/label.html`;
  - replace the web images with own photos;
  - record or credit the web sources, or remove the watermarked and social-media images (02, 04, 20);
  - re-run `node eval/run-eval.mjs`.

## M7: polish, phone QA, README (2026-12-12)
- **Main session wrote the README itself:** features, a technique → file/function table, results by source, and an AI-use summary.
- **In parallel, as subagents:**
  - Wren: review of M4–M6, with axe and contrast checks;
  - qa-tester: phone-emulation walk plus the rubric check.
- **Then:**
  - Sable (subagent): Wren's 8 fixes;
  - ocr-expert (subagent): silenced the Tesseract console diagnostics.
- **Main session, itself:**
  - checked Tom's GPS flag: no coordinates in the EXIF;
  - found engine-retry flaky (1 of 3 runs) and blocked SWs in that one routing test, as the Playwright docs advise, since page.route doesn't reliably see SW-handled requests after M5;
  - smoke 3× in a row: **79 PASS / 0 FAIL / 1 SKIP** each. Phone walk: 46/0 (per Lexi's run).
- **Open:**
  - live Netlify check and real-phone testing (owner; the proxy blocks it here);
  - Wren's ux-spec §5.1 still says "Export" where the build has "Rename";
  - corner labels, own photos and web credits (owner, from M6).

## M6 update: owner replaced 3 web images (2026-12-12)
- **Owner, on GitHub:** replaced board-02, board-04 and board-20 with own photos (Pixel 8a EXIF; GPS holds image direction only, no coordinates), and updated `testset/transcripts.txt`.
- **Main session, itself:**
  - synced `testset/labels.json`: board-02.webp → .jpg, the new texts, source own-photo, corners null;
  - re-ran `node eval/run-eval.mjs`: 22 rows, 0 errors, console_errors [];
  - made the How it works source note read the counts from `results.json`;
  - updated the README numbers;
  - smoke: 79 / 0 / 1.
- **Results:** own photos (n = 5) 11.8 % → 37.8 % word accuracy, CER 2.54 → 0.28. Mixed set 23.3 % → 35.4 %, CER 0.90 → 0.35. Clean better on 16 of 22.

## M8: paper (2026-12-12)
- **pitch-and-paper-writer (subagent):** wrote `deliverables/paper/` (md, html, css, pdf) with owner placeholders.
- **Main session:**
  - softened 3 claims that nothing in the project supports (scope authorship, TrOCR availability, the cause of the low numbers);
  - re-rendered the PDF.
- **Owner supplied:**
  - the name "Ramon Diaz";
  - confirmation of the course line and of the cloud-upload privacy point;
  - the "one thing I fixed myself" text.
- **Main session flagged two parts of the owner's first draft as contradicting the record:** "all 20 photographs" were not all own photos (5 of 20 are), and "integrated OCR" (the ocr-expert subagent wrote the code).
  - The owner approved an accurate version: own photos plus transcripts of all 20, replaced the 3 watermarked/username web images, and adding OCR was the owner's idea.
- **Final PDF:** 3 pages; page 3 is references only. No placeholders left.

## M9: pitch deck and demo kit (2026-12-12)
- **Main session sourced the market numbers itself** (Firecrawl): BLS OOH "Postsecondary Teachers" (1,378,200 jobs, 2025) and NCES Fast Facts id 98 (15.4 M undergrads, fall 2021).
- **Owner supplied:** Jonathan takes 4 classes per week.
- **pitch-and-paper-writer (subagent):** slides (pptx + pdf, 10 pages), timed script (6:50 by word count), QR (decode verified), automated backup demo video, screenshots.
- **Main session:**
  - looked at all 10 slides and checked the arithmetic on slides 4, 5 and 7;
  - updated the stale How it works intro;
  - smoke: 79 / 0 / 1.
- **Owner-only:**
  - rehearse twice against a timer;
  - optionally record your own demo video;
  - confirm the proposed $1 price, the 15-week and 1 % assumptions, and that Jonathan is described as "a student";
  - upload slides.pdf plus the Netlify and GitHub URLs.
