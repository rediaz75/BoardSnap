# BoardSnap UX spec (flows, states, microcopy, accessibility)

Owner: Wren (ux-designer-apple-hig). Builder: Sable. Written for M1; later states are specified now so M2 to M5 do not redesign.
Sources: Apple HIG Feedback (https://developer.apple.com/design/human-interface-guidelines/feedback), Apple HIG Accessibility (https://developer.apple.com/design/human-interface-guidelines/accessibility), PROJECT-SCOPE.md §4, §7, §11, `docs/00-use-case-boardsnap.md`, `docs/05-troubleshooting-devtools.md`.

Jonathan's only fact: he spends about 20 minutes re-typing board notes after class. The goal is to get that down to under a minute. No other number about him appears anywhere in the app or this spec.

Legend for build milestones: **[M1]** build now, **[M2]**, **[M3]**, **[M5]** later (spec only).
All ids/classes below are proposals; Sable may rename but must keep the text, roles and states.

---

## 1. Screen map

| Screen | File | Reached from | Back |
|---|---|---|---|
| Main app (input view, then image view) | `index.html` | Start URL; "BoardSnap" wordmark on every page | n/a (home) |
| How it works | `how-it-works.html` | Header link "How it works" and footer link | "Back to BoardSnap" link at top, plus browser Back |
| Resources | `resources.html` | Footer link "Resources" (also linked from How it works) | "Back to BoardSnap" link at top, plus browser Back |
| History (library) [M5] | a panel inside `index.html` (no new file) | Header button "History" | "Done" button closes the panel and returns focus to "History" |

Rules:
- Every page has the same header (wordmark link + "How it works") and footer ("Resources", privacy line, version/build text if any). Same position on every page, so no one gets lost.
- The main app never navigates away on its own. Two links open pages in the same tab; Back works.
- Main app has two views in one page, switched by state, not by URL:
  - **Input view** (nothing chosen yet): headline, four input buttons, samples, privacy line.
  - **Image view** (an image is chosen): the image, size line, status line, and "Choose another".
- One primary action per view. Input view: **Upload photo** (laptop) or **Take photo** (phone) is the primary-styled button; the others are secondary.

---

## 2. Global elements on the main page

Order in the DOM = reading order = Tab order (section 7).

| Element | id | Notes |
|---|---|---|
| Header | `site-header` | wordmark link, "How it works" link, [M5] History button, offline badge |
| Offline badge | `offline-badge` | hidden when online. Text + icon, never colour only |
| Engine status chip | `engine-status` | Shows the OpenCV state text (section 3). Visible text, not only an icon |
| Main | `main` | input view / image view |
| Status line | `status` | `role="status"` `aria-live="polite"`, sits directly under the image or input area. The single place for progress text |
| Error box | `error-box` | `role="alert"`, inline near the thing that failed, icon + text, has the next-step button |
| Timings row | `timings` | "load 1234 ms" etc. Only measured values. Empty until a stage ran |
| fps meter | `fps` | small, "UI 60 fps" style; real value from rAF. Proves the UI is not frozen |
| matsAlive | `mats-alive` | "Mats alive: 0" (CLAUDE.md rule: shown in the UI) |
| Footer | `site-footer` | Resources link, privacy line |

**Privacy line** (shown in the input view under the buttons AND in the footer of every page):
> "Your photos never leave this device. Nothing is uploaded."

On the image view, a short form beside the image size line: "Stays on this device."

---

## 3. Engine (OpenCV) states

OpenCV.js loads in the worker. The engine state controls which buttons work. Time is shown so a slow phone does not look broken.

### 3.1 Loading OpenCV [M1]
- **Trigger:** page load; worker started; no `{type:'ready'}` yet.
- **Visible:** `engine-status` shows a small spinner (static if reduced motion) plus text. Elapsed time counts up once per second.
- **engine-status text:** "Loading OpenCV… 3 s" (seconds elapsed; update each second).
- **First visit, size known:** "Loading OpenCV… first visit only ({size} MB)". Sable: fill `{size}` from the real file size of `js/vendor/opencv.js`; do not hard-code a guess.
- **Changed in M1 build: size note.** The chip stays short ("Loading OpenCV… {n} s"). A separate line `engine-note` under it says "About 3.5 MB to download (10.9 MB unpacked), first visit only." and is hidden once ready. Accepted. "First visit only" relies on the browser's HTTP cache (no service worker until M5), so it is a hint, not a promise: Sable and QA should confirm the cache headers keep it true (**Open**).
- **aria-live (`status`):** "Loading the image engine. This can take a few seconds the first time." Say it **once**, not every second (a per-second live update would flood a screen reader). Only the visual counter updates each second.
- **Changed in M1 build (orchestrator decision, CLAUDE.md "controls disabled until ready"):** the input buttons (Take photo, Upload photo, Use webcam, both samples) are **disabled until OpenCV is ready**. My earlier draft kept them enabled in M1; that is replaced. The reason line `why-disabled` under the buttons says "Available when OpenCV is ready." and the button group references it with `aria-describedby`. Disabled buttons must still look disabled (dashed border, muted text) in every state, including the one styled as primary.
- **Enabled:** nothing yet. Drop and paste are ignored until ready.
- **Disabled [M2+]:** "Find board", "Flatten", "Clean up", "Read text", "Export". Each disabled button has `aria-disabled="true"` plus visible helper text under the button row: "Waiting for OpenCV to load…". HIG: say why a command can't run.
- Use `aria-disabled` + `disabled` attribute together only if focus loss is acceptable; preferred is the real `disabled` attribute and the visible reason line (`id="why-disabled"`, referenced with `aria-describedby` on the button group).

### 3.2 Ready [M1]
- **Trigger:** worker posts `{type:'ready'}`. Page records load ms (page start → ready).
- **engine-status text:** "OpenCV ready" with a check icon.
- **timings row:** "OpenCV load {n} ms" (real measured value).
- **aria-live:** "Image engine ready."
- **Enabled:** all inputs. [M2+] processing buttons enable once an image is present.
- The reason line is hidden and `engine-note` is hidden.

### 3.3 Load failed [M1]
- **Trigger (either):**
  - No `ready` within **60 s** of starting the worker (timeout), or
  - worker `onerror` / `onmessageerror` / `{type:'error'}` before ready (e.g. importScripts failed).
- **Visible:** `error-box` (inline under the header, above the main area), icon + text + button. **Changed in M1 build: two error regions.** `error-box` is only for engine (OpenCV) errors. Photo and camera errors use a second box, `input-error` (`role="alert"`, icon + text + buttons), directly above the input buttons (section 4.4). Accepted: each error appears next to what it describes (HIG Feedback: integrate status feedback near the items it describes).
- **Copy, timeout:** "OpenCV didn't finish loading. Your connection may be slow. [Retry]"
- **Copy, worker error:** "OpenCV couldn't start. [Retry]" and a small secondary line: "Details: {worker error message}" (plain text, selectable; helps the developer, harmless to the user).
- **Button:** **Retry** (min 44 px). It terminates the old worker, creates a new one, resets elapsed time to 0, returns to state 3.1. Do not steal focus on failure; `role="alert"` announces the error. **Changed in M1 build:** when Retry is pressed, Retry disappears, so focus moves to the engine chip (`tabindex="-1"`). Accepted. The `status` line must also stop saying "Loading the image engine…" when the load fails (see review R-W finding 4).
- **engine-status text:** "OpenCV not loaded" with a warning icon (icon + text, not colour only).
- **aria-live / alert:** "OpenCV didn't finish loading. Your connection may be slow. Retry button available." (matches the visible copy).
- **Changed in M1 build:** inputs stay **disabled** while OpenCV is not loaded; the reason line reads "OpenCV isn't loaded. Press Retry." Retry is enabled. [M2+] the same reason applies to every processing button.
- **If it keeps failing** (second failure in a row), add under the error: "Still stuck? Reload the page. If it continues, close other BoardSnap tabs." (from `docs/05-troubleshooting-devtools.md` user help order: reload, close other tabs, Reset app data [M5]).

### 3.4 Working [M2]
- **Trigger:** a request is in flight in the worker (find board, flatten, clean, later OCR).
- **Visible:** keep the image at full contrast (no dimming), with a small spinner + stage text in `status` directly under it.
- **Copy by stage:** "Finding the board…" · "Flattening…" · "Cleaning up…" · [M3] "Reading text… 42%".
- **aria-live:** announce the stage name when it **changes** (not every percentage tick). For OCR announce at 0%, then 25/50/75% at most, then the result.
- **Enabled:** "Cancel" (if the stage supports it), corner handles are read-only while a request is in flight, "Choose another" is enabled (it cancels). **Disabled:** every other processing and export button, reason in the helper line: "Working… {stage}".
- One request in flight at a time (technical rule); extra slider input is coalesced.

### 3.5 Done [M2]
- **Trigger:** worker replies with the result; `matsAlive` shown (must be 0).
- **Copy:** "Board found. Drag a corner to adjust." (after detect) · "Flattened." · "Cleaned up. Compare with the original." (clean).
- **timings row example format:** "detect 38 ms · warp 21 ms · clean 64 ms" (format only; values are the measured ones, never typed by hand).
- **aria-live:** same sentence as the visible status.
- **Enabled:** next step in the flow becomes the single primary button (Flatten, then Clean up, then Read text [M3], then Export). Before/after toggle (a real button or switch with a text label "Before / After"), "Reset corners".
- **Export done [M2 PNG/JPG]:** toast + status line: "Saved boardsnap-YYYY-MM-DD-HHMM.png" (matches export naming). Toast stays at least 6 s and the same text stays in `status`.

---

## 4. Input flow (M1) and error states

### 4.1 Input view [M1]: empty state
- **Headline (h1):** "Turn a whiteboard photo into notes you can use."
- **Sub line:** "Take or choose a photo. Everything happens on this device."
- **Buttons, in this order, each at least 44 px high, full width on phone:**

| # | Label | id | Behaviour |
|---|---|---|---|
| 1 | **Take photo** | `btn-camera`, `file-camera` | `<input type="file" accept="image/*" capture="environment">`. Phones open the camera; elsewhere the hint is ignored and the normal picker opens. Primary style when `(pointer: coarse)`. |
| 2 | **Upload photo** | `btn-upload`, `file-input` | `<input type="file" accept="image/*">`. Primary style when not `(pointer: coarse)`. |
| 3 | **Use webcam** | `btn-webcam` | starts getUserMedia (4.3) |
| 4 | **Try a sample** | `btn-sample-a`, `btn-sample-b` | two buttons, below |

- **Samples:** two thumbnails-with-labels, each a button (min 44 px, thumb 64 px wide plus text).
  **Changed in M1 build:** labels are "Try synthetic sample A" with subtitle "Sorting notes, seen from the left", and "Try synthetic sample B" with subtitle "Project plan, seen from the right", plus a line "Samples are computer-drawn, not real photos." Accepted: "synthetic" stays visible so no one mistakes them for real photos.
  **Changed in M1 build: thumbnails have `alt=""`** (decorative; the button text already names them, so a screen reader does not hear the sample twice). Accepted. The full description of the sample is the canvas `aria-label` once the sample is shown. Thumbnails are the 1600 px JPGs scaled to 64 px (about the same download as the sample itself; fine for M1, make real thumbnails if the page feels heavy).
- **Drag and drop / paste:** also accepted (drop zone is the whole main area; Ctrl/Cmd+V pastes an image). Text hint under the buttons only on laptop widths: "You can also drop a photo here or paste one." Never the only way in (buttons exist).
- **aria-live (on load):** none extra; page title and h1 are enough. Do not announce on page load.
- **Disabled:** all input buttons until OpenCV is ready (see 3.1, changed in M1 build).

### 4.2 Image view [M1]: success
- **Trigger:** a file decodes (`createImageBitmap(file, {imageOrientation:'from-image'})`), or a sample loads, or the webcam Capture is pressed.
- **Visible:** the image fills the content width (not on glass; glass is only for controls). Under it:
  - **size line** (`image-size`): "{width} × {height} px" using the **full-size** pixel dimensions (e.g. "4032 × 3024 px" format; the numbers come from the real bitmap). If a preview copy is shown at smaller size, still show the full size.
  - **source line** (`image-source`): "From: your photo" / "From: webcam" / "From: synthetic sample".
  - privacy short line: "Stays on this device."
  - **Choose another** button (`btn-choose-another`), secondary, returns to the input view (revoke object URLs, stop webcam).
- **Image alt:** "Your whiteboard photo, {width} by {height} pixels." For a sample: "Synthetic sample board, {width} by {height} pixels."
- **status / aria-live:** "Photo loaded: {width} × {height} px."
- **Focus:** after load, move focus to the image-view heading ("Your photo", `h2`, `tabindex="-1"`) so keyboard and screen-reader users land on the result.
- **Large photos (12 MP+):** the preview copy has long side ≤ 1600 px; the full-size bitmap is kept. While decoding a large file show in `status`: "Opening your photo…" (so a slow phone doesn't look frozen).
- **M1 next step:** nothing else to press. A muted line under the image: "Board detection arrives in the next update." Remove from M2 (it is placeholder text; do not leave it live after M2). The primary button slot is reserved for M2's "Find board".

### 4.3 Webcam [M1]
- **Start:** pressing **Use webcam** calls `getUserMedia({video:{facingMode:'environment', width:{ideal:1920}, height:{ideal:1080}}, audio:false})`.
- **While waiting for the browser's permission prompt:** `status` "Waiting for camera permission…". Webcam button disabled during this, reason is the status text.
- **Live view:** a `<video autoplay playsinline muted>` replaces the input view area, with two buttons directly below it, each min 44 px, 12 px apart:
  - **Capture** (primary, `btn-capture`)
  - **Stop** (secondary, `btn-stop`)
  - `Escape` also stops the camera.
- **Video aria-label:** "Live webcam preview".
- **aria-live:** "Camera on. Press Capture to take the photo." On Capture: "Photo captured: {width} × {height} px." On Stop: "Camera stopped."
- **Capture:** draws one frame to a canvas, goes to the image view (4.2) with source "From: webcam". **Stop the tracks right after** (`stream.getTracks().forEach(t => t.stop())`). Stop does the same, then returns to the input view. Leaving the page or choosing another input also stops the camera. The camera light must go off.
- **Disabled while live:** Upload, Take photo, samples are disabled with the helper "Stop the camera first." (or: pressing one stops the camera and proceeds; **decision: they stay enabled and stop the camera first**, because it is fewer steps and loses nothing).

### 4.4 Errors (inline `error-box`, `role="alert"`, icon + text, no alert dialogs)

Each message says what happened and what to do next. The error box has a fallback button (min 44 px).

| Case | Trigger | Copy | Button(s) | aria-live (alert) |
|---|---|---|---|---|
| Not an image | file type not `image/*`, or decode fails on an otherwise valid image | "That file isn't a photo BoardSnap can open. Choose a JPG or PNG photo." | **Choose a photo** (opens picker) | same sentence |
| Decode failed / HEIC | `createImageBitmap` rejects (incl. HEIC the browser cannot decode) | "This photo format isn't supported here. Try JPG, or set your camera to Most Compatible." | **Choose another photo**, **Try a sample** | same sentence |
| Too large / out of memory | decode throws, tab memory | "That photo is too big for this device to open. Try a smaller photo." | **Choose another photo** | same |
| (Where these show) | all rows above except engine errors | **Changed in M1 build:** shown in `input-error`, above the input buttons. Engine errors use `error-box` (3.3). | | |
| Camera denied | `NotAllowedError` (blocked or insecure context) | "Camera blocked. Allow it in the address bar or site settings, or choose a photo instead." | **Choose a photo**, **Try again** | same |
| Webcam unavailable | `NotFoundError` (no camera) | "No camera found on this device. Choose a photo instead." | **Choose a photo** | same |
| Camera in use | `NotReadableError` | "The camera is busy in another app. Close that app, then try again." | **Try again**, **Choose a photo** | same |
| Camera settings unsupported | `OverconstrainedError` | retry silently without `facingMode` / size constraints; only if that fails too: "This camera couldn't start. Choose a photo instead." | **Choose a photo** | same |
| Camera aborted | `AbortError` | "The camera stopped unexpectedly. Try again." | **Try again**, **Choose a photo** | same |
| Sample failed to load | fetch fails for the sample file | "Couldn't load the sample. Check your connection and try again." (offline [M5]: sample is cached, so this should not occur offline after the first visit) | **Try again** | same |

Error box rules: clears when the user starts a new action; never covers the input buttons; does not move focus by itself; `role="alert"` makes it announced. Errors are never conveyed by colour alone (icon + text).

---

## 5. Library and data states [M5, spec only]

### 5.1 History list
- **Entry:** "History" button in the header opens a panel (`role="dialog"`-free; a plain section revealed in place; on phone it is full-screen with a "Done" button). Focus moves to the panel heading; "Done" returns focus to "History".
- **Empty:** "No saved scans yet. Scan a board and choose Save to History."  Button: **Try a sample**.
- **Loading:** `status` "Opening History…" (if more than about a second).
- **List item:** thumbnail (`alt="Scan from {date and time}"`), title, date, first line of text if available. Actions per item: **Open**, **Export**, **Delete** (each a labelled button, min 44 px, 12 px apart).
- **Storage line:** "Storage used: {usage} of {quota}" from `navigator.storage.estimate()` (real values only). Under it: "Your scans live only in this browser. Export the ones you need; a refresh-safe scan is not a backup."
- **Error (cannot open):** "History couldn't open. Reload the page. If it keeps happening, you can reset app data." Button **Reload**.
- **Offline:** History works offline (data is local). No special state.

### 5.2 Save confirmation
- **Trigger:** Save to History succeeds.
- **Copy:** toast + status line: "Saved to History." (toast at least 6 s, repeated in `status`).
- **Quota exceeded:** inline error: "Not enough space to save this scan. Delete older scans to make room. Your current scan is still here." Buttons: **Open History**, **Export instead**. Never lose the current scan silently.

### 5.3 Delete scan (alert dialog; destructive)
- **Copy:** title "Delete this scan?" body "This can't be undone." Buttons: **Delete** (destructive, red plus the word) and **Cancel** (default focus).

### 5.4 Blocked database upgrade
- **Trigger:** IndexedDB `onblocked` while opening or upgrading.
- **Copy (inline error, `role="alert"`):** "BoardSnap is open in another tab. Close other BoardSnap tabs, then try again." Button **Try again**.
- **Disabled:** Save to History, History list; everything else works.

### 5.5 Reset app data
- **Entry:** "Reset app data" button inside the History panel, at the bottom, separated from the list, labelled in full (not an icon).
- **Confirm (alert dialog):** title "Reset app data?" body "Delete all saved scans and offline files? This can't be undone. Export first if you need them." Buttons: **Reset** (destructive) and **Cancel** (default focus).
- **Progress:** `status` "Clearing app data…"
- **Blocked:** same copy as 5.4.
- **Success:** page returns to a clean input view; `status` "App data cleared."
- **Failure:** "Couldn't clear everything. Close other BoardSnap tabs and try again." Button **Try again**.
- **Not in the knowledge folder:** the exact Tesseract cache DB name is unconfirmed (see reset-app-data skill, step 4: "confirm name in DevTools"). Treat as Open.

### 5.6 Offline [M5]
- **Trigger:** `navigator.onLine === false` or `offline` event.
- **Copy:** badge in the header "Offline: everything still works on this device." (short form in the badge: "Offline"; the long sentence goes in `status` once and in the badge's `title`/hidden text).
- **aria-live:** "You're offline. Everything still works on this device." On return: "Back online."
- **First visit offline (nothing cached yet):** "BoardSnap needs a connection the first time it opens. Connect once, then it works offline."
- **M1 note:** the Service Worker lands in M5. In M1 do not show an "Offline: everything works" claim. **Changed in M1 build:** the M1 offline note is dropped entirely (so M1 does not claim offline support); `offline-badge` exists but stays hidden until M5. Accepted.

---

## 6. Layout (phone first)

- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.
- **Under about 700 px:** one column. Order: header, engine status, input buttons (full width, stacked, 12 px gap) or image, status line, timings, footer. Image fills the width. Primary actions in a bottom bar within thumb reach [M2+]; in M1 the input buttons themselves are the primary actions and sit in the normal flow.
- **700 px and up:** still one column, content max width about 720 px, centred.
- **900 px and up [M2+]:** image on the left, panel with controls on the right.
- **Touch targets:** every button, link-as-button and control at least **44 × 44 CSS px**; about **12 px** between bezeled controls. Footer and header text links also get a 44 px tall hit area (padding, not just text height).
- **Safe areas:** bottom bar and footer `padding-bottom: max(12px, env(safe-area-inset-bottom))`; header and side padding use `env(safe-area-inset-top/left/right)`.
- **Viewport height:** `100dvh`, never `100vh`.
- **Text:** body 17 px set in `rem`; layout must work at **200 %** zoom with no horizontal scroll and no clipped buttons (buttons wrap text instead of truncating).
- **Glass** is for the header and the bottom bar only (controls), never for the board image or text. With `prefers-reduced-transparency: reduce` or no `backdrop-filter`, use an opaque `#f2f2f7` (dark: an opaque dark equivalent).
- **Motion:** 200 to 300 ms ease-out only; with `prefers-reduced-motion: reduce` no animation (the loading spinner becomes a static icon; the counting seconds still update).

---

## 7. Accessibility checklist (Wren owns, Sable builds, QA verifies)

Source: HIG Accessibility (https://developer.apple.com/design/human-interface-guidelines/accessibility) and the `accessibility` skill. Checks that were measured with axe-core in `knowledge/ux-designer-apple-hig/examples/a11y-check.mjs` are noted in `knowledge/.../02-hig-accessibility.md`; nothing below is claimed as measured on the real BoardSnap pages yet.

**Labels and names**
- [ ] Every button/input has a visible text label; icon-only controls (if any) have `aria-label`. No placeholder-only labels.
- [ ] File inputs are reached via visible buttons; hidden `<input type=file>` is labelled or triggered by a `<label>`/button that has the text.
- [ ] Webcam `<video>` has `aria-label="Live webcam preview"`; the canvas/preview image has meaningful `alt` (section 4.2).
- [ ] Samples: thumbnails have `alt`, and the visible text says "synthetic sample".
- [ ] One `<h1>` per page; landmarks: `header`, `main`, `footer`; page `<title>` is unique per page.
- [ ] `lang="en"` on `<html>`.

**Live regions**
- [ ] `#status` is `role="status"` (`aria-live="polite"`, `aria-atomic="true"`); errors use `role="alert"`.
- [ ] Elapsed-time counters update **visually** each second but are **not** announced each second (announce at start and at the end).
- [ ] Every state in sections 3 to 5 has its aria-live text set when it appears.
- [ ] No toast holds the only copy of important info: toast text ≥ 6 s and repeated in `#status`.

**Focus order (M1 main page)**
1. Skip link "Skip to content" (first Tab stop, visible on focus).
2. Wordmark link
3. "How it works" link
4. Retry (only when the engine failed; the chip itself is not a Tab stop). While OpenCV loads the input buttons are disabled and skipped by Tab (changed in M1 build)
5. Take photo → Upload photo → Use webcam → Try a sample 1 → Try a sample 2
6. After a photo loads: image-view heading (programmatic focus), "Choose another"
7. Footer: Resources link
- [ ] Visible `:focus-visible` ring on every control, at least 3:1 against its surroundings, on glass too.
- [ ] Focus moves deliberately: after load → image-view heading; after "Choose another" → "Take photo"; after Stop → "Use webcam"; closing History → "History" button.
- [ ] No keyboard trap; Esc stops the webcam; the dialogs (Delete/Reset) trap focus only while open and return focus after.

**Keyboard use of all inputs**
- [ ] Upload, Take photo, Use webcam, Capture, Stop, samples, Retry, Choose another: all work with Enter and Space.
- [ ] Paste (Ctrl/Cmd+V) works anywhere on the page when no text field is focused. Drag-drop is a convenience only; buttons are the main path.
- [ ] [M2] Corner handles: focusable, arrows move 1 px, Shift+arrows 10 px, Enter applies; "Reset corners" button is the non-gesture alternative.

**Contrast**
- [ ] Text up to 17 px: ≥ 4.5:1; 18 px+ or bold: ≥ 3:1; UI boundaries and focus rings ≥ 3:1.
- [ ] Measure **on glass over a bright white board photo** (worst case) and over a dark photo; also in dark mode. Record the actual ratios in QA notes; do not claim a ratio until measured. Fallback: if glass text fails, raise the glass opacity until it passes.
- [ ] Muted/helper text ("Board detection arrives…") also meets 4.5:1.

**Colour and meaning**
- [ ] Never colour alone: statuses use icon + text (ready = check + "OpenCV ready"; failed = warning icon + words).
- [ ] Red only for destructive buttons, and they always carry the verb ("Delete", "Reset").

**Motion and transparency**
- [ ] `prefers-reduced-motion: reduce`: no animation or transition; spinner static.
- [ ] `prefers-reduced-transparency: reduce`: glass becomes opaque.
- [ ] `prefers-color-scheme: dark` supported.
- [ ] No auto-playing motion except the required fps-proof animation, which is small and stops under reduced motion (the fps number still updates).

**Size and zoom**
- [ ] Targets ≥ 44 × 44 CSS px; ~12 px spacing.
- [ ] Works at 200 % zoom and with browser text size increased; no horizontal scrolling.

**Other**
- [ ] No time-limited UI holds important info.
- [ ] Console is clean in Chrome.
- [ ] Automated check: run axe-core (WCAG 2 A/AA) on the live page in light, dark and reduced-motion, plus a 44 px target scan (pattern in `examples/a11y-check.mjs`). This is QA's job; report real results.

---

## 8. Page outlines

Plain language, no jargon without a one-line explanation. **No numbers until M6**: no accuracy, no timings, no sizes in these pages. Where a number belongs, put a visible placeholder line "Results arrive when the test set has run." in M1; M6 replaces it with the real values from `eval/results.json`.

### 8.1 How it works (`how-it-works.html`)
- **Title (h1):** "How BoardSnap works"
- **Intro:** "You photograph a whiteboard. BoardSnap straightens it, cleans it up and reads the words, all on your phone or laptop."
- **Sections (each h2, 2 to 4 short sentences):**
  1. **The steps:** photo → find the board → straighten → clean up → read text → save or export. Ordered list.
  2. **OpenCV.js:** "OpenCV is a well-known toolkit for working with images. BoardSnap uses a version that runs in the browser to find the board's edges, straighten the picture and remove shadows and glare."
  3. **WebAssembly:** "WebAssembly lets a browser run heavy code, like OpenCV, at close to normal app speed."
  4. **Web Worker:** "The heavy work runs in the background (a Web Worker), so the page keeps responding while it thinks. The small 'UI fps' counter on the main page shows it stays smooth."
  5. **IndexedDB:** "Saved scans are kept in your browser's own database (IndexedDB). They survive a refresh. They are not a backup: export the ones you need." (feature arrives in a later update; say "coming in an update" until M5 is live.)
  6. **Works offline:** "After the first visit, the app is stored on your device so it can open without internet." (Say "coming" until M5 is live.)
  7. **Privacy:** "Your photos never leave this device. There is no account, no upload and no outside service that sees them. All the code and models are stored with the app, not loaded from other websites."
  8. **Results:** "Results arrive when the test set has run." (M6: scores, timings, two failure cases, from `eval/results.json`).
- **Links:** "Back to BoardSnap" at top and bottom; "Resources" in the footer.
- **States:** this page is static. Empty/loading/error: if `eval/results.json` fails to load [M6], show "Results couldn't load. Reload the page." in place of the table. Offline: static text works offline once cached.

### 8.2 Resources (`resources.html`)
- **Title (h1):** "Resources"
- **Intro:** "The tools and documents behind BoardSnap."
- **Groups (h2), each a short list of named links with a one-line plain description each:**
  1. **Built with:** OpenCV.js, Tesseract.js [M3], docx and jsPDF [M4], with licence names (Sable/orchestrator fill from `js/vendor/README.md`; link to that file's published copy or the library's site).
  2. **Design:** Apple Human Interface Guidelines (Feedback, Accessibility, Materials).
  3. **Learn more:** MDN pages: getUserMedia, Web Workers, IndexedDB, Service Worker.
  4. **Project:** GitHub repo link; live site link.
- Every external link text says where it goes (not "click here"). **Changed in M1 build:** links open in a new tab (`target="_blank" rel="noopener noreferrer"`) and the text says "(opens in a new tab)". Accepted. Link rows must still give a 44 px tall hit area (see review R-W finding 5).
- **Changed in M1 build:** Resources has a "Camera and photo input" group (getUserMedia, `capture` attribute) in addition to the groups above. Accepted.
- **Note on privacy:** these are plain links that the user chooses to click; no resource is loaded automatically. State at the top: "These links open other websites. BoardSnap itself doesn't load anything from them."
- Do not copy any Apple logos or SF Symbols; text links only.

---

## 9. Summary table for Sable (state, trigger, copy, controls)

| State | Trigger | engine-status / status text | aria-live | Enabled | Disabled |
|---|---|---|---|---|---|
| Loading OpenCV [M1] | page load, no `ready` | "Loading OpenCV… {n} s" + note "About 3.5 MB to download (10.9 MB unpacked), first visit only." | "Loading the image engine. This can take a few seconds the first time." (once) | none | all input buttons, reason "Available when OpenCV is ready." (changed in M1 build) |
| Ready [M1] | `{type:'ready'}` | "OpenCV ready" + timings "OpenCV load {n} ms" | "Image engine ready." | all inputs | [M2+] processing buttons until an image exists |
| Load failed [M1] | 60 s timeout or worker error | "OpenCV didn't finish loading. Your connection may be slow." / "OpenCV couldn't start." + **Retry** | same text (`role="alert"`) | Retry | all input buttons, reason "OpenCV isn't loaded. Press Retry." (changed in M1 build) |
| Image loaded [M1] | decode ok | "Photo loaded: {w} × {h} px." + size line "{w} × {h} px" | same | Choose another | none |
| Opening photo [M1] | decode in progress | "Opening your photo…" | "Opening your photo." | none needed | input buttons briefly |
| Webcam asking [M1] | getUserMedia pending | "Waiting for camera permission…" | same | none | Use webcam |
| Webcam live [M1] | stream ok | (video visible) | "Camera on. Press Capture to take the photo." | Capture, Stop | none |
| Webcam captured [M1] | Capture | "Photo captured: {w} × {h} px." | same | Choose another | n/a |
| Errors [M1] | see 4.4 | see 4.4 | alert, same text | fallback buttons | none |
| Working [M2] | request in flight | "Finding the board…" / "Flattening…" / "Cleaning up…" | stage change only | Cancel, Choose another | other processing/export buttons |
| Done [M2] | worker reply | "Board found. Drag a corner to adjust." / "Flattened." / "Cleaned up. Compare with the original." | same | next primary button, Before/After, Reset corners | none |
| Export done [M2+] | file saved | "Saved boardsnap-YYYY-MM-DD-HHMM.{ext}" (toast ≥ 6 s + status) | same | all | none |
| History / save / delete / reset / blocked / offline [M5] | section 5 | section 5 | section 5 | section 5 | section 5 |

**M1 ids (as built):** also `engine-note`, `why-disabled`, `input-error` (+ `input-error-text`, `input-error-actions`), `view-input`, `view-webcam`, `webcam-video`, `view-image`, `image-heading`, `error-text`, `error-detail`, `error-hint`, `btn-retry`. Original list: `site-header`, `engine-status`, `error-box`, `status` (role status), `btn-camera` + `file-camera` (capture), `btn-upload` + `file-input`, `btn-webcam`, `btn-capture`, `btn-stop`, `btn-sample-a`, `btn-sample-b`, `image-size`, `image-source`, `btn-choose-another`, `timings`, `fps`, `mats-alive`, `offline-badge` (hidden until M5), `site-footer`, a Retry button inside `error-box`.

---

## 10. Open items (not decided or not verified)

- OpenCV file size for the "first visit only ({size} MB)" copy: **Open**, Sable to read the real file size; the knowledge-folder example uses about 3.5 MB as a sample figure only.
- Sample board names and alt text depend on the real synthetic files in `testset/` (Sable/qa to confirm).
- Exact Tesseract cache database name for Reset app data: **Open** (confirm in DevTools, per the reset-app-data skill).
- Contrast ratios on glass: **Open** until measured on the built page.
- Whether `capture="environment"` opens the camera on every phone browser: it is a hint (MDN); test on a real iPhone and Android.

---

## 11. M7 review decisions (2026-12-12, measured with headless Chromium + axe 4.14.1)

- Default scan name: **"Whiteboard scan"** (the date already shows on the second line of the History item).
- Reset blocked by another tab: show "Close other BoardSnap tabs to finish clearing." in `status` and the History error box while waiting; do not leave "Clearing app data…" alone.
- Export clicked while an adjustment is queued: say "Still adjusting. Try again in a moment." in `status`; never return silently.
- Open from History while the engine is not ready: show the message in the History error box (in context), not only in the status line.
- Dark mode `.btn-danger` text must be dark (white on #ff9b94 measured 2.02:1).
