# 07 · Export libraries: docx, jsPDF and native browser formats

Labels as in doc 06. Sources: [docx README](https://github.com/dolanmiu/docx), docx docs ([document](https://docx.js.org/#/usage/document), [paragraph](https://docx.js.org/#/usage/paragraph), [text](https://docx.js.org/#/usage/text), [images](https://docx.js.org/#/usage/images), [packers](https://docx.js.org/#/usage/packers)); [jsPDF README](https://github.com/parallax/jsPDF), jsPDF source `src/jspdf.js` and `src/modules/addimage.js`; MDN [HTMLCanvasElement.toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob), [Blob](https://developer.mozilla.org/en-US/docs/Web/API/Blob), [URL.createObjectURL](https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static).

## 1. Versions and licences
**Measured** (npm registry, 2026-12-11): `docx` **9.16.2** (MIT), `jspdf` **4.2.1** (MIT). **Project rule:** self-host `js/vendor/docx-9.16.2/` and `js/vendor/jspdf-4.2.1/`, loaded only when the user exports (lazy `<script>` insert), so first load stays light.

## 2. docx (Word)
**Official:**
- Browser build: `dist/index.iife.js` defines a global `docx`.
- `new docx.Document({ sections:[{ children:[ … ] }] })`.
- `new docx.Paragraph({ children:[ new docx.TextRun('text') ], heading: docx.HeadingLevel.HEADING_1 })`; `TextRun({ text, bold, break })`.
- Images: `new docx.ImageRun({ type:'png', data: Uint8Array|ArrayBuffer, transformation:{ width, height } })`. `type` is required (`png`, `jpg`, `gif`, `bmp`, or `svg` with a `fallback`).
- `docx.Packer.toBlob(doc)` in the browser. `toBuffer` is Node-only. docx has **no** PDF export (removed in v4).
- **Project rule:** DOCX = title (heading) + the cleaned board image + the edited OCR text as paragraphs (one per line).

## 3. jsPDF (searchable PDF)
**Official:**
- UMD build `dist/jspdf.umd.min.js`; global `window.jspdf.jsPDF`.
- `new jsPDF({ orientation:'landscape'|'portrait', unit:'px'|'pt'|'mm', format:[w,h] | 'a4' })`.
- `doc.addImage(imageData, format, x, y, w, h, alias, compression, rotation)`; formats detected by signature include PNG, JPEG, WEBP (addimage.js).
- `doc.text(text, x, y, { renderingMode:'invisible' })`: invisible text (PDF mode 3) is selectable/searchable but not drawn.
- `doc.save(name)` or `doc.output('blob')`. README: sanitize any user input passed to jsPDF.
- **Project rule:** one page sized to the image; draw the cleaned image; place each OCR word with `renderingMode:'invisible'` at its box, font size from box height. Result: looks like the photo, text is selectable and searchable. **Open:** check word alignment in Chrome's PDF viewer and Preview.

## 4. Native formats (no library)
**Official (MDN):**
- `canvas.toBlob(cb, type, quality)`: `image/png`, `image/jpeg`, `image/webp` (quality 0–1 for lossy). Browsers that can't encode a type fall back to PNG; check `blob.type`.
- `new Blob([text], { type:'text/plain;charset=utf-8' })` for TXT, `text/markdown` for MD, `image/svg+xml` for SVG.
- Download: `a.href = URL.createObjectURL(blob); a.download = name; a.click();` then `URL.revokeObjectURL` (a URL holds memory until revoked).
- **Project rules:**
  - PNG / JPG / WebP: from the cleaned canvas (JPG/WebP quality 0.9).
  - SVG: ink strokes as `<path>`s from `ink-vectorize` (contours → `approxPolyDP`), white background rect; text optional as `<text>`.
  - TXT: edited OCR text. MD: `# title`, date, image note, text lines.
  - File names: `boardsnap-YYYY-MM-DD-HHMM.ext`. Nothing is uploaded.
  - iOS Safari may open the file instead of downloading; Wren writes help text for it. **Open:** test on a real iPhone.
