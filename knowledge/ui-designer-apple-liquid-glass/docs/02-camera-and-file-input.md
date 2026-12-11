# Photo input: capture attribute and getUserMedia

**Sources (read 2026-12-11):**
- https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/capture
- https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official (MDN capture)
- `capture` on `<input type="file">` says a new file should optionally be captured, and with which camera: `user` (front) or `environment` (outward-facing).
- "Note these work better on mobile devices; if your device is a desktop computer, you'll likely get a typical file picker."
- Not Baseline: supported on Chrome Android, Safari on iOS, Firefox Android, Samsung; **no support on desktop browsers** (they ignore it).

## Official (MDN getUserMedia)
- Secure contexts only; on plain HTTP `navigator.mediaDevices` is `undefined`.
- Constraints: plain values and `ideal` are preferences ("an ideal value … has gravity"); `min`/`max`/`exact` are mandatory and can fail. `deviceId` from `enumerateDevices()` picks a camera.
- Errors: `NotAllowedError`, `NotFoundError`, `NotReadableError`, `OverconstrainedError` (`.constraint` names the failing one), `AbortError`, `SecurityError`, `TypeError`.

## Measured (`examples/camera-capture.html`, Chromium fake camera)
- `{ facingMode: 'environment', width: { ideal: 1920 } … }` → a 1920×1080 frame; after `getTracks().forEach(t => t.stop())` the track is `ended`.
- `{ facingMode: { exact: 'environment' } }` on a device with no back camera → **`OverconstrainedError`**. Never use `exact` for the main path.

## Project rule
Main path: `<input type="file" accept="image/*" capture="environment">` (native camera app on phones, file picker on laptops). Live webcam is optional. Every error maps to plain words + the file-picker fallback.
