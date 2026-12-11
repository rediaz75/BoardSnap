---
name: worker-messaging
description: "Page and worker protocol: ready message, request ids, transferred ImageData buffers, one request in flight, coalesced slider input, watchdog, error replies."
when_to_use: "Writing js/cv-worker.js, js/cv-client.js, the OCR worker client, or UI code that sends work to a worker."
user-invocable: false
---
# worker-messaging

**Owner:** wasm-expert · **Also used by:** opencv-expert, ocr-expert, ui-designer-apple-liquid-glass

Sources: MDN Using Web Workers (transferables, importScripts, terminate); `docs/02-webassembly-and-workers.md` §4.

```
page → worker  {type:'detect'|'warp'|'clean'|'edit', id, imageData, params}   transfer [imageData.data.buffer]
worker → page  {type:'ready'}
             | {type:'result', id, imageData?, corners?, timings, matsAlive}  transfer the result buffer
             | {type:'error', id, message}
```
## Rules
- Controls disabled until `{type:'ready'}`.
- **One request in flight.** While busy, keep only the **latest** pending request (slider input is coalesced, older ones dropped).
- Every request has an `id`; ignore replies whose id is stale.
- Transfer buffers (zero-copy); the sender's buffer becomes unusable, so clone first if the page still needs it.
- Worker wraps each job in `try/catch` and always replies (`result` or `error`).
- `worker.onerror` + watchdog: no reply in N s (from measured worst case) → `terminate()`, new worker, message to the user.
- UI never freezes: an fps meter / CSS animation keeps moving during work.
