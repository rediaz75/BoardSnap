/* BoardSnap page wiring: state, input, corner handles, editor UI, OCR, exports, history.
 * Heavy work never runs here: OpenCV.js lives in js/cv-worker.js and Tesseract.js in
 * its own worker. This thread only draws, listens and stores. */
import * as db from './db.js';
import * as ocr from './ocr/ocr.js';
import { download, baseName } from './export/download.js';
import { canvasToBlob, imageDataToCanvas } from './export/image.js';
import { svgBlob } from './export/svg.js';
import { txtBlob, toMarkdown, mdBlob } from './export/text.js';

const PREVIEW_MAX = 1280; // interactive preview (long side, px)
const FULL_MAX = 3200;    // full-resolution cap for export/OCR (12 MP+ photos are scaled to this)
const $ = (id) => document.getElementById(id);

const EDITOR = [
  { key: 'brightness', label: 'Brightness', min: -100, max: 100, step: 1, def: 0 },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100, step: 1, def: 0 },
  { key: 'saturation', label: 'Saturation', min: 0, max: 200, step: 5, def: 100 },
  { key: 'black', label: 'Levels: black', min: 0, max: 120, step: 1, def: 0 },
  { key: 'white', label: 'Levels: white', min: 135, max: 255, step: 1, def: 255 },
  { key: 'gamma', label: 'Levels: gamma', min: 0.3, max: 3, step: 0.05, def: 1 },
  { key: 'sharpen', label: 'Sharpen', min: 0, max: 3, step: 0.1, def: 0 },
  { key: 'blur', label: 'Blur', min: 0, max: 5, step: 0.1, def: 0 },
  { key: 'denoise', label: 'Denoise', min: 0, max: 3, step: 0.5, def: 0 },
];
const defaultSettings = () => Object.assign({ mode: 'color', rotate: 0 }, ...EDITOR.map((e) => ({ [e.key]: e.def })));

const state = {
  cvReady: false,
  sourceBlob: null, sourceName: '',
  fullCanvas: null, previewCanvas: null, fullSent: false,
  corners: null, detect: null,
  settings: defaultSettings(),
  hasResult: false, showBefore: false,
  preview: null,           // { output: ImageData, flattened: ImageData }
  full: null,              // { key, output, ocrImg, svg }
  ocr: null,               // { text, words, lines, meanConf, ms, width, height, stale }
  sessionId: null,
  timings: {},
  loadToken: 0,
};

/* ------------------------------------------------------------------ status */
function say(msg) { $('status').textContent = msg; clearTimeout(say.t); if (msg) say.t = setTimeout(() => { $('status').textContent = ''; }, 6000); }
function setChip(el, cls, text) { el.innerHTML = `<span class="dot ${cls}" aria-hidden="true"></span>${text}`; }
function setMats(n) { $('mats').textContent = n; $('matsChip').classList.toggle('bad', n !== 0); }
function setTiming(stage, ms) {
  if (ms == null) return;
  state.timings[stage] = Math.round(ms);
  const order = ['decode', 'detect', 'warp', 'cleanup', 'editor', 'preview total', 'full-res process', 'OCR engine load', 'OCR', 'vectorize', 'export'];
  const rows = Object.keys(state.timings).sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .map((k) => `<tr><td>${k}</td><td>${state.timings[k]}</td></tr>`).join('');
  $('timings').tBodies[0].innerHTML = rows;
}

/* ---------------------------------------------------- fps meter (UI proof) */
(function fpsMeter() {
  let frames = 0, last = performance.now();
  function tick(t) {
    frames++;
    if (t - last >= 500) { $('fps').textContent = Math.round(frames * 1000 / (t - last)) + ' fps'; frames = 0; last = t; }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
function updateOnline() { $('netChip').textContent = navigator.onLine ? 'Online' : 'Offline (still works)'; }
addEventListener('online', updateOnline); addEventListener('offline', updateOnline); updateOnline();

/* ------------------------------------------------------------- cv worker */
class CvClient {
  constructor(url) {
    this.seq = 0; this.pending = new Map(); this.queue = Promise.resolve();
    this.w = new Worker(url);
    this.ready = new Promise((r) => { this._ready = r; });
    this.w.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'ready') { this._ready(m); return; }
      const p = this.pending.get(m.id);
      if (!p) return;
      this.pending.delete(m.id);
      if (typeof m.matsAlive === 'number') setMats(m.matsAlive);
      if (m.type === 'error') p.reject(new Error(m.error)); else p.resolve(m);
    };
    this.w.onerror = (e) => { setChip($('cvStatus'), 'err', 'Vision engine failed to load'); say('Vision engine error: ' + (e.message || 'unknown')); };
  }
  /** One request in flight at a time: calls are chained. */
  call(msg, transfer) {
    const run = () => new Promise((resolve, reject) => {
      const id = ++this.seq;
      this.pending.set(id, { resolve, reject });
      this.w.postMessage({ ...msg, id }, transfer || []);
    });
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }
}
const cvc = new CvClient('js/cv-worker.js');
const cvT0 = performance.now();
cvc.ready.then(() => {
  state.cvReady = true;
  setChip($('cvStatus'), 'ok', `Vision engine ready (${Math.round(performance.now() - cvT0)} ms)`);
  refreshControls();
});

/* ------------------------------------------------------------- controls */
function refreshControls() {
  const hasImg = !!state.corners;
  for (const el of document.querySelectorAll('[data-needs]')) {
    const need = el.dataset.needs;
    const ok = state.cvReady && (need === 'cv' || (need === 'img' && hasImg) || (need === 'result' && state.hasResult));
    if (el.tagName === 'LABEL') { el.classList.toggle('disabled', !ok); const i = el.querySelector('input'); if (i) i.disabled = !ok; }
    else el.disabled = !ok;
  }
  $('step2').setAttribute('aria-disabled', String(!hasImg));
  for (const id of ['step3', 'step4', 'step5']) $(id).setAttribute('aria-disabled', String(!state.hasResult));
  $('btnBackCorners').hidden = !(state.hasResult && !$('resultView').hidden);
}
refreshControls();

function showView(name) {
  $('emptyView').hidden = name !== 'empty';
  $('cornerView').hidden = name !== 'corners';
  $('resultView').hidden = name !== 'result';
  refreshControls();
}

/* --------------------------------------------------------------- input */
async function decodeImage(blob) {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' }); // honours EXIF rotation
  } catch (e) {
    // Some browsers (Safari) can show HEIC through <img> even when createImageBitmap cannot.
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return await createImageBitmap(img);
    } catch (e2) {
      const heic = /hei[cf]/i.test(blob.type) || /\.hei[cf]$/i.test(state.sourceName);
      throw new Error(heic
        ? 'This browser cannot open HEIC photos. Please choose a JPG/PNG, or set the iPhone camera to "Most Compatible".'
        : 'This file could not be opened as an image.');
    } finally { URL.revokeObjectURL(url); }
  }
}

function drawScaled(bmp, max) {
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

async function loadImage(blob, name, restore) {
  if (!state.cvReady) { say('The vision engine is still loading…'); return; }
  const token = ++state.loadToken;
  say('Opening photo…');
  const t = performance.now();
  let bmp;
  state.sourceName = name || blob.name || 'photo';
  try { bmp = await decodeImage(blob); } catch (e) { say(e.message); $('photoInfo').textContent = e.message; return; }
  if (token !== state.loadToken) return;
  state.sourceBlob = blob;
  state.fullCanvas = drawScaled(bmp, FULL_MAX);
  state.previewCanvas = drawScaled(bmp, PREVIEW_MAX);
  const origW = bmp.width, origH = bmp.height;
  bmp.close && bmp.close();
  state.fullSent = false; state.full = null; state.preview = null; state.hasResult = false;
  state.ocr = null; state.showBefore = false; $('btnBefore').setAttribute('aria-pressed', 'false'); $('btnBefore').textContent = 'Show before';
  state.sessionId = restore ? restore.id : null;
  state.settings = restore ? Object.assign(defaultSettings(), restore.settings) : Object.assign(defaultSettings(), { mode: state.settings.mode });
  syncSettingsUI();
  $('textOut').value = restore && restore.ocr ? (restore.ocr.editedText ?? restore.ocr.text) : '';
  $('title').value = restore ? restore.title : defaultTitle();
  $('ocrInfo').textContent = ''; $('inkInfo').textContent = ''; $('textLayer').textContent = '';
  setTiming('decode', performance.now() - t);
  $('photoInfo').textContent = `${state.sourceName}: ${origW}×${origH} px` + (origW > FULL_MAX || origH > FULL_MAX ? ` (processed at ${state.fullCanvas.width}×${state.fullCanvas.height})` : '');

  const pc = state.previewCanvas;
  const prev = pc.getContext('2d').getImageData(0, 0, pc.width, pc.height);
  await cvc.call({ type: 'setSource', key: 'preview', image: prev }, [prev.data.buffer]);
  const photo = $('photo');
  photo.width = pc.width; photo.height = pc.height;
  photo.getContext('2d').drawImage(pc, 0, 0);
  if (restore && restore.corners) {
    state.corners = restore.corners.map((p) => p.slice());
    state.detect = restore.detect || null;
    $('detectInfo').textContent = 'Corners restored from History.';
  } else {
    await detect();
  }
  if (token !== state.loadToken) return;
  buildHandles();
  showView('corners');
  if (restore) {
    if (restore.ocr) state.ocr = { ...restore.ocr, stale: false };
    await flatten({ fromHistory: true });
  } else {
    say(`Board found with ${state.detect.method}. Check the corners, then press Flatten & clean.`);
  }
}

function defaultTitle() {
  return 'Board ' + new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ', ' +
    new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

async function detect() {
  const r = await cvc.call({ type: 'detect', key: 'preview' });
  state.corners = r.corners;
  state.detect = { method: r.method, confidence: r.confidence };
  setTiming('detect', r.ms);
  $('detectInfo').textContent = `Found with ${r.method}` + (r.confidence ? ` (confidence ${Math.round(r.confidence * 100)} %)` : '') +
    '. Drag the dots to adjust, or select one and use the arrow keys.';
}

$('fileInput').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) loadImage(f, f.name); e.target.value = ''; });
$('cameraInput').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) loadImage(f, f.name || 'camera photo'); e.target.value = ''; });
$('sampleSelect').addEventListener('change', async (e) => {
  const url = e.target.value;
  if (!url) return;
  try {
    const blob = await (await fetch(url)).blob();
    await loadImage(blob, url.split('/').pop());
  } catch (err) { say('Could not load the sample: ' + err.message); }
  e.target.value = '';
});
// drag & drop
const empty = $('emptyView');
['dragenter', 'dragover'].forEach((t) => document.addEventListener(t, (e) => { e.preventDefault(); empty.classList.add('drag'); }));
['dragleave', 'drop'].forEach((t) => document.addEventListener(t, (e) => { e.preventDefault(); empty.classList.remove('drag'); }));
document.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f && state.cvReady) loadImage(f, f.name); });

/* -------------------------------------------------------------- webcam */
let camStream = null, camFacing = 'environment';
async function openCam() {
  stopCam();
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: camFacing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    $('video').srcObject = camStream;
    $('webcamInfo').textContent = 'Point the camera at the whiteboard, then Capture.';
  } catch (e) {
    $('webcamInfo').textContent = 'Camera unavailable: ' + (e.name === 'NotAllowedError' ? 'permission was denied.' : e.message) + ' You can still upload a photo.';
  }
}
function stopCam() { if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; } }
$('btnWebcam').addEventListener('click', () => { $('webcamDialog').showModal(); openCam(); });
$('btnSwitchCam').addEventListener('click', () => { camFacing = camFacing === 'environment' ? 'user' : 'environment'; openCam(); });
$('btnCloseCam').addEventListener('click', () => $('webcamDialog').close());
$('webcamDialog').addEventListener('close', stopCam);
$('btnCapture').addEventListener('click', async () => {
  const v = $('video');
  if (!v.videoWidth) { say('The camera is not ready yet.'); return; }
  const c = document.createElement('canvas');
  c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  const blob = await canvasToBlob(c, 'image/jpeg', 0.92);
  $('webcamDialog').close();
  loadImage(blob, 'webcam capture');
});

/* ------------------------------------------------------ corner handles */
const SVGNS = 'http://www.w3.org/2000/svg';
const CORNER_NAMES = ['Top-left', 'Top-right', 'Bottom-right', 'Bottom-left'];
let activeCorner = 0;
function buildHandles() {
  const svg = $('handles');
  const W = state.previewCanvas.width, H = state.previewCanvas.height;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.textContent = '';
  const poly = document.createElementNS(SVGNS, 'polygon');
  svg.appendChild(poly);
  const r = Math.max(W, H) * 0.014;
  state.corners.forEach((_, i) => {
    const g = document.createElementNS(SVGNS, 'g');
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'slider');
    g.setAttribute('aria-label', CORNER_NAMES[i] + ' corner');
    g.dataset.i = i;
    const hit = document.createElementNS(SVGNS, 'circle'); hit.setAttribute('class', 'hit'); hit.setAttribute('r', r * 2.6);
    const h = document.createElementNS(SVGNS, 'circle'); h.setAttribute('class', 'h'); h.setAttribute('r', r);
    g.append(hit, h);
    svg.appendChild(g);
    g.addEventListener('pointerdown', (e) => {
      e.preventDefault(); activeCorner = i; g.focus(); g.setPointerCapture(e.pointerId); g.classList.add('active');
      const move = (ev) => {
        const rect = svg.getBoundingClientRect();
        const x = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
        const y = Math.min(1, Math.max(0, (ev.clientY - rect.top) / rect.height));
        state.corners[i] = [x, y]; drawHandles();
      };
      const up = () => { g.classList.remove('active'); g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); cornersChanged(); };
      g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
    });
    g.addEventListener('focus', () => { activeCorner = i; });
    g.addEventListener('keydown', (e) => {
      const step = (e.shiftKey ? 10 : 2);
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!d) return;
      e.preventDefault();
      const [x, y] = state.corners[i];
      state.corners[i] = [Math.min(1, Math.max(0, x + d[0] / W)), Math.min(1, Math.max(0, y + d[1] / H))];
      drawHandles(); cornersChanged();
    });
  });
  drawHandles();
}
function drawHandles() {
  const svg = $('handles');
  const W = state.previewCanvas.width, H = state.previewCanvas.height;
  svg.querySelector('polygon').setAttribute('points', state.corners.map(([x, y]) => `${x * W},${y * H}`).join(' '));
  svg.querySelectorAll('g').forEach((g) => {
    const [x, y] = state.corners[g.dataset.i];
    g.querySelectorAll('circle').forEach((c) => { c.setAttribute('cx', x * W); c.setAttribute('cy', y * H); });
    g.setAttribute('aria-valuetext', `${Math.round(x * 100)} % across, ${Math.round(y * 100)} % down`);
  });
}
function cornersChanged() { state.full = null; if (state.ocr) state.ocr.stale = true; }

$('btnDetect').addEventListener('click', async () => { await detect(); buildHandles(); showView('corners'); cornersChanged(); say('Corners re-detected.'); });
$('btnWhole').addEventListener('click', () => { state.corners = [[0, 0], [1, 0], [1, 1], [0, 1]]; state.detect = { method: 'whole image (manual)', confidence: 0 }; buildHandles(); showView('corners'); cornersChanged(); });
$('btnBackCorners').addEventListener('click', () => { showView('corners'); });
$('btnFlatten').addEventListener('click', () => flatten());

/* ------------------------------------------------- processing (preview) */
let rendering = false, renderAgain = false;
/** Coalesced: while a preview render runs, further requests collapse into one (latest wins). */
async function renderPreview() {
  if (rendering) { renderAgain = true; return; }
  rendering = true;
  try {
    do {
      renderAgain = false;
      const t = performance.now();
      const r = await cvc.call({ type: 'process', key: 'preview', corners: state.corners, settings: state.settings, want: { flattened: true }, maxSide: PREVIEW_MAX });
      state.preview = { output: r.output, flattened: r.flattened };
      drawResult();
      setTiming('warp', r.timings.warp); setTiming('cleanup', r.timings.cleanup); setTiming('editor', r.timings.editor);
      setTiming('preview total', performance.now() - t);
      const cs = r.inkStats.colours;
      $('inkInfo').textContent = `Ink covers ${r.inkStats.inkPercent} % of the board · colours: ` +
        Object.entries(cs).filter(([, v]) => v >= 3).map(([k, v]) => `${k} ${v} %`).join(', ') +
        ` · auto-levels black ${r.levels.black}, white ${r.levels.white}`;
    } while (renderAgain);
  } catch (e) { say('Processing failed: ' + e.message); }
  finally { rendering = false; }
}

function drawResult() {
  if (!state.preview) return;
  const img = state.showBefore ? state.preview.flattened : state.preview.output;
  const c = $('result');
  if (c.width !== img.width || c.height !== img.height) { c.width = img.width; c.height = img.height; }
  c.getContext('2d').putImageData(img, 0, 0);
  layoutTextLayer();
}

async function flatten(opts = {}) {
  if (!state.corners) return;
  say('Flattening and cleaning…');
  await renderPreview();
  state.hasResult = true;
  showView('result');
  if (state.ocr && !state.ocr.stale) layoutTextLayer(true);
  say(opts.fromHistory ? 'Session reopened from History.' : 'Board flattened and cleaned. Next: Read text.');
  await saveSession(!state.sessionId);
  ocr.warmUp().then(updateOcrChip); // load the OCR engine in the background
}

/* ------------------------------------------------------- editor UI */
(function buildSliders() {
  const box = $('sliders');
  for (const e of EDITOR) {
    const row = document.createElement('div');
    row.className = 'slider';
    row.innerHTML = `<label for="s_${e.key}">${e.label}</label>
      <input type="range" id="s_${e.key}" min="${e.min}" max="${e.max}" step="${e.step}" value="${e.def}" data-needs="result">
      <output for="s_${e.key}" id="o_${e.key}">${e.def}</output>`;
    box.appendChild(row);
    row.querySelector('input').addEventListener('input', (ev) => {
      state.settings[e.key] = Number(ev.target.value);
      $('o_' + e.key).textContent = ev.target.value;
      settingsChanged(false);
    });
  }
})();
function syncSettingsUI() {
  for (const e of EDITOR) { $('s_' + e.key).value = state.settings[e.key]; $('o_' + e.key).textContent = state.settings[e.key]; }
  for (const r of document.querySelectorAll('input[name="mode"]')) r.checked = r.value === state.settings.mode;
}
function settingsChanged(geometry) {
  state.full = null;
  if (geometry && state.ocr) { state.ocr.stale = true; layoutTextLayer(); $('ocrInfo').textContent = 'The image was rotated: press Read text again to realign the text layer.'; }
  renderPreview();
  scheduleSave();
}
for (const r of document.querySelectorAll('input[name="mode"]')) {
  r.addEventListener('change', () => { state.settings.mode = r.value; settingsChanged(false); });
}
$('btnResetEdits').addEventListener('click', () => {
  const keep = { mode: state.settings.mode, rotate: state.settings.rotate };
  state.settings = Object.assign(defaultSettings(), keep); syncSettingsUI(); settingsChanged(false);
});
$('btnRotL').addEventListener('click', () => { state.settings.rotate = (state.settings.rotate + 270) % 360; settingsChanged(true); });
$('btnRotR').addEventListener('click', () => { state.settings.rotate = (state.settings.rotate + 90) % 360; settingsChanged(true); });
$('btnBefore').addEventListener('click', () => {
  state.showBefore = !state.showBefore;
  $('btnBefore').setAttribute('aria-pressed', String(state.showBefore));
  $('btnBefore').textContent = state.showBefore ? 'Show after' : 'Show before';
  drawResult();
});

/* -------------------------------------------- full resolution (export/OCR) */
function fullKey() { return JSON.stringify([state.corners, state.settings]); }
async function ensureFull(want = {}) {
  const key = fullKey();
  if (state.full && state.full.key === key && (!want.svg || state.full.svg)) return state.full;
  if (!state.fullSent) {
    const fc = state.fullCanvas;
    const img = fc.getContext('2d').getImageData(0, 0, fc.width, fc.height);
    await cvc.call({ type: 'setSource', key: 'full', image: img }, [img.data.buffer]);
    state.fullSent = true;
  }
  const t = performance.now();
  const r = await cvc.call({ type: 'process', key: 'full', corners: state.corners, settings: state.settings, want: { ocr: true, svg: !!want.svg }, maxSide: FULL_MAX });
  setTiming('full-res process', performance.now() - t - (r.timings.vectorize || 0));
  if (r.timings.vectorize != null) setTiming('vectorize', r.timings.vectorize);
  state.full = { key, output: r.output, ocrImg: r.ocr, svg: r.svg || null };
  return state.full;
}

/* ------------------------------------------------------------------ OCR */
function updateOcrChip() { setChip($('ocrStatus'), 'ok', 'OCR ready (English)'); }
ocr.onProgress((m) => {
  const p = $('ocrProgress');
  if (m.status === 'recognizing text') { p.hidden = false; p.value = m.progress; }
  else if (/loading|initializ/.test(m.status)) { setChip($('ocrStatus'), '', `OCR: ${m.status} ${m.progress ? Math.round(m.progress * 100) + ' %' : ''}`); }
});
$('btnOcr').addEventListener('click', runOcr);
async function runOcr() {
  const btn = $('btnOcr');
  btn.disabled = true;
  say('Reading text… (first time: loading the OCR model)');
  try {
    const full = await ensureFull();
    const canvas = imageDataToCanvas(full.ocrImg);
    const r = await ocr.recognize(canvas);
    updateOcrChip();
    if (r.loadMs > 50) setTiming('OCR engine load', r.loadMs);
    setTiming('OCR', r.ms);
    state.ocr = { ...r, width: canvas.width, height: canvas.height, stale: false, editedText: null };
    $('textOut').value = r.text;
    $('ocrInfo').textContent = r.words.length
      ? `${r.words.length} words · mean confidence ${r.meanConf} % · ${r.ms} ms. Select text right on the image, or edit it here.`
      : 'No text found. Try adjusting the corners or the clean-up style.';
    layoutTextLayer(true);
    say(r.words.length ? 'Text read. Fix any mistakes in the text box, then export.' : 'No text found.');
    scheduleSave();
  } catch (e) {
    say('OCR failed: ' + e.message);
    setChip($('ocrStatus'), 'err', 'OCR failed to load');
  } finally {
    $('ocrProgress').hidden = true;
    btn.disabled = false;
  }
}
function layoutTextLayer(rebuild) {
  const layer = $('textLayer');
  const o = state.ocr;
  const show = $('chkLayer').checked && o && !o.stale && o.words && !state.showBefore;
  layer.classList.toggle('off', !show);
  if (!show) return;
  if (rebuild || layer.dataset.w !== String(layer.clientWidth)) {
    ocr.buildTextLayer(layer, o.words, o.width, o.height, $('chkConf').checked);
    layer.dataset.w = String(layer.clientWidth);
  }
}
$('chkLayer').addEventListener('change', () => layoutTextLayer(true));
$('chkConf').addEventListener('change', () => layoutTextLayer(true));
let resizeT; addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => layoutTextLayer(true), 150); });
$('textOut').addEventListener('input', () => { if (state.ocr) state.ocr.editedText = $('textOut').value; scheduleSave(); });
$('title').addEventListener('input', scheduleSave);

/* --------------------------------------------------------------- export */
const libs = {};
function loadScript(src) {
  if (!libs[src]) libs[src] = new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src; s.onload = resolve; s.onerror = () => { delete libs[src]; reject(new Error('could not load ' + src)); };
    document.head.appendChild(s);
  });
  return libs[src];
}
function currentText() { return $('textOut').value || ''; }
for (const b of document.querySelectorAll('[data-export]')) b.addEventListener('click', () => doExport(b.dataset.export, b));

async function doExport(kind, btn) {
  const title = $('title').value.trim() || 'Whiteboard notes';
  const name = baseName(title);
  btn.disabled = true;
  const t = performance.now();
  try {
    const needsText = ['txt', 'md', 'pdftext'].includes(kind);
    if (needsText && !currentText().trim()) { say('No text yet: press Read text first.'); return; }
    if (kind === 'png' || kind === 'jpg' || kind === 'webp') {
      const full = await ensureFull();
      const type = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[kind];
      const blob = await canvasToBlob(imageDataToCanvas(full.output), type, 0.92);
      if (kind === 'webp' && blob.type !== 'image/webp') throw new Error('this browser cannot encode WebP; use PNG or JPG');
      download(blob, `${name}.${kind}`);
    } else if (kind === 'svg') {
      say('Tracing the ink into vector paths…');
      const full = await ensureFull({ svg: true });
      download(svgBlob(full.svg), `${name}.svg`);
    } else if (kind === 'txt') {
      download(txtBlob(currentText()), `${name}.txt`);
    } else if (kind === 'md') {
      download(mdBlob(toMarkdown(title, currentText(), state.ocr && state.ocr.lines)), `${name}.md`);
    } else if (kind === 'docx') {
      await loadScript('js/vendor/docx.iife.js');
      const { docxBlob } = await import('./export/docx.js');
      const full = await ensureFull();
      const imageBlob = await canvasToBlob(imageDataToCanvas(full.output), 'image/jpeg', 0.9);
      download(await docxBlob({ title, text: currentText(), imageBlob, imageW: full.output.width, imageH: full.output.height }), `${name}.docx`);
    } else if (kind === 'pdf' || kind === 'pdftext') {
      await loadScript('js/vendor/jspdf.umd.min.js');
      const { searchablePdf, textPdf } = await import('./export/pdf.js');
      if (kind === 'pdftext') download(textPdf({ title, text: currentText() }), `${name}-text.pdf`);
      else {
        const full = await ensureFull();
        const c = imageDataToCanvas(full.output);
        const usable = state.ocr && !state.ocr.stale;
        if (!usable) say('Tip: press Read text first to make the PDF searchable. Exporting image-only PDF.');
        download(searchablePdf({
          title, imageDataUrl: c.toDataURL('image/jpeg', 0.9), imgW: c.width, imgH: c.height,
          words: usable ? state.ocr.words : [], ocrW: usable ? state.ocr.width : c.width, ocrH: usable ? state.ocr.height : c.height,
          text: currentText(), ocrText: usable ? state.ocr.text : '',
        }), `${name}.pdf`);
      }
    }
    setTiming('export', performance.now() - t);
    say(`Exported ${kind.toUpperCase()}.`);
  } catch (e) {
    say('Export failed: ' + e.message);
  } finally { btn.disabled = false; refreshControls(); }
}

/* -------------------------------------------------------------- history */
let saveT = null;
function scheduleSave() { if (!state.sessionId) return; clearTimeout(saveT); saveT = setTimeout(() => saveSession(false), 800); }
async function thumb(img, max) {
  const c = imageDataToCanvas(img);
  const k = max / Math.max(c.width, c.height);
  const t = document.createElement('canvas'); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k);
  t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
  return canvasToBlob(t, 'image/jpeg', 0.8);
}
async function saveSession(create) {
  if (!state.preview) return;
  const sessionAtStart = state.sessionId, token = state.loadToken;
  try {
    const rec = {
      title: $('title').value.trim() || defaultTitle(),
      corners: state.corners, settings: { ...state.settings }, detect: state.detect, timings: { ...state.timings },
      cleanedBlob: await canvasToBlob(imageDataToCanvas(state.preview.output), 'image/jpeg', 0.88),
      thumbBlob: await thumb(state.preview.output, 192),
      ocr: state.ocr ? { text: state.ocr.text, editedText: $('textOut').value, words: state.ocr.words, lines: state.ocr.lines,
        meanConf: state.ocr.meanConf, lang: 'eng', ms: state.ocr.ms, width: state.ocr.width, height: state.ocr.height } : null,
    };
    if (token !== state.loadToken) return; // a different photo was opened meanwhile
    if (create || !sessionAtStart) {
      state.sessionId = await db.addSession({ ...rec, originalBlob: state.sourceBlob });
    } else {
      const ok = await db.updateSession(sessionAtStart, rec);
      if (!ok) state.sessionId = null; // it was deleted meanwhile
    }
  } catch (e) { console.warn('save failed', e); say('Could not save to History: ' + e.message); }
}

$('btnHistory').addEventListener('click', openHistory);
$('btnCloseHistory').addEventListener('click', () => $('historyDialog').close());
async function openHistory() {
  const list = $('historyList');
  list.innerHTML = '<li class="muted">Loading…</li>';
  if (!$('historyDialog').open) $('historyDialog').showModal();
  let items = [];
  try { items = await db.listSessions(); } catch (e) { list.innerHTML = `<li>Could not open History: ${e.message}</li>`; return; }
  list.textContent = '';
  if (!items.length) { list.innerHTML = '<li class="muted">Nothing saved yet. Flatten a photo and it is saved here automatically.</li>'; return; }
  for (const it of items) {
    const li = document.createElement('li');
    const url = it.thumbBlob ? URL.createObjectURL(it.thumbBlob) : '';
    li.innerHTML = `<img alt="" src="${url}"><div><b></b><div class="meta">${new Date(it.createdAt).toLocaleString()} · ${it.words ? it.words + ' words' : 'no text yet'}</div></div>
      <div class="acts"><button type="button" class="btn small" data-act="open">Open</button><button type="button" class="btn small danger" data-act="del" aria-label="Delete">Delete</button></div>`;
    li.querySelector('b').textContent = it.title || 'Untitled';
    li.querySelector('[data-act="open"]').addEventListener('click', async () => {
      const s = await db.getSession(it.id);
      if (!s) { say('That session no longer exists.'); openHistory(); return; }
      $('historyDialog').close();
      await loadImage(s.originalBlob, s.title, s);
    });
    li.querySelector('[data-act="del"]').addEventListener('click', async () => {
      await db.deleteSession(it.id);
      if (state.sessionId === it.id) state.sessionId = null;
      URL.revokeObjectURL(url);
      openHistory();
    });
    list.appendChild(li);
  }
}
$('btnExportHistory').addEventListener('click', async () => {
  try { download(await db.exportHistory(), `boardsnap-history-${new Date().toISOString().slice(0, 10)}.json`); say('History exported.'); }
  catch (e) { say('Export failed: ' + e.message); }
});
$('importHistory').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { const n = await db.importHistory(f); say(`Imported ${n} sessions.`); openHistory(); } catch (err) { say('Import failed: ' + err.message); }
});
$('btnReset').addEventListener('click', async () => {
  if (!confirm('Delete all saved sessions, the cached OCR model and the offline copy of the app from this device?')) return;
  clearTimeout(saveT);
  state.loadToken++; // cancel any save in progress
  await ocr.terminate();
  const r = await db.resetAll([ocr.TESSERACT_CACHE_DB]);
  if (navigator.serviceWorker) { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map((x) => x.unregister())); }
  $('historyDialog').close();
  say(r.db ? 'All app data was deleted. Reloading…' : 'Some data could not be deleted (close other BoardSnap tabs). Reloading…');
  setTimeout(() => location.reload(), 900);
});

/* ------------------------------------------------------- service worker */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW registration failed', e)));
}

// test hook (used by tests/smoke.mjs and eval/): read-only view of the state
window.__boardsnap = { state, cvc, ensureFull };
