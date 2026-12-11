// Load the official opencv.js 4.13.0 in Node the same way the worker will: Module.onRuntimeInitialized callback, never `await cv`.
import { createRequire } from 'node:module'; import path from 'node:path'; import url from 'node:url';
const require = createRequire(import.meta.url);
export function loadOpenCV(file = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../.cache/opencv-4.13.0/opencv.js')) {
  return new Promise((resolve, reject) => {
    const t0 = performance.now();
    globalThis.Module = { onRuntimeInitialized() { resolve({ ms: performance.now() - t0 }); } }; // read by opencv.js's wrapper
    try { globalThis.cv = require(file); } catch (e) { reject(new Error('run knowledge/_tools/fetch-deps.sh first: ' + e.message)); }
  }); // resolves with a plain object, NOT with cv (cv is a thenable: see wasm-expert/thenable-trap.mjs)
}
