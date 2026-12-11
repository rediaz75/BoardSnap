# canvas.toBlob and downloading files

**Sources (read 2026-12-11):**
- https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- `toBlob(callback, type, quality)`: "If the file format is not specified, or if the given format is not supported, then the data will be exported as `image/png`." Browsers must support PNG; many support `image/jpeg` and `image/webp`.
- `quality` 0–1 for lossy formats; outside the range the browser default is used. The callback may get `null`.
- Throws `SecurityError` if the canvas is not origin-clean.
- Compatibility table: **`image/webp` is not supported by Safari (macOS) or Safari on iOS**; JPEG and PNG are supported everywhere listed.
- Revoke object URLs with `URL.revokeObjectURL()` when no longer needed to free memory.

## Measured (`examples/run-export-demo.mjs`, Chromium)
PNG 27.8 KB, JPEG(0.9) 19.9 KB, WebP(0.9) 12.2 KB for an 800×400 synthetic board; signatures checked (89504e47 / ffd8ff / RIFF).

## Project rule
Check `blob.type` after `toBlob`: on Safari a "WebP" request returns PNG, so name the file `.png` and tell the user. Download via object URL + `<a download>` + revoke.
