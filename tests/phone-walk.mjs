// tests/phone-walk.mjs: full phone flow in Chromium device emulation (owner: qa-tester).
// Presets: iPhone 13 and Pixel 7 from Playwright's device list. This is CHROMIUM with the device's viewport,
// touch and user agent. It is NOT Safari on a real iPhone; say so wherever this is reported.
// Run:  node tests/phone-walk.mjs              (starts tests/serve.mjs on a free port)
//       BASE_URL=https://boardsnap.netlify.app/ node tests/phone-walk.mjs
// Prints PASS / FAIL / SKIP per check with evidence. Exit 1 on any FAIL.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const SHOTS = '/tmp/claude-0/s/805831977312/scratchpad/qa/phone';
const BOARD = path.join(ROOT, 'testset', 'images', 'board-11.jpg'); // REAL phone photo (Pixel 8a EXIF), not synthetic
const SAMPLE = 'SYNTHETIC sample A (#btn-sample-a)';
const PRESETS = ['iPhone 13', 'Pixel 7'];
const results = [];
const line = (s, id, name, ev) => { results.push(s); console.log(`${s}  ${id}  ${name}  — ${ev}`); };
const check = (id, name, ok, ev) => line(ok ? 'PASS' : 'FAIL', id, name, ev);

const local = process.env.BASE_URL ? null : await serve(0);
const BASE = (process.env.BASE_URL || local.base).replace(/\/?$/, '/');
const ORIGIN = new URL(BASE).origin;
fs.mkdirSync(SHOTS, { recursive: true });

const txt = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.trim() : null; }, sel);
const tag = name => name.replace(/\s+/g, '-').toLowerCase();

async function walk(browser, preset) {
  const id = tag(preset);
  const ctx = await browser.newContext({ ...devices[preset], acceptDownloads: true });
  ctx.setDefaultTimeout(60000);
  const issues = [], third = [], bad = [];
  ctx.on('request', r => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && u.origin !== ORIGIN) third.push(r.url()); });
  ctx.on('response', r => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  ctx.on('requestfailed', r => bad.push(`requestfailed ${r.url()}`));
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') issues.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', e => issues.push(`[pageerror] ${e}`));
  const cdp = await ctx.newCDPSession(page);
  const touchDrag = async (x0, y0, x1, y1) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= 12; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / 12, y: y0 + ((y1 - y0) * i) / 12 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const sz = () => txt(page, '#image-size');
  const overflowAndTargets = () => page.evaluate(() => {
    const de = document.documentElement; const small = [];
    for (const el of document.querySelectorAll('button, a[href], .handle, input[type=range]')) {
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      if (cs.display === 'none' || cs.visibility === 'hidden' || !r.width || !r.height) continue;
      if (r.width < 44 || r.height < 44) small.push(`${el.id || el.className || el.tagName} ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return { overflow: de.scrollWidth > de.clientWidth, sw: de.scrollWidth, cw: de.clientWidth, small };
  });
  const step = async (stepId, name, fn) => { try { await fn(); } catch (e) { check(`${id}-${stepId}-threw`, `${preset}: ${name} did not complete`, false, `threw: ${String(e.message || e).split('\n')[0]}`); } };

  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await step('ready', `${preset}: engine ready`, async () => {
      await page.waitForFunction(() => /ready/i.test((document.getElementById('engine-status') || {}).textContent || ''), null, { timeout: 60000 });
      check(`${id}-ready`, `${preset}: engine ready`, true, `"${(await txt(page, '#engine-status'))}"`);
    });
    const cap = await page.getAttribute('#file-camera', 'capture');
    check(`${id}-capture`, `${preset}: #file-camera has capture attribute`, cap === 'environment', `capture="${cap}" accept="${await page.getAttribute('#file-camera', 'accept')}"`);
    const L0 = await overflowAndTargets();
    check(`${id}-input-layout`, `${preset}: input view no overflow, targets ≥ 44 px`, !L0.overflow && L0.small.length === 0,
      `scrollWidth ${L0.sw} / clientWidth ${L0.cw}; under 44 px: ${L0.small.join('; ') || 'none'}`);
    await page.screenshot({ path: path.join(SHOTS, `${id}-1-input.png`), fullPage: true });

    await step('sample', 'sample A', async () => {
      await page.tap('#btn-sample-a');
      await page.waitForFunction(() => /1600/.test((document.getElementById('image-size') || {}).textContent || ''), null, { timeout: 30000 });
      check(`${id}-sample`, `${preset}: sample A shows image (${SAMPLE})`, true, `#image-size="${await sz()}"`);
    });
    await page.tap('#btn-choose-another').catch(() => {});

    await step('upload', 'upload board-11', async () => {
      await page.waitForSelector('#file-input', { state: 'attached' });
      await page.setInputFiles('#file-input', BOARD);
      await page.waitForFunction(() => /your photo/i.test((document.getElementById('image-source') || {}).textContent || ''), null, { timeout: 60000 });
      await page.waitForFunction(() => /[1-9]\d*\s*×\s*[1-9]\d*/.test((document.getElementById('image-size') || {}).textContent || ''), null, { timeout: 60000 });
      const info = await page.evaluate(() => ({ size: document.getElementById('image-size').textContent.trim(), src: document.getElementById('image-source').textContent.trim(), corners: document.querySelectorAll('.handle').length }));
      check(`${id}-upload`, `${preset}: upload board-11.jpg (REAL 4032×2268 photo) shows image`, !!info.size, `#image-size="${info.size}" #image-source="${info.src}" handles=${info.corners}`);
      await page.screenshot({ path: path.join(SHOTS, `${id}-2-uploaded.png`), fullPage: true });
    });

    await step('camera', 'camera button opens the file chooser', async () => {
      await page.tap('#btn-choose-another').catch(() => {});
      await page.waitForSelector('#btn-camera', { state: 'visible' });
      const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 15000 }), page.tap('#btn-camera')]);
      check(`${id}-camera`, `${preset}: #btn-camera opens a file chooser (capture path)`, !!chooser, `chooser multiple=${chooser.isMultiple()}`);
      await chooser.setFiles(BOARD);
      await page.waitForFunction(() => /your photo|camera|photo/i.test((document.getElementById('image-source') || {}).textContent || ''), null, { timeout: 60000 });
      check(`${id}-camera-img`, `${preset}: photo from camera path shows image`, true, `#image-source="${await txt(page, '#image-source')}" #image-size="${await sz()}"`);
    });

    await step('drag', 'drag corner by touch', async () => {
      const h = page.locator('.handle').nth(0); await h.waitFor({ state: 'visible', timeout: 60000 });
      const b = await h.boundingBox(); const before = await txt(page, '#quad-poly');
      const x0 = b.x + b.width / 2, y0 = b.y + b.height / 2;
      await touchDrag(x0, y0, x0 + 24, y0 + 18);
      await page.waitForTimeout(300);
      const after = await page.getAttribute('#quad-poly', 'points');
      check(`${id}-drag`, `${preset}: corner drag by touch moves the quad`, after !== null && after !== before, `points before="${before}" after="${after}"`);
      await page.screenshot({ path: path.join(SHOTS, `${id}-3-dragged.png`), fullPage: true });
    });

    await step('mode', 'Original / Scanned toggle', async () => {
      await page.tap('#btn-view-original'); await page.waitForTimeout(300);
      const o = await page.getAttribute('#btn-view-original', 'aria-pressed');
      await page.tap('#btn-view-scanned'); await page.waitForTimeout(300);
      const s = await page.getAttribute('#btn-view-scanned', 'aria-pressed');
      check(`${id}-mode`, `${preset}: Original / Scanned toggles aria-pressed`, o === 'true' || s === 'true', `original=${o} scanned=${s}`);
    });

    await step('sliders', 'sliders move; fps keeps updating', async () => {
      await page.tap('#adjust summary').catch(() => {});
      await page.waitForFunction(() => !document.getElementById('sl-whiten').disabled, null, { timeout: 120000 });
      const framesP = page.evaluate(() => new Promise(res => { let n = 0; const end = performance.now() + 1500; const tick = () => { n++; if (performance.now() < end) requestAnimationFrame(tick); else res(n); }; requestAnimationFrame(tick); }));
      await page.evaluate(() => { const s = document.getElementById('sl-whiten'); s.value = '20'; s.dispatchEvent(new Event('input')); });
      const frames = await framesP;
      check(`${id}-sliders`, `${preset}: whiten slider accepts input; UI keeps drawing during the change`, frames >= 20, `rAF callbacks in 1.5 s: ${frames}; out-whiten="${await txt(page, '#out-whiten')}"; #fps="${await txt(page, '#fps')}"`);
    });

    await step('ocr', 'read text', async () => {
      await page.tap('#btn-ocr');
      const t0 = Date.now();
      const got = await page.waitForFunction(() => (document.getElementById('ocr-text') || {}).value.trim().length > 0, null, { timeout: 180000 }).then(() => true, () => false);
      const t = got ? await page.evaluate(() => document.getElementById('ocr-text').value.trim()) : '';
      if (!got) console.log(`      diag: #btn-ocr disabled=${await page.getAttribute('#btn-ocr', 'disabled')} #ocr-meta="${await txt(page, '#ocr-meta')}" #status="${await txt(page, '#status')}" #scan-error="${await txt(page, '#scan-error')}"`);
      check(`${id}-ocr`, `${preset}: Read text returns non-empty text`, t.length > 0, `${t.length} chars in #ocr-text.value after ${Date.now() - t0} ms: "${t.slice(0, 60).replace(/\n/g, ' ')}"`);
    });

    for (const [sel, ext] of [['#btn-dl-png', 'png'], ['#btn-dl-pdf', 'pdf'], ['#btn-dl-docx', 'docx'], ['#btn-dl-svg', 'svg'], ['#btn-dl-txt', 'txt']]) {
      await step(`dl-${ext}`, `export ${ext}`, async () => {
        const dis = await page.getAttribute(sel, 'disabled');
        if (dis !== null) { check(`${id}-dl-${ext}`, `${preset}: export ${ext} downloads`, false, `${sel} is disabled`); return; }
        const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.tap(sel)]);
        const p = await dl.path(); const size = fs.statSync(p).size;
        check(`${id}-dl-${ext}`, `${preset}: export ${ext} downloads`, dl.suggestedFilename().endsWith('.' + ext) && size > 0, `${dl.suggestedFilename()} ${size} bytes`);
      });
    }

    await step('save', 'Save to History, reload, Open', async () => {
      const enabled = await page.waitForFunction(() => !document.getElementById('btn-save').disabled, null, { timeout: 60000 }).then(() => true, () => false);
      if (!enabled) { check(`${id}-history`, `${preset}: Save to History becomes enabled`, false, `#btn-save still disabled; #save-error="${await txt(page, '#save-error-text')}" #status="${await txt(page, '#status')}"`); return; }
      await page.tap('#btn-save');
      const saved = await page.waitForFunction(() => /Saved to History/.test(((document.getElementById('status') || {}).textContent || '') + ' ' + ((document.getElementById('toast') || {}).textContent || '')), null, { timeout: 30000 }).then(() => true, () => false);
      if (!saved) console.log(`      diag: no "Saved to History" message; #save-error="${await txt(page, '#save-error-text')}" #status="${await txt(page, '#status')}"`);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => /ready/i.test((document.getElementById('engine-status') || {}).textContent || ''), null, { timeout: 60000 });
      await page.tap('#btn-history');
      const open = page.locator('#history-list button', { hasText: /^Open$/ }).first();
      const found = await open.waitFor({ state: 'visible', timeout: 20000 }).then(() => true, () => false);
      if (!found) { check(`${id}-history`, `${preset}: saved scan is in History after reload`, false, `no "Open" button in #history-list; #history-empty="${await txt(page, '#history-empty')}"`); return; }
      await open.tap();
      await page.waitForFunction(() => /1600|[1-9]\d*\s*×/.test((document.getElementById('image-size') || {}).textContent || ''), null, { timeout: 30000 }).catch(() => {});
      check(`${id}-history`, `${preset}: saved scan survives reload and Open shows it`, !!(await sz()), `#image-size="${await sz()}" #image-source="${await txt(page, '#image-source')}"`);
      await page.screenshot({ path: path.join(SHOTS, `${id}-4-reopened.png`), fullPage: true });
    });

    const L1 = await overflowAndTargets();
    check(`${id}-final-layout`, `${preset}: image view no overflow, controls and handles ≥ 44 px`, !L1.overflow && L1.small.length === 0,
      `scrollWidth ${L1.sw} / clientWidth ${L1.cw}; under 44 px: ${L1.small.join('; ') || 'none'}`);
    const fps = await txt(page, '#fps'); const mats = await txt(page, '#mats-alive');
    check(`${id}-mats`, `${preset}: #mats-alive reads 0`, /\b0\b/.test(mats || ''), `"${mats}"`);
    check(`${id}-fps`, `${preset}: fps meter visible`, !!fps && /\d/.test(fps), `"${fps}"`);
    check(`${id}-console`, `${preset}: console clean (errors and warnings)`, issues.length === 0, issues.join(' | ') || '0 entries');
    check(`${id}-third-party`, `${preset}: no third-party requests`, third.length === 0, third.join(', ') || 'same-origin only');
    check(`${id}-bad-responses`, `${preset}: no 4xx/5xx or failed requests`, bad.length === 0, bad.join(', ') || 'none');
  } finally {
    await ctx.close();
  }
}

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
try { for (const p of PRESETS) await walk(browser, p); }
finally { await browser.close(); if (local) local.server.close(); }
const f = results.filter(s => s === 'FAIL').length;
console.log(`\n${results.filter(s => s === 'PASS').length} PASS, ${f} FAIL  (base ${BASE}${local ? ' [local]' : ' [live]'}; Chromium device emulation, not real phones)`);
process.exit(f ? 1 : 0);
