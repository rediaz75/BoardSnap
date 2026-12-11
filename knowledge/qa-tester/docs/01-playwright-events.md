# Playwright Page events and checks QA relies on

**Sources (read 2026-12-11):**
- https://playwright.dev/docs/api/class-page

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- `on('console')`: every console message; filter `msg.type() === 'error'`.
- `on('pageerror')`: "Emitted when an uncaught exception happens within the page."
- `on('requestfailed')`: "HTTP Error responses, such as 404 or 503, are still successful responses from HTTP standpoint, so request will complete with `requestfinished` … A request will only be considered failed when the client cannot get an HTTP response from the server, e.g. due to network error net::ERR_FAILED."
  → **To catch a missing file you must check `response.status() >= 400`** in `on('response')`.
- `page.goto` does not throw on 404/500; check the returned response's `status()`.
- `waitForFunction(fn, arg, {polling, timeout})`: default polling `'raf'`.
- `pageErrors()` / `clearPageErrors()` (v1.56/v1.59) return stored page errors.

## Measured (`examples/smoke-skeleton.mjs`)
9/9 checks pass on the demo page, including the `response.status() >= 400` check that `requestfailed` alone would have missed.
