// js/ocr/ocr-client.js (owner: ocr-expert). One reused, lazily created Tesseract.js 7 worker; every file self-hosted.
// Handwriting is weak (official Tesseract.js FAQ): the UI should say so.
// createOcr({ onProgress }) -> { ready, recognize(input), terminate() }
//   input: ImageData | HTMLCanvasElement | Blob  (the scanned result: flattened + cleaned)
//   recognize -> { text, lines:[{text,bbox,words}], words:[{text,confidence,bbox}], meanConfidence, ms, width, height }
const BASE = new URL('../vendor/tesseract-7.0.0/', import.meta.url).href.replace(/\/$/, '');
const PATHS = { workerPath: BASE + '/worker.min.js', corePath: BASE + '/core', langPath: BASE + '/lang' };

function loadScript(src) {
  if (globalThis.Tesseract) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = () => resolve(); s.onerror = () => reject(new Error('Could not load ' + src));
    document.head.appendChild(s);
  });
}

function sizeOf(input) {
  if (input && input.width) return { width: input.width, height: input.height };
  return { width: 0, height: 0 };
}

function toCanvas(input) {
  if (input instanceof ImageData) {
    const c = document.createElement('canvas'); c.width = input.width; c.height = input.height;
    c.getContext('2d').putImageData(input, 0, 0); return c;
  }
  return input; // HTMLCanvasElement or Blob: Tesseract accepts both
}

const box = b => ({ x0: Math.round(b.x0), y0: Math.round(b.y0), x1: Math.round(b.x1), y1: Math.round(b.y1) });

export function createOcr({ onProgress = () => {}, psm = '6' } = {}) {
  let worker = null, starting = null, busy = Promise.resolve(), createMs = null;

  function start() {
    if (starting) return starting;
    starting = (async () => {
      const t0 = performance.now();
      onProgress({ status: 'loading OCR engine', progress: 0 });
      await loadScript(BASE + '/tesseract.min.js');
      const w = await globalThis.Tesseract.createWorker('eng', 1, {
        ...PATHS,
        workerBlobURL: false,                    // no blob: worker, so worker-src 'self' is enough
        logger: m => onProgress({ status: m.status, progress: m.progress ?? 0 }),
        errorHandler: e => console.error('[ocr]', e),
      });
      // Publish the worker only once it is fully set up, so a failed setup can't leave an orphaned worker behind.
      try { await w.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: '1', user_defined_dpi: '300', debug_file: '/dev/null' }); }
      catch (e) { await w.terminate(); throw e; }
      worker = w;
      createMs = Math.round(performance.now() - t0);
      onProgress({ status: 'OCR ready', progress: 1 });
    })().catch(e => { starting = null; throw e; });
    return starting;
  }

  async function run(input) {
    await start();
    const t0 = performance.now();
    const { data } = await worker.recognize(toCanvas(input), {}, { text: true, blocks: true });
    const words = [], lines = [];
    for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const ln of p.lines || []) {
      const lw = [];
      for (const w of ln.words || []) {
        const text = (w.text || '').trim();
        if (!text) continue;
        const o = { text, confidence: Math.round(w.confidence), bbox: box(w.bbox) };
        lw.push(o); words.push(o);
      }
      if (lw.length) lines.push({ text: lw.map(w => w.text).join(' '), bbox: box(ln.bbox), words: lw });
    }
    const meanConfidence = words.length ? Math.round(words.reduce((s, w) => s + w.confidence, 0) / words.length) : 0;
    const { width, height } = sizeOf(input);
    onProgress({ status: 'done', progress: 1 });
    return { text: (data.text || '').trim(), lines, words, meanConfidence, ms: Math.round(performance.now() - t0), width, height, createMs };
  }

  return {
    // lazy: nothing downloads until ready/recognize is first touched
    get ready() { return start(); },
    // one job at a time on the single worker
    recognize(input) { const p = busy.then(() => run(input)); busy = p.catch(() => {}); return p; },
    async terminate() { const w = worker; worker = null; starting = null; if (w) await w.terminate(); },
  };
}
