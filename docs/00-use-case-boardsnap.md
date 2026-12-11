# 00 · Use case: BoardSnap, a whiteboard scanner in the browser

## The problem (scope §3, owner decisions of Dec 11, 2026)

- **Named user:** Jonathan. After class he takes a phone photo of the whiteboard, then spends **about 20 minutes re-typing the notes**.
  This figure comes from the owner. Do not change it or invent other numbers.
- The photos are taken at an angle. Glare from the room lights and dim corners make them hard to read later.
- The cloud scanner apps upload the photo to a server, which is a privacy concern for class content. BoardSnap never uploads anything.
- **The change, in 12 words or fewer:** "Turn any whiteboard photo into clean, searchable class notes in seconds."

## What the app does (scope §4)

1. Open the Netlify URL (`boardsnap.netlify.app`) on a laptop or phone. There is no sign-in, and the app works **offline** after the first visit.
2. **Input:** upload a photo, take one with the phone camera (`<input capture>`), use the webcam, or tap **Try a sample**.
3. **Auto-detect the board:** the app finds the four corners and shows them as draggable handles (keyboard: arrow keys nudge a corner).
4. **Flatten:** a perspective warp makes a straight-on rectangle.
5. **Clean up:** one click removes shadows and glare and whitens the background, as a crisp black-and-white scan or with the marker colours kept. A before/after toggle shows the change.
6. **Fine-tune:** a mini editor offers brightness, contrast, saturation, levels, sharpen, blur, denoise, rotate 90° and crop.
7. **OCR:** a selectable text layer sits over the image, next to an editable text box, with confidence highlights.
8. **Export:** PNG, JPG, WebP, SVG, TXT, Markdown, DOCX and PDF (including a searchable PDF).
9. **Library / history:** every scan (original Blob, cleaned Blob, text, settings) is stored in **IndexedDB**. It survives a refresh, and each scan can be reopened, deleted or exported. **Reset app data** wipes everything.

## Which technology carries each feature

| Scope feature | Technology | Research file |
|---|---|---|
| Find edges, the board quad, the warp, clean-up | OpenCV.js: `imread`, `cvtColor`, `GaussianBlur`, `Canny`, `findContours`, `approxPolyDP`, `getPerspectiveTransform`, `warpPerspective`, `adaptiveThreshold`, `imshow` | [01-opencv-js.md](01-opencv-js.md) |
| Fast enough on a phone; UI never freezes | WebAssembly, plus a dedicated Web Worker with transferred `ImageData` | [02-webassembly-and-workers.md](02-webassembly-and-workers.md) |
| Library that survives a refresh; settings; Reset | IndexedDB (versions, transactions, Blobs, quotas) | [03-indexeddb.md](03-indexeddb.md) |
| Public URL, self-hosted libraries, offline | Netlify static hosting, custom headers, caching | [04-netlify-deploy.md](04-netlify-deploy.md) |
| "It's stuck", "it won't load", "my scans are gone" | Chrome DevTools: Application panel, IndexedDB, Service Workers, Clear site data | [05-troubleshooting-devtools.md](05-troubleshooting-devtools.md) |
| OCR, exports, Service Worker | Tesseract.js, docx, jsPDF, Cache API | *Not part of this research prompt; to be read when those agents are built* |

## CV pipeline (scope §6), with the OpenCV.js call at each step

```
photo ─► downscale (long side ≤ 1600 px for preview; full-res kept for export)
      ─► cvtColor(RGBA→GRAY) ─► GaussianBlur ─► Canny            (edges)
      ─► findContours ─► arcLength/approxPolyDP ─► largest convex 4-point quad
             fallback: HoughLinesP → intersect 4 dominant lines
      ─► user drags corners
      ─► getPerspectiveTransform(src4, dst4) ─► warpPerspective  (flatten)
      ─► background estimate ÷ image (shadow/glare removal) ─► adaptiveThreshold (B/W scan)
      ─► optional HSV colour masks (keep marker colours)
      ─► OCR / SVG trace / exports / IndexedDB
```

The rubric requires at least 3 techniques from at least 2 groups. This plan uses group A (thresholding, filtering, histograms), group B (contours, Hough, transforms) and group C (OCR). See scope §6 for which file each lives in.

## Masterclass points this research must honour (professor, "The Browser Is the Computer")

- *A browser can compute, remember, and see*: Wasm, IndexedDB and OpenCV.js. Files 01–03.
- *Your pixels don't need a round-trip ticket*: no upload, and every library is self-hosted. File 04.
- *JavaScript + Wasm, not JavaScript vs. Wasm*: the DOM stays in JavaScript and Wasm does the computing. File 02.
- *Measure the pipeline, not the slogan*: show per-stage timings, because copies and start-up cost time. File 02.
- *Wait for image + runtime readiness; available functions are build-dependent.* File 01.
- *Delete every allocated Mat.* Files 01 and 02.
- *Refresh survives ≠ permanent backup*: storage can be evicted, so offer an export. File 03.
- *Service Worker + Cache API so the app reopens offline.* Files 04 and 05.

## Hard technical rules from the scope (§7) that the research must support

1. OpenCV.js loads **only inside the worker**. The worker posts `{type:'ready'}`, and the controls stay disabled until then.
2. **Thenable trap:** never `await` the Emscripten Module or resolve a Promise with it. See 01 for how this fits with the official docs.
3. Every `cv.Mat` and `cv.MatVector` goes through `track()` and is freed by `release()` in a `finally`. `matsAlive` must be 0.
4. `ImageData` buffers are **transferred**. Only one request is in flight at a time, and slider input is coalesced.
5. No user image leaves the device, and no runtime CDNs are used.
6. Per-stage timings are shown in the UI.
7. The console is clean in Chrome, and the app works on laptop and phone first try.

## Sources
- The owner's scope document, BOARDSNAP-PROJECT-SCOPE.md §3–§7 and §16 (uploaded by the owner; not yet committed to this repo).
- The masterclass PDF and the rubric PDF (course material, kept local).
