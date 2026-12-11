// opencv.js lives only here. Readiness by callback (never `await cv`).
self.Module = { onRuntimeInitialized: onReady };
const t0 = performance.now();
importScripts('../../../.cache/opencv-4.13.0/opencv.js');   // BoardSnap: js/vendor/opencv-4.13.0/opencv.js
if (self.cv && self.cv.Mat) onReady();
function onReady() { if (onReady.done) return; onReady.done = true; postMessage({ type: 'ready', ms: performance.now() - t0 }); }
let matsAlive = 0;
const scope = () => { const l = []; return { track(m) { l.push(m); matsAlive++; return m; },
  release() { while (l.length) { const m = l.pop(); if (!m.isDeleted()) m.delete(); matsAlive--; } } }; };
onmessage = ({ data }) => {
  const s = scope(), timings = {};
  try {
    let t = performance.now();
    const src = s.track(cv.matFromImageData(data.imageData)), gray = s.track(new cv.Mat()), rgba = s.track(new cv.Mat());
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY); cv.cvtColor(gray, rgba, cv.COLOR_GRAY2RGBA);
    timings.gray = performance.now() - t;
    const out = new ImageData(new Uint8ClampedArray(rgba.data), rgba.cols, rgba.rows);  // copy out BEFORE release
    s.release();
    postMessage({ type: 'result', id: data.id, imageData: out, timings, matsAlive }, [out.data.buffer]);
  } catch (e) { s.release(); postMessage({ type: 'error', id: data.id, message: String(e) }); }
};
