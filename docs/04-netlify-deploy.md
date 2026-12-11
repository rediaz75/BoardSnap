# 04 · Deploying on Netlify: serving opencv.js and WebAssembly

BoardSnap **must** be a static site on Netlify (`boardsnap.netlify.app`), deployed from GitHub `main`.
There is no build step: Netlify publishes the repository root (scope §7).

## 1. File size

**Measured** (npm build `@techstark/opencv-js@4.10.0-release.1`, the build tried earlier):

| File | Raw | gzip -9 | Note |
|---|---|---|---|
| `opencv.js` | **10,378,215 bytes (~10.4 MB)** | **3,381,655 bytes (~3.4 MB)** | The Wasm binary is **embedded as base64** inside the .js (1 match for `data:application/octet-stream;base64`), so there is **no separate `.wasm` file** for OpenCV in this build |

Commands used: `ls -l opencv.js`, `gzip -9 -c opencv.js | wc -c`, `grep -c 'data:application/octet-stream;base64' opencv.js`.

**What this means:**
- The first visit downloads several MB over the network. This is why opencv.js loads **in the worker** (the page stays interactive), why the UI shows "Loading OpenCV…" and a ready state, and why the **Service Worker caches it** so later visits and offline use are instant.
- A build with a **separate `opencv_js.wasm`** would be smaller to download and could stream-compile. It then **must** be served as `application/wasm` (§2). Whichever build is chosen, record its version and SHA-256 in `js/vendor/README.md`.
- Tesseract.js core and `eng.traineddata` add several more MB. Measure them when they are vendored.

## 2. MIME types

**Official** ([MDN, `instantiateStreaming()`](https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static)):
- "If the response has an incorrect MIME type (instead of `application/wasm`), the promise rejects with a `TypeError`."
- "For this to work, `.wasm` files should be returned with an `application/wasm` MIME type by the server."
- Pages with a strict Content-Security-Policy "might block WebAssembly from compiling". If we add a CSP, it must allow Wasm compilation (MDN points to the [`script-src` CSP page](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src) for how; not yet read).

**Netlify, official** ([Custom headers](https://docs.netlify.com/manage/routing/headers/)):
- You can set response headers in a `_headers` file in the publish directory, or in `[[headers]]` tables in `netlify.toml`.
- Paths support wildcards (`*`) and placeholders (`:name`).
- Headers **you cannot override** include `Content-Encoding` and `Content-Length`. **`Content-Type` and `Cache-Control` are not on that list**, so they can be set.
- Headers apply only to files Netlify serves itself, not to proxied content or functions. That is fine, because BoardSnap is fully static.

None of the Netlify pages we read says what MIME type Netlify sends for `.wasm` by default. So BoardSnap **sets it explicitly** and then **checks it on the live site** (see §4).

## 3. Caching headers

**Netlify, official** ([Caching overview](https://docs.netlify.com/build/caching/caching-overview/)):
- Static assets are cached on Netlify's edge nodes and **automatically invalidated on every new deploy**.
- It supports `Cache-Control`, `CDN-Cache-Control` and `Netlify-CDN-Cache-Control`.
- A `Cache-Status` response header helps debugging.

The **browser** cache is a separate thing. A long `max-age` on a file whose URL never changes would keep old code in users' browsers after a deploy. So:

| Path | Header | Why |
|---|---|---|
| `/index.html`, `/how-it-works.html`, `/js/*.js` (app code), `/sw.js` | `Cache-Control: no-cache` (always revalidate) | App updates show up straight away, and the Service Worker update check is never stale |
| `/js/vendor/*` (opencv.js, tesseract, traineddata, docx, jspdf) | `Cache-Control: public, max-age=31536000, immutable` | Big pinned files that never change. **Rule: the version goes in the folder or file name** (for example `js/vendor/opencv-4.x.y/opencv.js`), so a library upgrade gets a new URL |
| `/*.wasm` | `Content-Type: application/wasm` | Needed by `instantiateStreaming` (§2) |

Proposed `netlify.toml` (sketch; the netlify-deploy agent finalises it):
```toml
[build]
  publish = "."          # no build step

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
```

Netlify allows multi-value headers. In `netlify.toml` they are written as a multi-line string and merged into one header.

## 4. How to check the deploy

1. Open DevTools → **Network**, reload, and click `opencv.js` (and any `.wasm`). Check `content-type`, `cache-control` and `cache-status`, and confirm the transfer size is compressed (gzip/br).
2. Or, from a terminal, check a `.wasm` file:
   ```bash
   curl -sI https://boardsnap.netlify.app/js/vendor/<file>.wasm
   ```
3. The smoke test (written later by the QA agent) runs against the live URL (`BASE_URL=https://boardsnap.netlify.app/`). It checks that the worker posts `ready`, that a sample is processed, and that the console is clean.
4. Go offline (DevTools → Application → Service Workers → **Offline**) and reload. The app must still open.

## 5. Privacy and self-hosting (project rule)

- **No runtime CDNs.** Every library and model is served from `boardsnap.netlify.app` itself, so no third party sees requests or images. No user image is ever uploaded.
- Netlify only serves the static files; all processing happens on the user's device.

## Open
- Confirm Netlify's default `.wasm` content type on the first deploy (the header above makes it safe either way).
- **Build decided (owner, Dec 11, 2026): the official OpenCV 4.13.0 `opencv.js`.** Measure it once vendored (raw and gzip size; Wasm embedded or separate) and update §1, because the numbers there come from the older 4.10 npm build.
- Link the GitHub repo to the Netlify site `boardsnap` (the owner does this in the Netlify UI).
