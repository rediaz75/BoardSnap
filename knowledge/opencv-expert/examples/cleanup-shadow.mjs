// SYNTHETIC test: a whiteboard with a strong shadow gradient and a glare spot. Compares a plain global threshold
// with BoardSnap's clean-up (background estimate by morphological close + divide, then adaptiveThreshold).
// Measures how much of the BLANK board is wrongly turned into ink. Run: node knowledge/opencv-expert/examples/cleanup-shadow.mjs
import { loadOpenCV } from '../../_tools/load-opencv-node.mjs';
await loadOpenCV(); const cv = globalThis.cv;
let matsAlive = 0; const scope = () => { const l = []; return { track(m){ l.push(m); matsAlive++; return m; }, release(){ while (l.length) { const m = l.pop(); if (!m.isDeleted()) m.delete(); matsAlive--; } } }; };
const W = 900, H = 600, s = scope();
try {
  const gray = s.track(new cv.Mat(H, W, cv.CV_8UC1));
  const d = gray.data;                                         // view taken right after the only allocation so far
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 235 - 120 * (x / W);                               // shadow: 235 on the left → 115 on the right
    v += 60 * Math.exp(-((x - 200) ** 2 + (y - 150) ** 2) / 4000); // glare spot
    d[y * W + x] = Math.min(255, v);
  }
  cv.putText(gray, 'Lab 4: contours', new cv.Point(120, 330), cv.FONT_HERSHEY_SIMPLEX, 2.2, new cv.Scalar(40), 5);
  const textMask = s.track(new cv.Mat(H, W, cv.CV_8UC1, new cv.Scalar(0)));
  cv.putText(textMask, 'Lab 4: contours', new cv.Point(120, 330), cv.FONT_HERSHEY_SIMPLEX, 2.2, new cv.Scalar(255), 13); // ink area + margin
  const blankMask = s.track(new cv.Mat()); cv.bitwise_not(textMask, blankMask);
  const blankPx = cv.countNonZero(blankMask);
  const falseInk = bw => { const inv = s.track(new cv.Mat()), both = s.track(new cv.Mat());
    cv.bitwise_not(bw, inv); cv.bitwise_and(inv, blankMask, both); return 100 * cv.countNonZero(both) / blankPx; };
  // A. naive: Otsu global threshold on the raw photo
  const otsu = s.track(new cv.Mat()); cv.threshold(gray, otsu, 0, 255, cv.THRESH_BINARY | cv.THRESH_OTSU);
  // B. BoardSnap: background = close with a big kernel (removes thin dark ink), divide, then adaptive threshold
  const bg = s.track(new cv.Mat()), k = s.track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(31, 31)));
  cv.morphologyEx(gray, bg, cv.MORPH_CLOSE, k);
  const flat = s.track(new cv.Mat()); cv.divide(gray, bg, flat, 255);
  const bw = s.track(new cv.Mat()); cv.adaptiveThreshold(flat, bw, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, 31, 12);
  const mean = m => cv.mean(m)[0];
  const stdBlank = m => { const mu = new cv.Mat(), sd = new cv.Mat(); cv.meanStdDev(m, mu, sd, blankMask); const v = sd.data64F[0]; mu.delete(); sd.delete(); return v; };
  console.log(`blank-board brightness spread (std): raw ${stdBlank(gray).toFixed(1)} -> after divide ${stdBlank(flat).toFixed(1)}`);
  const a = falseInk(otsu), b = falseInk(bw);
  console.log(`blank board wrongly marked as ink: Otsu on raw ${a.toFixed(1)} %  |  divide + adaptiveThreshold ${b.toFixed(2)} %`);
  console.log(`mean brightness raw ${mean(gray).toFixed(0)}, flattened ${mean(flat).toFixed(0)}`);
  if (!(b < 1 && a > 10)) throw new Error('clean-up did not beat the naive threshold');
} finally { s.release(); }
console.log('matsAlive after release:', matsAlive); process.exit(matsAlive === 0 ? 0 : 1);
