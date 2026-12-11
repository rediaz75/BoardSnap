// BoardSnap OpenCV worker (classic worker; owner: wasm-expert).
// OpenCV.js 4.13.0 is loaded ONLY here, never on the page (scope §7 rule 1).
//
// Readiness is signalled by CALLBACK (Module.onRuntimeInitialized). The opencv.js Module defines a
// `then` method (a thenable, not a Promise): awaiting it, resolving a Promise with it, or returning it
// from a .then() callback freezes this thread for good (measured: knowledge/wasm-expert/examples/
// thenable-trap.mjs). So nothing in this file ever hands the Module to Promise machinery.
//
// Protocol (page <-> worker):
//   worker -> page  {type:'ready', loadMs, version, matsAlive:0, features:{vectorize:boolean}}
//                   {type:'error', stage:'load'|'init'|'job', message, id?}
//                   {type:'pong', id, matsAlive}
//   page -> worker  {type:'ping', id}
//   page -> worker  {type:'detect',  id, imageData}                   (imageData.data.buffer transferred)
//                   {type:'process', id, imageData, corners, mode, params?}  mode 'color'|'bw';
//                        params {whiten 0..100, ink 0..100, saturation 0..200}, each optional (pipeline default)
//                   {type:'vectorize', id, imageData, opts?}           opts {minArea, epsilon}, each optional
//   worker -> page  {type:'result', id, op:'detect', corners, method, confidence, timings:{detect}, matsAlive}
//                   {type:'result', id, op:'process', imageData, timings:{warp, clean}, matsAlive}  (buffer transferred)
//                   {type:'result', id, op:'vectorize', svg, width, height, paths, colors, timings:{vectorize}, matsAlive}
//                   {type:'error', stage:'job', id, op, message, matsAlive}
// The vision code itself lives in js/cv/pipeline.js (owner: opencv-expert), loaded with importScripts AFTER
// OpenCV is ready; it defines self.BoardCV = { detect, warp, clean, vectorize? }, each called as (cv, scope, ...).
// detect/warp/clean are required at start-up; vectorize is optional: if missing, only 'vectorize' jobs fail.
// Every job ALWAYS gets exactly one reply (result or error), and every reply carries matsAlive.
'use strict';

const OPENCV_VERSION = '4.13.0';
// Resolve against THIS file's URL so the worker works wherever the page lives (/, /how-it-works.html, ...).
const OPENCV_URL = new URL('vendor/opencv-4.13.0/opencv.js', self.location.href).href;
// The pipeline (classic script, defines self.BoardCV) sits in js/cv/, next to this file's folder.
const PIPELINE_URL = new URL('cv/pipeline.js', self.location.href).href;
// Functions the M2-M4 pipeline needs; checked once at start-up so a wrong build fails loudly, not mid-scan.
const REQUIRED = ['matFromImageData', 'matFromArray', 'cvtColor', 'GaussianBlur', 'Canny', 'findContours',
  'approxPolyDP', 'arcLength', 'contourArea', 'getPerspectiveTransform', 'warpPerspective',
  'adaptiveThreshold', 'HoughLinesP', 'resize'];

let ready = false;
let failed = false;
const t0 = performance.now();

// ---- Mat bookkeeping (used from M2 on) -------------------------------------------------------------
// Every cv.Mat / cv.MatVector / contours.get(i) / matFromArray / getPerspectiveTransform result must go
// through scope.track(); scope.release() runs in a `finally`. matsAlive is sent with EVERY reply and must
// be 0 after each job (a non-zero value is a leak in Emscripten's heap: the tab slows and finally crashes).
// Rules for M2 code that reads pixels:
//   - allocate all Mats FIRST, then take mat.data views (heap growth detaches older views -> zeros);
//   - never keep a view across calls; write pixels through Uint8ClampedArray (clamps instead of wrapping);
//   - copy results out (new Uint8ClampedArray(mat.data)) BEFORE release(), then transfer the copy's buffer.
let matsAlive = 0;
function scope() {
  const list = [];
  return {
    track(m) { list.push(m); matsAlive++; return m; },
    release() {
      while (list.length) {
        const m = list.pop();
        try { if (!m.isDeleted()) m.delete(); } catch (_) { /* already freed by OpenCV; still count it */ }
        matsAlive--;
      }
    },
  };
}
function fail(stage, message, id) {
  if (stage !== 'job') {
    if (failed) return; // report only the first start-up failure (onAbort often follows a rejection)
    failed = true;
  }
  postMessage(id === undefined ? { type: 'error', stage, message } : { type: 'error', stage, id, message });
}

function onReady() {
  if (onReady.done || failed) return;
  onReady.done = true;
  const cv = self.cv;
  const missing = REQUIRED.filter((f) => !cv || typeof cv[f] !== 'function');
  if (!cv || typeof cv.Mat !== 'function' || missing.length) {
    fail('init', 'opencv.js loaded but is missing: ' + (missing.join(', ') || 'cv.Mat'));
    return;
  }
  let version = OPENCV_VERSION;
  try {
    const m = /OpenCV\s+(\d+\.\d+\.\d+)/.exec(cv.getBuildInformation());
    if (m) version = m[1];
  } catch (_) { /* getBuildInformation is optional; keep the pinned version */ }
  // The pipeline is loaded only now: it may reference cv.* constants at top level, and a missing or
  // broken pipeline must fail start-up loudly (controls stay disabled) instead of failing every scan.
  try {
    importScripts(PIPELINE_URL);
  } catch (e) {
    const stage = e && e.name === 'NetworkError' ? 'load' : 'init';
    fail(stage, (stage === 'load' ? 'Could not load the scan pipeline (' : 'The scan pipeline failed to run (') +
      PIPELINE_URL + '): ' + (e && e.name ? e.name + ': ' : '') + (e && e.message ? e.message : String(e)));
    return;
  }
  const B = self.BoardCV;
  const missingFns = ['detect', 'warp', 'clean'].filter((f) => !B || typeof B[f] !== 'function');
  if (missingFns.length) {
    fail('init', 'Scan pipeline loaded but self.BoardCV is missing: ' + missingFns.join(', ') + ' (' + PIPELINE_URL + ')');
    return;
  }
  ready = true;
  postMessage({ type: 'ready', loadMs: Math.round((performance.now() - t0) * 10) / 10, version, matsAlive,
    features: { vectorize: typeof B.vectorize === 'function' } });
}

// Errors during Wasm compile / Embind start-up happen asynchronously (inside Emscripten's own promise
// chain), so they do NOT reach the page's worker.onerror. Catch them here and report them as 'init'.
self.addEventListener('unhandledrejection', (e) => {
  if (ready) return;
  e.preventDefault();
  const r = e.reason;
  fail('init', 'OpenCV start-up failed: ' + (r && r.message ? r.message : String(r)));
});

// Must exist BEFORE importScripts: opencv.js reads the global Module and calls these hooks.
self.Module = {
  onRuntimeInitialized: onReady,
  onAbort: (what) => fail('init', 'OpenCV aborted: ' + String(what)),
};

try {
  importScripts(OPENCV_URL); // synchronous; throws NetworkError if the file is missing (404, offline)
  // Some builds finish synchronously; this one compiles Wasm asynchronously and calls onReady later.
  if (self.cv && self.cv.Mat) onReady();
} catch (e) {
  // NetworkError = the file never arrived (404, offline). Anything else = it arrived but failed to run,
  // e.g. an EvalError from a CSP without 'unsafe-eval' (Embind builds functions with `new Function`).
  const stage = e && e.name === 'NetworkError' ? 'load' : 'init';
  fail(stage, (stage === 'load' ? 'Could not load OpenCV (' : 'OpenCV failed to start (') + OPENCV_URL + '): ' +
    (e && e.name ? e.name + ': ' : '') + (e && e.message ? e.message : String(e)));
}

// ---- jobs ------------------------------------------------------------------------------------------
const ms = (t) => Math.round((performance.now() - t) * 10) / 10; // ms, 1 decimal

function checkImage(img, what) {
  if (!img || typeof img.width !== 'number' || typeof img.height !== 'number' || !img.data ||
      img.data.length !== img.width * img.height * 4 || img.width < 1 || img.height < 1) {
    throw new Error(what + ' is not a valid RGBA ImageData' +
      (img && img.data && img.data.length === 0 ? ' (its buffer is empty: was it already transferred?)' : ''));
  }
  return img;
}

// The reply buffer must be a standalone copy. If a pipeline function ever returned a view straight into
// mat.data, its .buffer would be the whole Wasm heap: transferring that would detach OpenCV's memory and
// kill the runtime, and after release() the bytes are garbage anyway. So copy anything that is not an
// exact, owned buffer.
function ownedImage(img) {
  const d = img.data;
  const owned = d instanceof Uint8ClampedArray && d.byteOffset === 0 && d.buffer.byteLength === d.byteLength;
  return owned && img instanceof ImageData ? img
    : new ImageData(owned ? d : new Uint8ClampedArray(d), img.width, img.height);
}

function checkCorners(c) {
  if (!Array.isArray(c) || c.length !== 4 || !c.every((p) => Array.isArray(p) && p.length === 2 &&
      Number.isFinite(p[0]) && Number.isFinite(p[1]))) {
    throw new Error('corners must be 4 [x, y] number pairs (TL, TR, BR, BL)');
  }
  return c.map((p) => [Number(p[0]), Number(p[1])]);
}

// Copy only known, finite numeric knobs (clamped) out of a page object; anything else is left to the
// pipeline's defaults. Plain numbers only: nothing from the page is passed through by reference.
function numericOpts(src, ranges) {
  const out = {};
  if (!src || typeof src !== 'object') return out;
  for (const k of Object.keys(ranges)) {
    const v = Number(src[k]);
    if (src[k] !== undefined && src[k] !== null && Number.isFinite(v)) out[k] = Math.min(ranges[k][1], Math.max(ranges[k][0], v));
  }
  return out;
}
const CLEAN_PARAMS = { whiten: [0, 100], ink: [0, 100], saturation: [0, 200] };
const VECTOR_OPTS = { minArea: [0, 1e9], epsilon: [0, 1e3] };

function runDetect(msg) {
  const cv = self.cv;
  const img = checkImage(msg.imageData, 'imageData');
  const timings = {};
  const s = scope();
  let r;
  try {
    const t = performance.now();
    r = self.BoardCV.detect(cv, s, img);
    timings.detect = ms(t);
    // Copy plain numbers out while the Mats still exist (a pipeline might hand back typed-array views).
    r = { corners: checkCorners(r && r.corners && Array.from(r.corners, (p) => Array.from(p))),
      method: String(r.method || 'unknown'), confidence: Number(r.confidence) || 0 };
  } finally {
    s.release();
  }
  postMessage({ type: 'result', id: msg.id, op: 'detect', corners: r.corners, method: r.method,
    confidence: r.confidence, timings, matsAlive });
}

function runProcess(msg) {
  const cv = self.cv;
  const img = checkImage(msg.imageData, 'imageData');
  const corners = checkCorners(msg.corners);
  const mode = msg.mode === 'bw' ? 'bw' : 'color';
  const cleanOpts = { ...numericOpts(msg.params, CLEAN_PARAMS), mode };
  const timings = {};
  // One scope per stage: warp's Mats are freed before clean allocates, so peak heap = the bigger stage,
  // not the sum. Both are released in finally even if a stage throws.
  const sw = scope();
  const sc = scope();
  let out;
  try {
    let t = performance.now();
    const flat = checkImage(self.BoardCV.warp(cv, sw, img, corners), 'warp() result');
    const flatCopy = ownedImage(flat); // must be a copy before sw.release() frees any Mat it might view
    sw.release();
    timings.warp = ms(t);
    t = performance.now();
    const clean = checkImage(self.BoardCV.clean(cv, sc, flatCopy, cleanOpts), 'clean() result');
    out = ownedImage(clean);
    sc.release();
    timings.clean = ms(t);
  } finally {
    sw.release();
    sc.release();
  }
  postMessage({ type: 'result', id: msg.id, op: 'process', imageData: out, timings, matsAlive },
    [out.data.buffer]);
}

function runVectorize(msg) {
  const cv = self.cv;
  if (typeof self.BoardCV.vectorize !== 'function') {
    throw new Error('Vector export is not available: the scan pipeline has no BoardCV.vectorize (' + PIPELINE_URL + ')');
  }
  const img = checkImage(msg.imageData, 'imageData');
  const opts = numericOpts(msg.opts, VECTOR_OPTS);
  const timings = {};
  const s = scope();
  let r;
  try {
    const t = performance.now();
    r = self.BoardCV.vectorize(cv, s, img, opts);
    timings.vectorize = ms(t);
    if (!r || typeof r.svg !== 'string' || !r.svg.length) throw new Error('vectorize() returned no SVG string');
    // Plain copies only (a string + numbers), taken before the Mats are freed.
    r = { svg: r.svg, width: Number(r.width) || img.width, height: Number(r.height) || img.height,
      paths: Number(r.paths) || 0, colors: Number(r.colors) || 0 };
  } finally {
    s.release();
  }
  postMessage({ type: 'result', id: msg.id, op: 'vectorize', ...r, timings, matsAlive });
}

const JOBS = { detect: runDetect, process: runProcess, vectorize: runVectorize };

self.onmessage = (ev) => {
  const msg = ev.data || {};
  if (msg.type === 'ping') {
    postMessage({ type: 'pong', id: msg.id, matsAlive, ready });
    return;
  }
  const job = JOBS[msg.type];
  if (!ready || !job) {
    jobError(msg, !ready ? 'OpenCV is not ready yet' : 'Unknown request type: ' + String(msg.type));
    return;
  }
  try {
    job(msg); // replies itself on success; its own finally has already released every Mat
  } catch (e) {
    jobError(msg, e);
  }
};

function jobError(msg, e) {
  // OpenCV C++ exceptions arrive as a bare number (a pointer); turn it into text when possible.
  let message;
  if (typeof e === 'number' && self.cv && typeof self.cv.exceptionFromPtr === 'function') {
    try { message = 'OpenCV: ' + self.cv.exceptionFromPtr(e).msg; } catch (_) { message = 'OpenCV exception ' + e; }
  } else {
    message = e && e.message ? e.message : String(e);
  }
  postMessage({ type: 'error', stage: 'job', id: msg.id, op: msg.type, message, matsAlive });
}
