---
name: smoke-testing
description: "Playwright smoke test for BoardSnap, locally and against the live site: worker ready, detection on a sample, matsAlive 0, OCR, every export, refresh survives, offline reopen, clean console."
when_to_use: "End of every milestone; after every deploy; before telling anyone a feature works."
---
# smoke-testing

**Owner:** qa-tester · **Also used by:** eval-analyst, netlify-deploy

Commands: `node tests/serve.mjs 8080` then `node tests/smoke.mjs`; live: `BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs`.
Playwright and Chromium are pre-installed (`require('playwright')`, `chromium.launch()`); pass `--trace off` if run via a runner.

## Checks (grow with each milestone; print PASS/FAIL per line, exit 1 on any FAIL)
1. Page loads, no console errors or failed requests (collect `console` type error + `pageerror` + `requestfailed`).
2. `{type:'ready'}` within a timeout; controls become enabled.
3. Load a sample (setInputFiles) → corners found → flatten → `matsAlive` shows 0.
4. UI stays responsive during work (fps meter keeps changing).
5. OCR returns non-empty text on the sample (M3+).
6. Each export downloads (`page.waitForEvent('download')`) with the right extension and non-zero size (M2+/M4+).
7. Save → reload → scan still in History (M5).
8. `context.setOffline(true)` → reload → app opens (M5).
9. Only same-origin requests (no CDN).
Report the real output; a skipped check says SKIPPED with the reason.
