// BoardSnap OpenCV worker (classic worker; owner: wasm-expert).
// OpenCV.js 4.13.0 is loaded ONLY here, never on the page (scope §7 rule 1).
//
// Readiness is signalled by CALLBACK (Module.onRuntimeInitialized). The opencv.js Module defines a
// `then` method (a thenable, not a Promise): awaiting it, resolving a Promise with it, or returning it
// from a .then() callback freezes this thread for good (measured: knowledge/wasm-expert/examples/
// thenable-trap.mjs). So nothing in this file ever hands the Module to Promise machinery.
//
// Protocol (page <-> worker):
//   worker -> page  {type:'ready', loadMs, version, matsAlive:0}
//                   {type:'error', stage:'load'|'init'|'job', message, id?}
//                   {type:'pong', id, matsAlive}
//   page -> worker  {type:'ping', id}
//   M2 adds {type:'detect'|'warp'|'clean', id, imageData, params} -> {type:'result', id, ..., timings, matsAlive}.
'use strict';

const OPENCV_VERSION = '4.13.0';
// Resolve against THIS file's URL so the worker works wherever the page lives (/, /how-it-works.html, ...).
const OPENCV_URL = new URL('vendor/opencv-4.13.0/opencv.js', self.location.href).href;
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
// Usage sketch for M2:
//   const s = scope(); const timings = {};
//   try { const src = s.track(cv.matFromImageData(msg.imageData)); ... }
//   finally { s.release(); }
//   postMessage({type:'result', id, imageData: out, timings, matsAlive}, [out.data.buffer]);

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
  ready = true;
  postMessage({ type: 'ready', loadMs: Math.round((performance.now() - t0) * 10) / 10, version, matsAlive });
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

self.onmessage = (ev) => {
  const msg = ev.data || {};
  if (msg.type === 'ping') {
    postMessage({ type: 'pong', id: msg.id, matsAlive, ready });
    return;
  }
  if (!ready) {
    fail('job', 'OpenCV is not ready yet', msg.id);
    return;
  }
  // M2: switch (msg.type) { case 'detect': ...; case 'warp': ...; case 'clean': ... }
  // Every job: try { ... } catch (e) { error reply } finally { s.release(); } and ALWAYS reply.
  fail('job', 'Unknown request type: ' + String(msg.type), msg.id);
};
