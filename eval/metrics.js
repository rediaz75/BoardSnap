/* Evaluation metrics (shared by the browser eval page and Node).
 *  - normalizeText: lower-case, strip punctuation, collapse whitespace
 *  - wer / cer: Levenshtein edit distance over words / characters, divided by
 *    the length of the ground truth; word accuracy = max(0, 1 - WER)
 *  - cornerError: mean distance between detected and true corners, in px and
 *    as a % of the image diagonal; "success" when below 3 % (PROJECT-SCOPE §8). */
export function normalizeText(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = new Array(n + 1), cur = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n];
}

export function wer(truth, hyp) {
  const t = normalizeText(truth).split(' ').filter(Boolean);
  const h = normalizeText(hyp).split(' ').filter(Boolean);
  return t.length ? levenshtein(t, h) / t.length : (h.length ? 1 : 0);
}

export function cer(truth, hyp) {
  const t = normalizeText(truth), h = normalizeText(hyp);
  return t.length ? levenshtein([...t], [...h]) / t.length : (h.length ? 1 : 0);
}

export const wordAccuracy = (truth, hyp) => Math.max(0, 1 - wer(truth, hyp));

export function cornerError(detected, truth, w, h) {
  const diag = Math.hypot(w, h);
  const d = detected.map((p, i) => Math.hypot(p[0] - truth[i][0], p[1] - truth[i][1]));
  const meanPx = d.reduce((s, x) => s + x, 0) / 4;
  return { meanPx, pctDiag: 100 * meanPx / diag, maxPx: Math.max(...d) };
}

export function median(xs) {
  const a = xs.filter((x) => Number.isFinite(x)).sort((p, q) => p - q);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
export const mean = (xs) => { const a = xs.filter(Number.isFinite); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null; };
