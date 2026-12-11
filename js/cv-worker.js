/* BoardSnap OpenCV worker.
 * All OpenCV.js (WebAssembly) work happens here, never on the page's main thread.
 * Rules (see CLAUDE.md):
 *  - Never `await cv` or resolve a Promise with it: the Emscripten Module has a
 *    `then` method (thenable trap). We use onRuntimeInitialized instead.
 *  - Every cv.Mat / MatVector is created through scope.track() and freed in a
 *    `finally`; every reply carries matsAlive, which must be 0.
 *  - Pixels arrive as ImageData with the buffer transferred; results go back the same way.
 */
/* global cv, BoardCV */
'use strict';

importScripts('cv/common.js', 'cv/detect-board.js', 'cv/warp.js', 'cv/cleanup.js',
  'cv/editor.js', 'cv/vectorize.js');

let ready = false;
const sources = {}; // key -> ImageData (plain JS memory, not wasm memory)

function now() { return performance.now(); }

function onReady() {
  if (ready) return;
  ready = true;
  self.postMessage({ type: 'ready', build: (cv.getBuildInformation ? 'opencv.js 4.10.0' : 'opencv.js') });
}

const t0 = now();
importScripts('vendor/opencv.js');
// cv is the Emscripten Module object. Wait for the runtime with a callback.
if (self.cv && self.cv.Mat) onReady();
else self.cv.onRuntimeInitialized = () => { BoardCV.loadMs = Math.round(now() - t0); onReady(); };

function reply(id, payload, transfer) {
  payload.id = id;
  payload.matsAlive = BoardCV.matsAlive();
  self.postMessage(payload, transfer || []);
}

function imageDataFromMat(mat) {
  // mat must be CV_8UC4
  const copy = new Uint8ClampedArray(mat.data); // copy out of wasm memory
  return new ImageData(copy, mat.cols, mat.rows);
}

self.onmessage = (ev) => {
  const msg = ev.data;
  const { id, type } = msg;
  if (!ready) { reply(id, { type: 'error', error: 'OpenCV is still loading' }); return; }
  const S = BoardCV.scope();
  let payload, transfer = [];
  try {
    if (type === 'setSource') {
      sources[msg.key] = msg.image;
      payload = { type: 'ok' };
    } else if (type === 'detect') {
      const img = sources[msg.key || 'preview'];
      const t = now();
      const src = S.track(cv.matFromImageData(img));
      const res = BoardCV.detectBoard(cv, S, src);
      payload = { type: 'detected', ...res, ms: Math.round(now() - t) };
    } else if (type === 'process') {
      const out = process(S, msg); // pixel results are already copied out of wasm memory
      transfer = [out.output.data.buffer];
      if (out.flattened) transfer.push(out.flattened.data.buffer);
      if (out.ocr) transfer.push(out.ocr.data.buffer);
      payload = { type: 'processed', ...out };
    } else {
      payload = { type: 'error', error: 'unknown request ' + type };
    }
  } catch (err) {
    payload = { type: 'error', error: String(err && err.message || err) };
    transfer = [];
  } finally {
    S.release(); // free every Mat of this request BEFORE reporting matsAlive
  }
  reply(id, payload, transfer);
};

/** Warp -> clean-up -> editor (-> vectorize). Corners are normalized 0..1. */
function process(S, msg) {
  const img = sources[msg.key];
  if (!img) throw new Error('no source image for ' + msg.key);
  const timings = {};
  const settings = msg.settings || {};
  let t = now();
  const src = S.track(cv.matFromImageData(img));
  const corners = msg.corners.map(([x, y]) => [x * img.width, y * img.height]);
  const flat = BoardCV.warp(cv, S, src, corners, msg.maxSide || 3000);
  timings.warp = now() - t;

  t = now();
  const cleaned = BoardCV.cleanup(cv, S, flat, settings);
  timings.cleanup = now() - t;

  t = now();
  const edited = BoardCV.applyEditor(cv, S, cleaned.out, settings);
  timings.editor = now() - t;

  const result = { timings, inkStats: cleaned.inkStats, levels: cleaned.levels,
    width: edited.cols, height: edited.rows };
  result.output = imageDataFromMat(edited);
  if (msg.want && msg.want.flattened) {
    const flatRot = BoardCV.rotateOnly(cv, S, flat, settings.rotate || 0);
    result.flattened = imageDataFromMat(flatRot);
  }
  if (msg.want && msg.want.ocr) {
    // OCR input: levelled grayscale with white background (no colour, no editor blur).
    const ocrRot = BoardCV.rotateOnly(cv, S, cleaned.ocrRGBA, settings.rotate || 0);
    result.ocr = imageDataFromMat(ocrRot);
  }
  if (msg.want && msg.want.svg) {
    t = now();
    result.svg = BoardCV.vectorize(cv, S, cleaned, settings);
    timings.vectorize = now() - t;
  }
  for (const k in timings) timings[k] = Math.round(timings[k]);
  return result;
}
