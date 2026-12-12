// eval/harness.js: runs the REAL app modules (cv-client -> cv-worker, ocr-client) on one image at a time.
// Mirrors js/app.js: EXIF via createImageBitmap('from-image'); detect on a <=1600 px preview; process on a <=2560 px work copy.
import { createCvClient } from '../js/cv-client.js';
import { createOcr } from '../js/ocr/ocr-client.js';
const PREVIEW_MAX = 1600, WORK_MAX = 2560;
const ocr = createOcr();
let engine;
const ready = new Promise((res, rej) => { engine = createCvClient({ onReady: res, onError: e => rej(new Error(e.message + ' ' + (e.detail || ''))) }); });
const canvasOf = (src, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); return c; };
const px = c => c.getContext('2d').getImageData(0, 0, c.width, c.height);
const t = () => performance.now();
window.__ready = ready.then(info => { window.__info = info; return info; });
window.__runOne = async (url, labelCorners) => {
  const out = { timings: {} };
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const W = bmp.width, H = bmp.height; out.width = W; out.height = H;
  const ps = Math.min(1, PREVIEW_MAX / Math.max(W, H)), pw = Math.round(W * ps), ph = Math.round(H * ps);
  const ks = Math.min(1, WORK_MAX / Math.max(W, H)), ww = Math.round(W * ks), wh = Math.round(H * ks);
  const prev = canvasOf(bmp, pw, ph), work = canvasOf(bmp, ww, wh);
  const d = await engine.request('detect', { imageData: px(prev) });
  out.timings.detect = d.timings.detect; out.method = d.method;
  out.detected = d.corners.map(([x, y]) => [x / ps, y / ps]);          // original pixels
  out.used = labelCorners ? 'labelled' : 'detected';
  const cornersOrig = labelCorners || out.detected;
  const r = await engine.request('process', { imageData: px(work), corners: cornersOrig.map(([x, y]) => [x * ks, y * ks]), mode: 'color' });
  out.timings.warp = r.timings.warp; out.timings.clean = r.timings.clean; out.matsAlive = r.matsAlive;
  const res = document.createElement('canvas'); res.width = r.imageData.width; res.height = r.imageData.height;
  res.getContext('2d').putImageData(r.imageData, 0, 0);
  out.resultSize = [res.width, res.height];
  let t0 = t(); const rawO = await ocr.recognize(work); out.timings.ocrRaw = t() - t0;
  t0 = t(); const cleanO = await ocr.recognize(res); out.timings.ocrClean = t() - t0;
  out.rawText = rawO.text; out.cleanText = cleanO.text; out.rawConf = rawO.meanConfidence; out.cleanConf = cleanO.meanConfidence;
  bmp.close();
  return out;
};
