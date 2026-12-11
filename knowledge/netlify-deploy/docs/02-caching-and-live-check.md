# Netlify caching and the live check

**Sources (read 2026-12-11):**
- https://docs.netlify.com/build/caching/caching-overview/
- ../../../docs/04-netlify-deploy.md (project research)

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official (Caching overview)
- Static assets are cached on Netlify's edge and **automatically invalidated on every new deploy**.
- Supports `Cache-Control`, `CDN-Cache-Control` and `Netlify-CDN-Cache-Control`; the `Cache-Status` response header helps debugging.

## Project rule
- Browser cache is separate: only versioned paths (`/js/vendor/<lib>-<version>/…`) get `max-age=31536000, immutable`; `sw.js` and HTML get `no-cache`.
- `.wasm` → `Content-Type: application/wasm`.
- After each push: `bash knowledge/netlify-deploy/examples/check-live.sh https://boardsnap.netlify.app` then `BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs`.

## Open
`check-live.sh` has **not** been run: this build session's network proxy does not allow `boardsnap.netlify.app`. Run it from the owner's laptop.

## Measured (M1 review, 2026-12-11, netlify-deploy / Dex)
- Local server `tests/serve.mjs` (sends netlify.toml headers) + headless Chrome 1.63 (`/usr/bin/google-chrome`, Playwright 1.63), fake webcam flags on. Index: OpenCV ready, sample `synthetic-board-01.jpg` → `1600 × 1200 px`, `Mats alive: 0`; webcam → `1920 × 1080 px`, `Mats alive: 0`. how-it-works.html and resources.html: 200, no console errors, no failed requests. CSP violations collected: none (collector verified by a negative control: an inline script gave `script-src-elem`). Scratch scripts: `/tmp/claude-0/s/805831977312/scratchpad/review-dex/`.
- Cache policy per real file: `/js/vendor/*/*` (not `/js/vendor/*`) so `js/vendor/README.md` is not immutable. `/samples/*` is `no-cache` because sample names are fixed (a changed photo under the same name would stay stale for a year with immutable). Rename the file on any change if a long cache is ever wanted.

## Open (still unverified on the live site)
- Whether Netlify's `*` crosses `/`. The vendor rule `/js/vendor/*/*` works either way for the current layout. The `/*` security-header rule (CSP, nosniff, Permissions-Policy) does depend on it, since `/js/app.js` is nested: confirm with `curl -sI https://boardsnap.netlify.app/js/app.js` (must show the CSP).
- Cache-Control Netlify sends for files with no rule (`/js/vendor/README.md`, `/netlify.toml`, `/CLAUDE.md`, ...): not stated in the notes.
- The publish root is the whole repo (`publish = "."`): `docs/`, `knowledge/`, `tests/`, `.claude/`, `CLAUDE.md` are publicly served. `.git/` should 404; check live (`examples/check-live.sh`).
- `/sw.js` and `/js/db.js` rules match no file yet (pre-staged for M5).
