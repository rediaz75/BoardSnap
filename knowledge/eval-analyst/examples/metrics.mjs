// Worked example: the BoardSnap metrics with self-checks (known answers) before they touch real data.
// WER/CER = Levenshtein edits / reference length; corner error = mean distance as % of the image diagonal.
// Run: node knowledge/eval-analyst/examples/metrics.mjs
import assert from 'node:assert/strict';
export const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
export function lev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length]; }
export const wer = (ref, hyp) => { const r = norm(ref); return r.length ? lev(r, norm(hyp)) / r.length : 0; };
export const cer = (ref, hyp) => { const r = [...norm(ref).join(' ')]; return r.length ? lev(r, [...norm(hyp).join(' ')]) / r.length : 0; };
export function cornerError(pred, truth, w, h) { const diag = Math.hypot(w, h);
  const mean = pred.reduce((s, p, i) => s + Math.hypot(p[0] - truth[i][0], p[1] - truth[i][1]), 0) / 4;
  return { px: mean, pctDiag: 100 * mean / diag, detected: 100 * mean / diag < 3 }; }
// self-checks with hand-computed answers
assert.equal(wer('Exam review Monday', 'exam review monday!'), 0);            // case + punctuation ignored
assert.equal(wer('Exam review Monday', 'Exam revue Monday'), 1 / 3);           // 1 substitution / 3 words
assert.equal(wer('bring a calculator', 'bring calculator'), 1 / 3);            // 1 deletion
assert.equal(cer('cat', 'cut'), 1 / 3);
assert.deepEqual(cornerError([[0,0],[100,0],[100,100],[0,100]], [[3,4],[100,0],[100,100],[0,100]], 300, 400), { px: 1.25, pctDiag: 0.25, detected: true });
console.log('self-checks passed');
// a SYNTHETIC two-image mini run, shaped like eval/results.json rows
const rows = [
  { file: 'synthetic-01.png', synthetic: true, ref: 'Homework 5 due Friday', raw: 'Hom3work 5 dve Fri day', cleaned: 'Homework 5 due Friday' },
  { file: 'synthetic-02.png', synthetic: true, ref: 'Read chapter 7 on contours', raw: 'Rcad chaptcr', cleaned: 'Read chapter 7 on contour' },
].map(r => ({ file: r.file, synthetic: r.synthetic, werRaw: +wer(r.ref, r.raw).toFixed(3), werClean: +wer(r.ref, r.cleaned).toFixed(3), cerRaw: +cer(r.ref, r.raw).toFixed(3), cerClean: +cer(r.ref, r.cleaned).toFixed(3) }));
const avg = k => +(rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(3);
console.log(JSON.stringify({ date: new Date().toISOString().slice(0, 10), n: rows.length, n_synthetic: rows.filter(r => r.synthetic).length, rows,
  summary: { wordAccuracyRaw: +(1 - avg('werRaw')).toFixed(3), wordAccuracyClean: +(1 - avg('werClean')).toFixed(3) } }, null, 1));
