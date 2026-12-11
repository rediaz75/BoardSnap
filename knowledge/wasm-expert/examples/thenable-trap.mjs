// Shows the thenable trap with the REAL opencv.js 4.13.0 Module, plus the Wasm memory-growth and clamping rules.
// Measured: `await cv` does not just stay pending. opencv.js's Module["then"] calls the callback synchronously
// with the Module (calledRun is true), which is thenable again, so the microtask queue never empties and the
// whole thread freezes (timers never fire). So the trap runs in a worker thread that we terminate after 3 s.
// Run: node knowledge/wasm-expert/examples/thenable-trap.mjs
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { loadOpenCV } from '../../_tools/load-opencv-node.mjs';
if (!isMainThread) {
  await loadOpenCV(); parentPort.postMessage('ready');
  await globalThis.cv;                       // THE TRAP
  parentPort.postMessage('await cv resolved'); // never reached
} else {
  const w = new Worker(new URL(import.meta.url));
  const verdict = await new Promise(res => {
    let timer;
    w.on('message', m => { if (m === 'ready') timer = setTimeout(() => res('thread frozen: no reply 3 s after `await cv`'), 3000); else res(m); });
    w.on('error', e => res('error ' + e.message));
  });
  await w.terminate();                        // the watchdog fix: terminate and restart the worker
  console.log('1. await cv ->', verdict);
  await loadOpenCV(); const cv = globalThis.cv;
  console.log('2. callback readiness (Module.onRuntimeInitialized) -> ready, cv.Mat is', typeof cv.Mat);
  const mem = new WebAssembly.Memory({ initial: 1, maximum: 100 });
  const view = new Uint8Array(mem.buffer); const before = view.length; mem.grow(1);
  console.log(`3. WebAssembly.Memory view: ${before} bytes before grow(), ${view.length} after (detached)`);
  const small = new cv.Mat(10, 10, cv.CV_8UC1); const v = small.data; const b = v.length;
  const big = new cv.Mat(8000, 8000, cv.CV_8UC4);   // ~256 MB, forces heap growth
  console.log(`4. opencv Mat view: ${b} bytes before a big alloc, ${v.length} after (0 = detached); fresh view ${small.data.length}`);
  small.delete(); big.delete();
  const c = new Uint8ClampedArray(1), u = new Uint8Array(1); c[0] = 300; u[0] = 300;
  console.log(`5. write 300 -> Uint8ClampedArray ${c[0]}, Uint8Array ${u[0]}`);
  process.exit(verdict.startsWith('thread frozen') ? 0 : 1);
}
