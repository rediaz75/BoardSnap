# Handoff log

Every HANDOFF note an agent returns is appended here by the orchestrator (format in `.claude/skills/handoff-protocol/SKILL.md`). Specialists never hand work to each other directly; each "Needs from others" line is routed by the orchestrator.

_No handoffs yet: the team was created in step 3 and has not run a milestone._

## 2026-12-11 · M1 Skeleton + deploy
## HANDOFF meta-agent (Quinn) -> orchestrator, M1
Done: resources.html added to Sable's ownership in docs/expert-roster.md §4, .claude/agents/ui-designer-apple-liquid-glass.md, CLAUDE.md. samples/ already eval-analyst's. Checked: audit-team.mjs "14 agents, 32 skills checked / PASS". Open: roster §1 item 9 prose not updated.

## HANDOFF eval-analyst (Vera) -> orchestrator, M1
Done: samples/synthetic-board-01.jpg (1600x1200, 164227 B), samples/synthetic-board-02.jpg (1600x1200, 158889 B), samples/synthetic-labels.json, samples/README.md, testset/tools/make-synthetic.py. Seed 2840; re-run identical (md5). Alt text:
01 "Synthetic (computer-drawn) photo of a whiteboard seen at an angle from the left, with lecture notes on sorting in blue, black and red marker and a small green array diagram, soft glare and a shadow gradient."
02 "Synthetic (computer-drawn) photo of a whiteboard seen from the right and slightly above, with a project plan in blue and red marker and a green three-box flow diagram, soft glare and a shadow gradient."
Risks: typeset fonts, easier than real handwriting; real photos needed (D7).

## HANDOFF Wren (ux-designer-apple-hig) -> orchestrator, M1
Done: docs/ux-spec.md (screen map, engine states, M1 input flow, error table, M5 states, phone layout, a11y checklist, privacy line, How-it-works/Resources outlines, state table + M1 id list).
For Sable: ids site-header, engine-status, error-box (role=alert, Retry), status (role=status polite), btn-camera+file-camera, btn-upload+file-input, btn-webcam, btn-capture, btn-stop, btn-sample-a, btn-sample-b, image-size, image-source, btn-choose-another, timings, fps, mats-alive, offline-badge (hidden until M5), site-footer. Privacy: "Your photos never leave this device. Nothing is uploaded." Engine copy: "Loading OpenCV… {n} s" → "OpenCV ready" → timeout "OpenCV didn't finish loading. Your connection may be slow." / worker error "OpenCV couldn't start." + Retry. Inputs enabled in M1 regardless of engine. After load: "Photo loaded: {w} × {h} px.", focus image heading. Webcam tracks stop on Capture/Stop/Esc/leave.
Risks: contrast on glass only specified; {size} MB placeholder (use real size); M1 must not claim offline. Needs: qa-tester measure contrast/axe/44px; knowledge note on getUserMedia error names.

## HANDOFF netlify-deploy (Dex) -> orchestrator, M1
Done: netlify.toml (publish ".", no build; .wasm application/wasm; /js/vendor/* immutable; no-cache list for HTML, css, js/app.js, js/cv-client.js, js/cv-worker.js, js/db.js, sw.js; nosniff, no-referrer, Permissions-Policy camera=(self); CSP default-src 'self'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: ...).
Finding (measured): opencv.js 4.13.0 uses `new Function` (embind), so 'wasm-unsafe-eval' alone fails with EvalError; needs 'unsafe-eval'. Checked: tomllib parse OK, 12 rules; 0 header conflicts over 18 paths; CSP probe worker ok. header-rules.mjs example has a stale expectation for /js/app.js. Live check not done (host blocked).
Needs: Sable no inline script/style/style attrs/on* handlers; new app JS files must be added to no-cache list; QA run real pages under this CSP.

## HANDOFF wasm-expert (Rex) -> orchestrator, M1
Done: js/vendor/opencv-4.13.0/opencv.js (10,964,323 B, gzip -9 3,543,358 B, SHA-256 6336651…ca8aa0 matches), js/vendor/README.md, js/cv-worker.js (Module.onRuntimeInitialized before importScripts, 14-function check, version via getBuildInformation, scope/track/release + matsAlive, ping/pong, load/init errors), js/cv-client.js (createCvClient({onReady,onError,onStatus,timeoutMs=60000,pingTimeoutMs,workerUrl}) → ready, state, retry(), terminate(), ping()).
Checked: loadMs 535.5 (also 516.5, 588.6) headless Chromium; retry works; watchdog fires; only 127.0.0.1 requested; 404 → stage 'load'; CSP table: 'wasm-unsafe-eval' alone fails (EvalError, embind new Function), 'unsafe-eval' works; worker uses its own response's CSP. Thenable grep must exclude js/vendor.
Needs: netlify CSP for /js/cv-worker.js must allow 'unsafe-eval' (already done in netlify.toml by netlify-deploy, found independently); Sable use API, controls disabled until onReady, aria-live onStatus, Retry on onError.

## HANDOFF Sable (ui-designer-apple-liquid-glass) -> orchestrator, M1
Done: index.html, css/style.css, js/app.js, how-it-works.html, resources.html (57 links, all grep-checked in docs/knowledge). Inputs disabled until onReady with reason line; webcam ideal environment + Overconstrained fallback; createImageBitmap from-image; preview ≤1600 px; glass only on header/action panels; solid fallbacks; QA hook window.__boardsnap.ping().
Deviations: (1) inputs disabled until ready (orchestrator decision); (2) separate input-error box; (3) sample thumbs alt="" with full alt on canvas aria-label; (4) labels "Try synthetic sample A/B"; (5) real sizes 3.5 MB/10.9 MB; (6) dropped M1 offline note; (7) Camera group on Resources, links open new tab.
Checked (own scratch harness, CSP from netlify.toml): ALL PASS at 1280×800/390×844 light+dark; 0 console errors, 0 CSP violations; ready ~360–450 ms; 60 fps; samples 1600×1200; upload/HEIC/text errors; fake webcam 1920×1080; Retry recovers; contrast 0/28 below threshold.
Not done: axe, real phone, 200% zoom, track-ended after Stop. Needs: Wren update spec + review.

## HANDOFF qa-tester (Tom) -> orchestrator, M1 part A (harness)
Done: tests/serve.mjs (serves repo with netlify.toml headers), tests/smoke.mjs (31 checks). First local run: 30 PASS, 0 FAIL, 1 SKIP (wasm-mime: none requested, opencv.js embeds Wasm). Harness fixes disclosed (waits for image view / first webcam frame).
Findings: (1) spec conflict on disabled-before-ready — already decided by orchestrator (CLAUDE.md wins; Wren updating spec); (2) Capture before first webcam frame silently does nothing → routed to Wren (copy) + Sable (fix); (3) engine text "OpenCV ready" vs client message — minor.
Not done: live BASE_URL run; real phones; keyboard/zoom/contrast in smoke.

## HANDOFF wasm-expert (Rex) -> orchestrator, M1 peer review R-X (app.js use of cv-client)
Met: 1 worker per load; Retry creates new + terminates old (1/0 → 2/1 → 3/2); controls gated; no OpenCV on main thread; ping hook OK; fps meter non-blocking (62 fps); 40/40 bitmaps closed; webcam tracks ended after Capture/Stop/pagehide. Memory: 80 sample loads, JS heap drift ~0.6 KB/load, nodes/listeners flat. Long tasks attributable to OpenCV load: 0 (also at 4x and 6x CPU throttle; one 63–68 ms bootstrap task at 6x before the worker starts).
Findings → Sable: (1) medium: technical error detail shown on screen (#error-detail) — keep only in console.info; (2) low: sample load race (last fetch wins, not last click); (3) low: webcam stream arriving after user switched input; (4) low: rename client `cv` → `engine` (trips thenable grep); (5) low: reset "Mats alive" on Retry. → wasm-expert (M2): (6) terminate failed worker in fatal().

## HANDOFF Wren (ux-designer-apple-hig) -> orchestrator, M1 peer review R-W (Sable's UI)
Checked: axe-core 4.14.1 WCAG 2/2.1 A/AA, ~40 runs (ready/image/error/loading states; 390 and 1280; light/dark/reduced-motion): 0 violations. Console clean. Keyboard path OK. Live region: no per-second updates. Reflow at 640 px OK; at 195 px index +5 px, resources +77 px. Hand-computed contrast all pass.
Deviations 1–7 ACCEPTED; docs/ux-spec.md updated (11 "Changed in M1 build" marks).
Findings → Sable: (1) MAJOR disabled primary buttons look enabled (id specificity beats .btn:disabled); (2) MAJOR focus lost to body after webcam error; (3) latent :active trap; (4) MAJOR status still says "Loading…" after engine error; (5) Resources link rows 25 px tall; (6) aria-label on p.diag; (7) 195 px overflow (.ext nowrap); (8) duplicate status message; (9) engine-note "first visit only" in error state; (10) drop hint before ready (optional).

## HANDOFF wasm-expert (Rex) -> orchestrator, M1 fix round (finding 6)
Done: js/cv-client.js fatal() now does generation++; stopWorker() BEFORE onStatus/onError (so a synchronous retry() in a handler isn't killed); timeout path no double terminate. API unchanged.
Checked: opencv.js 404 → created 1/terminated 1, ping "no worker"; Retry blocked → 2/2; Retry unblocked → 3/2, ready 365 ms, mats 0; sync retry() in onError → new worker survives; timeout path 1/1. Console empty.

## HANDOFF Sable -> orchestrator, M1 fix round
Done: W1–W10, X1–X5, Q2 all applied in index.html, css/style.css, js/app.js. Checked: smoke 30 PASS / 0 FAIL / 1 SKIP; thenable grep empty; disabled buttons no longer blue; 195 px reflow 195/195 on all pages (was 200/200/195/272); focus returns to webcam button after camera error; no technical detail on screen; A→B shows B; stale webcam stream stopped; Capture disabled until first frame ("Camera starting…").

## HANDOFF netlify-deploy (Dex) -> orchestrator, M1 peer review R-N
Done: netlify.toml vendor rule → /js/vendor/*/* (README not immutable); /samples/* no-cache (fixed names). knowledge/netlify-deploy: header-rules.mjs expectation fixed (+ more paths), netlify.example.toml synced, check-live.sh rewritten, docs/02 Measured/Open added.
Checked: header map over real files; header-rules.mjs 10 PASS, 13 rules; headless Chrome under the CSP with sample + fake webcam: 0 CSP events, 0 errors (negative control proves collector works); local curl -sI values. Live check NOT run (host blocked).
Decision asked: publish = "." exposes docs/, tests/, knowledge/, .claude/ → orchestrator ACCEPTED (scope §7 "Netlify publishes the repo root"; the repo is already public on GitHub; knowledge/.cache and course PDFs are git-ignored so never deployed). Open: Netlify default Cache-Control for no-rule files; whether `/*` matches nested paths (check CSP on /js/app.js live).

## Orchestrator (main session) · M1 close
Final QA (qa-tester's regression extension) was stopped by the owner's request to save time; the main session ran `node tests/smoke.mjs` itself: 39 PASS, 0 FAIL, 1 SKIP (wasm-mime: no .wasm requested).

## 2026-12-11 · M2
## HANDOFF wasm-expert (Rex) -> orchestrator, M2
Done: js/cv-worker.js loads cv/pipeline.js after ready, runs detect/process jobs (scope per stage, finally release, one reply each, timings, matsAlive, transfer, heap-view copy, readable OpenCV errors); js/cv-client.js request(), busy, jobTimeoutMs 30 s (guess).
Checked (stub pipeline, headless Chromium): transfer byteLength 0; 5 fast requests → #1 and #5 ran, #2–4 Superseded; throwing jobs → JobError, matsAlive 0; retry mid-job → Terminated; watchdog; real pipeline 800×600 synthetic: detect 36.4 / warp 18.5 / clean 29 ms; smoke 39/0/1.
Usage for Sable: engine.request('detect',{imageData}) / engine.request('process',{imageData,corners,mode}); imageData buffer is transferred (pass a copy); ignore 'Superseded'; show e.message for 'JobError'.

## HANDOFF opencv-expert (Iris) -> orchestrator, M2
Done: js/cv/pipeline.js (BoardCV.detect/warp/clean per contract; contours on 800 px copy + close, inner-quad pick, HoughLinesP fallback, 5% inset last resort; warp long side ≤ 2000; clean = background division + auto-levels, color/bw (adaptiveThreshold+Otsu+median)).
Checked (SYNTHETIC, Node, 1600×1200): corner error contour 0.23% / 0.19% of diagonal (forced Hough 1.80%); detect 39.6/17.2 ms, warp 40.5/30.2, clean color 73.1/53.1, bw 116.3/90.5; matsAlive 0 incl. throws; glare std 11.3→0.5, shadow mean 187→254; looked at outputs.
Risks: tuned on 2 synthetic images only; Hough only forced; no cornerSubPix in this build.

## HANDOFF Sable -> orchestrator, M2
Done: index.html, css/style.css, js/app.js: auto-detect on load, 4 draggable + keyboard handles (44 px), quad outline, detect note per method, rAF-throttled re-process, Original/Scanned toggle, Color/B&W, PNG/JPG download (toBlob, type checked), timings + matsAlive from every reply.
Checked: samples A/B: handles, result; detect 42/17 ms, warp 25–54, clean 36–79, round trip 71–152 (SYNTHETIC); keyboard + mouse drag re-process; PNG 89 50 4E 47 / JPG FF D8 FF; matsAlive 0; console clean; smoke 39/0/1.
Deviation (orchestrator ACCEPTED, no separate Wren review to save time): handles stay draggable while a request is in flight (needed for live re-processing). Not built: cancel, magnifier loupe.

## HANDOFF qa-tester (Tom) -> orchestrator, M2 combined review
Added 10 M2 smoke checks (49 PASS / 0 FAIL / 1 SKIP). pipeline.js: every Mat tracked. Finding 1 (MEDIUM): full work-canvas getImageData on every drag frame → fixed by the main session (read once per photo, send a typed-array copy).

## 2026-12-11 · M3
## HANDOFF export-expert (Felix) -> orchestrator, M3
Done: js/export/text.js (toTxt, toMarkdown, fileName). Checked: 8/8 Node tests (line endings, empty, title+date, lists, escaping, prose breaks, fileName). Risk: Markdown not checked in a renderer.

## HANDOFF ocr-expert (Lexi) -> orchestrator, M3
Done: js/ocr/ocr-client.js (createOcr; one reused worker, PSM 6, workerBlobURL:false) + js/vendor/tesseract-7.0.0/ (tesseract.min.js, worker.min.js, 3 LSTM cores, eng best_int 2.95 MB, licences; README rows with SHA-256). No CSP change needed.
Checked (headless Chromium, netlify CSP): 0 CSP violations, 0 console errors, 0 other hosts; first load 426 ms; recognize 345–794 ms at 1600×1200; SYNTHETIC lenient word accuracy raw 0.635 / test-only flatten 0.718 (n=2, not an eval).
Needs: SW precache of vendor/tesseract (M5); UI should say handwriting is weak.

## HANDOFF Sable -> orchestrator, M3
Done: index.html, css/style.css, js/app.js, how-it-works.html: Read text (#btn-ocr) on the scanned canvas with progress, selectable text layer (#text-layer, one span per word, scaleX, ResizeObserver), editable #ocr-text, TXT/MD downloads of the edited text, OCR timing + mean confidence, handwriting note. Deviation (ACCEPTED): low-confidence words underlined on the layer + listed under the textarea.
Checked (SYNTHETIC sample A): 27 words, mean confidence 87 %, OCR 609 ms; selection over layer returns text; edited text in .txt and .md; matsAlive 0; console clean; 0 other hosts; smoke 49/0/1.

## HANDOFF qa-tester (Tom) -> orchestrator, M3 combined review
Added 10 M3 smoke checks (58 PASS / 0 FAIL / 1 SKIP). Findings: (1) MED leaked Tesseract worker if setParameters fails → fixed by the main session; (2) LOW Markdown escaping differs from textarea → accepted (intended: renders back to the same text). Caveat: m3-longtask observer not proven to fire.
## HANDOFF export-expert (Felix) -> orchestrator, M4
Done: js/export/docs.js (toDocx, toPdf; lazy vendor injection), js/vendor/docx-9.16.2 (index.iife.js 1,073,322 B, MIT), js/vendor/jspdf-4.2.1 (jspdf.umd.min.js 420,165 B, MIT), README rows with SHA-256.
Checked (headless Chromium, netlify CSP, SYNTHETIC image + fake OCR): DOCX PK + text + image1.jpg; PDF %PDF-, pdftotext lines in order, 1 page 792×594 pt; 0 CSP violations, 0 errors, same host only. No CSP change. Not opened in Word/desktop viewer.

## HANDOFF wasm-expert (Rex) -> orchestrator, M4
Done: 'process' params {whiten, ink, saturation} (clamped, unknown keys dropped); 'vectorize' job; ready.features.vectorize; missing vectorize → JobError, init still OK.
Checked (stub): params arrive/clamp; 20 rapid process calls → only #0 and #19 ran; novec mode ready with features.vectorize false; smoke 58/0/1. Risk: vectorize sent while a process is pending replaces it — UI must await the last process first.

### opencv-expert (Iris) → orchestrator, M4 A
Changed js/cv/pipeline.js only. clean takes {whiten, ink, saturation}; at the defaults the output is byte-identical to M2 (0 differing bytes, both SYNTHETIC samples, colour and bw). BoardCV.vectorize → {svg,width,height,paths,colors}: 112/96 paths, 4 colours in colour mode, 88–121 ms in Node. Arrow-colour bleed fixed (per-colour contours). matsAlive 0, forced throws included. Risks: tuned on 2 synthetic boards only; whiten weak in bw; phone timing not measured. Needs: wasm-expert param passthrough (already done in b8f5c3f).

### ui-designer-apple-liquid-glass (Sable) → orchestrator, M4 UI
Changed index.html, css/style.css, js/app.js. Adjust disclosure (#sl-whiten/#sl-ink/#sl-sat, Reset adjustments); Export group (PNG, JPG, Word, PDF, SVG) with #export-reason. Checked headless on SYNTHETIC sample A: slider drag avg 60 fps, worst frame 33 ms, Mats alive 0; DOCX PK + "Sorting"; PDF %PDF + pdftotext finds "Sorting"; SVG 112 paths; console clean; smoke 58/0/1. Risks: 1280 px only, no phone pass; contrast not measured. Needs: Wren copy review; Tom smoke checks.

### qa-tester (Tom) → orchestrator, M4 combined review
Added the M4 block to tests/smoke.mjs: slider, burst coalescing (60 inputs → 1 request), reset, DOCX, PDF (+ pdftotext after OCR), SVG (112 paths), stale OCR, console. Result: 69/1/1. FAIL m4-stale-ocr: an OCR result that arrived after a slider edit was attached to the changed scan and went into the PDF (js/app.js, OCR handler). Low: an SVG click with a process queued returns without a message. Live run not done (not deployed yet); phone not checked.
Fix (main session): the OCR handler remembers scan.version and drops a result from an older version, with the notice "The scan changed while reading…". Re-run: 70/0/1.

## M5 handoffs (lean process)

### indexeddb-expert (Hazel) → orchestrator, M5 A
js/db.js (globalThis.BoardDB): open({onBlocked,onVersionChange}), add, put, get, list (newest first, ≤320 px JPEG thumb made at add), remove, count, estimate, persist, exportAll (JSON with data URLs), resetAll. Tesseract cache DB measured in Chromium after OCR: `keyval-store` (store `keyval`). Checked in headless Chrome: ids 1-3, list order, PNG round trip, rename kept, versionchange message, VersionError on downgrade, resetAll leaves indexedDB.databases() = []. Risks: quota error not triggered; real two-tab blocked not tested; exportAll holds everything in memory; one unexplained 404 seen while measuring. Needs: Sable to load db.js and call open() once (orchestrator forwarded).

### pwa-offline-expert (Otto) → orchestrator, M5 B
sw.js, js/sw-register.js (globalThis.BoardSW), manifest.webmanifest, icons/ (192, 512, maskable). Caches boardsnap-shell-v1 (network-first, 20 files) and boardsnap-vendor-v1 (cache-first, 9 files, about 27 MB, all 3 tesseract cores). Update prompt via a waiting worker and skip-waiting on message. Checked in headless Chromium: offline reload reaches ready, offline OCR finds "Sorting", offline navigation 200, console clean, resetCaches leaves 0 caches and 0 registrations. Risks: update flow not exercised; the shell list must stay in sync with the files; the first visit downloads about 27 MB. Needs: Sable to add the manifest link, the script tag and register() (forwarded); netlify no-cache for sw-register.js (main session added it, plus a manifest Content-Type rule).

### ui-designer-apple-liquid-glass (Sable) → orchestrator, M5 C
index.html, css/style.css, js/app.js, how-it-works.html: History panel (#btn-history, #view-history, #history-list, #history-empty, #history-storage, #btn-history-export, #btn-reset-data), #btn-save, native <dialog id="dlg"> confirms, #update-bar/#btn-update, offline badge; script tags for db.js and sw-register.js; manifest link; engine note mentions the ~27 MB offline download. All DB/SW use is guarded and fire-and-forget. Checked in headless Chromium at 1280/390: save, open, delete, Reset reload, console clean; smoke 70/0/1. Risks: quota/blocked/VersionError/rename/update bar not exercised; open runs detect first, then overrides the corners; the date shows twice in the list. Needs: Wren review (skipped, lean).

### qa-tester (Tom) → orchestrator, M5 combined review
Added the M5 block to tests/smoke.mjs (fresh context per scenario): save → reload → 1 item; export JSON; open restores 1600×1200 with Mats 0; delete + confirm → empty; offline reload → ready, plus OCR "Sorting"; manifest application/manifest+json; all SW shell files exist. Result: 77/1/1. FAIL m5-reset: after Reset + reload, an empty boardsnap-db, fresh caches and an SW registration exist again (startup re-creates them). F2 (low): Open clicked immediately as History opens is ignored. F3 (code read): Reset can sit at "Clearing app data…" if another tab blocks the delete.
Ruling (main session): re-creating empty storage on the fresh start is correct; the check now asserts 0 saved scans and no keyval-store after Reset. Re-run: 78/0/1. F2 and F3 left open (logged).

## M6 handoffs (lean process)

### eval-analyst (Vera) → orchestrator, M6 A
testset/label.html, label.js, label.css (4-corner click, loupe, undo/redo, conditions, source; Download/Load labels.json); testset/labels.json (20 entries, corners null; board-10/11 own-photo, 18 "web (source not recorded)"); testset/README.md; eval/metrics.mjs, harness.html/js (real worker + OCR), run-eval.mjs, results.json. Owner chose option C (mixed set now, own photos swapped in later). Real run: 22 rows, 0 errors. OCR word accuracy raw → BoardSnap, mixed set 0.269 → 0.338 (floored), CER 0.603 → 0.363; clean better on 15/22. Corners: only the 2 synthetic rows labelled (0.21 % diagonal). Failure candidates observed: board-10 (frame taken for the board, glare, handwriting) and board-19 (wrong Hough corners made OCR worse). Needs: owner clicks corners and adds own photos; Sable puts results on How it works.

### ui-designer-apple-liquid-glass (Sable) → orchestrator, M6 B
how-it-works.html, css/style.css, js/how-it-works.js: pipeline chips, technique table (11 rows), score table fetched from eval/results.json by source plus "Overall (mixed set)", the honest note about web images, and two failure cases (board-10, board-19) with numbers read at runtime. Checked at 1280/390 px, console clean. Smoke: one m4-burst failure (timing), then 78/0/1 twice. Needs: Otto to add js/how-it-works.js to the SW shell (the main session did it, plus eval/results.json; V bumped to 2); Wren review (skipped, lean).

## M7 handoffs (lean process)

### ux-designer-apple-hig (Wren) → orchestrator, M7 review
Reviewed M4–M6 at 1280/390 px, light/dark, reduced motion; axe on 4 pages. MUST: dark-mode danger button 2.02:1; Reset blocked by another tab never says so; silent export returns; date shown twice in scan names; Open before the engine is ready looks ignored. SHOULD: engine-row landmark, a visible h1, slider aria-valuetext. Added ux-spec §11.

### ui-designer-apple-liquid-glass (Sable) → orchestrator, M7 fixes
Applied Wren items 1–8. Danger contrast now 10.37:1; axe 0 violations in 8 runs (initial, scanned, History, dialog × light/dark); smoke 79/0/1. Not exercised: Reset-blocked and engine-not-ready paths.

### qa-tester (Tom) → orchestrator, M7 phone walk + rubric
tests/phone-walk.mjs (iPhone 13, Pixel 7 emulation): 45/1. FAIL: Tesseract core diagnostics in the Pixel 7 console. m4-burst made robust (6/6 PASS). Rubric: the app items are met locally; paper, slides, demo video and rehearsal not yet done (owner / M8–M9); live site and repo visibility not verifiable from here. Flagged GPS EXIF in board-10/11; the main session checked it: only GPSVersionID and image direction, no coordinates.

### ocr-expert (Lexi) → orchestrator, M7 console fix
js/ocr/ocr-client.js: `debug_file: '/dev/null'` stops the Tesseract tprintf diagnostics from reaching the console. Eval before/after identical (word accuracy 0.269 → 0.338 floored, CER 0.603 → 0.363), console_errors []. Phone walk 46/0, smoke 79/0/1.

## M8 handoffs (lean process)

### pitch-and-paper-writer (Nora) → orchestrator, M8 paper draft
deliverables/paper/ (paper.md, paper.html, style.css, paper.pdf): six headings, pipeline figure, results by source from eval/results.json, failure cases board-10 and board-19, 8 references. PDF: 2 body pages plus a references-only page 3 (Letter, 11 pt, 1-inch margins). Placeholders: [OWNER: full name], [OWNER: one thing I fixed myself] (≤ about 55 words to keep 2 pages). No sources found for TrOCR or DNN detectors, so the paper says "not tested". Needs: the owner's two items; confirmation of "cloud scanner apps upload the photo" and the course line.
Main session edits: "wrote the scope" → "approved the scope" (not established); removed the unsupported "no self-hostable TrOCR build" claim; softened "low because handwritten" (causal, not measured). Re-rendered: 3 pages, page 3 = references.

## M9 handoffs (lean process)

### pitch-and-paper-writer (Nora) → orchestrator, M9 pitch kit
deliverables/pitch/: slides.pptx and slides.pdf (10 slides, 16:9), script.md (901 words, 6:50 at 140 wpm), qr-boardsnap.png (decodes to https://boardsnap.netlify.app), demo/backup-demo.webm (30.9 s automated recording of the real app, ends with a DOCX download), demo/screenshots (9), README and build scripts. Market numbers: BLS 1,378,200 postsecondary teachers (2025) and NCES 15.4 M undergrads (fall 2021), sourced by the main session via Firecrawl. 15-week semester and 1 % share labelled ASSUMPTION; $1/student/year labelled PROPOSED; competitors named only. Jonathan: 4 classes/week (owner) → 80 min/week. Not done: the owner's timed rehearsal; checking time not measured. Needs: stale How it works intro (the main session fixed it).
