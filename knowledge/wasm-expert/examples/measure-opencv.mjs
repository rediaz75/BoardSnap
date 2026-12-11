// Measures the official opencv.js 4.13.0 file and checks every function the pipeline needs exists.
// Run: bash knowledge/_tools/fetch-deps.sh && node knowledge/wasm-expert/examples/measure-opencv.mjs
import fs from 'node:fs'; import zlib from 'node:zlib'; import crypto from 'node:crypto'; import path from 'node:path'; import url from 'node:url';
import { loadOpenCV } from '../../_tools/load-opencv-node.mjs';
const file = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../.cache/opencv-4.13.0/opencv.js');
const buf = fs.readFileSync(file), txt = buf.toString('latin1');
console.log('file        ', path.relative(process.cwd(), file));
console.log('raw bytes   ', buf.length);
console.log('gzip -9     ', zlib.gzipSync(buf, { level: 9 }).length);
console.log('brotli      ', zlib.brotliCompressSync(buf).length);
console.log('sha256      ', crypto.createHash('sha256').update(buf).digest('hex'));
console.log('wasm embedded (base64 data URI):', txt.includes('data:application/octet-stream;base64'));
console.log('defines Module["then"] (thenable):', txt.includes('Module["then"]'));
console.log('reads a global Module before init:', /if \(typeof Module === 'undefined'\)\s*Module = \{\};\s*return cv\(Module\)/.test(txt));
const { ms } = await loadOpenCV(file); const cv = globalThis.cv;
console.log(`runtime ready in ${ms.toFixed(0)} ms (Node, this machine)`);
const need = ['matFromImageData','matFromArray','cvtColor','GaussianBlur','medianBlur','bilateralFilter','Canny','findContours',
  'approxPolyDP','arcLength','contourArea','isContourConvex','convexHull','HoughLinesP','getPerspectiveTransform','warpPerspective',
  'adaptiveThreshold','threshold','inRange','morphologyEx','divide','resize','countNonZero','fillPoly','putText'];
const missing = need.filter(f => typeof cv[f] !== 'function');
console.log(`functions present: ${need.length - missing.length}/${need.length}`, missing.length ? 'MISSING ' + missing : '');
console.log('cv.Mat supports Symbol.dispose:', typeof Symbol.dispose !== 'undefined' && typeof cv.Mat.prototype[Symbol.dispose] === 'function');
console.log('typeof cv.then:', typeof cv.then, '| cv instanceof Promise:', cv instanceof Promise);
process.exit(missing.length ? 1 : 0);
