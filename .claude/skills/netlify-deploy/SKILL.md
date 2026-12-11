---
name: netlify-deploy
description: "Deploy BoardSnap as a static site on Netlify from GitHub main: netlify.toml with no build, application/wasm, immutable vendor cache, no-cache for app code and sw.js, security headers, and the live check."
when_to_use: "Writing netlify.toml; after a push to main; checking headers or the live site."
---
# netlify-deploy

**Owner:** netlify-deploy · **Also used by:** pwa-offline-expert, qa-tester

Sources: https://docs.netlify.com/manage/routing/headers/ · https://docs.netlify.com/build/caching/caching-overview/ · `docs/04-netlify-deploy.md`.

```toml
[build]
  publish = "."            # no build step
[[headers]]
  for = "/*.wasm"
  [headers.values]
    Content-Type = "application/wasm"
[[headers]]
  for = "/js/vendor/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"
[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache"
[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "no-referrer"
    Permissions-Policy = "camera=(self), microphone=()"
```
- Netlify lets you set `Content-Type`/`Cache-Control`; not `Content-Encoding`/`Content-Length`.
- Site `boardsnap.netlify.app`, linked to GitHub `rediaz75/BoardSnap` `main` (owner links it in the Netlify UI).
- CSP: only add after testing that Wasm still compiles (MDN script-src page not yet read: Open).
## Live check after each push
```bash
curl -sI https://boardsnap.netlify.app/ | grep -i "cache-control\|content-type"
curl -sI https://boardsnap.netlify.app/js/vendor/opencv-4.13.0/opencv.js | grep -i "cache-control\|content-encoding"
BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs
```
