// BoardSnap UI wiring (M1). Owner: Sable. Plain ES module, no build step.
// Rules: OpenCV lives only in the worker (js/cv-worker.js, via js/cv-client.js); inputs stay disabled until it is ready;
// no inline styles or handlers (CSP); no image ever leaves the device.
import { createCvClient } from './cv-client.js';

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
  dropHint: document.querySelector('.drop-hint'), status: $('status'), timings: $('timings'), fps: $('fps'), mats: $('mats-alive'),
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

const state = { ready: false, failures: 0, bitmap: null, stream: null, loadToken: 0, lastAction: null, starting: false };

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
  onReady({ loadMs, version, matsAlive }) {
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
  showImage(bitmap, source, alt);
}

function showImage(bitmap, source, alt, statusText) {
  if (state.bitmap) state.bitmap.close();
  state.bitmap = bitmap; // full-size bitmap is kept for later milestones (warp, OCR, export)
  const { width, height } = bitmap;
  const scale = Math.min(1, PREVIEW_MAX / Math.max(width, height));
  const pw = Math.max(1, Math.round(width * scale));
  const ph = Math.max(1, Math.round(height * scale));
  el.canvas.width = pw;
  el.canvas.height = ph;
  const ctx = el.canvas.getContext('2d');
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
}

async function loadSample(which) {
  const sample = SAMPLES[which];
  state.lastAction = () => loadSample(which);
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
  state.loadToken++;
  if (state.bitmap) { state.bitmap.close(); state.bitmap = null; }
  el.canvas.width = 1; el.canvas.height = 1; // release the preview pixels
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
  stopWebcam(); // tracks end right after the frame is taken
  if (token !== state.loadToken) { bitmap.close(); return; }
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

/* QA hook: read-only debug state (no OpenCV objects). */
window.__boardsnap = {
  get ready() { return engine.ready; },
  ping: () => engine.ping().then((r) => { el.mats.textContent = `Mats alive: ${r.matsAlive}`; return r; }),
};
