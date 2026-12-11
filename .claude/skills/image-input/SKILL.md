---
name: image-input
description: "Get the photo in: file picker, capture attribute for the phone camera, getUserMedia webcam, drag-drop, paste, sample images; EXIF orientation; downscale for preview; HEIC and camera error messages."
when_to_use: "Building the input screen; handling camera permissions; large or rotated photos."
user-invocable: false
---
# image-input

**Owner:** ui-designer-apple-liquid-glass · **Also used by:** opencv-expert, wasm-expert, ux-designer-apple-hig

Sources: MDN getUserMedia, MDN `capture` attribute; `docs/08-service-worker-and-camera.md` §4–5.

- `<input type="file" accept="image/*" capture="environment">` (capture is a hint; phones open the camera).
- Webcam (optional): `getUserMedia({video:{facingMode:'environment', width:{ideal:1920}, height:{ideal:1080}}, audio:false})`; draw a frame to canvas on Capture; `stream.getTracks().forEach(t=>t.stop())` right after.
- Errors → plain words + file-picker fallback: `NotAllowedError` (blocked / insecure), `NotFoundError`, `NotReadableError` (in use), `OverconstrainedError`, `AbortError`.
- Decode with `createImageBitmap(file, {imageOrientation:'from-image'})` so EXIF rotation is applied; if decode fails on HEIC, say "This photo format isn't supported here. Try JPG, or set your camera to Most Compatible."
- Keep the full-size bitmap for warp/OCR/export; make a preview copy, long side ≤ 1600 px.
- Drag-drop + paste (`clipboardData.files`) + 2–3 sample boards (synthetic ones labelled).
- The image never leaves the device.
