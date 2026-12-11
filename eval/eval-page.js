/* Browser side of the evaluation: same CV worker + OCR module as the app. */
import * as ocr from '../js/ocr/ocr.js';
import * as M from './metrics.js';

const log = (s) => { document.getElementById('log').textContent += s + '\n'; console.log(s); };
const PREVIEW_MAX = 1280, FULL_MAX = 3200;

class Cv {
  constructor() {
    this.w = new Worker('../js/cv-worker.js'); this.seq = 0; this.p = new Map();
    this.ready = new Promise((r) => { this.w.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'ready') return r();
      const q = this.p.get(m.id); this.p.delete(m.id);
      m.type === 'error' ? q.rej(new Error(m.error)) : q.res(m);
    }; });
  }
  call(msg, tr) { return new Promise((res, rej) => { const id = ++this.seq; this.p.set(id, { res, rej }); this.w.postMessage({ ...msg, id }, tr || []); }); }
}

function scaled(bmp, max) {
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c;
}
const toCanvas = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').putImageData(img, 0, 0); return c; };

function overlay(bmp, truth, det, w, h) {
  const c = scaled(bmp, 900), k = c.width / w, g = c.getContext('2d');
  const quad = (pts, col, dash) => { g.setLineDash(dash); g.strokeStyle = col; g.lineWidth = 4; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.closePath(); g.stroke(); };
  quad(truth, '#16a34a', []); quad(det, '#dc2626', [12, 8]);
  return c.toDataURL('image/jpeg', 0.82);
}

async function run() {
  const params = new URLSearchParams(location.search);
  const labels = await (await fetch('../testset/labels.json', { cache: 'no-store' })).json();
  const only = params.get('limit') ? labels.slice(0, Number(params.get('limit'))) : labels;
  const cv = new Cv(); await cv.ready;
  await ocr.warmUp();
  const settings = { mode: 'color', rotate: 0 };
  const rows = [];
  for (const L of only) {
    const t0 = performance.now();
    const bmp = await createImageBitmap(await (await fetch('../testset/images/' + L.file)).blob(), { imageOrientation: 'from-image' });
    const W = bmp.width, H = bmp.height;
    const pc = scaled(bmp, PREVIEW_MAX), fc = scaled(bmp, FULL_MAX);
    const pimg = pc.getContext('2d').getImageData(0, 0, pc.width, pc.height);
    const fimg = fc.getContext('2d').getImageData(0, 0, fc.width, fc.height);
    await cv.call({ type: 'setSource', key: 'preview', image: pimg }, [pimg.data.buffer]);
    await cv.call({ type: 'setSource', key: 'full', image: fimg }, [fimg.data.buffer]);
    const det = await cv.call({ type: 'detect', key: 'preview' });
    const detPx = det.corners.map(([x, y]) => [x * W, y * H]);
    const ce = M.cornerError(detPx, L.corners, W, H);
    const tProc = performance.now();
    const proc = await cv.call({ type: 'process', key: 'full', corners: det.corners, settings, want: { ocr: true } });
    const procMs = performance.now() - tProc;
    const cleaned = await ocr.recognize(toCanvas(proc.ocr));
    const trueNorm = L.corners.map(([x, y]) => [x / W, y / H]);
    const procT = await cv.call({ type: 'process', key: 'full', corners: trueNorm, settings, want: { ocr: true } });
    const cleanedTrue = await ocr.recognize(toCanvas(procT.ocr));
    const raw = await ocr.recognize(scaled(bmp, 2000));
    const row = {
      file: L.file, source: L.source, conditions: L.conditions,
      detectMethod: det.method, cornerErrPx: +ce.meanPx.toFixed(1), cornerErrPct: +ce.pctDiag.toFixed(2), detected: ce.pctDiag < 3,
      ocr: {
        raw: { wordAcc: +M.wordAccuracy(L.text, raw.text).toFixed(3), cer: +M.cer(L.text, raw.text).toFixed(3), text: raw.text },
        cleaned: { wordAcc: +M.wordAccuracy(L.text, cleaned.text).toFixed(3), cer: +M.cer(L.text, cleaned.text).toFixed(3), text: cleaned.text, meanConf: cleaned.meanConf },
        cleanedTrueCorners: { wordAcc: +M.wordAccuracy(L.text, cleanedTrue.text).toFixed(3), cer: +M.cer(L.text, cleanedTrue.text).toFixed(3) },
      },
      truth: L.text,
      ms: { detect: det.ms, warp: proc.timings.warp, cleanup: proc.timings.cleanup, process: Math.round(procMs), ocr: cleaned.ms, total: Math.round(performance.now() - t0) },
      matsAlive: procT.matsAlive,
      overlay: overlay(bmp, L.corners, detPx, W, H),
      cleanedThumb: (() => { const c = toCanvas(proc.output); return scaled(c, 900).toDataURL('image/jpeg', 0.82); })(),
    };
    rows.push(row);
    log(`${L.file}: corner ${row.cornerErrPct}% (${det.method}) | word acc raw ${row.ocr.raw.wordAcc} -> cleaned ${row.ocr.cleaned.wordAcc} | ${row.ms.total} ms`);
    bmp.close();
  }
  window.__evalRows = rows;
  window.__evalEnv = { userAgent: navigator.userAgent, cores: navigator.hardwareConcurrency };
  window.__evalDone = true;
  log('done');
}
run().catch((e) => { log('ERROR ' + e.message); window.__evalError = e.message; window.__evalDone = true; });
