/* OCR (Lab 19: text detection & recognition) with Tesseract.js 5 (LSTM engine,
 * compiled to WebAssembly). Tesseract runs in its OWN Web Worker, so the page
 * never freezes. Every file is self-hosted under js/vendor/tesseract/; the
 * English model (eng.traineddata, tessdata "best_int") is cached by
 * Tesseract.js in IndexedDB (database "keyval-store") after the first load.
 *
 * Exposes recognize() -> { text, words[{text,bbox,conf}], lines[{text,bbox,conf,height}], meanConf, ms }
 * and buildTextLayer() which places a selectable, transparent word layer over the image.
 */
/* global Tesseract */

const base = new URL('../vendor/tesseract/', import.meta.url).href;
export const OCR_PATHS = {
  workerPath: base + 'worker.min.js',
  corePath: base + 'core/',
  langPath: base + 'lang',
};
export const TESSERACT_CACHE_DB = 'keyval-store';

let workerPromise = null;
let progressCb = () => {};

export function onProgress(cb) { progressCb = cb || (() => {}); }

function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const w = await Tesseract.createWorker('eng', Tesseract.OEM.LSTM_ONLY, {
        ...OCR_PATHS,
        workerBlobURL: false,
        gzip: true,
        logger: (m) => progressCb(m),
        errorHandler: (e) => console.warn('OCR worker error', e),
      });
      await w.setParameters({
        tessedit_pageseg_mode: Tesseract.PSM.AUTO, // boards mix headings, lists and loose words
        preserve_interword_spaces: '1',
        user_defined_dpi: '150',
      });
      return w;
    })();
    workerPromise.catch(() => { workerPromise = null; });
  }
  return workerPromise;
}

/** Load the OCR engine ahead of time (e.g. right after the first flatten). */
export function warmUp() { return getWorker().then(() => true, () => false); }

/** image: HTMLCanvasElement | ImageData-backed canvas | Blob. */
export async function recognize(image) {
  const t0 = performance.now();
  const w = await getWorker();
  const tLoaded = performance.now();
  const { data } = await w.recognize(image);
  const words = (data.words || [])
    .filter((wd) => wd.text && wd.text.trim())
    .map((wd) => ({ text: wd.text, conf: Math.round(wd.confidence), bbox: wd.bbox }));
  const lines = (data.lines || [])
    .filter((l) => l.text && l.text.trim())
    .map((l) => ({ text: l.text.trim(), conf: Math.round(l.confidence), bbox: l.bbox, height: l.bbox.y1 - l.bbox.y0 }));
  const meanConf = words.length ? Math.round(words.reduce((s, x) => s + x.conf, 0) / words.length) : 0;
  return {
    text: (data.text || '').replace(/\n{3,}/g, '\n\n').trim(),
    words, lines, meanConf, lang: 'eng',
    ms: Math.round(performance.now() - tLoaded),
    loadMs: Math.round(tLoaded - t0),
  };
}

export async function terminate() {
  if (!workerPromise) return;
  try { const w = await workerPromise; await w.terminate(); } catch (e) { /* ignore */ }
  workerPromise = null;
}

/**
 * Build a selectable text layer: one transparent <span> per word, positioned in
 * percent of the OCR image so it lines up at any display size.
 */
export function buildTextLayer(layer, words, imgW, imgH, showConf) {
  layer.textContent = '';
  const frag = document.createDocumentFragment();
  const measure = buildTextLayer._ctx || (buildTextLayer._ctx = document.createElement('canvas').getContext('2d'));
  const boxW = layer.clientWidth || 1;
  const scale = boxW / imgW; // CSS px per OCR px
  for (const w of words) {
    const { x0, y0, x1, y1 } = w.bbox;
    const span = document.createElement('span');
    span.className = 'word' + (showConf ? (w.conf < 60 ? ' low' : w.conf < 80 ? ' mid' : ' high') : '');
    span.textContent = w.text + ' ';
    span.title = `${w.text} (${w.conf}% confidence)`;
    const hPx = Math.max(6, (y1 - y0) * scale);
    measure.font = `${hPx}px sans-serif`;
    const natural = measure.measureText(w.text + ' ').width || 1;
    span.style.left = (100 * x0 / imgW) + '%';
    span.style.top = (100 * y0 / imgH) + '%';
    span.style.height = (100 * (y1 - y0) / imgH) + '%';
    span.style.fontSize = hPx + 'px';
    span.style.lineHeight = hPx + 'px';
    span.style.transform = `scaleX(${((x1 - x0) * scale) / natural})`;
    frag.appendChild(span);
  }
  layer.appendChild(frag);
}
