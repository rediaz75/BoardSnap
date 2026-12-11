// End-to-end smoke test. Local:  node tests/smoke.mjs
// Live site:                     BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

let server = null;
let BASE = process.env.BASE_URL;
if (!BASE) { const s = await serve(); server = s.server; BASE = s.url; }
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  (' + extra + ')' : ''}`); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push(String(e)));

try {
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__boardsnap && window.__boardsnap.state.cvReady, null, { timeout: 90000 });
  check('OpenCV worker posts ready', true, await page.textContent('#cvStatus'));

  await page.selectOption('#sampleSelect', 'samples/sample-01.jpg');
  await page.waitForSelector('#cornerView:not([hidden])', { timeout: 30000 });
  const det = await page.evaluate(() => window.__boardsnap.state.detect);
  check('Sample loads and board is detected', !!det && !/whole image/.test(det.method), det && det.method);

  await page.click('#btnFlatten');
  await page.waitForSelector('#resultView:not([hidden])', { timeout: 30000 });
  await page.waitForFunction(() => window.__boardsnap.state.preview, null, { timeout: 30000 });
  const mats = await page.textContent('#mats');
  check('Flatten & clean shows a result', true);
  check('matsAlive is 0', mats.trim() === '0', 'mats=' + mats);
  const timingRows = await page.$$eval('#timings tbody tr', (r) => r.length);
  check('Pipeline timings are shown', timingRows >= 4, timingRows + ' rows');

  // slider burst: coalesced, UI keeps running
  for (let i = 0; i < 10; i++) await page.fill('#s_contrast', String(i * 5)).catch(() => {});
  await page.evaluate(() => { const el = document.getElementById('s_contrast'); el.value = '20'; el.dispatchEvent(new Event('input')); });
  await page.waitForTimeout(1500);
  check('Editor slider burst keeps matsAlive 0', (await page.textContent('#mats')).trim() === '0');

  await page.click('#btnOcr');
  await page.waitForFunction(() => window.__boardsnap.state.ocr && window.__boardsnap.state.ocr.words, null, { timeout: 120000 });
  const text = await page.inputValue('#textOut');
  const words = await page.$$eval('#textLayer .word', (w) => w.length);
  check('OCR returns text', text.trim().length > 5, JSON.stringify(text.slice(0, 60)));
  check('Selectable text layer is built', words > 0, words + ' words');

  for (const kind of ['png', 'jpg', 'svg', 'txt', 'md', 'docx', 'pdf', 'pdftext']) {
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click(`[data-export="${kind}"]`)]);
    const f = path.join(os.tmpdir(), 'bs-' + dl.suggestedFilename());
    await dl.saveAs(f);
    const size = fs.statSync(f).size;
    check(`Export ${kind}`, size > 20, `${dl.suggestedFilename()} ${size} B`);
  }

  await page.waitForTimeout(1200); // autosave debounce
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__boardsnap && window.__boardsnap.state.cvReady, null, { timeout: 90000 });
  await page.click('#btnHistory');
  await page.waitForSelector('#historyList li button', { timeout: 10000 });
  const items = await page.$$eval('#historyList li', (l) => l.length);
  check('History survives a refresh (IndexedDB)', items >= 1, items + ' sessions');
  await page.click('#historyList li [data-act="open"]');
  await page.waitForSelector('#resultView:not([hidden])', { timeout: 30000 });
  const restoredText = await page.inputValue('#textOut');
  check('Reopened session restores the text', restoredText.trim().length > 5);

  const how = await ctx.newPage();
  await how.goto(new URL('how-it-works.html', BASE).href, { waitUntil: 'load' });
  await how.waitForTimeout(1500);
  const scoreText = await how.textContent('body');
  check('How-it-works page loads', /How it works/i.test(scoreText));

  // offline: service worker must be able to reopen the app
  await page.waitForTimeout(2000);
  const swOk = await page.evaluate(async () => !!(navigator.serviceWorker && await navigator.serviceWorker.getRegistration()));
  check('Service Worker registered', swOk);
  if (swOk) {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.__boardsnap && window.__boardsnap.state.cvReady, null, { timeout: 60000 }).catch(() => {});
    const offReady = await page.evaluate(() => !!(window.__boardsnap && window.__boardsnap.state.cvReady));
    check('App reopens offline', offReady);
    await ctx.setOffline(false);
  }

  const relevant = consoleErrors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to fetch/.test(e));
  check('Console has no errors', relevant.length === 0, relevant.slice(0, 3).join(' | '));
} catch (e) {
  check('Unexpected exception', false, e.message);
} finally {
  await browser.close();
  if (server) server.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
