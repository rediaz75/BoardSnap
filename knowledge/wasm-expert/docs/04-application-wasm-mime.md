# The application/wasm MIME type

**Sources (read 2026-12-11):**
- https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static
- https://docs.netlify.com/manage/routing/headers/

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- MDN `instantiateStreaming()`: "If the response has an incorrect MIME type (instead of `application/wasm`), the promise rejects with a `TypeError`." "For this to work, `.wasm` files should be returned with an `application/wasm` MIME type by the server."
- A strict Content-Security-Policy "might block WebAssembly from compiling" (MDN points to `script-src`; that page is **Open**: not read).
- Netlify: `Content-Type` is not on the list of headers you cannot set (that list includes `Content-Encoding`, `Content-Length`), so a `[[headers]]` rule can set it.

## Measured
- Our knowledge server (`_tools/serve.mjs`) sends `.wasm` as `application/wasm`; Tesseract's `.wasm` core files loaded in Chromium with it.
- Netlify's default `.wasm` type is **Open** (not stated on the pages read; check live with `netlify-deploy/examples/check-live.sh`).

## Project rule
`netlify.toml`: `for = "/*.wasm"` → `Content-Type = "application/wasm"`.
