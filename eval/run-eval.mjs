// Run the evaluation in headless Chromium and write eval/results.json + failure-case images.
//   node eval/run-eval.mjs            (all labelled images)
//   LIMIT=3 node eval/run-eval.mjs    (quick check)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../tests/serve.mjs';
import { mean, median } from './metrics.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));

const { server, url } = await serve();
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() !== 'error') process.stdout.write(m.text().startsWith('synthetic') || m.text().startsWith('real') || m.text().startsWith('board') ? m.text() + '\n' : ''); else console.error('console error:', m.text()); });
await page.goto(`${url}eval/eval.html${process.env.LIMIT ? '?limit=' + process.env.LIMIT : ''}`);
await page.waitForFunction(() => window.__evalDone, null, { timeout: 60 * 60 * 1000, polling: 2000 });
const err = await page.evaluate(() => window.__evalError);
if (err) { console.error('Evaluation failed:', err); process.exit(1); }
const rows = await page.evaluate(() => window.__evalRows);
const env = await page.evaluate(() => window.__evalEnv);
await browser.close(); server.close();

const outDir = path.join(HERE, 'images');
fs.mkdirSync(outDir, { recursive: true });
const saveJpg = (dataUrl, name) => { fs.writeFileSync(path.join(outDir, name), Buffer.from(dataUrl.split(',')[1], 'base64')); return 'eval/images/' + name; };

const summarize = (rs) => ({
  n: rs.length,
  detected: rs.filter((r) => r.detected).length,
  cornerErrPct: { mean: +mean(rs.map((r) => r.cornerErrPct)).toFixed(2), median: +median(rs.map((r) => r.cornerErrPct)).toFixed(2) },
  cornerErrPx: { mean: +mean(rs.map((r) => r.cornerErrPx)).toFixed(1), median: +median(rs.map((r) => r.cornerErrPx)).toFixed(1) },
  wordAcc: Object.fromEntries(['raw', 'cleaned', 'cleanedTrueCorners'].map((k) => [k, +mean(rs.map((r) => r.ocr[k].wordAcc)).toFixed(3)])),
  cer: Object.fromEntries(['raw', 'cleaned', 'cleanedTrueCorners'].map((k) => [k, +mean(rs.map((r) => r.ocr[k].cer)).toFixed(3)])),
});
const messy = (r) => r.conditions.some((c) => /messy|handwriting-messy|cursive/.test(c));
const results = {
  runAt: new Date().toISOString(),
  environment: { ...env, note: 'Headless Chromium in a Linux cloud container (no GPU). Phone timings are measured separately.' },
  thresholds: { detectionSuccess: 'mean corner error < 3 % of the image diagonal' },
  all: summarize(rows),
  bySource: Object.fromEntries([...new Set(rows.map((r) => r.source))].map((s) => [s, summarize(rows.filter((r) => r.source === s))])),
  confusion: {
    rows: ['neat writing', 'messy writing'], cols: ['board found', 'board missed'],
    counts: [[rows.filter((r) => !messy(r) && r.detected).length, rows.filter((r) => !messy(r) && !r.detected).length],
      [rows.filter((r) => messy(r) && r.detected).length, rows.filter((r) => messy(r) && !r.detected).length]],
  },
  timingsMedianMs: Object.fromEntries(['detect', 'warp', 'cleanup', 'process', 'ocr', 'total'].map((k) => [k, Math.round(median(rows.map((r) => r.ms[k])))])),
  maxMatsAlive: Math.max(...rows.map((r) => r.matsAlive)),
  images: rows.map((r) => {
    const base = r.file.replace(/\.[a-z]+$/i, '');
    const o = { ...r, overlay: saveJpg(r.overlay, base + '-corners.jpg'), cleanedThumb: saveJpg(r.cleanedThumb, base + '-cleaned.jpg') };
    return o;
  }),
};
// failure-case explanations are written by a person after looking at the images: eval/failures.json
const failPath = path.join(HERE, 'failures.json');
results.failures = fs.existsSync(failPath) ? JSON.parse(fs.readFileSync(failPath, 'utf8')) : [];
fs.writeFileSync(path.join(HERE, 'results.json'), JSON.stringify(results, null, 1));
console.log('\nSummary:', JSON.stringify({ all: results.all, bySource: Object.keys(results.bySource), timings: results.timingsMedianMs, maxMatsAlive: results.maxMatsAlive }, null, 1));
