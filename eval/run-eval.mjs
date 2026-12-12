// eval/run-eval.mjs (owner: eval-analyst). node eval/run-eval.mjs  ->  eval/results.json (never hand-edited).
// Serves the repo, opens eval/harness.html in headless Chromium, runs the real worker pipeline per image,
// computes metrics in Node (eval/metrics.mjs). Inputs: testset/labels.json + samples/synthetic-labels.json.
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import url from 'node:url';
import { serve } from '../tests/serve.mjs';
import { wer, cer, cornerError, median, mean } from './metrics.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const rd = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const r1 = (v, d = 1) => v == null ? null : +v.toFixed(d), r3 = v => r1(v, 3);

const items = rd('testset/labels.json').map(l => ({ ...l, url: 'testset/images/' + l.file, synthetic: !!l.synthetic, source: l.source || 'unknown' }));
for (const s of rd('samples/synthetic-labels.json').images)
  items.push({ file: s.file, url: 'samples/' + s.file, corners: s.corners, text: s.text, conditions: [], synthetic: true, source: 'synthetic' });

const { server, base } = await serve(0);
const browser = await chromium.launch();
const page = await browser.newPage();
const errs = [];
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', e => errs.push(String(e)));
page.on('requestfailed', r => errs.push('requestfailed ' + r.url()));
await page.goto(base + 'eval/harness.html');
const info = await page.evaluate(() => window.__ready);
const browserName = `Chromium ${browser.version()} headless (Playwright)`;
const cpus = os.cpus();
const device = `${cpus[0]?.model || 'unknown CPU'} x${cpus.length}, ${Math.round(os.totalmem() / 2 ** 30)} GB RAM, ${os.platform()} (headless container, not a phone)`;

const rows = [];
for (const it of items) {
  process.stdout.write(`${it.file} ... `);
  const row = { file: it.file, source: it.source, synthetic: it.synthetic, conditions: it.conditions || [], textLabelled: !!it.text };
  try {
    const o = await page.evaluate(([u, c]) => window.__runOne(u, c), [base + it.url, it.corners]);
    const diag = Math.hypot(o.width, o.height);
    Object.assign(row, { width: o.width, height: o.height, method: o.method, cornersUsed: o.used, timings: Object.fromEntries(Object.entries(o.timings).map(([k, v]) => [k, r1(v)])), matsAlive: o.matsAlive });
    if (it.corners) { const e = cornerError(o.detected, it.corners, o.width, o.height); Object.assign(row, { cornerPx: r1(e.px), cornerPct: r3(e.pctDiag), detected: e.detected }); }
    else Object.assign(row, { cornerPx: null, cornerPct: null, detected: null, cornerNote: 'not labelled yet' });
    row.detectedCorners = o.detected.map(p => p.map(v => Math.round(v)));
    if (it.text) {
      Object.assign(row, { werRaw: r3(wer(it.text, o.rawText)), werClean: r3(wer(it.text, o.cleanText)), cerRaw: r3(cer(it.text, o.rawText)), cerClean: r3(cer(it.text, o.cleanText)) });
      row.wordAccRaw = r3(1 - row.werRaw); row.wordAccClean = r3(1 - row.werClean);
    }
    row.ocrRawText = o.rawText.slice(0, 400); row.ocrCleanText = o.cleanText.slice(0, 400);
    console.log(row.cornerPct == null ? 'corners n/a' : `corner ${row.cornerPct}%`, `acc raw ${row.wordAccRaw} clean ${row.wordAccClean}`);
  } catch (e) { row.error = String(e.message || e); console.log('ERROR', row.error); }
  rows.push(row);
}
await browser.close(); server.close();

function summarise(rs) {
  const ok = rs.filter(r => !r.error), lab = ok.filter(r => r.detected !== null), txt = ok.filter(r => r.werRaw !== undefined);
  const stage = k => r1(median(ok.map(r => r.timings?.[k]).filter(v => v != null)));
  const m = k => txt.length ? r3(mean(txt.map(r => r[k]))) : null;
  return {
    n: rs.length, n_errors: rs.length - ok.length,
    corners: lab.length ? { n_labelled: lab.length, detected: lab.filter(r => r.detected).length, detectionRate: r3(lab.filter(r => r.detected).length / lab.length),
      meanPx: r1(mean(lab.map(r => r.cornerPx))), medianPx: r1(median(lab.map(r => r.cornerPx))), meanPctDiag: r3(mean(lab.map(r => r.cornerPct))), medianPctDiag: r3(median(lab.map(r => r.cornerPct))) } : 'not labelled yet',
    ocr: txt.length ? { n: txt.length, wordAccRaw: r3(1 - m('werRaw')), wordAccClean: r3(1 - m('werClean')), wordAccRawClipped: r3(mean(txt.map(r => Math.max(0, r.wordAccRaw)))), wordAccCleanClipped: r3(mean(txt.map(r => Math.max(0, r.wordAccClean)))), accNote: '1-WER can be negative when the reader invents words; Clipped = each image floored at 0 before averaging', cerRaw: m('cerRaw'), cerClean: m('cerClean'),
      cleanBetter: txt.filter(r => r.werClean < r.werRaw).length, cleanWorse: txt.filter(r => r.werClean > r.werRaw).length, same: txt.filter(r => r.werClean === r.werRaw).length } : 'not run',
    medianMs: { detect: stage('detect'), warp: stage('warp'), clean: stage('clean'), ocrRaw: stage('ocrRaw'), ocrClean: stage('ocrClean') },
  };
}
const by_source = {};
const grp = r => r.source.startsWith('web') ? 'web' : r.source;
for (const g of new Set(rows.map(grp))) by_source[g] = summarise(rows.filter(r => grp(r) === g));
const by_condition = {};
for (const c of new Set(rows.flatMap(r => r.conditions))) by_condition[c] = summarise(rows.filter(r => r.conditions.includes(c)));
const results = { date: new Date().toISOString().slice(0, 10), device, browser: browserName, opencv: info.version, n: rows.length, n_synthetic: rows.filter(r => r.synthetic).length,
  cornerLabelsUsed: rows.filter(r => r.cornersUsed === 'labelled').length, console_errors: errs, by_source, by_condition, summary: { ...summarise(rows), label: 'OVERALL, MIXED SET (own-photo + web + synthetic); read by_source for each part' }, rows };
fs.writeFileSync(path.join(ROOT, 'eval/results.json'), JSON.stringify(results, null, 1) + '\n');
console.log('\nsummary', JSON.stringify(results.summary), '\nby_source', JSON.stringify(by_source), '\nconsole errors:', errs.length);
