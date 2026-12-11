---
name: mat-cleanup
description: "Free every OpenCV.js Mat and MatVector with a track/release scope in finally; keep matsAlive at 0; allocate Mats before taking .data views; write pixels via Uint8ClampedArray."
when_to_use: "Writing or reviewing any code in js/cv or the CV worker; memory grows scan after scan; garbled or empty output."
user-invocable: false
---
# mat-cleanup

**Owner:** wasm-expert · **Also used by:** opencv-expert, qa-tester

Sources: OpenCV usage page ("You have to call delete method of cv.Mat"), Emscripten Embind memory docs, MDN WebAssembly.Memory ("Detaches the previous buffer"); `docs/02-webassembly-and-workers.md` §2–3.

```js
let matsAlive = 0;
function scope(){ const list=[]; return {
  track(m){ list.push(m); matsAlive++; return m; },
  release(){ while(list.length){ const m=list.pop(); if(!m.isDeleted()) m.delete(); matsAlive--; } } }; }
const s = scope();
try { /* every new cv.Mat / MatVector / contours.get(i) / matFromArray / getPerspectiveTransform via s.track() */ }
finally { s.release(); }
postMessage({ type:'result', id, matsAlive /* must be 0 */ });
```
## Rules
- Track **everything** returned by OpenCV: `contours.get(i)`, `matFromArray`, `getPerspectiveTransform`, `matFromImageData`.
- Allocate all Mats **first**, then read `mat.data` / `data32S`; never keep a view across calls (heap growth detaches it).
- Copy out results (`new Uint8ClampedArray(mat.data)`) before `release()`.
- `matsAlive` is in every reply and shown in the UI; QA fails the milestone if it is not 0 after a run.
