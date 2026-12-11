# Making the paper PDF with page.pdf

**Sources (read 2026-12-11):**
- https://playwright.dev/docs/api/class-page

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- "`page.pdf()` generates a pdf of the page with `print` css media"; call `page.emulateMedia({media:'screen'})` first for screen styles.
- By default colours are modified for printing; use `-webkit-print-color-adjust: exact` to keep exact colours.
- Options include `format` (e.g. `'Letter'`), `margin`, `printBackground`, `preferCSSPageSize` (use the CSS `@page` size).

## Measured (`examples/page-count.mjs`)
`paper-skeleton.html` with `@page { size: Letter; margin: 1in }` + `preferCSSPageSize: true` → 1 page, 612×792 pt (Letter). Page count read back from the PDF; the real paper must report exactly 2 (or 3 with references only).
