// SYNTHETIC test: draws a skewed "whiteboard" with text on a dark background, then runs the BoardSnap
// detection pipeline (gray → GaussianBlur → Canny → findContours → approxPolyDP → largest convex quad),
// orders the corners, warps the board flat, and reports corner error and matsAlive.
// Run: bash knowledge/_tools/fetch-deps.sh && node knowledge/opencv-expert/examples/detect-and-warp.mjs
import { loadOpenCV } from '../../_tools/load-opencv-node.mjs';
const { ms } = await loadOpenCV(); const cv = globalThis.cv;
console.log(`opencv.js ready in ${ms.toFixed(0)} ms (Node, official 4.13.0)`);

let matsAlive = 0;
const scope = () => { const l = []; return { track(m){ l.push(m); matsAlive++; return m; },
  release(){ while (l.length) { const m = l.pop(); if (!m.isDeleted()) m.delete(); matsAlive--; } } }; };

const W = 1200, H = 900, truth = [[210,140],[1010,190],[960,760],[170,700]]; // TL TR BR BL (known answer)
const order = pts => { const s = p => p[0]+p[1], d = p => p[1]-p[0];
  return [pts.reduce((a,b)=>s(b)<s(a)?b:a), pts.reduce((a,b)=>d(b)<d(a)?b:a), pts.reduce((a,b)=>s(b)>s(a)?b:a), pts.reduce((a,b)=>d(b)>d(a)?b:a)]; };
const dist = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
const T = {}; const tick = (k, t0) => T[k] = +(performance.now() - t0).toFixed(1);

const s = scope();
try {
  // 1. synthetic photo
  const src = s.track(new cv.Mat(H, W, cv.CV_8UC4, new cv.Scalar(60, 55, 50, 255)));
  const quad = s.track(cv.matFromArray(4, 1, cv.CV_32SC2, truth.flat()));
  const polys = s.track(new cv.MatVector()); polys.push_back(quad);
  cv.fillPoly(src, polys, new cv.Scalar(235, 235, 228, 255));
  cv.putText(src, 'CAI 2840  Homework 5', new cv.Point(300, 420), cv.FONT_HERSHEY_SIMPLEX, 1.6, new cv.Scalar(20, 40, 160, 255), 4);
  // 2. detect
  let t0 = performance.now();
  const gray = s.track(new cv.Mat()), blur = s.track(new cv.Mat()), edges = s.track(new cv.Mat());
  cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
  cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0, 0, cv.BORDER_DEFAULT);
  cv.Canny(blur, edges, 50, 150);
  const contours = s.track(new cv.MatVector()), hier = s.track(new cv.Mat());
  cv.findContours(edges, contours, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
  let best = null, bestArea = 0;
  for (let i = 0; i < contours.size(); i++) {
    const c = s.track(contours.get(i)), approx = s.track(new cv.Mat());
    cv.approxPolyDP(c, approx, 0.02 * cv.arcLength(c, true), true);
    const a = cv.contourArea(approx);
    if (approx.rows === 4 && cv.isContourConvex(approx) && a > bestArea && a > 0.2 * W * H) {
      bestArea = a; best = Array.from(approx.data32S); }          // copy out of the Wasm heap right away
  }
  tick('detect', t0);
  if (!best) throw new Error('no board found');
  const found = order([[best[0],best[1]],[best[2],best[3]],[best[4],best[5]],[best[6],best[7]]]);
  const diag = Math.hypot(W, H), err = found.map((p,i)=>dist(p, truth[i])), mean = err.reduce((a,b)=>a+b)/4;
  // 3. warp
  t0 = performance.now();
  const [tl,tr,br,bl] = found;
  const ow = Math.round(Math.max(dist(tl,tr), dist(bl,br))), oh = Math.round(Math.max(dist(tl,bl), dist(tr,br)));
  const sp = s.track(cv.matFromArray(4,1,cv.CV_32FC2,[...tl,...tr,...br,...bl]));
  const dp = s.track(cv.matFromArray(4,1,cv.CV_32FC2,[0,0, ow-1,0, ow-1,oh-1, 0,oh-1]));
  const M = s.track(cv.getPerspectiveTransform(sp, dp)), flat = s.track(new cv.Mat());
  cv.warpPerspective(src, flat, M, new cv.Size(ow, oh), cv.INTER_LINEAR, cv.BORDER_REPLICATE);
  tick('warp', t0);
  // 4. clean: adaptive threshold B/W scan
  t0 = performance.now();
  const fg = s.track(new cv.Mat()), bw = s.track(new cv.Mat());
  cv.cvtColor(flat, fg, cv.COLOR_RGBA2GRAY);
  cv.adaptiveThreshold(fg, bw, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, 31, 12);
  const inkPct = 100 * (1 - cv.countNonZero(bw) / (bw.rows * bw.cols));
  tick('clean', t0);
  console.log('found corners (TL,TR,BR,BL):', JSON.stringify(found));
  console.log(`corner error: mean ${mean.toFixed(1)} px = ${(100*mean/diag).toFixed(2)} % of diagonal (detected if < 3 %)`);
  console.log(`flattened board: ${ow} x ${oh} px; ink pixels after adaptiveThreshold: ${inkPct.toFixed(2)} %`);
  console.log('timings ms:', JSON.stringify(T));
  if (100*mean/diag >= 3) throw new Error('corner error too high');
} finally { s.release(); }
console.log('matsAlive after release:', matsAlive);
process.exit(matsAlive === 0 ? 0 : 1);
