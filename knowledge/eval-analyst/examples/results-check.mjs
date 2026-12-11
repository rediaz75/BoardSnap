// Worked example: validate eval/results.json before the How-it-works page or the paper uses it.
// Rules checked: required fields, every synthetic row flagged, n counts match, rates in [0,1], summary recomputes from rows.
// Run: node knowledge/eval-analyst/examples/results-check.mjs [results.json]   (default: the SYNTHETIC sample below)
import fs from 'node:fs'; import assert from 'node:assert/strict';
const sample = { date: '2026-12-11', n: 3, n_synthetic: 3, rows: [   // SYNTHETIC sample, shape only — not real results
  { file: 'synthetic-01.png', synthetic: true, detected: true,  cornerPct: 0.4, werRaw: 0.50, werClean: 0.10 },
  { file: 'synthetic-02.png', synthetic: true, detected: true,  cornerPct: 1.1, werRaw: 0.80, werClean: 0.20 },
  { file: 'synthetic-03.png', synthetic: true, detected: false, cornerPct: 7.9, werRaw: 1.00, werClean: 0.90 } ],
  summary: { detectionRate: 2 / 3, wordAccRaw: 0.2333, wordAccClean: 0.6 } };
function validate(r) {
const errors = [];
const need = (ok, msg) => { if (!ok) errors.push(msg); };
need(/^\d{4}-\d{2}-\d{2}$/.test(r.date), 'date missing');
need(r.rows.length === r.n, `n=${r.n} but ${r.rows.length} rows`);
need(r.rows.filter(x => x.synthetic).length === r.n_synthetic, 'n_synthetic does not match flagged rows');
for (const x of r.rows) {
  need(typeof x.synthetic === 'boolean', `${x.file}: synthetic flag missing`);
  need(!/synthetic/i.test(x.file) || x.synthetic, `${x.file}: looks synthetic but not flagged`);
  for (const k of ['werRaw', 'werClean']) need(x[k] >= 0 && x[k] <= 1.5, `${x.file}: ${k} out of range`);
  need(x.detected === x.cornerPct < 3, `${x.file}: detected must equal cornerPct < 3 (scope §8)`);
}
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const close = (a, b) => Math.abs(a - b) < 0.001;
need(close(r.summary.detectionRate, mean(r.rows.map(x => +x.detected))), 'detectionRate does not recompute');
need(close(r.summary.wordAccRaw, 1 - mean(r.rows.map(x => x.werRaw))), 'wordAccRaw does not recompute');
need(close(r.summary.wordAccClean, 1 - mean(r.rows.map(x => x.werClean))), 'wordAccClean does not recompute');
return errors;
}
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const close = (a, b) => Math.abs(a - b) < 0.001;
// self-check: a deliberately bad copy (unflagged synthetic row, inflated score) must be caught
const bad = structuredClone(sample); bad.rows[0].synthetic = false; bad.summary.wordAccClean = 0.95;
const badErrors = validate(bad);
assert.equal(badErrors.length, 3); console.log('self-check: bad copy caught ->', badErrors.join(' | '));
const r = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : sample;
const errors = validate(r);
console.log(errors.length ? 'FAIL\n- ' + errors.join('\n- ') : `PASS  ${r.n} rows (${r.n_synthetic} synthetic), summary recomputes`);
process.exit(errors.length ? 1 : 0);
