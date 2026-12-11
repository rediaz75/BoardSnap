---
name: export-formats
description: How each export is produced (PNG/JPG/WebP, SVG, TXT, MD, DOCX, searchable PDF).
---
# Export formats
| Format | How | File |
|---|---|---|
| PNG/JPG/WebP | `canvas.toBlob` of the full-resolution result | js/export/image.js |
| SVG | worker traces ink contours per colour → `<g id="ink-blue"><path fill-rule="evenodd">` | js/cv/vectorize.js, js/export/svg.js |
| TXT | edited text, CRLF line ends | js/export/text.js |
| Markdown | tall OCR lines → `##` headings, `-`/`•` → bullets | js/export/text.js |
| DOCX | `docx` 9.5 IIFE (lazy-loaded): title, date, paragraphs, bullets, board image | js/export/docx.js |
| PDF searchable | jsPDF: board JPEG + each OCR word as invisible text (render mode 3) at its box; corrected text on page 2 | js/export/pdf.js |
| PDF text | jsPDF `splitTextToSize` on Letter pages | js/export/pdf.js |
Downloads are local Blobs (`download.js`); nothing is uploaded.
