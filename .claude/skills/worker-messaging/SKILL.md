---
name: worker-messaging
description: Page <-> worker protocol: ready message, request ids, transferred ImageData, one request in flight, coalesced sliders.
---
# Worker messaging
- Worker posts `{type:'ready'}` once OpenCV's runtime is initialized; controls with `data-needs` stay disabled until then.
- Requests: `{id, type:'setSource'|'detect'|'process', ...}`; replies carry the same `id`, a `type`, `matsAlive`, timings.
- Pixels go as `ImageData` with the buffer in the transfer list (`postMessage(msg, [img.data.buffer])`): zero-copy.
  After transfer the sender's buffer is detached; never reuse it.
- `setSource` caches the preview and full-resolution images in the worker (plain JS memory) so sliders do not resend pixels.
- `CvClient.call` (js/app.js) chains requests: at most one in flight.
- Sliders: `renderPreview()` coalesces; while one render runs, later changes set `renderAgain` and only the latest settings render.
