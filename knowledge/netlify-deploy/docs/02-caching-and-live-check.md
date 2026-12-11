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
