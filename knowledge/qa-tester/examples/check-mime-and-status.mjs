// Worked example: QA check that every file the app needs answers 200 with the right Content-Type
// (wasm MUST be application/wasm for streaming compile). Uses the local server; the same list runs against Netlify via BASE_URL.
// Run: node knowledge/qa-tester/examples/check-mime-and-status.mjs   (needs: bash knowledge/_tools/fetch-deps.sh)
import { serve } from '../../_tools/serve.mjs';
const { server, base } = process.env.BASE_URL ? { base: process.env.BASE_URL } : await serve(0);
const want = [
  ['knowledge/.cache/tesseract-core-7.0.0/tesseract-core-simd.wasm', 'application/wasm'],
  ['knowledge/.cache/opencv-4.13.0/opencv.js', 'text/javascript'],
  ['knowledge/qa-tester/examples/does-not-exist.js', null],          // must be reported as 404, not silently passed
];
let fails = 0;
for (const [p, type] of want) {
  const r = await fetch(new URL(p, base)); const ct = (r.headers.get('content-type') || '').split(';')[0];
  const ok = type === null ? r.status === 404 : r.status === 200 && ct === type;
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.status} ${ct || '-'}  ${p}${type === null ? '  (expected 404)' : ''}`);
}
server?.close(); console.log(fails ? `FAIL (${fails})` : 'PASS  all'); process.exit(fails ? 1 : 0);
