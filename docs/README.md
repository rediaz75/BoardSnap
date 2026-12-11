# BoardSnap research docs (step 1: research)

These notes are the **context for the expert agent team** we build next (scope §9).
Each file covers one topic, is checked against the **official documentation**, and links to its sources.
Nothing here is app code yet; that comes later, built by the orchestrator through the agents.

**Project:** BoardSnap, a whiteboard scanner for CAI 2840 (MDC). It runs 100% in the browser, using OpenCV.js (WebAssembly) and IndexedDB, on Netlify.
**Named user:** Jonathan, who spends about 20 minutes re-typing board notes after each class.
**Due:** Dec 13, 2026.

| # | File | Topic | Mainly used by |
|---|------|-------|----------------|
| 0 | [00-use-case-boardsnap.md](00-use-case-boardsnap.md) | The use case, the user flow and the scope features mapped to the technologies below | everyone, orchestrator |
| 1 | [01-opencv-js.md](01-opencv-js.md) | OpenCV.js: loading it, telling when it is ready, and the 10 functions the pipeline needs (with exact signatures) | opencv-expert |
| 2 | [02-webassembly-and-workers.md](02-webassembly-and-workers.md) | Why Wasm is fast, why every `cv.Mat` must be deleted, and running the heavy work in a Web Worker | wasm-expert |
| 3 | [03-indexeddb.md](03-indexeddb.md) | Storing scans (image Blobs), settings and history: versions, transactions, storage limits | indexeddb-expert |
| 4 | [04-netlify-deploy.md](04-netlify-deploy.md) | Serving opencv.js and WebAssembly on Netlify as a static site: file size, MIME types, caching headers | netlify-deploy |
| 5 | [05-troubleshooting-devtools.md](05-troubleshooting-devtools.md) | Why a browser app like this hangs, and how a user fixes it in Chrome DevTools | everyone, user help text |
| 6 | [06-tesseract-ocr.md](06-tesseract-ocr.md) | Tesseract.js 7: self-hosting, recognize outputs (text, word boxes), quality limits | ocr-expert |
| 7 | [07-export-libraries.md](07-export-libraries.md) | docx 9.16 (Word), jsPDF 4.2 (searchable PDF) and native PNG/JPG/WebP/SVG/TXT/MD downloads | export-expert |
| 8 | [08-service-worker-and-camera.md](08-service-worker-and-camera.md) | Service Worker lifecycle, Cache API versioning, `getUserMedia` and `<input capture>` | pwa-offline-expert, Sable |
| 9 | [09-apple-design.md](09-apple-design.md) | Apple Liquid Glass materials, HIG feedback and accessibility, turned into web rules | Sable, Wren |
| – | [expert-roster.md](expert-roster.md) | Step 2: the 14 agents, their one-line jobs, and the 32 skills showing who shares each | orchestrator, meta-agent |

## How each claim is marked

- **Official:** taken from the official page linked next to it. Quotes are short and exact.
- **Measured:** we measured it ourselves in this repo's environment. The command is shown.
- **Project rule:** a BoardSnap rule from [`PROJECT-SCOPE.md`](../PROJECT-SCOPE.md) §7. It is not an official statement, but where an official source backs it, that source is linked.
- **Open:** a decision or check that is still to be done. It is listed at the end of each file.

## Sources actually read (Dec 11, 2026)

The pages were fetched through the Firecrawl scraper. Direct fetches from this cloud session were blocked by its network allowlist, so every page below was read through Firecrawl and nothing was filled in from memory.

**OpenCV.js 4.13.0**
- Tutorial root: https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
- Using OpenCV.js: https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
- Changing colorspaces (`cvtColor`): https://docs.opencv.org/4.13.0/db/d64/tutorial_js_colorspaces.html
- Smoothing images (`GaussianBlur`): https://docs.opencv.org/4.13.0/dd/d6a/tutorial_js_filtering.html
- Canny edge detection: https://docs.opencv.org/4.13.0/d7/de1/tutorial_js_canny.html
- Image thresholding (`adaptiveThreshold`): https://docs.opencv.org/4.13.0/d7/dd0/tutorial_js_thresholding.html
- Contours, getting started (`findContours`): https://docs.opencv.org/4.13.0/d5/daa/tutorial_js_contours_begin.html
- Contour features (`approxPolyDP`, `arcLength`, `contourArea`, `convexHull`): https://docs.opencv.org/4.13.0/dc/dcf/tutorial_js_contour_features.html
- Geometric transformations (`getPerspectiveTransform`, `warpPerspective`): https://docs.opencv.org/4.13.0/dd/d52/tutorial_js_geometric_transformations.html

**WebAssembly, Emscripten and workers**
- https://webassembly.org/
- MDN WebAssembly concepts: https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts
- MDN Loading and running Wasm: https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Loading_and_running
- MDN `WebAssembly.instantiateStreaming()`: https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static
- MDN `WebAssembly.Memory`: https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory
- Emscripten Embind, memory management: https://emscripten.org/docs/porting/connecting_cpp_and_javascript/embind.html
- MDN Using Web Workers: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers

**IndexedDB and storage**
- MDN IndexedDB API: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
- MDN Using IndexedDB: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- MDN Storage quotas and eviction criteria: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria

**Chrome DevTools**
- View and change IndexedDB data: https://developer.chrome.com/docs/devtools/storage/indexeddb
- Debug Progressive Web Apps (Service Workers, Cache Storage, Clear storage): https://developer.chrome.com/docs/devtools/progressive-web-apps

**Netlify**
- Custom headers: https://docs.netlify.com/manage/routing/headers/
- Caching overview: https://docs.netlify.com/build/caching/caching-overview/

**Added for docs 06–09 (second research pass, Dec 11, 2026).** GitHub and npm pages were fetched directly (those hosts are allowed); MDN and Apple pages through Firecrawl.
- Tesseract.js: https://github.com/naptha/tesseract.js (README, docs/api.md, docs/local-installation.md, docs/faq.md, docs/performance.md, docs/image-format.md, src/worker-script/index.js); npm registry for the version
- docx: https://github.com/dolanmiu/docx (README) and https://docx.js.org (document, paragraph, text, images, packers); npm registry
- jsPDF: https://github.com/parallax/jsPDF (README, src/jspdf.js, src/modules/addimage.js); npm registry
- MDN Using Service Workers: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- MDN Cache: https://developer.mozilla.org/en-US/docs/Web/API/Cache
- MDN getUserMedia: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
- Apple Adopting Liquid Glass: https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass
- Apple HIG Materials, Feedback, Accessibility: https://developer.apple.com/design/human-interface-guidelines/materials · …/feedback · …/accessibility
- Claude Code docs for step 3: https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/skills

**Course material** (kept local, not published): the rubric PDF and the masterclass "The Browser Is the Computer". Their key points are summarised in `00-use-case-boardsnap.md`.

## What the research did not settle

These items are collected from the "Open" sections of each file:
1. ~~Which opencv.js build to self-host.~~ **Decided (owner, Dec 11, 2026): the official OpenCV 4.13.0 `opencv.js`.** Still to check once it is vendored: its size, whether the Wasm is embedded or a separate file, and that every function in 01 exists.
2. Whether Netlify serves `.wasm` as `application/wasm` without extra configuration. No Netlify page we read says so, so we set the header ourselves and check it on the live site (see 04).
3. ~~Official docs for Tesseract.js, docx, jsPDF, Service Worker/Cache, getUserMedia and Apple HIG.~~ **Done in 06–09.** Their own "Open" items remain (Tesseract word-box nesting is now measured, see `knowledge/ocr-expert/`): Tesseract download size; PDF text alignment in viewers; iOS download behaviour; offline/update flow test; HEIC input on iPhone.
