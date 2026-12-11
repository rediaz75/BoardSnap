// BoardSnap OpenCV client (ES module; owner: wasm-expert).
// Gives the page a small callback API around js/cv-worker.js. The page never touches OpenCV itself.
//
//   import { createCvClient } from './cv-client.js';
//   const cv = createCvClient({
//     onReady:  ({ loadMs, version, matsAlive }) => { enable controls; show "OpenCV ready in N ms" },
//     onError:  ({ stage, message, detail }) => { show message + a Retry button that calls cv.retry() },
//     onStatus: ({ state, message }) => { aria-live status text },
//   });
//
// Callbacks only: nothing here returns or resolves with the OpenCV Module (see cv-worker.js header).

const DEFAULT_WORKER_URL = new URL('./cv-worker.js', import.meta.url); // same folder as this module

/**
 * @param {object}   opts
 * @param {(info:{loadMs:number, version:string, matsAlive:number}) => void} [opts.onReady]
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
 * @param {string|URL} [opts.workerUrl]  Override for tests; defaults to ./cv-worker.js next to this file.
 */
export function createCvClient({
  onReady = () => {},
  onError = () => {},
  onStatus = () => {},
  timeoutMs = 60000,
  pingTimeoutMs = 5000,
  workerUrl = DEFAULT_WORKER_URL,
} = {}) {
  let worker = null;
  let generation = 0;     // bumps on every (re)start; replies from an old worker are ignored
  let state = 'terminated';
  let watchdog = 0;
  let nextId = 1;
  const pings = new Map(); // id -> { resolve, reject, timer }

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
    stopWorker();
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
          onReady({ loadMs: data.loadMs, version: data.version, matsAlive: data.matsAlive });
          break;
        case 'pong': {
          const p = pings.get(data.id);
          if (p) { clearTimeout(p.timer); pings.delete(data.id); p.resolve({ matsAlive: data.matsAlive, ready: data.ready }); }
          break;
        }
        case 'error':
          if (data.stage === 'load' || data.stage === 'init') {
            fatal(data.stage, data.stage === 'load'
              ? 'The image engine could not be downloaded. Check your connection and try again.'
              : 'The image engine failed to start in this browser. Try reloading the page.', data.message);
          }
          // stage 'job' errors are routed to the request API added in M2.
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

  function stopWorker() {
    clearTimeout(watchdog);
    rejectPings('worker terminated');
    if (worker) { worker.terminate(); worker = null; }
  }

  start();

  return {
    /** true once {type:'ready'} arrived from the current worker. */
    get ready() { return state === 'ready'; },
    /** 'loading' | 'ready' | 'error' | 'terminated' */
    get state() { return state; },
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
  };
}
