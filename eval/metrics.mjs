// eval/metrics.mjs (owner: eval-analyst). Pure functions; self-checks run with: node eval/metrics.mjs
import assert from 'node:assert/strict';
export const norm = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
export function lev(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
export const wer = (ref, hyp) => { const r = norm(ref); return r.length ? lev(r, norm(hyp)) / r.length : 0; };
export const cer = (ref, hyp) => { const r = [...norm(ref).join(' ')]; return r.length ? lev(r, [...norm(hyp).join(' ')]) / r.length : 0; };
export function cornerError(pred, truth, w, h) {
  const diag = Math.hypot(w, h);
  const px = pred.reduce((s, p, i) => s + Math.hypot(p[0] - truth[i][0], p[1] - truth[i][1]), 0) / 4;
  return { px, pctDiag: 100 * px / diag, detected: 100 * px / diag < 3 };
}
export const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  assert.equal(wer('Exam review Monday', 'exam review monday!'), 0);
  assert.equal(wer('Exam review Monday', 'Exam revue Monday'), 1 / 3);
  assert.equal(cer('cat', 'cut'), 1 / 3);
  assert.deepEqual(cornerError([[0,0],[100,0],[100,100],[0,100]], [[3,4],[100,0],[100,100],[0,100]], 300, 400), { px: 1.25, pctDiag: 0.25, detected: true });
  assert.equal(median([3, 1, 2]), 2);
  console.log('metrics self-checks passed');
}
