// BoardSnap UI wiring (M1 + M2: corners, flatten, clean, PNG/JPG). Owner: Sable. Plain ES module, no build step.
// Rules: OpenCV lives only in the worker (js/cv-worker.js, via js/cv-client.js); inputs stay disabled until it is ready;
// no inline styles or handlers (CSP); no image ever leaves the device.
import { createCvClient } from './cv-client.js';
import { createOcr } from './ocr/ocr-client.js';
import { toTxt, toMarkdown, fileName } from './export/text.js';
import { toDocx, toPdf } from './export/docs.js';

const $ = (id) => document.getElementById(id);
const el = {
  main: $('main'), engineStatus: $('engine-status'), engineText: $('engine-text'), engineNote: $('engine-note'),
  errorBox: $('error-box'), errorText: $('error-text'), errorHint: $('error-hint'), btnRetry: $('btn-retry'),
  viewInput: $('view-input'), viewWebcam: $('view-webcam'), viewImage: $('view-image'),
  inputError: $('input-error'), inputErrorText: $('input-error-text'), inputErrorActions: $('input-error-actions'),
  btnCamera: $('btn-camera'), btnUpload: $('btn-upload'), btnWebcam: $('btn-webcam'),
  btnSampleA: $('btn-sample-a'), btnSampleB: $('btn-sample-b'),
  fileCamera: $('file-camera'), fileInput: $('file-input'), why: $('why-disabled'),
  video: $('webcam-video'), btnCapture: $('btn-capture'), btnStop: $('btn-stop'),
  canvas: $('preview'), heading: $('image-heading'), size: $('image-size'), source: $('image-source'), btnAnother: $('btn-choose-another'),
  dropHint: document.querySelector('.drop-hint'),
  stage: $('stage'), result: $('result'), overlay: $('overlay'), quad: $('quad'), poly: $('quad-poly'), cornerHint: $('corner-hint'),
  detectNote: $('detect-note'), scanError: $('scan-error'), toast: $('toast'),
  btnOrig: $('btn-view-original'), btnScanned: $('btn-view-scanned'), btnColor: $('btn-mode-color'), btnBw: $('btn-mode-bw'),
  btnReset: $('btn-reset-corners'), btnOcr: $('btn-ocr'), layer: $('text-layer'), ocrBox: $('ocr-box'), ocrMeta: $('ocr-meta'),
  ocrText: $('ocr-text'), ocrDoubt: $('ocr-doubt'), btnTxt: $('btn-dl-txt'), btnMd: $('btn-dl-md'), btnPng: $('btn-dl-png'), btnJpg: $('btn-dl-jpg'),
  btnDocx: $('btn-dl-docx'), btnPdf: $('btn-dl-pdf'), btnSvg: $('btn-dl-svg'), exportReason: $('export-reason'),
  adjust: $('adjust'), slWhiten: $('sl-whiten'), slInk: $('sl-ink'), slSat: $('sl-sat'), rowSat: $('row-sat'), btnResetAdjust: $('btn-reset-adjust'),
  viewHistory: $('view-history'), btnHistory: $('btn-history'), btnSave: $('btn-save'), saveError: $('save-error'), saveErrorText: $('save-error-text'), saveErrorActions: $('save-error-actions'),
  updateBar: $('update-bar'), btnUpdate: $('btn-update'), offlineBadge: $('offline-badge'),
  handles: Array.from(document.querySelectorAll('.handle')), status: $('status'), timings: $('timings'), fps: $('fps'), mats: $('mats-alive'),
};

const SAMPLES = {
  a: {
    url: 'samples/synthetic-board-01.jpg',
    alt: 'Synthetic (computer-drawn) photo of a whiteboard seen at an angle from the left, with lecture notes on sorting in blue, black and red marker and a small green array diagram, soft glare and a shadow gradient.',
  },
  b: {
    url: 'samples/synthetic-board-02.jpg',
    alt: 'Synthetic (computer-drawn) photo of a whiteboard seen from the right and slightly above, with a project plan in blue and red marker and a green three-box flow diagram, soft glare and a shadow gradient.',
  },
};
const SOURCE_LABEL = { photo: 'From: your photo', webcam: 'From: webcam', sample: 'From: synthetic sample' };
const PREVIEW_MAX = 1600;
const INPUT_BUTTONS = [el.btnCamera, el.btnUpload, el.btnWebcam, el.btnSampleA, el.btnSampleB];

const state = { origBlob: null, view: 'input', vectorize: true, ready: false, failures: 0, bitmap: null, stream: null, loadToken: 0, lastAction: null, starting: false };

/* ---------- small helpers ---------- */
function setStatus(text) { el.status.textContent = text; }

function setInputsEnabled(on) {
  state.ready = on;
  for (const b of INPUT_BUTTONS) b.disabled = !on;
  el.why.hidden = on;
  el.dropHint.hidden = !on; // the hint only makes sense once dropping works
}

function showView(name) {
  el.viewInput.hidden = name !== 'input';
  el.viewWebcam.hidden = name !== 'webcam';
  el.viewImage.hidden = name !== 'image';
  el.viewHistory.hidden = name !== 'history';
  el.main.classList.toggle('history-open', name === 'history');
  if (name !== 'history') state.view = name;
}

function focusSoon(node) { requestAnimationFrame(() => { if (node && !node.disabled) node.focus(); }); }

/* ---------- fps meter (proof that the UI never freezes) ---------- */
(function fpsMeter() {
  let frames = 0, last = performance.now();
  function frame(now) {
    frames++;
    if (now - last >= 500) {
      el.fps.textContent = `UI ${Math.round((frames * 1000) / (now - last))} fps`;
      frames = 0; last = now;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

/* ---------- engine (OpenCV worker) ---------- */
let counterTimer = 0;
let loadStart = performance.now();

function setEngine(stateName, text) {
  el.engineStatus.dataset.state = stateName;
  el.engineText.textContent = text;
}

function startCounter() {
  clearInterval(counterTimer);
  loadStart = performance.now();
  const render = () => setEngine('loading', `Loading OpenCV… ${Math.floor((performance.now() - loadStart) / 1000)} s`);
  render();
  counterTimer = setInterval(render, 1000); // visual only; the live region is told once (not every second)
}

function hideEngineError() {
  el.errorBox.hidden = true;
  el.errorHint.hidden = true;
}

const engine = createCvClient({
  onReady({ loadMs, version, matsAlive, features }) {
    scan.loadMs = loadMs;
    state.vectorize = !!(features && features.vectorize);
    clearInterval(counterTimer);
    state.failures = 0;
    hideEngineError();
    setEngine('ready', 'OpenCV ready');
    el.engineNote.hidden = true;
    el.timings.textContent = `OpenCV load: ${Math.round(loadMs)} ms`;
    el.timings.title = version ? `OpenCV.js ${version}` : '';
    el.mats.textContent = `Mats alive: ${matsAlive}`;
    setInputsEnabled(true);
    setStatus('Image engine ready.');
  },
  onError({ stage, message, detail }) {
    clearInterval(counterTimer);
    state.failures++;
    setInputsEnabled(false);
    el.why.hidden = false;
    el.why.textContent = "OpenCV isn't loaded. Press Retry.";
    setEngine('error', 'OpenCV not loaded');
    el.errorText.textContent = stage === 'timeout'
      ? "OpenCV didn't finish loading. Your connection may be slow."
      : "OpenCV couldn't start.";
    // Plain words only on screen; the technical detail goes to the console.
    el.engineNote.hidden = true;
    setStatus(''); // the alert above carries the message; don't leave "Loading…" behind
    el.errorHint.hidden = state.failures < 2;
    el.errorBox.hidden = false;
    console.info('[BoardSnap] engine problem:', stage, message, detail || '');
  },
});

el.btnRetry.addEventListener('click', () => {
  hideEngineError();
  el.why.textContent = 'Available when OpenCV is ready.';
  el.engineNote.hidden = false;
  el.mats.textContent = 'Mats alive: –';
  startCounter();
  setStatus('Loading the image engine. This can take a few seconds the first time.');
  el.engineStatus.focus(); // Retry just disappeared; keep keyboard focus on the page
  engine.retry();
});

startCounter();
setStatus('Loading the image engine. This can take a few seconds the first time.');

/* ---------- input errors (inline, role=alert, never covers the buttons) ---------- */
function clearInputError() {
  el.inputError.hidden = true;
  el.inputErrorText.textContent = '';
  el.inputErrorActions.replaceChildren();
}

function showInputError(text, actions) {
  el.inputErrorText.textContent = text;
  el.inputErrorActions.replaceChildren(...actions.map(({ label, run }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-secondary';
    b.textContent = label;
    b.addEventListener('click', run);
    return b;
  }));
  el.inputError.hidden = false;
  setStatus('');
}

const chooseAPhoto = (label = 'Choose a photo') => ({ label, run: () => { clearInputError(); el.fileInput.click(); } });
const tryAgain = () => ({ label: 'Try again', run: () => { clearInputError(); if (state.lastAction) state.lastAction(); } });
const trySample = () => ({ label: 'Try a sample', run: () => { clearInputError(); loadSample('a'); } });

/* ---------- decoding and display ---------- */
async function loadBlob(blob, source, alt, tokenIn) {
  const token = tokenIn ?? ++state.loadToken;
  stopWebcam();
  clearInputError();
  if (blob.type && !blob.type.startsWith('image/')) {
    showInputError("That file isn't a photo BoardSnap can open. Choose a JPG or PNG photo.", [chooseAPhoto()]);
    return;
  }
  setStatus('Opening your photo…');
  state.pendingBlob = blob;
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch (err) {
    if (token !== state.loadToken) return;
    state.lastAction = null;
    if (err instanceof RangeError) {
      showInputError('That photo is too big for this device to open. Try a smaller photo.', [chooseAPhoto('Choose another photo')]);
    } else {
      showInputError("This photo format isn't supported here. Try JPG, or set your camera to Most Compatible.",
        [chooseAPhoto('Choose another photo'), trySample()]);
    }
    return;
  }
  if (token !== state.loadToken) { bitmap.close(); return; }
  showImage(bitmap, source, alt, state.restoring ? 'Opened from History.' : undefined);
}

function showImage(bitmap, source, alt, statusText) {
  if (state.bitmap) state.bitmap.close();
  state.origBlob = state.pendingBlob || null; state.pendingBlob = null; // null for a webcam frame (made on save)
  state.bitmap = bitmap; // full-size bitmap is kept for later milestones (warp, OCR, export)
  const { width, height } = bitmap;
  const scale = Math.min(1, PREVIEW_MAX / Math.max(width, height));
  const pw = Math.max(1, Math.round(width * scale));
  const ph = Math.max(1, Math.round(height * scale));
  el.canvas.width = pw;
  el.canvas.height = ph;
  const ctx = el.canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, pw, ph);
  el.canvas.setAttribute('aria-label', alt || (source === 'webcam'
    ? `Your webcam photo, ${width} by ${height} pixels.`
    : `Your whiteboard photo, ${width} by ${height} pixels.`));
  el.size.textContent = `${width} × ${height} px`;
  el.source.textContent = SOURCE_LABEL[source];
  showView('image');
  setStatus(statusText || `Photo loaded: ${width} × ${height} px.`);
  el.heading.focus();
  beginScan(pw, ph);
}

async function loadSample(which) {
  const sample = SAMPLES[which];
  state.lastAction = () => loadSample(which);
  scan.restore = null;
  const token = ++state.loadToken; // taken before the fetch: the last click wins
  clearInputError();
  setStatus('Loading the sample…');
  let blob;
  try {
    const res = await fetch(sample.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    blob = await res.blob();
    if (token !== state.loadToken) return;
  } catch (err) {
    if (token !== state.loadToken) return;
    showInputError("Couldn't load the sample. Check your connection and try again.", [tryAgain()]);
    return;
  }
  await loadBlob(blob, 'sample', sample.alt, token);
}

function openFile(file) {
  if (!file) return;
  scan.restore = null;
  state.lastAction = null;
  loadBlob(file, 'photo');
}

/* ---------- buttons and inputs ---------- */
el.btnCamera.addEventListener('click', () => { stopWebcam(); el.fileCamera.click(); });
el.btnUpload.addEventListener('click', () => { stopWebcam(); el.fileInput.click(); });
for (const input of [el.fileCamera, el.fileInput]) {
  input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    input.value = ''; // allow picking the same file again
    openFile(file);
  });
}
el.btnSampleA.addEventListener('click', () => loadSample('a'));
el.btnSampleB.addEventListener('click', () => loadSample('b'));

el.btnAnother.addEventListener('click', () => {
  scan.restore = null;
  state.loadToken++;
  scan.session++; // any reply still on its way is ignored
  resetScanUi();
  if (state.bitmap) { state.bitmap.close(); state.bitmap = null; }
  el.canvas.width = 1; el.canvas.height = 1; // release the preview pixels
  el.result.width = 1; el.result.height = 1;
  scan.work = null;
  scan.workPixels = null;
  clearInputError();
  showView('input');
  setStatus('');
  focusSoon(el.btnCamera.disabled ? el.main : el.btnCamera);
});

/* drag and drop, paste: conveniences; buttons are the main path */
let dragDepth = 0;
document.addEventListener('dragenter', (e) => { if (state.ready && hasFiles(e)) { dragDepth++; el.main.classList.add('dragging'); } });
document.addEventListener('dragleave', () => { if (dragDepth > 0 && --dragDepth === 0) el.main.classList.remove('dragging'); });
document.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
document.addEventListener('drop', (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0; el.main.classList.remove('dragging');
  if (state.ready) openFile(e.dataTransfer.files[0]);
});
document.addEventListener('paste', (e) => {
  if (!state.ready) return;
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  if (/^(INPUT|TEXTAREA)$/.test(tag)) return;
  const file = e.clipboardData && e.clipboardData.files && e.clipboardData.files[0];
  if (file) { e.preventDefault(); openFile(file); }
});
function hasFiles(e) { return e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'); }

/* ---------- webcam ---------- */
const gum = (constraints) => navigator.mediaDevices.getUserMedia(constraints);

function stopWebcam() {
  if (state.stream) {
    state.stream.getTracks().forEach((t) => t.stop()); // the camera light goes off
    state.stream = null;
  }
  el.video.srcObject = null;
  el.btnCapture.disabled = true;
  if (!el.viewWebcam.hidden) showView('input');
}

function cameraError(err) {
  const name = err && err.name;
  const again = { label: 'Try again', run: () => { clearInputError(); startWebcam(); } };
  const pick = chooseAPhoto();
  if (name === 'NotFoundError') return ['No camera found on this device. Choose a photo instead.', [pick]];
  if (name === 'NotReadableError') return ['The camera is busy in another app. Close that app, then try again.', [again, pick]];
  if (name === 'AbortError') return ['The camera stopped unexpectedly. Try again.', [again, pick]];
  if (name === 'OverconstrainedError' || name === 'TypeError') return ["This camera couldn't start. Choose a photo instead.", [pick]];
  return ['Camera blocked. Allow it in the address bar or site settings, or choose a photo instead.', [pick, again]];
}

async function startWebcam() {
  if (!state.ready || state.starting) return;
  clearInputError();
  stopWebcam();
  state.lastAction = startWebcam;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    const [text, actions] = cameraError({ name: 'NotAllowedError' }); // insecure context or no support
    showInputError(text, actions);
    el.btnWebcam.focus();
    return;
  }
  // The button stays enabled (a disabled button drops keyboard focus); `starting` stops double starts.
  state.starting = true;
  const token = ++state.loadToken; // a sample, photo or "Choose another" meanwhile makes this stale
  setStatus('Waiting for camera permission…');
  try {
    let stream;
    try {
      stream = await gum({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    } catch (err) {
      if (err && err.name === 'OverconstrainedError') stream = await gum({ video: true, audio: false }); // silent retry, no `exact`
      else throw err;
    }
    if (token !== state.loadToken) { stream.getTracks().forEach((t) => t.stop()); return; }
    state.stream = stream;
    el.btnCapture.disabled = true; // until the first frame exists
    el.video.srcObject = stream;
    showView('webcam');
    setStatus('Camera starting…');
    el.video.play().catch(() => {}); // autoplay is also set; this just makes sure
    if (el.video.videoWidth > 0) onFirstFrame();
    else focusSoon(el.btnStop);
  } catch (err) {
    if (token !== state.loadToken) return;
    const [text, actions] = cameraError(err);
    showInputError(text, actions);
    el.btnWebcam.focus();
  } finally {
    state.starting = false;
  }
}

function onFirstFrame() {
  if (!state.stream || !el.video.videoWidth) return;
  el.btnCapture.disabled = false;
  setStatus('Camera on. Press Capture to take the photo.');
  const a = document.activeElement;
  if (!a || a === document.body || a === el.btnStop) el.btnCapture.focus();
}
el.video.addEventListener('loadeddata', onFirstFrame);
el.video.addEventListener('playing', onFirstFrame);

el.btnWebcam.addEventListener('click', startWebcam);

el.btnCapture.addEventListener('click', async () => {
  if (!state.stream || !el.video.videoWidth || el.btnCapture.disabled) return;
  const token = ++state.loadToken;
  let bitmap;
  try {
    bitmap = await createImageBitmap(el.video); // one frame, full camera resolution
  } catch (err) {
    stopWebcam();
    showInputError("This camera couldn't start. Choose a photo instead.", [chooseAPhoto()]);
    return;
  }
  scan.restore = null;
  stopWebcam(); // tracks end right after the frame is taken
  if (token !== state.loadToken) { bitmap.close(); return; }
  state.pendingBlob = null;
  showImage(bitmap, 'webcam', null, `Photo captured: ${bitmap.width} × ${bitmap.height} px.`);
});

el.btnStop.addEventListener('click', () => {
  stopWebcam();
  showView('input');
  setStatus('Camera stopped.');
  focusSoon(el.btnWebcam);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.stream) {
    stopWebcam();
    showView('input');
    setStatus('Camera stopped.');
    focusSoon(el.btnWebcam);
  }
});
window.addEventListener('pagehide', stopWebcam);

/* ---------- M2: find the board, flatten, clean ---------- */
const WORK_MAX = 2560; // long side of the copy that gets flattened (the preview/detect copy is PREVIEW_MAX)
const CORNER_NAMES = ['Top-left', 'Top-right', 'Bottom-right', 'Bottom-left'];
const scan = { session: 0, loadMs: null, pw: 1, ph: 1, ratio: 1, work: null, corners: null, found: null, mode: 'color',
  hasResult: false, version: 0, params: { whiten: 50, ink: 50, saturation: 100 }, stage: 'Flattening…', proc: null, svg: null, ocrResult: null, ocrBusy: false, ocrWords: null, ocrSize: null, inflight: 0, raf: 0, view: 'original', times: {} };

const ms = (n) => `${Math.round(n)} ms`;

function showReply(r) {
  if (r && typeof r.matsAlive === 'number') el.mats.textContent = `Mats alive: ${r.matsAlive}`;
  const t = (r && r.timings) || {};
  for (const k of ['detect', 'warp', 'clean', 'vectorize', 'roundTrip']) if (typeof t[k] === 'number') scan.times[k] = t[k];
  const label = { detect: 'detect', warp: 'warp', clean: 'clean', vectorize: 'vectorize', roundTrip: 'round trip' };
  const parts = Object.keys(label).filter((k) => k in scan.times).map((k) => `${label[k]} ${ms(scan.times[k])}`);
  el.timings.textContent = parts.join(' · ') || 'No timings yet';
}

function setBusyStatus(text) { el.status.dataset.busy = 'true'; if (el.status.textContent !== text) setStatus(text); }

// One call = one engine request. Returns the reply, or null if it was superseded, stale or failed (already reported).
async function call(op, payload, session, stageText) {
  scan.inflight++;
  setBusyStatus(stageText);
  try {
    const r = await engine.request(op, payload);
    return session === scan.session ? r : null;
  } catch (e) {
    if (!e || e.name === 'Superseded' || session !== scan.session) return null;
    if (e.name === 'JobError') {
      el.scanError.textContent = op === 'detect'
        ? "Couldn't look for the board in this photo. You can still drag the corners yourself."
        : op === 'vectorize' ? "Couldn't trace this scan to SVG. PNG and PDF still work."
        : "Couldn't flatten with these corners. Move a corner and try again.";
      el.scanError.hidden = false;
    }
    if (scan.inflight === 1) setStatus(''); // Terminated / NotReady: the engine error box already explains
    return null;
  } finally {
    scan.inflight--;
    if (scan.inflight === 0) delete el.status.dataset.busy;
    updateScanButtons();
  }
}

function updateScanButtons() {
  updateSaveButton();
  const idle = scan.inflight === 0;
  const has = scan.hasResult;
  el.btnScanned.disabled = !has;
  const free = idle && !scan.ocrBusy;
  const can = has && free;
  el.btnPng.disabled = !can; el.btnJpg.disabled = !can;
  el.btnDocx.disabled = !can; el.btnPdf.disabled = !can;
  el.btnSvg.disabled = !(can && state.vectorize);
  for (const s of [el.slWhiten, el.slInk, el.slSat, el.btnResetAdjust]) s.disabled = !scan.corners;
  el.exportReason.textContent = !has ? 'Export unlocks once the board is flattened.'
    : !free ? 'Working… export is available when this finishes.'
    : !state.vectorize ? "SVG isn't available: this image engine can't trace ink yet. The other formats work."
    : scan.ocrResult ? 'PDF will have searchable text.'
    : 'PDF will be image-only until you press Read text.';
  el.btnOcr.disabled = !(has && free);
  const ok = !!scan.corners;
  el.btnColor.disabled = !ok; el.btnBw.disabled = !ok; el.btnReset.disabled = !ok;
}

function resetScanUi() {
  clearSaveError();
  scan.corners = null; scan.found = null; scan.hasResult = false; scan.times = {}; scan.svg = null; scan.proc = null;
  resetAdjust(false);
  cancelAnimationFrame(scan.raf); scan.raf = 0;
  el.overlay.hidden = true; el.cornerHint.hidden = true;
  el.detectNote.hidden = true; el.detectNote.textContent = '';
  el.scanError.hidden = true; el.scanError.textContent = '';
  delete el.status.dataset.busy;
  clearOcr();
  setView('original');
  updateScanButtons();
}

function setView(v) {
  scan.view = v;
  const orig = v === 'original';
  el.canvas.hidden = !orig; el.result.hidden = orig;
  el.overlay.hidden = !(orig && scan.corners);
  el.cornerHint.hidden = el.overlay.hidden;
  el.btnOrig.setAttribute('aria-pressed', String(orig));
  el.btnScanned.setAttribute('aria-pressed', String(!orig));
  el.layer.hidden = orig || !scan.ocrWords;
  if (!el.layer.hidden) layoutTextLayer();
}

async function beginScan(pw, ph) {
  const session = ++scan.session;
  state.restoring = false;
  resetScanUi();
  scan.pw = pw; scan.ph = ph;
  // Working copy for flattening, capped so a 12-megapixel phone photo cannot exhaust memory.
  const bmp = state.bitmap;
  const k = Math.min(1, WORK_MAX / Math.max(bmp.width, bmp.height));
  const ww = Math.max(1, Math.round(bmp.width * k)), wh = Math.max(1, Math.round(bmp.height * k));
  scan.work = document.createElement('canvas');
  scan.work.width = ww; scan.work.height = wh;
  const wctx = scan.work.getContext('2d', { willReadFrequently: true });
  wctx.imageSmoothingQuality = 'high';
  wctx.drawImage(bmp, 0, 0, ww, wh);
  // Read the work pixels ONCE per photo (canvas readback is slow); each process call sends a plain copy.
  scan.workPixels = wctx.getImageData(0, 0, ww, wh);
  scan.ratio = ww / pw;
  el.quad.setAttribute('viewBox', `0 0 ${pw} ${ph}`);

  const imageData = el.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, pw, ph); // a copy; it is transferred
  const r = await call('detect', { imageData }, session, 'Finding the board…');
  if (!r) return;
  showReply(r);
  scan.found = r.corners.map(([x, y]) => [x, y]);
  scan.corners = r.corners.map(([x, y]) => [x, y]);
  if (r.method === 'fallback') {
    el.detectNote.textContent = "Couldn't find the board's edges. Drag the four corners onto the board's corners.";
  } else {
    el.detectNote.textContent = `Found the board from its ${r.method === 'hough' ? 'straight edges' : 'outline'}. Adjust the corners if they are off.`;
  }
  el.detectNote.hidden = false;
  if (scan.restore) applyRestoreSettings(scan.restore);
  placeHandles();
  setView('original');
  setStatus(scan.restore ? 'Opened from History.' : 'Board found. Drag a corner to adjust.');
  updateScanButtons();
  queueProcess(true);
}

/* corners -> overlay */
function placeHandles() {
  if (!scan.corners) return;
  scan.corners.forEach(([x, y], i) => {
    el.handles[i].style.left = `${(x / scan.pw) * 100}%`;
    el.handles[i].style.top = `${(y / scan.ph) * 100}%`;
  });
  el.poly.setAttribute('points', scan.corners.map(([x, y]) => `${x},${y}`).join(' '));
}

function moveCorner(i, x, y) {
  scan.corners[i] = [Math.min(scan.pw - 1, Math.max(0, x)), Math.min(scan.ph - 1, Math.max(0, y))];
  placeHandles();
  queueProcess(false);
}

/* one 'process' per animation frame; the client keeps only the newest while one is in flight */
function queueProcess(announce) {
  if (scan.raf) return;
  scan.raf = requestAnimationFrame(() => { scan.raf = 0; runProcess(); });
}

async function runProcess() {
  const session = scan.session;
  if (!scan.corners || !scan.work) return;
  const src = scan.workPixels;
  // The buffer is transferred to the worker, so send a copy and keep the original for the next drag.
  const imageData = new ImageData(new Uint8ClampedArray(src.data), src.width, src.height);
  const corners = scan.corners.map(([x, y]) => [x * scan.ratio, y * scan.ratio]);
  const params = { ...scan.params };
  const p = call('process', { imageData, corners, mode: scan.mode, params }, session, scan.stage);
  scan.proc = p;
  const r = await p;
  if (!r) return;
  scan.stage = 'Flattening…'; scan.svg = null; scan.version++;
  showReply(r);
  const out = r.imageData;
  el.result.width = out.width; el.result.height = out.height;
  el.result.getContext('2d', { willReadFrequently: true }).putImageData(out, 0, 0);
  el.result.setAttribute('aria-label', `Scanned board: flattened and cleaned up, ${out.width} by ${out.height} pixels`);
  scan.hasResult = true;
  if (scan.ocrWords) { // the scan changed: the word boxes no longer match; the text stays editable
    scan.ocrWords = null; scan.ocrResult = null; el.layer.replaceChildren(); el.layer.hidden = true;
    el.ocrMeta.textContent = 'The scan changed after reading. Press Read text again to match the text to the picture.';
  }
  if (scan.restore) finishRestore();
  updateScanButtons();
  if (scan.inflight === 0 && !scan.restoredNow) setStatus(scan.view === 'original'
    ? 'Cleaned up. Press Scanned to compare with the original.' : 'Cleaned up. Compare with the original.');
}

/* ---------- M4: Adjust sliders (live; the client keeps only the newest request) ---------- */
function readParams() {
  scan.params = { whiten: +el.slWhiten.value, ink: +el.slInk.value, saturation: +el.slSat.value };
  $('out-whiten').textContent = String(scan.params.whiten);
  $('out-ink').textContent = String(scan.params.ink);
  $('out-sat').textContent = `${scan.params.saturation} %`;
  for (const [sl, o] of [[el.slWhiten, 'out-whiten'], [el.slInk, 'out-ink'], [el.slSat, 'out-sat']]) sl.setAttribute('aria-valuetext', $(o).textContent);
}
function resetAdjust(run) {
  el.slWhiten.value = 50; el.slInk.value = 50; el.slSat.value = 100;
  readParams();
  if (run) { scan.stage = 'Adjusting…'; queueProcess(true); }
}
for (const sl of [el.slWhiten, el.slInk, el.slSat]) {
  sl.addEventListener('input', () => { readParams(); scan.stage = 'Adjusting…'; queueProcess(false); });
}
el.btnResetAdjust.addEventListener('click', () => resetAdjust(true));

/* pointer + keyboard on the handles */
el.handles.forEach((h, i) => {
  let grab = null;
  h.addEventListener('pointerdown', (e) => {
    if (!scan.corners) return;
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    const rect = el.overlay.getBoundingClientRect();
    const [cx, cy] = scan.corners[i];
    grab = { dx: cx - ((e.clientX - rect.left) / rect.width) * scan.pw, dy: cy - ((e.clientY - rect.top) / rect.height) * scan.ph };
    h.focus({ preventScroll: true });
  });
  h.addEventListener('pointermove', (e) => {
    if (!grab) return;
    const rect = el.overlay.getBoundingClientRect();
    moveCorner(i, ((e.clientX - rect.left) / rect.width) * scan.pw + grab.dx, ((e.clientY - rect.top) / rect.height) * scan.ph + grab.dy);
  });
  const end = () => { grab = null; };
  h.addEventListener('pointerup', end);
  h.addEventListener('pointercancel', end);
  h.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 10 : 1;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (d) { e.preventDefault(); moveCorner(i, scan.corners[i][0] + d[0], scan.corners[i][1] + d[1]); }
    else if (e.key === 'Enter') { e.preventDefault(); queueProcess(true); }
  });
});

el.btnOrig.addEventListener('click', () => setView('original'));
el.btnScanned.addEventListener('click', () => { if (scan.hasResult) setView('scanned'); });
function setMode(mode) {
  scan.mode = mode;
  el.rowSat.hidden = mode === 'bw'; // Colour only applies to colour scans
  el.btnColor.setAttribute('aria-pressed', String(mode === 'color'));
  el.btnBw.setAttribute('aria-pressed', String(mode === 'bw'));
  queueProcess(true);
}
el.btnColor.addEventListener('click', () => setMode('color'));
el.btnBw.addEventListener('click', () => setMode('bw'));
el.btnReset.addEventListener('click', () => {
  if (!scan.found) return;
  scan.corners = scan.found.map(([x, y]) => [x, y]);
  placeHandles();
  queueProcess(true);
});

/* PNG / JPG / TXT / MD download (one file-name pattern, from js/export/text.js) */
let toastTimer = 0;
function announceSaved(text) {
  setStatus(text);
  el.toast.textContent = text; el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.toast.hidden = true; }, 7000); // at least 6 s; the status line keeps the text
}
async function download(type, ext) {
  if (!scan.hasResult || scan.inflight) return;
  const blob = await new Promise((res) => el.result.toBlob(res, type, 0.92));
  if (!blob || blob.type !== type) {
    el.scanError.textContent = `This browser couldn't make a ${ext.toUpperCase()} file. Try the other format.`;
    el.scanError.hidden = false;
    return;
  }
  el.scanError.hidden = true;
  saveBlob(blob, fileName(ext));
}
function saveBlob(blob, name, note = '') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  announceSaved(`Saved ${name}${note}`);
}
function fail(text) { el.scanError.textContent = text; el.scanError.hidden = false; }
function canvasBlob(type) {
  return new Promise((res) => el.result.toBlob(res, type, 0.92)).then((b) => {
    if (!b || b.type !== type) throw new Error(`no ${type}`);
    return b;
  });
}
async function exportDoc(kind) {
  if (!scan.hasResult) return;
  if (scan.inflight || scan.ocrBusy) { setStatus(scan.ocrBusy ? 'Still reading the text. Try again in a moment.' : 'Still adjusting. Try again in a moment.'); return; }
  const { width, height } = el.result;
  el.scanError.hidden = true;
  setBusyStatus(kind === 'svg' ? 'Tracing the ink…' : `Making the ${kind === 'docx' ? 'Word file' : 'PDF'}…`);
  try {
    let blob, name, note = '';
    if (kind === 'docx') {
      blob = await toDocx({ text: el.ocrText.value, image: await canvasBlob('image/jpeg'), imageWidth: width, imageHeight: height, title: 'Board notes', date: new Date() });
      if (!blob.type.includes('wordprocessingml')) throw new Error('docx type ' + blob.type);
      name = fileName('docx');
      if (!el.ocrText.value.trim()) note = ' (no text yet: press Read text to include it)';
    } else if (kind === 'pdf') {
      const searchable = !!scan.ocrResult;
      blob = await toPdf({ image: await canvasBlob('image/jpeg'), imageWidth: width, imageHeight: height, ocr: searchable ? scan.ocrResult : null, title: 'Board notes' });
      if (blob.type !== 'application/pdf') throw new Error('pdf type ' + blob.type);
      name = fileName('pdf');
      if (!searchable) note = '. PDF saved without searchable text: press Read text first';
    } else {
      if (scan.proc) await scan.proc; // never send a vectorize that would replace a pending process
      if (scan.inflight) { setStatus('Still adjusting. Try again in a moment.'); return; }
      if (!scan.svg || scan.svg.version !== scan.version) {
        const session = scan.session, version = scan.version;
        const imageData = el.result.getContext('2d').getImageData(0, 0, width, height);
        const r = await call('vectorize', { imageData, opts: {} }, session, 'Tracing the ink…');
        if (!r) return;
        showReply(r);
        scan.svg = { version, svg: r.svg, paths: r.paths };
      }
      blob = new Blob([scan.svg.svg], { type: 'image/svg+xml' });
      name = fileName('svg');
      note = ` (${scan.svg.paths} shapes)`;
    }
    saveBlob(blob, name, note);
  } catch (err) {
    console.info('[BoardSnap] export problem:', err && err.message);
    fail(`Couldn't make the ${kind.toUpperCase()} file. Try PNG instead.`);
    setStatus('');
  } finally {
    if (!scan.inflight) delete el.status.dataset.busy;
    updateScanButtons();
  }
}
el.btnDocx.addEventListener('click', () => exportDoc('docx'));
el.btnPdf.addEventListener('click', () => exportDoc('pdf'));
el.btnSvg.addEventListener('click', () => exportDoc('svg'));
el.btnPng.addEventListener('click', () => download('image/png', 'png'));
el.btnJpg.addEventListener('click', () => download('image/jpeg', 'jpg'));

/* ---------- M3: read text (Tesseract.js, off the main thread), text layer, editable text ---------- */
const OCR_FIRST_NOTE = 'Downloading the text reader (about 7 MB, first time only)';
let ocrLoaded = false;
let ocrPhase = '';
const ocr = createOcr({
  onProgress({ status, progress }) {
    const pct = Math.round((progress || 0) * 100);
    const reading = /recogni/i.test(status || '');
    if (reading) ocrLoaded = true;
    const text = reading ? `Reading text… ${pct} %`
      : ocrLoaded ? 'Starting the text reader…' : `${OCR_FIRST_NOTE}… ${pct} %`;
    // announce the stage once, then at 25/50/75 % at most; the visible line still updates on every tick
    const phase = reading ? `r${Math.min(3, Math.floor(pct / 25))}` : 'd';
    el.status.setAttribute('aria-live', phase !== ocrPhase ? 'polite' : 'off');
    ocrPhase = phase;
    el.status.textContent = text;
  },
});

function clearOcr() {
  scan.ocrWords = null; scan.ocrResult = null; scan.ocrSize = null;
  el.layer.replaceChildren(); el.layer.hidden = true;
  el.ocrBox.hidden = true; el.ocrText.value = ''; el.ocrDoubt.hidden = true; el.ocrMeta.textContent = '';
}

function layoutTextLayer() {
  if (!scan.ocrWords || el.layer.hidden) return;
  const s = el.result.clientWidth / scan.ocrSize.width;
  if (!s) return;
  const spans = Array.from(el.layer.children);
  spans.forEach((sp, i) => { // writes first (size + position), then reads, then writes the stretch
    const b = scan.ocrWords[i].bbox;
    sp.style.left = `${b.x0 * s}px`; sp.style.top = `${b.y0 * s}px`;
    sp.style.fontSize = `${Math.max(4, (b.y1 - b.y0) * s * 0.9)}px`;
    sp.style.transform = 'none';
  });
  const natural = spans.map((sp) => sp.getBoundingClientRect().width);
  spans.forEach((sp, i) => {
    const b = scan.ocrWords[i].bbox;
    const w = (b.x1 - b.x0) * s;
    sp.style.transform = natural[i] > 0 ? `scaleX(${w / natural[i]})` : 'none';
    sp.style.height = `${(b.y1 - b.y0) * s}px`;
  });
}
new ResizeObserver(layoutTextLayer).observe(el.result);

function buildTextLayer(words) {
  const frag = document.createDocumentFragment();
  for (const w of words) {
    const sp = document.createElement('span');
    sp.textContent = w.text;
    if (w.confidence < 60) { sp.className = 'low'; sp.title = 'Low confidence: check this word'; }
    frag.appendChild(sp);
    frag.appendChild(document.createTextNode(' '));
  }
  el.layer.replaceChildren(frag);
}

el.btnOcr.addEventListener('click', async () => {
  if (!scan.hasResult || scan.inflight || scan.ocrBusy) return;
  const session = scan.session, version = scan.version;
  scan.ocrBusy = true; ocrPhase = '';
  el.scanError.hidden = true;
  setBusyStatus(ocrLoaded ? 'Reading text… 0 %' : `${OCR_FIRST_NOTE}…`);
  updateScanButtons();
  let r;
  try {
    r = await ocr.recognize(el.result); // the SCANNED canvas, not the photo
  } catch (err) {
    console.info('[BoardSnap] OCR problem:', err && err.message);
    if (session === scan.session) {
      el.scanError.textContent = "Couldn't read the text. Press Read text to try again.";
      el.scanError.hidden = false;
      setStatus('');
    }
    r = null;
  } finally {
    el.status.setAttribute('aria-live', 'polite');
    scan.ocrBusy = false;
    delete el.status.dataset.busy;
    updateScanButtons();
  }
  if (!r || session !== scan.session) return;
  if (version !== scan.version) { // the scan changed while reading: these words match the old picture
    el.ocrMeta.textContent = 'The scan changed while reading. Press Read text again to match the text to the picture.';
    setStatus('');
    return;
  }
  scan.ocrWords = r.words; scan.ocrResult = r; scan.ocrSize = { width: r.width || el.result.width, height: r.height || el.result.height };
  scan.times.ocr = r.ms;
  el.timings.textContent = ['detect', 'warp', 'clean', 'roundTrip'].filter((k) => k in scan.times)
    .map((k) => `${{ detect: 'detect', warp: 'warp', clean: 'clean', roundTrip: 'round trip' }[k]} ${ms(scan.times[k])}`)
    .concat(`OCR ${ms(r.ms)}`).join(' · ');
  buildTextLayer(r.words);
  el.ocrText.value = r.text.trim();
  const low = r.words.filter((w) => w.confidence < 60 && /\w/.test(w.text));
  el.ocrMeta.textContent = `${r.words.length} words · mean confidence ${Math.round(r.meanConfidence)} % · OCR ${ms(r.ms)}`;
  if (low.length) {
    const label = document.createElement('span');
    label.textContent = 'Worth a second look: ';
    const list = low.slice(0, 12).map((w) => { const s = document.createElement('span'); s.className = 'low'; s.textContent = w.text; return s; });
    el.ocrDoubt.replaceChildren(label, ...list.flatMap((n, i) => (i ? [document.createTextNode(', '), n] : [n])));
    el.ocrDoubt.hidden = false;
  } else el.ocrDoubt.hidden = true;
  el.ocrBox.hidden = false;
  setView('scanned');
  setStatus(`Read ${r.words.length} words. Check the text, then download it.`);
  el.ocrText.focus({ preventScroll: false });
});

function saveText(kind) {
  const text = el.ocrText.value;
  if (kind === 'txt') return saveBlob(toTxt(text), fileName('txt'));
  saveBlob(toMarkdown(text, { title: 'Board notes', date: new Date(), source: 'BoardSnap' }), fileName('md'));
}
el.btnTxt.addEventListener('click', () => saveText('txt'));
el.btnMd.addEventListener('click', () => saveText('md'));

/* ---------- M5: History (IndexedDB), Reset app data, offline, update prompt ----------
   Every use of BoardDB / BoardSW is guarded: a missing file or a failed open never touches the engine-ready path. */
const DB = () => globalThis.BoardDB || null;
const SW = () => globalThis.BoardSW || null;
const hist = { state: 'closed', open: false, resetting: false, opening: false }; // state: closed | ok | blocked | failed | missing

const BLOCKED_TEXT = 'BoardSnap is open in another tab. Close other BoardSnap tabs, then try again.';
const QUOTA_TEXT = 'Not enough space to save this scan. Delete older scans to make room. Your current scan is still here.';

function fmtBytes(n) { return n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`; }
function fmtDate(t) { return new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); }

function updateSaveButton() {
  const idle = scan.inflight === 0 && !scan.ocrBusy;
  el.btnSave.disabled = !(hist.state === 'ok' && scan.hasResult && idle && !hist.saving);
  el.btnSave.title = hist.state === 'ok' ? '' : hist.state === 'blocked' ? BLOCKED_TEXT : 'History is not available right now.';
}
function clearSaveError() { el.saveError.hidden = true; el.saveErrorText.textContent = ''; el.saveErrorActions.replaceChildren(); }
function actionButton(label, run, cls = 'btn btn-secondary') {
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.textContent = label; b.addEventListener('click', run);
  return b;
}

async function openHistoryDb() {
  const db = DB();
  if (!db || typeof db.open !== 'function') { hist.state = 'missing'; el.btnHistory.title = 'History is not available in this build.'; return; }
  try {
    await db.open({
      onBlocked(msg) {
        if (hist.resetting) { const t = 'Close other BoardSnap tabs to finish clearing.'; setStatus(t); showHistoryError(t, []); return; }
        hist.state = 'blocked'; hist.msg = msg; el.btnHistory.disabled = false; updateSaveButton(); if (hist.open) renderHistory(); },
      onVersionChange(msg) { hist.state = 'blocked'; hist.msg = msg; updateSaveButton(); if (hist.open) renderHistory(); },
    });
    hist.state = 'ok';
    el.btnHistory.disabled = false;
    if (typeof db.persist === 'function') db.persist().catch(() => {});
  } catch (err) {
    console.info('[BoardSnap] history problem:', err && err.name);
    hist.state = err && err.name === 'BlockedError' ? 'blocked' : err && err.name === 'VersionError' ? 'version' : 'failed';
    hist.msg = err && err.message;
    el.btnHistory.disabled = false; // opens the panel so it can explain
  }
  updateSaveButton();
}
openHistoryDb();

/* confirm dialog (alert dialog: destructive button + Cancel, Cancel has focus) */
function confirmDialog(title, body, okLabel) {
  const dlg = $('dlg');
  $('dlg-title').textContent = title; $('dlg-body').textContent = body; $('dlg-ok').textContent = okLabel;
  return new Promise((resolve) => {
    const done = (v) => { dlg.removeEventListener('close', onClose); dlg.close(); resolve(v); };
    const onClose = () => resolve(false); // Esc
    $('dlg-ok').onclick = () => done(true);
    $('dlg-cancel').onclick = () => done(false);
    dlg.addEventListener('close', onClose, { once: true });
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    $('dlg-cancel').focus();
  });
}

/* panel */
function showHistoryError(text, actions) {
  $('history-error-text').textContent = text;
  $('history-error-actions').replaceChildren(...actions);
  $('history-error').hidden = false;
}
async function renderHistory() {
  const list = $('history-list');
  const empty = $('history-empty');
  $('history-error').hidden = true;
  const down = hist.state !== 'ok';
  $('btn-history-export').disabled = down; $('btn-reset-data').disabled = false;
  if (down) {
    list.replaceChildren(); empty.hidden = true;
    showHistoryError(hist.state === 'blocked' ? `${BLOCKED_TEXT}${hist.msg ? ' ' + hist.msg : ''}`
      : hist.state === 'version' && hist.msg ? hist.msg
      : "History couldn't open. Reload the page. If it keeps happening, you can reset app data.",
      [actionButton(hist.state === 'blocked' ? 'Try again' : 'Reload', hist.state === 'blocked' ? async () => { await openHistoryDb(); renderHistory(); } : () => location.reload())]);
    return;
  }
  let items;
  try { items = await DB().list(); } catch (err) {
    hist.state = 'failed'; return renderHistory();
  }
  list.replaceChildren(...items.map(historyItem));
  empty.hidden = items.length > 0;
  empty.querySelector('button').disabled = !state.ready;
  $('btn-history-export').disabled = items.length === 0;
  let line = '';
  try { const e = await DB().estimate(); if (e && e.quota) line = `Storage used: ${fmtBytes(e.usage)} of ${fmtBytes(e.quota)}`; } catch (_) { /* estimate is optional */ }
  $('history-storage').textContent = line;
}
function historyItem(rec) {
  const li = document.createElement('li');
  li.className = 'history-item';
  const img = document.createElement('img');
  img.alt = `Scan from ${fmtDate(rec.createdAt)}`; img.width = 96; img.height = 72; img.decoding = 'async';
  const give = (blob) => { const u = URL.createObjectURL(blob); img.addEventListener('load', () => URL.revokeObjectURL(u), { once: true }); img.src = u; };
  if (rec.thumb instanceof Blob) give(rec.thumb);
  else DB().get(rec.id).then((r) => { if (r && r.result) give(r.result); }).catch(() => {}); // no stored thumb: use the result image
  const info = document.createElement('div');
  info.className = 'history-info';
  const name = document.createElement('strong'); name.textContent = rec.name || 'Untitled scan';
  const date = document.createElement('span'); date.className = 'small muted'; date.textContent = fmtDate(rec.createdAt);
  info.append(name, date);
  const acts = document.createElement('div');
  acts.className = 'history-actions';
  const label = (v) => `${v} ${rec.name || 'Untitled scan'}, ${fmtDate(rec.createdAt)}`;
  const open = actionButton('Open', () => openSaved(rec.id)); open.setAttribute('aria-label', label('Open'));
  const ren = actionButton('Rename', () => renameSaved(rec, li)); ren.setAttribute('aria-label', label('Rename'));
  const del = actionButton('Delete', () => deleteSaved(rec, li)); del.setAttribute('aria-label', label('Delete'));
  acts.append(open, ren, del);
  li.append(img, info, acts);
  return li;
}
function showHistory(on) {
  if (on) {
    stopWebcam();
    hist.open = true; hist.back = state.view;
    showView('history');
    el.btnHistory.setAttribute('aria-expanded', 'true');
    renderHistory();
    $('history-heading').focus();
  } else {
    hist.open = false;
    showView(hist.back || 'input');
    el.btnHistory.setAttribute('aria-expanded', 'false');
    el.btnHistory.focus();
  }
}
el.btnHistory.addEventListener('click', () => showHistory(!hist.open));
$('btn-history-done').addEventListener('click', () => showHistory(false));
$('btn-history-sample').addEventListener('click', () => { hist.open = false; el.btnHistory.setAttribute('aria-expanded', 'false'); loadSample('a'); });

/* save */
async function saveScan() {
  if (el.btnSave.disabled) return;
  hist.saving = true; updateSaveButton(); clearSaveError();
  try {
    const k = state.bitmap.width / scan.pw;
    let original = state.origBlob;
    if (!original) { // webcam frame: encode it once
      const c = document.createElement('canvas'); c.width = state.bitmap.width; c.height = state.bitmap.height;
      c.getContext('2d').drawImage(state.bitmap, 0, 0);
      original = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.92));
    }
    const result = await canvasBlob('image/png'); // all Blobs are built before the database is touched
    const ocrR = scan.ocrResult;
    const rec = {
      name: 'Whiteboard scan', createdAt: Date.now(), original, result,
      width: el.result.width, height: el.result.height, mode: scan.mode, params: { ...scan.params },
      corners: scan.corners.map(([x, y]) => ({ x: x * k, y: y * k })),
      text: el.ocrText.value || '',
      ocr: ocrR ? { words: ocrR.words, width: scan.ocrSize.width, height: scan.ocrSize.height, meanConfidence: ocrR.meanConfidence } : null,
    };
    await DB().add(rec);
    announceSaved('Saved to History.');
  } catch (err) {
    console.info('[BoardSnap] save problem:', err && err.name);
    el.saveErrorText.textContent = err && err.name === 'QuotaExceededError' ? QUOTA_TEXT : "Couldn't save this scan. Your current scan is still here. Try again, or export it instead.";
    el.saveErrorActions.replaceChildren(actionButton('Open History', () => showHistory(true)), actionButton('Export instead', () => el.btnPng.focus()));
    el.saveError.hidden = false;
  } finally {
    hist.saving = false; updateSaveButton();
  }
}
el.btnSave.addEventListener('click', saveScan);

/* open a saved scan: photo, corners, mode and sliders come back, the engine re-runs; text returns, word boxes only if params match */
async function openSaved(id) {
  if (hist.opening) return;
  hist.opening = true;
  try {
  let rec;
  try { rec = await DB().get(id); } catch (_) { rec = null; }
  if (!rec || !rec.original) { showHistoryError("Couldn't open that scan. It may have been deleted.", []); return; }
  if (!state.ready) { const t = 'Opening a scan needs the image engine. Wait a moment, then try again.'; setStatus(t); showHistoryError(t, []); return; }
  hist.open = false; el.btnHistory.setAttribute('aria-expanded', 'false');
  scan.restore = rec; state.restoring = true; state.lastAction = null;
  await loadBlob(rec.original, 'photo');
  } finally { hist.opening = false; }
}
function applyRestoreSettings(rec) {
  const k = state.bitmap.width / scan.pw;
  if (Array.isArray(rec.corners) && rec.corners.length === 4) scan.corners = rec.corners.map((c) => [c.x / k, c.y / k]);
  const p = rec.params || {};
  el.slWhiten.value = p.whiten ?? 50; el.slInk.value = p.ink ?? 50; el.slSat.value = p.saturation ?? 100;
  readParams();
  scan.mode = rec.mode === 'bw' ? 'bw' : 'color';
  el.rowSat.hidden = scan.mode === 'bw';
  el.btnColor.setAttribute('aria-pressed', String(scan.mode === 'color'));
  el.btnBw.setAttribute('aria-pressed', String(scan.mode === 'bw'));
}
function finishRestore() {
  const rec = scan.restore;
  scan.restore = null; scan.restoredNow = true;
  const same = rec.mode === scan.mode && rec.params && ['whiten', 'ink', 'saturation'].every((n) => rec.params[n] === scan.params[n]);
  if (rec.text || rec.ocr) {
    el.ocrText.value = rec.text || '';
    el.ocrBox.hidden = false;
    if (rec.ocr && same && Array.isArray(rec.ocr.words)) {
      scan.ocrWords = rec.ocr.words;
      scan.ocrSize = { width: rec.ocr.width || el.result.width, height: rec.ocr.height || el.result.height };
      scan.ocrResult = { text: rec.text || '', words: rec.ocr.words, width: scan.ocrSize.width, height: scan.ocrSize.height, meanConfidence: rec.ocr.meanConfidence, ms: 0 };
      buildTextLayer(rec.ocr.words);
      el.ocrMeta.textContent = `${rec.ocr.words.length} words · saved text`;
    } else el.ocrMeta.textContent = 'Saved text. Press Read text again to match it to the picture.';
  }
  setView('scanned');
  setStatus(`Opened ${rec.name || 'scan'} from History.`);
  setTimeout(() => { scan.restoredNow = false; }, 0);
}

async function renameSaved(rec, li) {
  const form = document.createElement('form');
  form.className = 'history-rename';
  const input = document.createElement('input');
  input.type = 'text'; input.value = rec.name || ''; input.setAttribute('aria-label', 'Scan name'); input.maxLength = 80;
  form.append(input, actionButton('Save name', () => form.requestSubmit(), 'btn btn-primary'), actionButton('Cancel', () => renderHistory()));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) { input.focus(); return; }
    try {
      const full = await DB().get(rec.id);
      await DB().put({ ...full, name });
      setStatus('Renamed.');
    } catch (err) { setStatus("Couldn't rename that scan."); }
    renderHistory();
  });
  li.replaceChildren(form);
  input.focus(); input.select();
}
async function deleteSaved(rec) {
  if (!(await confirmDialog('Delete this scan?', "This can't be undone.", 'Delete'))) return;
  try { await DB().remove(rec.id); setStatus('Scan deleted.'); } catch (_) { setStatus("Couldn't delete that scan."); }
  await renderHistory();
  $('history-heading').focus();
}

$('btn-history-export').addEventListener('click', async () => {
  try {
    setStatus('Preparing the history file…');
    const blob = await DB().exportAll();
    saveBlob(blob, 'boardsnap-history.json');
  } catch (_) { setStatus("Couldn't export History."); }
});

$('btn-reset-data').addEventListener('click', async () => {
  const run = async () => {
    setStatus('Clearing app data…'); hist.resetting = true;
    try {
      try { await ocr.terminate(); } catch (_) { /* the reader may never have started */ }
      if (DB() && DB().resetAll) await DB().resetAll();
      if (SW() && SW().resetCaches) await SW().resetCaches();
      setStatus('App data cleared.');
      location.reload();
    } catch (err) {
      console.info('[BoardSnap] reset problem:', err && err.name);
      setStatus(''); hist.resetting = false;
      showHistoryError("Couldn't clear everything. Close other BoardSnap tabs and try again.", [actionButton('Try again', run)]);
    }
  };
  if (await confirmDialog('Reset app data?', "Delete all saved scans and offline files? This can't be undone. Export first if you need them.", 'Reset')) run();
});

/* offline badge + update prompt */
function syncOnline(announce) {
  const off = navigator.onLine === false;
  el.offlineBadge.hidden = !off;
  if (announce) setStatus(off ? "You're offline. Everything still works on this device." : 'Back online.');
}
window.addEventListener('offline', () => syncOnline(true));
window.addEventListener('online', () => syncOnline(true));
syncOnline(false);

try {
  if (SW() && typeof SW().register === 'function') {
    Promise.resolve(SW().register((worker) => {
      el.updateBar.hidden = false;
      setStatus('A new version is ready. Reload to use it.');
      el.btnUpdate.onclick = () => { if (typeof worker === 'function') worker(); else location.reload(); }; // applyFn reloads once by itself
    })).catch(() => {});
  }
} catch (_) { /* offline support is optional for the page itself */ }

/* QA hook: read-only debug state (no OpenCV objects). */
window.__boardsnap = {
  get ready() { return engine.ready; },
  ping: () => engine.ping().then((r) => { el.mats.textContent = `Mats alive: ${r.matsAlive}`; return r; }),
};
