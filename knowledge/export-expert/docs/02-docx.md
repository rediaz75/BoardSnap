# docx 9.16.2: building a Word file in the browser

**Sources (read 2026-12-11):**
- https://github.com/dolanmiu/docx
- https://docx.js.org/#/usage/document
- https://docx.js.org/#/usage/paragraph
- https://docx.js.org/#/usage/text
- https://docx.js.org/#/usage/images
- https://docx.js.org/#/usage/packers

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Browser build `dist/index.iife.js` defines a global `docx`.
- `new Document({ sections: [{ children: [...] }] })`; `new Paragraph({ text, heading: HeadingLevel.HEADING_1 })` or `{ children: [new TextRun('…')] }`; `TextRun({ text, bold, break })`.
- `new ImageRun({ type: 'png'|'jpg'|'gif'|'bmp', data, transformation: { width, height } })`; `type: 'svg'` needs a `fallback` raster.
- `Packer.toBlob(doc)` in the browser (`toBuffer` is for Node). No PDF output (removed in v4).

## Measured (`examples/export-demo.html` → `run-export-demo.mjs`)
- `index.iife.js` is 1,073,322 bytes (load it lazily, only when exporting).
- The DOCX (34.6 KB) is a ZIP with `word/document.xml` containing both text lines and an embedded image under `word/media/` (checked with `unzip`).
