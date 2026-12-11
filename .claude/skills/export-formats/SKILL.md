---
name: export-formats
description: "Produce every export on the device: PNG, JPG, WebP via canvas.toBlob; SVG from traced ink; TXT and Markdown; DOCX with the docx library; searchable PDF with jsPDF invisible text; file naming and download."
when_to_use: "Writing js/export; adding a download button; checking an exported file opens correctly."
user-invocable: false
---
# export-formats

**Owner:** export-expert · **Also used by:** ocr-expert, ux-designer-apple-hig

Sources: docx (https://docx.js.org), jsPDF (https://github.com/parallax/jsPDF), MDN canvas.toBlob, Blob, URL.createObjectURL; `docs/07-export-libraries.md`.

| Format | How |
|---|---|
| PNG / JPG / WebP | full-res cleaned canvas → `canvas.toBlob(cb, 'image/png' | 'image/jpeg' | 'image/webp', 0.9)`; check `blob.type` (fallback to PNG) |
| SVG | ink-vectorize paths in `<svg viewBox>` + white rect; `image/svg+xml` |
| TXT | edited text, `text/plain;charset=utf-8` |
| MD | `# title`, date, `![board](…png)` note, text lines; `text/markdown` |
| DOCX | `docx` 9.16.2 IIFE (`window.docx`): heading + `ImageRun({type:'png', data, transformation:{width,height}})` + one Paragraph per line → `Packer.toBlob(doc)` |
| PDF (searchable) | jsPDF 4.2.1 UMD (`window.jspdf.jsPDF`): page = image size (pt); `addImage(png,'PNG',0,0,w,h)`; each word `doc.text(word, x, y, {renderingMode:'invisible'})` at its scaled box, font size from box height; `doc.output('blob')` |

## Rules
- Load docx/jsPDF lazily on first use from `js/vendor/…` (no CDN).
- Download: object URL → `<a download="boardsnap-YYYY-MM-DD-HHMM.ext">` → click → `revokeObjectURL`.
- Time each export (pipeline-timing). Nothing is uploaded.
- Checks: DOCX opens in Word / Google Docs; PDF text selectable + Ctrl+F finds a word; SVG opens in a browser.
