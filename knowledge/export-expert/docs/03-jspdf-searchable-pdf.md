# jsPDF 4.2.1: searchable PDF with invisible text

**Sources (read 2026-12-11):**
- https://github.com/parallax/jsPDF
- https://github.com/parallax/jsPDF/blob/master/src/jspdf.js
- https://github.com/parallax/jsPDF/blob/master/src/modules/addimage.js

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- UMD build `dist/jspdf.umd.min.js`; `const { jsPDF } = window.jspdf`.
- `new jsPDF({ orientation, unit, format })`; `format` can be `[w, h]`.
- `addImage(imageData, format, x, y, w, h, alias, compression, rotation)`; formats detected by signature include PNG, JPEG, WEBP.
- `text(text, x, y, options)`: `renderingMode` can be `'invisible'` (selectable, not drawn); `horizontalScale` ("Horizontal scale of the text as a factor of the regular size"); `charSpace`. `getTextWidth(text)` measures at the current font size.
- `output('blob')`, `save(name)`. The README warns to sanitize user input passed to jsPDF.

## Measured (`examples/run-export-demo.mjs`, checked with `pdftotext`)
| Attempt | Result |
|---|---|
| one invisible `text()` per **word** | pdftotext order: "Exam review **bring calculator** Monday" (reading order broken) |
| one invisible `text()` per **line**, `horizontalScale` = line box width / `getTextWidth` | "Exam review Monday bring calculator" (correct) |
| image as PNG data URL | PDF **963,760 bytes** |
| image as JPEG(0.9) | PDF **23,395 bytes** |
