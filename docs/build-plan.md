# BoardSnap build plan (orchestrator: Morgan)

Written 2026-12-11. Source of truth: `PROJECT-SCOPE.md` §4–§11, §16; file owners from `docs/expert-roster.md` §4.
Due date for everything: **Dec 13, 2026** (CLAUDE.md). One milestone at a time; each one ends with
`node tests/smoke.mjs` passing, a log entry in `docs/orchestrator-log.md`, handoff notes in `docs/handoff-log.md`,
and a push to `main`.

## Status of this plan

M1 is **planned but not built**. The orchestrator session that wrote this plan had no `Agent` tool, so it could
not spawn specialists, and the brief said not to write their files itself. The full briefs for M1 are in §3 below,
ready to paste into Agent calls by a session that has the tool. See `docs/orchestrator-log.md` for the entry.

## 1. The owner's request mapped onto scope §11

| Owner's ask (2026-12-11 request) | Milestone | Owner agent | Notes |
|---|---|---|---|
| Load opencv.js once, in a Web Worker, page never freezes | **M1** (load + `ready`), M2 (pipeline messaging, coalescing, `matsAlive`) | wasm-expert | M1: load, `ready`, timeout, onerror, Retry. M2: transferred ImageData, one request in flight, fps meter |
| Make sure every cv.Mat is deleted | M2 | wasm-expert (scope/track/release), opencv-expert (uses it) | `matsAlive` shown in UI from M2; M1 worker already reports `matsAlive: 0` |
| Vision pipeline: find the page, flatten, clean up | M2 | opencv-expert | `js/cv/detect-board.js`, `warp.js`, `cleanup.js` |
| Flow and states: loading OpenCV, working, done, error | **M1** (spec for all states; loading/ready/error built), M2 (working/done built) | Wren (spec), Sable (build) | `docs/ux-spec.md` covers every state up front so later milestones don't redesign |
| Apple-style styling | **M1** onwards | Sable | Liquid Glass with solid fallbacks; contrast ≥ 4.5:1 |
| Short "How it works" page (OpenCV.js, WebAssembly, IndexedDB in plain words) | **M1** (short version), M6 (adds scores, failure cases) | Sable (page), Wren (microcopy review) | M1 version has no numbers; scores arrive in M6 from `eval/results.json` |
| Resources page listing every link the project relies on, linked from the app | **M1** | Sable | Only links that appear in `docs/` or `knowledge/` notes (list in brief S1) |
| Two sample photos in the repo | **M1** | eval-analyst | **Synthetic**, labelled in file name, alt text and README; owner has not supplied real photos (D7) |
| Upload / camera / webcam / sample show the image | **M1** | Sable (UI wiring), Wren (flow) | Scope §11 M1 acceptance criterion |
| `netlify.toml` (publish folder, `.wasm` headers, caching) | **M1** | netlify-deploy | |
| Run it locally to prove it works; QA in a real browser | **M1** and every milestone | qa-tester | `tests/serve.mjs`, `tests/smoke.mjs` (Playwright, headless Chromium) |
| README with deploy steps | **M1** (user, problem, run locally, deploy steps, status), M7 (complete) | orchestrator (README summary) | No invented results |
| IndexedDB scan library (original + result Blobs, date, name), versioned, survives refresh | M5 | indexeddb-expert | Scope puts history in M5 |
| Handle a blocked upgrade | M5 | indexeddb-expert | `onblocked` + `onversionchange` → `close()` |
| "Reset app data" button | M5 | indexeddb-expert (logic), Sable (button), Wren (confirmation copy), pwa-offline-expert (cache part) | Clears DB, Tesseract cache, SW caches |
| Experts review each other before acceptance | every milestone | see "Peer reviews" per milestone | Routed through the orchestrator only |
| Tell the owner which expert did what and the handoffs | every milestone | orchestrator | `docs/orchestrator-log.md`, `docs/handoff-log.md` |
| Push everything to main | every milestone | orchestrator | Owner approved |

## 2. Milestones M1–M9 (scope §11 order) with batches

### M1 Skeleton + deploy (this milestone)
Acceptance (scope §11 + owner's M1 items): page loads (locally proven; Netlify live check not possible from this
container); OpenCV worker posts `ready`, controls disabled until then; upload, camera (`<input capture>`), webcam
and sample all show the image; README states the user + problem + live URL + deploy steps; `netlify.toml`; short
How-it-works and Resources pages linked from the app; two synthetic sample photos; console clean; no third-party
requests; smoke test passes; meta-agent audit still passes.

| Batch | Runs in parallel | Inputs needed | Output handed on |
|---|---|---|---|
| **1** | Wren (W1), wasm-expert (X1), netlify-deploy (N1), eval-analyst (E1) | none beyond the repo | W1 → `docs/ux-spec.md`; X1 → client API (handoff); N1 → `netlify.toml`; E1 → `samples/` file names |
| **2** | Sable (S1) | W1 spec, X1 client API, E1 sample names | UI files |
| **3** (peer reviews, parallel) | Wren reviews Sable (R-W); wasm-expert reviews app↔worker use (R-X); netlify-deploy checks headers against real files (R-N) | S1 handoff + files | findings → orchestrator |
| **4** | fixes routed to owners (usually Sable; possibly X1/N1) in parallel | review findings | fixed files |
| **5** | qa-tester (Q1) | everything | `tests/serve.mjs`, `tests/smoke.mjs`, PASS/FAIL output |
| **6** | orchestrator: README, logs, `node tests/smoke.mjs`, `node knowledge/meta-agent/examples/audit-team.mjs`, commit, push | Q1 PASS | – |

### M2 Detect + flatten + clean-up + image export
- Batch 1 (parallel): opencv-expert (`js/cv/detect-board.js` contours + Hough fallback, `warp.js`, `cleanup.js` background division, adaptive threshold, HSV colour keep); wasm-expert (worker request protocol with ids, transferred ImageData, one in flight, coalescing, `matsAlive`, per-stage timings, preview downscale ≤ 1600 px); Wren (corner-handle interaction, before/after, working/done states copy).
- Batch 2: Sable (draggable + keyboard corner handles, before/after toggle, timings + `matsAlive` + fps meter, PNG/JPG download).
- Reviews (parallel): wasm-expert reviews opencv-expert's Mat cleanup; opencv-expert reviews the worker wiring; Wren reviews Sable. Then QA.

### M3 OCR + selectable text + TXT/MD
- Batch 1: ocr-expert (self-hosted Tesseract.js 7.0.0 in its own worker, text layer geometry); export-expert (TXT/MD).
- Batch 2: Sable (text layer overlay, editable text box). Reviews: opencv-expert on OCR preprocessing; Wren on Sable. QA.

### M4 DOCX + PDF + SVG, editor sliders
- Batch 1: export-expert (docx 9.16.2, jsPDF 4.2.1 searchable PDF, SVG); opencv-expert (`editor.js`, `vectorize.js`); wasm-expert (slider coalescing).
- Batch 2: Sable (export menu, sliders). Reviews + QA (DOCX/PDF/SVG validity checks).

### M5 History + offline + Reset
- Batch 1: indexeddb-expert (`js/db.js`: `boardsnap-db` v1, `sessions` with original + cleaned Blobs, `createdAt` index, title/name, `settings`; `onblocked`/`onversionchange`; Reset); pwa-offline-expert (`sw.js`, manifest, versioned caches, Reset's cache part); Wren (history list, Reset confirmation, blocked-upgrade message).
- Batch 2: Sable (library UI, Reset button). Reviews: pwa-offline-expert ↔ indexeddb-expert cross-review of Reset; Wren on Sable. QA (refresh survives, offline reopen).

### M6 Test set + evaluation + How-it-works scores
- eval-analyst: ≥ 20 photos (owner's real photos needed, D7; synthetic only as labelled top-up), `labels.json`, `eval/run-eval.mjs`, `results.json`. Sable: How-it-works score table from `results.json`, two failure cases. QA.

### M7 Polish, phone QA, README complete
- qa-tester phone walk; Wren + Sable polish; orchestrator README (techniques + files, eval results, AI-use summary); netlify-deploy live check (needs a network that can reach Netlify).

### M8 Paper / M9 Pitch + demo kit
- pitch-and-paper-writer, with real numbers from M6 only; owner supplies full name and "one thing I fixed myself".

## 3. M1 briefs (paste-ready, each self-contained)

Every brief begins with the role line. If the session lacks the named `subagent_type`, spawn `general-purpose`
with the same brief (the first line already tells it to read its agent file) and log that it was a stand-in.

---

### W1: Wren (`ux-designer-apple-hig`), batch 1
```
You are Wren (ux-designer-apple-hig). Before anything else, read /home/user/BoardSnap/.claude/agents/ux-designer-apple-hig.md and follow it as your role, then read every file in /home/user/BoardSnap/knowledge/ux-designer-apple-hig/ and /home/user/BoardSnap/CLAUDE.md, and PROJECT-SCOPE.md §4, §7 (Accessibility and UI), §11.
BRIEF  to: Wren  milestone: M1 Skeleton + deploy
Goal: write docs/ux-spec.md, the flow and state spec Sable will build from (M1 builds only part of it, but specify all states now so later milestones don't redesign).
Files you own: docs/ux-spec.md (new). Do not touch any other file.
Must cover:
 1. Screen map: main app (input → image view), How it works page, Resources page; how each is reached (header/footer links) and back.
 2. States with exact microcopy: loading OpenCV (with elapsed time / load ms), ready, load failed (timeout 60 s or worker error) with a Retry button, working (M2), done (M2), error (bad file / HEIC cannot decode / camera denied / webcam unavailable). Which controls are disabled in each state.
 3. Input flow for M1: Upload photo, Take photo (<input type=file accept=image/* capture=environment>), Use webcam (getUserMedia, Capture button, Stop), Try a sample (two synthetic samples, labelled "synthetic sample"). Result for M1: the chosen image is shown, with its pixel size.
 4. Phone-first layout: one column under ~700 px, touch targets ≥ 44 px, safe areas.
 5. Accessibility checklist: labels, aria-live status region, focus order, contrast ≥ 4.5:1 including on glass, prefers-reduced-motion, prefers-reduced-transparency, keyboard use of all inputs.
 6. Privacy line shown in the app: images never leave the device.
 7. Plain-language outline for the short How-it-works page (OpenCV.js, WebAssembly, Web Worker, IndexedDB, privacy; no numbers until M6) and for the Resources page.
Acceptance: every state has trigger, copy, enabled/disabled controls, and the aria-live text. No invented user data; Jonathan's only fact is ~20 minutes re-typing board notes after class.
Return a HANDOFF note (handoff-protocol format) as your final message.
```

### X1: wasm-expert, batch 1
```
You are wasm-expert. Before anything else, read /home/user/BoardSnap/.claude/agents/wasm-expert.md and follow it as your role, then read every file in /home/user/BoardSnap/knowledge/wasm-expert/ (especially examples/thenable-trap.mjs and examples/cv-worker-demo/), CLAUDE.md and PROJECT-SCOPE.md §7.
BRIEF  to: wasm-expert  milestone: M1 Skeleton + deploy
Goal: the OpenCV worker loads the self-hosted official OpenCV 4.13.0 once and posts {type:'ready'}; a small client module gives the page a callback API.
Files you own: js/cv-worker.js, js/cv-client.js, js/vendor/opencv-4.13.0/opencv.js, js/vendor/README.md (create it; OpenCV row plus a header explaining the table so later owners add rows).
Do not touch: index.html, css/, js/app.js (Sable), netlify.toml (netlify-deploy), samples/ (eval-analyst), tests/ (qa-tester).
Steps and acceptance:
 1. Copy /home/user/BoardSnap/knowledge/.cache/opencv-4.13.0/opencv.js to js/vendor/opencv-4.13.0/opencv.js. Record version 4.13.0, source URL https://docs.opencv.org/4.13.0/opencv.js, size in bytes, licence (Apache 2.0) and SHA-256 (expected 63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0; compute it with sha256sum and record the real value) in js/vendor/README.md.
 2. js/cv-worker.js: classic worker; set self.Module = { onRuntimeInitialized } BEFORE importScripts('vendor/opencv-4.13.0/opencv.js'); never await cv, never resolve a Promise with cv, never return it from .then(). Post {type:'ready', loadMs, version, matsAlive:0}. Wrap importScripts in try/catch and post {type:'error', stage:'load', message}. Keep a scope/track/release helper and matsAlive counter ready for M2 (and comment it). Optionally a {type:'ping'} → {type:'pong', matsAlive} for QA.
 3. js/cv-client.js (ES module): createCvClient({onReady, onError, onStatus, timeoutMs=60000}) → {retry(), terminate(), get ready, ...}. Starts the worker once; worker.onerror and the timeout both call onError with a user-facing message; retry() terminates and starts a fresh worker. Comment every parameter (why 60 s, etc.).
 4. Prove it: run it in headless Chromium (Playwright is global; from ESM use createRequire(import.meta.url) then require('playwright')) via a throwaway page in the scratchpad or knowledge/_tools/run-page.mjs; report the real loadMs and that no request goes to a non-local host. Do not commit throwaway test pages.
Return a HANDOFF note with: the exact client API (function names, callback payloads, message types) for Sable, commands run and real output.
```

### N1: netlify-deploy, batch 1
```
You are netlify-deploy. Before anything else, read /home/user/BoardSnap/.claude/agents/netlify-deploy.md and follow it as your role, then read every file in /home/user/BoardSnap/knowledge/netlify-deploy/ (examples/netlify.example.toml, header-rules.mjs), CLAUDE.md and PROJECT-SCOPE.md §7.
BRIEF  to: netlify-deploy  milestone: M1 Skeleton + deploy
Goal: netlify.toml for a static site with no build step.
Files you own: netlify.toml (new). Do not touch anything else.
Acceptance:
 1. [build] publish = "." and no build command (comment why: plain ES modules, no bundler).
 2. Headers: Content-Type application/wasm for /*.wasm; long immutable cache for /js/vendor/* (versioned folder names make that safe; say so); no-cache for HTML, app JS/CSS and /sw.js (future); security headers (X-Content-Type-Options nosniff, Referrer-Policy, a CSP that allows only 'self' plus what opencv.js 4.13.0 needs: it embeds Wasm as base64, so check whether 'wasm-unsafe-eval' is required, and blob:/data: for images; worker-src 'self' blob: if needed). Permissions-Policy must still allow camera=(self).
 3. Every rule commented with its reason. Note Open items honestly (e.g. how Netlify merges several matching header rules is Open in your knowledge notes).
 4. Validate syntax (e.g. node with a small TOML check, or the knowledge header-rules.mjs) and report real output. You cannot reach boardsnap.netlify.app from this container; say the live check is not done.
Return a HANDOFF note. Under "Needs from others" list anything Sable/wasm-expert must respect for the CSP (e.g. no inline scripts/styles).
```

### E1: eval-analyst, batch 1
```
You are eval-analyst. Before anything else, read /home/user/BoardSnap/.claude/agents/eval-analyst.md and follow it as your role, then read every file in /home/user/BoardSnap/knowledge/eval-analyst/, CLAUDE.md and PROJECT-SCOPE.md §8.
BRIEF  to: eval-analyst  milestone: M1 Skeleton + deploy
Goal: two sample photos for "Try a sample", clearly SYNTHETIC (the owner has not supplied real photos yet, decision D7).
Files you own: samples/ (and testset/tools/make-synthetic.py if you write the generator there, as CLAUDE.md's command expects). Do not touch anything else.
Acceptance:
 1. Generate two JPEGs with Python + Pillow (installed): a whiteboard seen at an angle on a darker wall/background, marker-style text in 2–3 colours, mild glare and shadow gradient; ≤ 1600 px long side, ≤ 400 KB each. Fonts: /usr/share/fonts (DejaVu, FreeSans, Inter). Fixed random seed, so the output is reproducible.
 2. File names contain "synthetic", e.g. samples/synthetic-board-01.jpg, samples/synthetic-board-02.jpg.
 3. samples/README.md: says they are synthetic, how they were made (command), seed, fonts and licences, the text drawn on each, and that real photos from the owner will replace/extend them. Provide alt text for each (the alt text must say "synthetic").
 4. No faces, no real people's data, no invented results.
Return a HANDOFF note with the exact file names, pixel sizes, byte sizes and alt text (Sable needs them).
```

### S1: Sable (`ui-designer-apple-liquid-glass`), batch 2
```
You are Sable (ui-designer-apple-liquid-glass). Before anything else, read /home/user/BoardSnap/.claude/agents/ui-designer-apple-liquid-glass.md and follow it as your role, then read every file in /home/user/BoardSnap/knowledge/ui-designer-apple-liquid-glass/, CLAUDE.md, PROJECT-SCOPE.md §4, §7, §11, and docs/ux-spec.md (Wren's spec).
BRIEF  to: Sable  milestone: M1 Skeleton + deploy
Goal: the app shell, Apple-style, built from Wren's spec.
Files you own: index.html, css/style.css, js/app.js, how-it-works.html, resources.html (resources.html is new; the orchestrator assigns it to you and will ask meta-agent to add it to roster §4).
Do not touch: js/cv-worker.js, js/cv-client.js, js/vendor/ (wasm-expert), netlify.toml, samples/, tests/.
Inputs pasted below: <PASTE Wren's HANDOFF>, <PASTE wasm-expert's HANDOFF with the client API>, <PASTE eval-analyst's HANDOFF with sample names + alt text>, <PASTE netlify-deploy's CSP needs>.
Acceptance:
 1. index.html: status region (aria-live) showing loading OpenCV → ready (with load ms) → error + Retry; all input controls disabled until ready; inputs: Upload photo, Take photo (capture=environment), Use webcam (getUserMedia with a Capture button and Stop; release the camera tracks after capture), Try a sample (the two synthetic samples, labelled synthetic). The chosen image is drawn on a canvas/img with its pixel size; EXIF via createImageBitmap(file, {imageOrientation:'from-image'}); HEIC/undecodable → clear error. A visible CSS animation + rAF fps meter (proof the UI never freezes). Privacy line. Links to how-it-works.html and resources.html.
 2. Use js/cv-client.js only through its API; never load opencv.js on the page.
 3. how-it-works.html: short, plain words: what OpenCV.js does here, what WebAssembly is, why a Web Worker, what IndexedDB will store (M5), privacy. No numbers (scores come in M6). Link back to the app and to Resources.
 4. resources.html: ONLY links the project relies on and that appear in docs/ or knowledge/ notes: official docs (OpenCV.js 4.13.0 tutorials, MDN Web Workers / WebAssembly / IndexedDB / getUserMedia / capture / Cache, webassembly.org, emscripten Module.onRuntimeInitialized, Netlify headers + caching, Tesseract.js, docx, jsPDF, Apple HIG pages, Chrome DevTools IndexedDB/PWA), the repo https://github.com/rediaz75/BoardSnap, the live site https://boardsnap.netlify.app, the example app https://cvfinal-doc-scanner.netlify.app/ and guide https://cvfinal-doc-scanner.netlify.app/guide/ (grep docs/*.md for exact URLs). Group them with one-line descriptions.
 5. Liquid Glass look with solid fallbacks; system font stack; light/dark; contrast ≥ 4.5:1 on glass; prefers-reduced-motion and prefers-reduced-transparency; touch targets ≥ 44 px; one column on phones. No inline scripts or styles if the CSP forbids them. No external fonts or CDNs.
 6. Check in headless Chromium (Playwright global, createRequire) at 1280×800 and 390×844, deviceScaleFactor 1: console clean, ready reached, a sample displays. Report real output.
Return a HANDOFF note listing element ids QA should use (status, controls, image view, links).
```

### Peer reviews, batch 3 (parallel, read-only; findings returned as HANDOFF notes)
```
R-W  You are Wren (read your agent file + knowledge folder first). Review Sable's index.html, css/style.css, js/app.js, how-it-works.html, resources.html against docs/ux-spec.md and Apple HIG notes; run knowledge/ux-designer-apple-hig/examples/a11y-check.mjs-style axe checks on the real pages (light, dark, reduced motion, 390×844). Do not edit files. Return findings as a numbered list (severity, file, fix) in a HANDOFF note.
R-X  You are wasm-expert (read your agent file + knowledge folder first). Review how js/app.js uses js/cv-client.js: single worker, controls gated on ready, Retry path, no opencv.js on the main thread, no await of any cv object, terminate on retry. Do not edit files. HANDOFF with findings.
R-N  You are netlify-deploy (read your agent file + knowledge folder first). Check netlify.toml against the real files now in the repo: every path pattern matches real files (js/vendor/opencv-4.13.0/opencv.js, samples/*.jpg, HTML pages), CSP allows everything the pages actually load (run the pages in headless Chromium and look for CSP violations with a server that sends the same CSP header), camera permission still allowed. You may edit netlify.toml only. HANDOFF with findings and any change.
```

### Q1: qa-tester, batch 5
```
You are qa-tester. Before anything else, read /home/user/BoardSnap/.claude/agents/qa-tester.md and follow it as your role, then read every file in /home/user/BoardSnap/knowledge/qa-tester/ (smoke-skeleton.mjs, check-mime-and-status.mjs), CLAUDE.md and PROJECT-SCOPE.md §7, §11.
BRIEF  to: qa-tester  milestone: M1 Skeleton + deploy
Files you own: tests/serve.mjs, tests/smoke.mjs. Read-only everywhere else.
 1. tests/serve.mjs: `node tests/serve.mjs 8080` serves the repo root (base on knowledge/_tools/serve.mjs; .wasm → application/wasm; send the CSP from netlify.toml if practical so CSP problems show up locally) and exports serve(port) for the smoke test.
 2. tests/smoke.mjs: Playwright (global; from ESM: import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');). Do not run playwright install. Uses BASE_URL if set, else starts tests/serve.mjs on a free port. Checks, each printed PASS/FAIL, exit code 1 on any FAIL:
    page loads 200; worker posts ready and controls enable (within 60 s); both sample images load and display (naturalWidth > 0 / canvas drawn); file upload works (setInputFiles with a sample); How-it-works and Resources are linked from the app and load 200; console has no errors/warnings; no request to a host other than the base host; no 4xx/5xx responses (check response.status(), requestfailed misses 404s); any .wasm served as application/wasm (say "none requested" if none); phone viewport 390×844 with no horizontal overflow and controls ≥ 44 px; screenshots at deviceScaleFactor 1 saved to the scratchpad, not the repo.
 3. Run it and paste the real output. Report failures as failures with the owner to route to.
Return a HANDOFF note.
```

## 4. Open items for the owner
- Real whiteboard photos (D7) are needed by M6; M1 uses two **synthetic** samples.
- The live Netlify site cannot be reached from this container; the owner (or a session with network access) must connect the repo in Netlify and run the live check.
- `resources.html` is not in roster §4; meta-agent should add it under Sable.
