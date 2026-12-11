# export-expert: knowledge notes
Export formats.

## Notes
Searchable PDF = image + invisible text (render mode 3) at each word's box: looks like the photo, Ctrl+F finds words. Licences: docx MIT, jsPDF MIT (recorded in js/vendor/README.md).

## Sources
- [docx library docs](https://docx.js.org/)
- [jsPDF docs (text renderingMode)](https://artskydj.github.io/jsPDF/docs/jsPDF.html)
- [PDF text rendering modes (PDF 1.7 spec §9.3.6)](https://opensource.adobe.com/dc-acrobat-sdk-docs/pdfstandards/PDF32000_2008.pdf)
- [SVG fill-rule (MDN)](https://developer.mozilla.org/en-US/docs/Web/SVG/Attribute/fill-rule)

## Runnable example
```bash
Smoke test downloads every format: node tests/smoke.mjs
```
