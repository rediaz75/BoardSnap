# Running the evaluation in headless Chromium (Playwright Page API)

**Sources (read 2026-12-11):**
- https://playwright.dev/docs/api/class-page

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official (Playwright Page)
- `page.goto(url)` "will not throw an error when any valid HTTP status code is returned … including 404 … and 500"; check `response.status()`.
- `page.waitForFunction(fn, arg, {polling, timeout})`: polling `'raf'` (default) or a number of ms. Use it to wait for `window.__evalDone`.
- `page.on('console')` and `page.on('pageerror')` ("Emitted when an uncaught exception happens within the page") capture errors; any error makes the run invalid.
- `page.evaluate(fn, arg)` returns serialisable results (the per-image metrics).

## Project rule
`eval/run-eval.mjs` serves the repo locally, opens an eval page that runs the *same* pipeline modules as the app, writes `eval/results.json` with `{date, browser, n, synthetic_n, per_image[], summary{}}`. In this container load Playwright with `createRequire(import.meta.url)('playwright')`.
