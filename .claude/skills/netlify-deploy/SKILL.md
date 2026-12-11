---
name: netlify-deploy
description: Deploying BoardSnap on Netlify from GitHub main and checking the live site.
---
# Netlify deploy
- Site `boardsnap` (https://boardsnap.netlify.app), linked to GitHub `rediaz75/BoardSnap`, branch `main`, publish dir `.`, no build command.
- `netlify.toml`: long immutable cache for `/js/vendor/*`, `no-cache` for `sw.js` and `eval/results.json`, `application/wasm` for `.wasm`,
  `Permissions-Policy: camera=(self)`.
- After each push: `BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs`.
- Camera access needs HTTPS (Netlify provides it); `localhost` also counts as secure for local tests.
