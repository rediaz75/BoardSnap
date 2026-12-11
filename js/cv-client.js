// BoardSnap OpenCV client (ES module; owner: wasm-expert).
// Gives the page a small callback API around js/cv-worker.js. The page never touches OpenCV itself.
//
//   import { createCvClient } from './cv-client.js';
//   const engine = createCvClient({
//     onReady:  ({ loadMs, version, matsAlive, features }) => { enable controls; show "OpenCV ready in N ms";
//                 features.vectorize false -> hide/disable SVG export },
//     onError:  ({ stage, message, detail }) => { show message + a Retry button that calls engine.retry() },
//     onStatus: ({ state, message }) => { aria-live status text },
//   });
//
//   // M2 jobs (one in flight; while busy only the LATEST pending request is kept):
//   const d = await engine.request('detect', { imageData });            // -> {corners, method, confidence, timings, matsAlive}
//   const p = await engine.request('process', { imageData, corners, mode: 'color',
//                    params: { whiten: 50, ink: 50, saturation: 100 } });  // params optional -> {imageData, timings, matsAlive}
//   const v = await engine.request('vectorize', { imageData /* cleaned */, opts: { minArea: 8, epsilon: 1 } });
//                    // -> {svg, width, height, paths, colors, timings:{vectorize}, matsAlive}
//   Sliders: call request('process', ...) on every input event. The job in flight finishes; every call made
//   meanwhile supersedes the previous waiting one, so only the first and the LATEST value actually run.
//   payload.imageData.data.buffer is TRANSFERRED when the job is sent: pass a copy if the page still needs it.
//   Rejections: err.name 'Superseded' (a newer request replaced this pending one: ignore it quietly),
//   'JobError' (the worker caught an error; err.message is the reason), 'NotReady', 'Terminated'.
//
// Callbacks only: nothing here returns or resolves with the OpenCV Module (see cv-worker.js header).

const DEFAULT_WORKER_URL = new URL('./cv-worker.js', import.meta.url); // same folder as this module

/**
 * @param {object}   opts
 * @param {(info:{loadMs:number, version:string, matsAlive:number, features:{vectorize:boolean}}) => void} [opts.onReady]
 *        Called once per worker when OpenCV is usable. loadMs = worker start -> runtime ready, measured
 *        inside the worker (download + base64 decode + Wasm compile + Embind init).
 * @param {(err:{stage:'load'|'init'|'timeout'|'worker', message:string, detail?:string}) => void} [opts.onError]
 *        Called once per worker on a fatal start-up problem. `message` is plain words for the user;
 *        `detail` is the technical text for the console / DevTools.
 * @param {(s:{state:'loading'|'ready'|'error'|'terminated', message:string}) => void} [opts.onStatus]
 *        Every state change, with a short user-facing sentence (for an aria-live region).
 * @param {number}   [opts.timeoutMs=60000]
 *        Watchdog for start-up. opencv.js 4.13.0 is 10.96 MB raw / 3.54 MB gzip with the Wasm embedded
 *        as base64, so a cold load = download + decode + compile. Measured ~0.5 s on a laptop over
 *        localhost; a slow phone on mobile data can take tens of seconds just to download 3.5 MB.
 *        60 s covers that with margin; past it, something is stuck (e.g. a thenable-trap freeze or a
 *        hung compile) and we terminate the worker rather than spin forever.
 * @param {number}   [opts.pingTimeoutMs=5000]
 *        A ping is answered instantly by a healthy worker, so 5 s without a pong means it is busy-locked.
 * @param {number}   [opts.jobTimeoutMs=30000]
 *        Watchdog per job. Not yet from a measured worst case (TODO M2/M3: set from the eval's slowest phone
 *        run x3). A job with no reply in this time = stuck worker: it is terminated (onError stage 'timeout')
 *        and the request rejects; the page offers Retry.
 * @param {string|URL} [opts.workerUrl]  Override for tests; defaults to ./cv-worker.js next to this file.
 */
export function createCvClient({
  onReady = () => {},
  onError = () => {},
  onStatus = () => {},
  timeoutMs = 60000,
  pingTimeoutMs = 5000,
  jobTimeoutMs = 30000,
  workerUrl = DEFAULT_WORKER_URL,
} = {}) {
  let worker = null;
  let generation = 0;     // bumps on every (re)start; replies from an old worker are ignored
  let state = 'terminated';
  let watchdog = 0;
  let nextId = 1;
  const pings = new Map(); // id -> { resolve, reject, timer }
  let inflight = null;     // { id, gen, type, resolve, reject, timer, tSent }  (at most ONE job in the worker)
  let pending = null;      // { type, payload, resolve, reject }  (only the latest waiting job is kept)

  const namedError = (name, message, extra) => Object.assign(new Error(message), { name }, extra);

  function rejectJobs(reason) {
    if (inflight) { clearTimeout(inflight.timer); inflight.reject(namedError('Terminated', reason)); inflight = null; }
    if (pending) { pending.reject(namedError('Terminated', reason)); pending = null; }
  }

  // Send the waiting job, if any, when nothing is in flight.
  function pump() {
    if (inflight || !pending) return;
    const job = pending; pending = null;
    if (!worker || state !== 'ready') { job.reject(namedError('NotReady', 'The image engine is not ready.')); return; }
    const id = nextId++;
    const gen = generation;
    const payload = job.payload || {};
    const buf = payload.imageData && payload.imageData.data && payload.imageData.data.buffer;
    const tSent = performance.now();
    try {
      worker.postMessage({ ...payload, type: job.type, id }, buf ? [buf] : []);
    } catch (e) { // e.g. DataCloneError: the buffer was already transferred / detached
      job.reject(namedError('JobError', 'Could not send the image to the engine: ' + (e && e.message || e)));
      pump();
      return;
    }
    const timer = setTimeout(() => {
      if (!inflight || inflight.id !== id || gen !== generation) return;
      const secs = Math.max(1, Math.round(jobTimeoutMs / 1000));
      // fatal() bumps the generation, terminates the worker and rejects this job + any pending one.
      fatal('timeout', `The image engine stopped responding (no answer in ${secs} s). Try again.`,
        `job ${job.type}#${id}: no reply after ${jobTimeoutMs} ms; worker terminated`);
    }, jobTimeoutMs);
    inflight = { id, gen, type: job.type, resolve: job.resolve, reject: job.reject, timer, tSent };
  }

  function finishJob(data) {
    if (!inflight || data.id !== inflight.id) return; // stale or unknown id: ignore
    const job = inflight; inflight = null;
    clearTimeout(job.timer);
    if (data.type === 'result') {
      const { type, id, ...rest } = data;
      const timings = { ...(data.timings || {}) };
      const worked = Object.values(timings).reduce((a, b) => a + (Number(b) || 0), 0);
      timings.roundTrip = Math.round((performance.now() - job.tSent) * 10) / 10; // post -> reply, page clock
      timings.transfer = Math.max(0, Math.round((timings.roundTrip - worked) * 10) / 10); // messaging overhead
      job.resolve({ ...rest, timings });
    } else {
      job.reject(namedError('JobError', data.message || 'The image engine could not process this image.',
        { op: data.op, matsAlive: data.matsAlive }));
    }
    pump();
  }

  function setState(next, message) {
    state = next;
    onStatus({ state: next, message });
  }

  function fatal(stage, message, detail) {
    if (state === 'error' || state === 'terminated') return; // report once per worker
    // Kill the failed worker now (review finding 6): a half-started Wasm runtime can hold tens of MB
    // until Retry. Done BEFORE the callbacks so an onStatus/onError handler that calls retry()
    // synchronously gets a fresh worker that we don't then terminate. ping() now rejects 'no worker'.
    generation++;   // late events from the dead worker are ignored
    stopWorker(message);
    setState('error', message);
    onError({ stage, message, detail });
  }

  function rejectPings(reason) {
    for (const [, p] of pings) { clearTimeout(p.timer); p.reject(new Error(reason)); }
    pings.clear();
  }

  function start() {
    const gen = ++generation;
    setState('loading', 'Loading the image engine…');
    try {
      worker = new Worker(workerUrl); // classic worker: it needs importScripts()
    } catch (e) {
      fatal('worker', 'This browser could not start the image engine.', String(e && e.message || e));
      return;
    }
    watchdog = setTimeout(() => {
      if (gen !== generation) return;
      const secs = Math.max(1, Math.round(timeoutMs / 1000));
      fatal('timeout', `The image engine did not start within ${secs} second${secs === 1 ? '' : 's'}. Check your connection and try again.`,
        `no {type:'ready'} after ${timeoutMs} ms; worker terminated`); // fatal() terminates it
    }, timeoutMs);

    worker.onmessage = ({ data }) => {
      if (gen !== generation || !data) return;
      switch (data.type) {
        case 'ready':
          clearTimeout(watchdog);
          setState('ready', `Image engine ready (${Math.round(data.loadMs)} ms).`);
          onReady({ loadMs: data.loadMs, version: data.version, matsAlive: data.matsAlive,
            features: { vectorize: !!(data.features && data.features.vectorize) } });
          break;
        case 'pong': {
          const p = pings.get(data.id);
          if (p) { clearTimeout(p.timer); pings.delete(data.id); p.resolve({ matsAlive: data.matsAlive, ready: data.ready }); }
          break;
        }
        case 'result':
          finishJob(data);
          break;
        case 'error':
          if (data.stage === 'job') { finishJob(data); break; }
          if (data.stage === 'load' || data.stage === 'init') {
            fatal(data.stage, data.stage === 'load'
              ? 'The image engine could not be downloaded. Check your connection and try again.'
              : 'The image engine failed to start in this browser. Try reloading the page.', data.message);
          }
          break;
      }
    };
    // Fires for uncaught errors inside the worker and when the worker script itself fails to load.
    worker.onerror = (e) => {
      if (gen !== generation) return;
      fatal('worker', 'The image engine stopped unexpectedly. Try again.',
        e && e.message ? `${e.message} (${e.filename || 'cv-worker.js'}:${e.lineno || '?'})` : 'worker error event');
    };
    worker.onmessageerror = () => {
      if (gen !== generation) return;
      fatal('worker', 'The image engine sent a message the page could not read. Try again.', 'messageerror');
    };
  }

  function stopWorker(reason = 'The image engine was restarted.') {
    clearTimeout(watchdog);
    rejectPings('worker terminated');
    rejectJobs(reason);
    if (worker) { worker.terminate(); worker = null; }
  }

  start();

  return {
    /** true once {type:'ready'} arrived from the current worker. */
    get ready() { return state === 'ready'; },
    /** 'loading' | 'ready' | 'error' | 'terminated' */
    get state() { return state; },
    /** true while a job is in the worker. */
    get busy() { return !!inflight; },
    /** Throw away the current worker (stuck, failed or healthy) and start a fresh one. */
    retry() { generation++; stopWorker(); start(); },
    /** Stop for good (e.g. page teardown). Call retry() to start again. */
    terminate() { generation++; stopWorker(); setState('terminated', 'Image engine stopped.'); },
    /**
     * Health check for QA / the debug panel. Resolves {matsAlive, ready}; rejects if no pong within
     * pingTimeoutMs or the worker is gone. Resolves a plain object, never the OpenCV Module.
     */
    ping() {
      if (!worker) return Promise.reject(new Error('no worker'));
      const id = nextId++;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pings.delete(id); reject(new Error(`no pong in ${pingTimeoutMs} ms`)); }, pingTimeoutMs);
        pings.set(id, { resolve, reject, timer });
        worker.postMessage({ type: 'ping', id });
      });
    },
    /**
     * Run a job in the worker. type 'detect' payload {imageData};
     * type 'process' payload {imageData, corners:[[x,y]x4] TL,TR,BR,BL, mode:'color'|'bw', params?:{whiten,ink,saturation}}.
     * type 'vectorize' payload {imageData, opts?:{minArea, epsilon}} -> {svg, width, height, paths, colors}.
     * Resolves the worker's reply minus type/id, with timings + {roundTrip, transfer} added by the page.
     * ONE job in flight; while busy only the latest call waits, and the one it replaces rejects with
     * err.name === 'Superseded'. payload.imageData.data.buffer is transferred when the job is sent.
     */
    request(type, payload) {
      return new Promise((resolve, reject) => {
        if (!worker || state !== 'ready') { reject(namedError('NotReady', 'The image engine is not ready.')); return; }
        if (pending) pending.reject(namedError('Superseded', 'Superseded'));
        pending = { type, payload, resolve, reject };
        pump();
      });
    },
  };
}
