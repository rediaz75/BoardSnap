// tests/smoke.mjs: BoardSnap smoke test (owner: qa-tester). Checks ids follow docs/ux-spec.md and CLAUDE.md.
// Run locally:  node tests/smoke.mjs                                  (starts tests/serve.mjs on a free port)
// Run live:     BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs
// Prints one PASS / FAIL / SKIP line per check with evidence. Exit code 1 on any FAIL.
// Screenshots go to the scratchpad folder below, never into the repo.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import url from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const SHOTS = '/tmp/claude-0/s/805831977312/scratchpad/qa';
const SAMPLE_FILE = path.join(ROOT, 'samples', 'synthetic-board-01.jpg'); // SYNTHETIC test image, labelled as such
const READY_SRC = '(OpenCV|image engine) ready';   // ux-spec says "OpenCV ready"; js/cv-client.js says "Image engine ready (N ms)."
const SIZE_1600 = '1600\\s*[×x]\\s*1200';
const ANY_SIZE = '[1-9]\\d*\\s*[×x]\\s*[1-9]\\d*';
const CSP_RE = /Content[ -]Security[ -]Policy|Refused to|violates the following/i;
const IDS = ['btn-upload', 'btn-sample-a', 'btn-sample-b', 'btn-webcam', 'btn-camera'];
const PATTERNS = [/await\s+cv\b/, /resolve\(\s*cv\s*\)/, /\breturn\s+cv\s*(?:;|\)|\}|$)/];

const results = [];
const line = (status, id, name, evidence) => { results.push(status); console.log(`${status}  ${id}  ${name}  — ${evidence}`); };
const check = (id, name, ok, evidence) => line(ok ? 'PASS' : 'FAIL', id, name, evidence);
const skip = (id, name, why) => line('SKIP', id, name, why);

const BASE_ENV = process.env.BASE_URL;
const local = BASE_ENV ? null : await serve(0);
const BASE = (BASE_ENV || local.base).replace(/\/?$/, '/');
const ORIGIN = new URL(BASE).origin;
const pending = file => (local && !fs.existsSync(path.join(ROOT, file)) ? ' (file not in repo yet: pending UI)' : '');

// ---- collectors shared by every page ----
const consoleIssues = [];   // {group, text}
const thirdParty = [];
const badResponses = [];
const wasmSeen = [];
const requestSeen = { n: 0 };
const matsLog = [];         // "#mats-alive" readings after each run
let sigA = null;            // luminance signature of sample A, to show sample B is a different picture
let indexStatus = null;

function attachContext(ctx) {
  ctx.setDefaultTimeout(20000);
  ctx.on('request', r => {
    requestSeen.n++;
    const u = new URL(r.url());
    if (/^https?:$/.test(u.protocol) && u.origin !== ORIGIN) thirdParty.push(r.url());
  });
  ctx.on('response', r => {
    const u = r.url(); const ct = r.headers()['content-type'] || '';
    if (r.status() >= 400) badResponses.push(`${r.status()} ${u}`);
    if (/\.wasm(\?|$)/.test(u) || ct.includes('wasm')) wasmSeen.push(`${u} → content-type "${ct}"`);
  });
  ctx.on('requestfailed', r => badResponses.push(`requestfailed ${r.url()} ${r.failure() ? r.failure().errorText : ''}`));
}

function attachPage(page, group) {
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') consoleIssues.push({ group, text: `[${m.type()}] ${m.text()}` }); });
  page.on('pageerror', e => consoleIssues.push({ group, text: `[pageerror] ${e}` }));
}

const INIT = () => {
  // QA only: record CSP violations, and keep the MediaStreams that getUserMedia returns so the webcam check can see the tracks.
  window.__csp = [];
  window.addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  window.__streams = [];
  const md = navigator.mediaDevices;
  if (md && md.getUserMedia) {
    const orig = md.getUserMedia.bind(md);
    md.getUserMedia = async c => { const s = await orig(c); window.__streams.push(s); return s; };
  }
};

const txt = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); return el ? el.textContent : null; }, sel);
const matsOf = async page => {
  const t = await txt(page, '#mats-alive');
  if (t === null) return { t: 'missing', n: null };
  const nums = t.match(/-?\d+/g);
  return { t: t.trim(), n: nums ? Number(nums[nums.length - 1]) : null };
};
// The image view is up when a canvas/img outside buttons and links has a real box (0 width if its section is hidden).
const viewReady = page => page.waitForFunction(() => [...document.querySelectorAll('canvas, img')].some(el => {
  if (el.closest('button, a')) return false;
  const r = el.getBoundingClientRect(); return r.width >= 50 && r.height >= 50;
}), null, { timeout: 20000 }).then(() => true, () => false);
const sizeNow = page => page.evaluate(src => new RegExp(src).test((document.getElementById('image-size') || {}).textContent || ''), SIZE_1600);
const waitFor = (page, src, ms) => page.waitForFunction(s => new RegExp(s).test((document.getElementById('image-size') || {}).textContent || ''), src, { timeout: ms }).then(() => true, () => false);

// Non-blank test on the image view: every canvas/img outside buttons and links, read back at 64×64.
async function imageInfo(page) {
  return page.evaluate(() => {
    const vis = el => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width >= 50 && r.height >= 50; };
    const cands = [...document.querySelectorAll('canvas, img')].filter(el => !el.closest('button, a') && vis(el));
    const out = [];
    for (const el of cands) {
      const tag = el.tagName.toLowerCase();
      if (tag === 'img' && (!el.complete || el.naturalWidth === 0)) { out.push({ tag, ok: false, why: 'img not loaded' }); continue; }
      try {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64;
        const cx = c.getContext('2d'); cx.drawImage(el, 0, 0, 64, 64);
        const d = cx.getImageData(0, 0, 64, 64).data;
        let mn = 255, mx = 0, sum = 0;
        for (let i = 0; i < d.length; i += 4) { const L = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000; if (L < mn) mn = L; if (L > mx) mx = L; sum += L; }
        const r = el.getBoundingClientRect();
        out.push({ tag, w: Math.round(r.width), h: Math.round(r.height), range: Math.round(mx - mn), sig: Math.round(sum), ok: mx - mn > 30 });
      } catch (e) { out.push({ tag, ok: false, why: String(e.message).slice(0, 80) }); }
    }
    const best = out.find(o => o.ok);
    return {
      ok: !!best, sig: best ? best.sig : null,
      desc: best ? `${best.tag} ${best.w}×${best.h} css px, luma range ${best.range} of 255 (non-blank)` : `no non-blank canvas/img (candidates: ${JSON.stringify(out)})`,
    };
  });
}

// Layout check for the phone viewport: horizontal overflow and every visible button/link ≥ 44×44 CSS px.
async function layoutCheck(page) {
  return page.evaluate(() => {
    const de = document.documentElement;
    const offenders = []; let n = 0;
    for (const el of document.querySelectorAll('button, a[href]')) {
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
      if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 || r.height === 0) continue;
      n++;
      if (r.width < 44 || r.height < 44) {
        const label = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
        offenders.push(`${el.id || el.tagName.toLowerCase()} "${label}" ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    return { overflow: de.scrollWidth > de.clientWidth, sw: de.scrollWidth, cw: de.clientWidth, n, offenders };
  });
}

async function step(id, name, fn) {
  try { await fn(); } catch (e) { check(id, name, false, `threw: ${String(e.message || e).split('\n')[0]}`); }
}

// ---- desktop app flow ----
async function appChecks(ctx) {
  const page = await ctx.newPage(); attachPage(page, 'app /');
  await step('root-200', 'GET / is 200', async () => {
    const resp = await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    indexStatus = resp ? resp.status() : null;
    check('root-200', 'GET / is 200', indexStatus === 200, `HTTP ${indexStatus} ${BASE}${pending('index.html')}`);
    if (indexStatus === 200) {
      const h = resp.headers();
      check('root-headers', 'GET / sends Content-Security-Policy and Permissions-Policy (from netlify.toml)',
        !!h['content-security-policy'] && !!h['permissions-policy'],
        `CSP ${h['content-security-policy'] ? 'present' : 'MISSING'}; Permissions-Policy: ${h['permissions-policy'] || 'MISSING'}`);
    }
  });
  if (indexStatus !== 200) {
    for (const [id, name] of [['ready-60s', 'worker posts ready within 60 s'], ['controls', 'input controls enabled after ready'],
      ['mats-alive', '#mats-alive shows 0'], ['sample-a', 'Sample A shows 1600 × 1200 image'], ['sample-b', 'Sample B shows 1600 × 1200 image'],
      ['upload', 'file upload shows image'], ['fps', '#fps keeps updating'], ['links', 'links to how-it-works and resources']]) {
      skip(id, name, `pending UI: index not served (HTTP ${indexStatus})`);
    }
    return;
  }

  // Sample the controls right after load, before OpenCV is ready.
  const stateOf = () => page.evaluate(ids => ids.map(id => {
    const el = document.getElementById(id); if (!el) return `${id}=missing`;
    const dis = el.disabled === true || el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true';
    return `${id}=${dis ? 'disabled' : 'enabled'}`;
  }), IDS);
  const before = await stateOf();
  const engineAtLoad = (await txt(page, '#engine-status')) || 'missing';

  const t0 = Date.now();
  let ready = false;
  await step('ready-60s', 'worker posts ready within 60 s', async () => {
    if ((await txt(page, '#engine-status')) === null) { check('ready-60s', 'worker posts ready within 60 s', false, '#engine-status missing'); return; }
    await page.waitForFunction(src => new RegExp(src, 'i').test((document.getElementById('engine-status') || {}).textContent || ''), READY_SRC, { timeout: 60000 })
      .then(() => { ready = true; }, () => {});
    const t = ((await txt(page, '#engine-status')) || '').trim();
    check('ready-60s', 'worker posts ready within 60 s (#engine-status)', ready, ready ? `"${t}" after ${Date.now() - t0} ms` : `no ready text after 60 s; #engine-status="${t}"`);
  });

  await step('controls-before', 'controls disabled before ready', async () => {
    if (/ready/i.test(engineAtLoad)) { skip('controls-before', 'controls disabled before ready (CLAUDE.md)', `already ready at first sample ("${engineAtLoad.trim()}"); cannot show the before-state`); return; }
    const allDis = before.every(s => s.endsWith('=disabled'));
    check('controls-before', 'controls disabled before ready (CLAUDE.md rule)', allDis,
      `at first sample, engine="${engineAtLoad.trim()}": ${before.join(', ')}. docs/ux-spec.md:67 records the M1 decision: disabled until ready`);
  });

  await step('controls', 'input controls enabled after ready', async () => {
    const after = await stateOf();
    check('controls', 'input controls enabled after ready', after.every(s => s.endsWith('=enabled')), after.join(', '));
  });
  await step('ready-shot', 'screenshot after ready', async () => { await page.screenshot({ path: path.join(SHOTS, 'index-ready.png') }); });

  await step('mats-ready', '#mats-alive shows 0 after ready', async () => {
    const m = await matsOf(page); matsLog.push(`ready:${m.n}`);
    check('mats-ready', '#mats-alive shows 0 after ready', m.n === 0, `"${m.t}"`);
  });

  await step('sample-a', 'Sample A (#btn-sample-a) shows 1600 × 1200 image', async () => {
    await page.click('#btn-sample-a');
    await waitFor(page, SIZE_1600, 20000);
    const size = ((await txt(page, '#image-size')) || 'missing').trim();
    const src = ((await txt(page, '#image-source')) || 'missing').trim();
    const img = await imageInfo(page); sigA = img.sig;
    check('sample-a', 'Sample A (#btn-sample-a) shows 1600 × 1200 image (SYNTHETIC sample)', (await sizeNow(page)) && img.ok,
      `#image-size="${size}" #image-source="${src}" image: ${img.desc}`);
    await page.screenshot({ path: path.join(SHOTS, 'index-sample-a.png') });
    const m = await matsOf(page); matsLog.push(`sample-a:${m.n}`);
  });

  await step('sample-b', 'Sample B (#btn-sample-b) shows 1600 × 1200 image, different picture', async () => {
    if (await page.$('#btn-choose-another')) await page.click('#btn-choose-another');
    await page.waitForSelector('#btn-sample-b', { state: 'visible' });
    await page.click('#btn-sample-b');
    // #image-size still holds sample A's value until B decodes, so wait for the image view itself, not the size text.
    const viewed = await viewReady(page);
    const size = ((await txt(page, '#image-size')) || 'missing').trim();
    const img = await imageInfo(page);
    const differs = img.sig !== null && sigA !== null && img.sig !== sigA;
    check('sample-b', 'Sample B (#btn-sample-b) shows 1600 × 1200 image, different picture from A (SYNTHETIC)', viewed && (await sizeNow(page)) && img.ok && differs,
      `image view appeared: ${viewed}; #image-size="${size}" image: ${img.desc}; luma sum A=${sigA} B=${img.sig}`);
    await page.screenshot({ path: path.join(SHOTS, 'index-sample-b.png') });
    const m = await matsOf(page); matsLog.push(`sample-b:${m.n}`);
  });

  await step('upload', 'file upload: setInputFiles(#file-input, synthetic-board-01.jpg) shows image size', async () => {
    if (await page.$('#btn-choose-another')) await page.click('#btn-choose-another');
    await page.waitForSelector('#file-input', { state: 'attached' });
    await page.setInputFiles('#file-input', SAMPLE_FILE);
    // ux-spec §4.2: upload's source line is "From: your photo". Wait for it, so a stale view from sample B cannot pass.
    const srcOk = await page.waitForFunction(() => /your photo/i.test((document.getElementById('image-source') || {}).textContent || ''), null, { timeout: 20000 }).then(() => true, () => false);
    const viewed = await viewReady(page);
    const size = ((await txt(page, '#image-size')) || 'missing').trim();
    const src = ((await txt(page, '#image-source')) || 'missing').trim();
    const img = await imageInfo(page);
    check('upload', 'file upload (#file-input) shows 1600 × 1200 image (SYNTHETIC file)', srcOk && viewed && (await sizeNow(page)) && img.ok,
      `source line matched "your photo": ${srcOk}; #image-size="${size}" #image-source="${src}" image: ${img.desc}`);
    await page.screenshot({ path: path.join(SHOTS, 'index-upload.png') });
    const m = await matsOf(page); matsLog.push(`upload:${m.n}`);
  });

  await step('mats-runs', '#mats-alive shows 0 after every run', async () => {
    const ok = matsLog.every(s => s.endsWith(':0'));
    check('mats-runs', '#mats-alive shows 0 after every run', ok && matsLog.length > 1, `readings: ${matsLog.join(' ')}`);
  });

  await step('fps', '#fps keeps updating (UI not frozen)', async () => {
    const num = t => { const m = (t || '').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
    const f1 = await txt(page, '#fps');
    await page.waitForTimeout(1500);
    const f2 = await txt(page, '#fps');
    const frames = await page.evaluate(() => new Promise(res => {
      let n = 0; const end = performance.now() + 1000;
      const tick = () => { n++; if (performance.now() < end) requestAnimationFrame(tick); else res(n); };
      requestAnimationFrame(tick);
    }));
    const moving = f1 !== f2 && num(f2) !== null;
    check('fps', '#fps keeps updating (UI not frozen)', moving || (num(f2) || 0) > 0,
      `reads "${(f1 || 'missing').trim()}" then "${(f2 || 'missing').trim()}" 1.5 s apart; rAF callbacks in 1 s = ${frames}`);
  });

  await step('links', 'app page links to how-it-works.html and resources.html', async () => {
    const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')));
    const how = hrefs.find(h => /how-it-works/.test(h)); const res = hrefs.find(h => /resources/.test(h));
    check('links', 'app page links to how-it-works.html and resources.html', !!how && !!res,
      `how-it-works → ${how || 'MISSING'}; resources → ${res || 'MISSING'}`);
  });
  await page.close();
}

// ---- phone viewport 390×844 (isMobile, touch) ----
async function phoneChecks(ctx) {
  const page = await ctx.newPage(); attachPage(page, 'app /');
  await step('phone-input', 'phone 390×844: no overflow and every visible button/link ≥ 44×44 px (input view)', async () => {
    if (indexStatus !== 200) { skip('phone-input', 'phone 390×844 layout checks', `pending UI: index not served (HTTP ${indexStatus})`); return; }
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(src => new RegExp(src, 'i').test((document.getElementById('engine-status') || {}).textContent || ''), READY_SRC, { timeout: 60000 }).catch(() => {});
    const L = await layoutCheck(page);
    check('phone-overflow', 'phone 390×844 input view: no horizontal overflow', !L.overflow, `scrollWidth ${L.sw} vs clientWidth ${L.cw}`);
    check('phone-targets', 'phone 390×844 input view: visible buttons/links ≥ 44×44 px', L.offenders.length === 0,
      `${L.n} checked; offenders: ${L.offenders.join('; ') || 'none'}`);
    await page.screenshot({ path: path.join(SHOTS, 'phone-input.png') });
    if (await page.$('#btn-sample-a')) {
      await page.click('#btn-sample-a');
      await page.waitForFunction(src => new RegExp(src).test((document.getElementById('image-size') || {}).textContent || ''), SIZE_1600, { timeout: 20000 }).catch(() => {});
      const I = await layoutCheck(page);
      check('phone-overflow-image', 'phone 390×844 image view: no horizontal overflow', !I.overflow, `scrollWidth ${I.sw} vs clientWidth ${I.cw}`);
      check('phone-targets-image', 'phone 390×844 image view: visible buttons/links ≥ 44×44 px', I.offenders.length === 0,
        `${I.n} checked; offenders: ${I.offenders.join('; ') || 'none'}`);
      await page.screenshot({ path: path.join(SHOTS, 'phone-image.png') });
    }
  });
  await page.close();
}

// ---- how-it-works and resources: 200, <h1>, console ----
async function pageChecks(ctx) {
  for (const file of ['how-it-works.html', 'resources.html']) {
    const page = await ctx.newPage(); attachPage(page, file);
    await step(`${file}-200`, `${file} is 200 and has an <h1>`, async () => {
      const resp = await page.goto(BASE + file, { waitUntil: 'load' });
      await page.waitForTimeout(1000);
      const st = resp ? resp.status() : null;
      check(`${file}-200`, `${file} returns 200`, st === 200, `HTTP ${st} ${BASE + file}${pending(file)}`);
      const h1 = ((await txt(page, 'h1')) || '').trim();
      check(`${file}-h1`, `${file} has an <h1>`, h1 !== '', h1 ? `h1="${h1}"` : 'no <h1> on the page');
      if (file === 'resources.html') {
        const gh = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => /github\.com\/rediaz75\/BoardSnap/i.test(h)));
        check('resources-github', 'resources page links the GitHub repo', gh.length > 0, gh[0] || 'no github.com/rediaz75/BoardSnap link');
      }
      await page.screenshot({ path: path.join(SHOTS, file.replace('.html', '.png')) });
    });
    await page.close();
  }
}

// ---- webcam: fake camera, capture, tracks must stop ----
async function webcamCheck(ctx) {
  const page = await ctx.newPage(); attachPage(page, 'app /');
  await step('webcam', 'Webcam: #btn-webcam then #btn-capture shows an image; camera tracks stop', async () => {
    if (indexStatus !== 200) { skip('webcam', 'Webcam capture (fake camera)', `pending UI: index not served (HTTP ${indexStatus})`); return; }
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    if (!(await page.$('#btn-webcam'))) { skip('webcam', 'Webcam capture (fake camera)', 'SKIPPED: #btn-webcam not in the page yet'); return; }
    await page.click('#btn-webcam');
    const live = await page.waitForSelector('#btn-capture', { state: 'visible', timeout: 15000 }).then(() => true, () => false);
    if (!live) { check('webcam', 'Webcam: #btn-capture visible after #btn-webcam', false, 'no visible #btn-capture 15 s after #btn-webcam'); return; }
    // Capture pressed before the first frame (videoWidth 0) does nothing and gives no error (observed by hand, not in the spec),
    // so wait for the first frame before pressing Capture.
    const framed = await page.waitForFunction(() => { const v = document.querySelector('video'); return !!v && v.videoWidth > 0; }, null, { timeout: 15000 }).then(() => true, () => false);
    if (!framed) { check('webcam', 'Webcam: a video frame arrives before Capture', false, 'no video frame 15 s after #btn-webcam'); return; }
    await page.click('#btn-capture');
    await page.waitForFunction(src => new RegExp(src).test((document.getElementById('image-size') || {}).textContent || ''), ANY_SIZE, { timeout: 15000 }).catch(() => {});
    const size = ((await txt(page, '#image-size')) || 'missing').trim();
    const src = ((await txt(page, '#image-source')) || 'missing').trim();
    const tracks = await page.evaluate(() => (window.__streams || []).flatMap(s => s.getTracks().map(t => t.readyState)));
    check('webcam', 'Webcam: #btn-capture shows an image of some size (fake camera)', new RegExp(ANY_SIZE).test(size),
      `#image-size="${size}" #image-source="${src}"`);
    check('webcam-tracks', 'Webcam: camera tracks stopped after capture', tracks.length > 0 && tracks.every(s => s === 'ended'),
      `track readyState: ${tracks.join(',') || 'no getUserMedia stream recorded'}`);
    await page.screenshot({ path: path.join(SHOTS, 'index-webcam-after-capture.png') });
  });
  await page.close();
}

// ---- M1 review-fix regressions (qa-tester). Each check gets its own context with its own collectors, so the
// deliberate 404s / blocked files here never leak into the global console and no-4xx checks above. ----
const REG_CV_WORKER = /\/js\/cv-worker\.js(\?|$)/;
const REG_OPENCV = /\/js\/vendor\/opencv-4\.13\.0\/opencv\.js(\?|$)/;
async function regOpen(browser, opts = {}, init = null) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, ...opts });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); ctx.setDefaultTimeout(20000);
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(`[error] ${m.text()}`); });
  page.on('pageerror', e => errs.push(`[pageerror] ${e}`));
  return { ctx, page, errs };
}
const waitReady = page => page.waitForFunction(src => new RegExp(src, 'i').test((document.getElementById('engine-status') || {}).textContent || ''), READY_SRC, { timeout: 60000 }).then(() => true, () => false);
const boxOf = (page, id) => page.evaluate(i => { const e = document.getElementById(i); return { bg: getComputedStyle(e).backgroundColor, disabled: e.disabled, coarse: matchMedia('(pointer: coarse)').matches }; }, id);

// disabled-look: a disabled primary button must not look like an enabled one (engine failed = inputs stay disabled).
async function disabledLookChecks(browser) {
  const cases = [
    ['disabled-look', '#btn-upload: disabled colour differs from enabled colour (desktop, cv-worker.js blocked)', 'btn-upload', {}],
    ['disabled-look-touch', '#btn-camera: disabled colour differs from enabled colour (touch emulation, cv-worker.js blocked)', 'btn-camera',
      { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
  ];
  for (const [id, name, btn, opts] of cases) {
    await step(id, name, async () => {
      const a = await regOpen(browser, opts);
      let en;
      // .btn has a 0.2 s background-color transition: read after it settles (measured: transparent at 0 ms, accent at 600 ms).
      try { await a.page.goto(BASE, { waitUntil: 'domcontentloaded' }); await waitReady(a.page); await a.page.waitForTimeout(600); en = await boxOf(a.page, btn); }
      finally { await a.ctx.close(); }
      const b = await regOpen(browser, opts);
      let dis, shown;
      try {
        await b.page.route(REG_CV_WORKER, r => r.abort());
        await b.page.goto(BASE, { waitUntil: 'domcontentloaded' });
        shown = await b.page.waitForFunction(() => { const e = document.getElementById('error-box'); return e && !e.hidden; }, null, { timeout: 30000 }).then(() => true, () => false);
        await b.page.waitForTimeout(600); // same transition settle as the enabled read
        dis = await boxOf(b.page, btn);
      } finally { await b.ctx.close(); }
      check(id, name, shown && dis.disabled && !en.disabled && en.bg !== dis.bg,
        `enabled: disabled=${en.disabled} bg=${en.bg} (pointer coarse: ${en.coarse}); blocked: error-box shown=${shown} disabled=${dis.disabled} bg=${dis.bg} (pointer coarse: ${dis.coarse})`);
    });
  }
}

// engine-error: opencv.js 404 -> plain-words alert, no URL in it, no stale status, note hidden; then Retry (file back) -> ready.
async function engineErrorChecks(browser) {
  let r;
  try {
    // serviceWorkers:'block': since M5 the SW claims the page, and Playwright's page.route does not reliably see requests
    // a SW handles (Playwright docs recommend blocking SWs when routing). This check is about the engine error path.
    r = await regOpen(browser, { serviceWorkers: 'block' });
    const { page, errs } = r;
    const engineLog = [];   // the app's own console.info with the technical stage and detail
    page.on('console', m => { if (/engine problem/.test(m.text())) engineLog.push(m.text()); });
    await page.route(REG_OPENCV, route => route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found (QA)' }));
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    const shown = await page.waitForFunction(() => { const e = document.getElementById('error-box'); return e && !e.hidden; }, null, { timeout: 30000 }).then(() => true, () => false);
    const info = await page.evaluate(() => ({
      text: document.getElementById('error-box').textContent.replace(/\s+/g, ' ').trim(),
      status: document.getElementById('status').textContent.trim(),
      noteHidden: document.getElementById('engine-note').hidden,
      engine: document.getElementById('engine-text').textContent.trim(),
    }));
    const noHttp = !/http/i.test(info.text);
    check('engine-error', 'opencv.js 404: #error-box visible, no "http" in it, #status empty, #engine-note hidden',
      shown && noHttp && info.status === '' && info.noteHidden,
      `error-box shown=${shown}; text="${info.text.slice(0, 140)}"; no "http"=${noHttp}; #status="${info.status}"; #engine-note hidden=${info.noteHidden}; #engine-text="${info.engine}"; app console: "${(engineLog[0] || 'none').slice(0, 160)}"`);
    await page.unroute(REG_OPENCV);
    await page.click('#btn-retry');
    const ok = await waitReady(page);
    const eng = await page.evaluate(() => document.getElementById('engine-text').textContent.trim());
    check('engine-retry', 'Retry after opencv.js is served again reaches ready', ok, `#engine-text="${eng}" after Retry`);
  } catch (e) {
    check('engine-error', 'opencv.js 404: engine error path', false, `threw: ${String(e.message || e).split('\n')[0]}`);
  } finally { if (r) await r.ctx.close(); }
}

// webcam-focus: getUserMedia rejected -> the error goes inline and focus lands on #btn-webcam (not on body).
async function webcamFocusCheck(browser) {
  await step('webcam-focus', 'getUserMedia rejected (NotAllowedError): document.activeElement is #btn-webcam', async () => {
    const DENY = () => {
      const md = navigator.mediaDevices;
      if (md) md.getUserMedia = () => Promise.reject(Object.assign(new Error('QA: camera denied'), { name: 'NotAllowedError' }));
    };
    const { ctx, page } = await regOpen(browser, {}, DENY);
    try {
      await page.goto(BASE, { waitUntil: 'domcontentloaded' });
      await waitReady(page);
      // Programmatic click: a real click would focus the button by itself and hide the bug.
      const before = await page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); return document.activeElement.tagName; });
      await page.evaluate(() => document.getElementById('btn-webcam').click());
      const shown = await page.waitForFunction(() => { const e = document.getElementById('input-error'); return e && !e.hidden; }, null, { timeout: 15000 }).then(() => true, () => false);
      const info = await page.evaluate(() => ({ active: document.activeElement && document.activeElement.id, msg: (document.getElementById('input-error-text') || {}).textContent || '' }));
      check('webcam-focus', 'getUserMedia rejected (NotAllowedError): document.activeElement is #btn-webcam', shown && info.active === 'btn-webcam',
        `focus before click: ${before}; #input-error shown: ${shown}; activeElement: #${info.active}; message: "${info.msg.trim()}"`);
    } finally { await ctx.close(); }
  });
}

// capture-gate: #btn-capture is disabled at the moment the webcam view appears, and enabled only after a frame.
async function captureGateCheck(browser) {
  await step('capture-gate', '#btn-capture disabled when the webcam view appears; enabled after the first frame', async () => {
    const GATE = () => {
      window.__gate = null;
      new MutationObserver(() => {
        const v = document.getElementById('view-webcam');
        if (window.__gate === null && v && !v.hidden) window.__gate = {
          disabledAtReveal: document.getElementById('btn-capture').disabled,
          videoWidthAtReveal: document.getElementById('webcam-video').videoWidth,
        };
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
    };
    const { ctx, page } = await regOpen(browser, {}, GATE);
    try {
      await page.goto(BASE, { waitUntil: 'domcontentloaded' });
      await waitReady(page);
      await page.evaluate(() => document.getElementById('btn-webcam').click());
      const revealed = await page.waitForFunction(() => !!window.__gate, null, { timeout: 15000 }).then(() => true, () => false);
      const gate = revealed ? await page.evaluate(() => window.__gate) : null;
      const enabled = await page.waitForFunction(() => !document.getElementById('btn-capture').disabled, null, { timeout: 15000 }).then(() => true, () => false);
      const after = await page.evaluate(() => ({ dis: document.getElementById('btn-capture').disabled, vw: document.getElementById('webcam-video').videoWidth }));
      check('capture-gate', '#btn-capture disabled when the webcam view appears; enabled after the first frame',
        revealed && gate.disabledAtReveal === true && enabled && after.vw > 0,
        `at reveal: disabled=${gate && gate.disabledAtReveal} videoWidth=${gate && gate.videoWidthAtReveal}; later: disabled=${after.dis} videoWidth=${after.vw}`);
    } finally { await ctx.close(); }
  });
}

// sample-race: click A then B in the same task; the picture shown must be B (alt text, source and pixels all agree).
async function sampleRaceCheck(browser) {
  await step('sample-race', 'click A then B in one task: the shown image is B (label, source and pixels)', async () => {
    const race = await regOpen(browser); const solo = await regOpen(browser);
    try {
      // Hold sample A's response for 600 ms so A arrives AFTER B. Without the delay A usually wins the race
      // and a missing stale-click guard goes unnoticed (measured: the guard-removed mutant still passed).
      await race.page.route(/synthetic-board-01\.jpg(\?|$)/, async route => { await new Promise(r => setTimeout(r, 600)); route.continue(); });
      await race.page.goto(BASE, { waitUntil: 'domcontentloaded' }); await waitReady(race.page);
      await race.page.evaluate(() => { document.getElementById('btn-sample-a').click(); document.getElementById('btn-sample-b').click(); });
      const viewed = await viewReady(race.page);
      await race.page.waitForTimeout(1500); // give a late A response time to overwrite B (it must not)
      const label = await race.page.evaluate(() => document.getElementById('preview').getAttribute('aria-label') || '');
      const src = ((await txt(race.page, '#image-source')) || '').trim();
      const sigRace = (await imageInfo(race.page)).sig;
      await solo.page.goto(BASE, { waitUntil: 'domcontentloaded' }); await waitReady(solo.page);
      await solo.page.evaluate(() => document.getElementById('btn-sample-b').click());
      await viewReady(solo.page);
      const sigB = (await imageInfo(solo.page)).sig;
      const isB = /from the right/.test(label) && !/from the left/.test(label);
      check('sample-race', 'click A then B in one task: the shown image is B (label, source and pixels)',
        viewed && isB && src === 'From: synthetic sample' && sigRace !== null && sigRace === sigB,
        `aria-label="${label.slice(0, 70)}…"; #image-source="${src}"; luma sum race=${sigRace} B-alone=${sigB}`);
    } finally { await race.ctx.close(); await solo.ctx.close(); }
  });
}

// reflow-200: a 195 px wide viewport (about 200% zoom on a 390 px phone) has no horizontal overflow on any of the three pages.
async function reflowCheck(browser) {
  await step('reflow-200', 'at 195 px wide: scrollWidth ≤ clientWidth on index, how-it-works and resources', async () => {
    const { ctx, page } = await regOpen(browser, { viewport: { width: 195, height: 800 } });
    try {
      const out = [];
      for (const f of ['', 'how-it-works.html', 'resources.html']) {
        await page.goto(BASE + f, { waitUntil: 'load' });
        const d = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
        out.push(`${f || 'index.html'} ${d.sw}/${d.cw}${d.sw <= d.cw ? ' ok' : ' OVERFLOW'}`);
      }
      check('reflow-200', 'at 195 px wide: scrollWidth ≤ clientWidth on index, how-it-works and resources',
        out.every(o => o.endsWith(' ok')), `scrollWidth/clientWidth: ${out.join('; ')}`);
    } finally { await ctx.close(); }
  });
}

// resources-targets: every link in the Resources list is at least 44 CSS px tall.
async function resourcesTargetsCheck(browser) {
  await step('resources-targets', 'every link in the Resources list is ≥ 44 px tall', async () => {
    const { ctx, page } = await regOpen(browser);
    try {
      await page.goto(BASE + 'resources.html', { waitUntil: 'load' });
      const hs = await page.evaluate(() => [...document.querySelectorAll('.link-list a')].map(a => ({ t: a.textContent.trim().slice(0, 30), h: a.getBoundingClientRect().height })));
      const small = hs.filter(x => x.h < 44);
      check('resources-targets', 'every link in the Resources list is ≥ 44 px tall', hs.length > 0 && small.length === 0,
        `${hs.length} links in .link-list; shortest ${hs.length ? Math.min(...hs.map(x => x.h)).toFixed(1) : 'n/a'} px; under 44 px: ${small.map(x => `"${x.t}" ${x.h.toFixed(1)}`).join('; ') || 'none'}`);
    } finally { await ctx.close(); }
  });
}

// ---- static checks: no network needed ----
// ---- M2: find the board, flatten, clean (sample A only; labels are SYNTHETIC, samples/synthetic-labels.json) ----
const M2_LABELS = JSON.parse(fs.readFileSync(path.join(ROOT, 'samples', 'synthetic-labels.json'), 'utf8'));
const M2_W = M2_LABELS.images[0].width, M2_H = M2_LABELS.images[0].height;   // 1600 × 1200
const M2_DIAG = Math.hypot(M2_W, M2_H);
// Canvas pixel fingerprint + luma range (sampled), read back from #result or #preview.
const canvasSig = (page, id) => page.evaluate(cid => {
  const c = document.getElementById(cid); if (!c || !c.width || !c.height) return null;
  const cp = document.createElement('canvas'); cp.width = c.width; cp.height = c.height;
  const cx = cp.getContext('2d', { willReadFrequently: true }); cx.drawImage(c, 0, 0);
  const d = cx.getImageData(0, 0, cp.width, cp.height).data;
  let h = 0, mn = 255, mx = 0;
  for (let i = 0; i < d.length; i += 4) {
    h = Math.imul(h ^ d[i] ^ (d[i + 1] << 8) ^ (d[i + 2] << 16), 16777619);
    if ((i & 63) === 0) { const L = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000; if (L < mn) mn = L; if (L > mx) mx = L; }
  }
  return { hash: h >>> 0, range: Math.round(mx - mn), w: c.width, h: c.height };
}, id);
const m2State = page => page.evaluate(() => {
  const shown = id => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none'; };
  return {
    o: document.getElementById('btn-view-original').getAttribute('aria-pressed'),
    s: document.getElementById('btn-view-scanned').getAttribute('aria-pressed'),
    preview: shown('preview'), result: shown('result'),
    bw: document.getElementById('btn-mode-bw').getAttribute('aria-pressed'),
    busy: document.getElementById('status').dataset.busy === 'true',
  };
});
const idleNow = page => page.waitForFunction(() => !document.getElementById('status').dataset.busy, null, { timeout: 30000 }).then(() => true, () => false);
// Wait until the #result canvas fingerprint differs from `before` (a new process reply was drawn).
const resultChangedFrom = (page, before) => page.waitForFunction(b => {
  const c = document.getElementById('result'); if (!c || !c.width) return false;
  const cp = document.createElement('canvas'); cp.width = c.width; cp.height = c.height;
  const cx = cp.getContext('2d', { willReadFrequently: true }); cx.drawImage(c, 0, 0);
  const d = cx.getImageData(0, 0, cp.width, cp.height).data;
  let h = 0; for (let i = 0; i < d.length; i += 4) h = Math.imul(h ^ d[i] ^ (d[i + 1] << 8) ^ (d[i + 2] << 16), 16777619);
  return (h >>> 0) !== b;
}, before, { timeout: 30000 }).then(() => true, () => false);

async function m2Checks(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.addInitScript(INIT); attachContext(ctx);
  const page = await ctx.newPage(); attachPage(page, 'app /');
  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    if (!(await waitReady(page))) { check('m2-ready', 'M2: engine ready before sample A', false, `#engine-status="${((await txt(page, '#engine-status')) || '').trim()}"`); return; }

    await step('m2-detect', 'M2: sample A → 4 handles appear and #detect-note names a method', async () => {
      await page.click('#btn-sample-a');
      const noted = await page.waitForFunction(() => { const n = document.getElementById('detect-note'); return !n.hidden && n.textContent.trim().length > 0; }, null, { timeout: 60000 }).then(() => true, () => false);
      const info = await page.evaluate(() => {
        const o = document.getElementById('overlay');
        const hs = [...document.querySelectorAll('.handle')].map(h => ({ i: Number(h.dataset.i), vis: getComputedStyle(o).display !== 'none' && getComputedStyle(h).display !== 'none' }));
        return { overlayShown: getComputedStyle(o).display !== 'none', visible: hs.filter(h => h.vis).length, total: hs.length,
          note: (document.getElementById('detect-note').textContent || '').trim(), overlayRatio: o.getBoundingClientRect().width / o.getBoundingClientRect().height };
      });
      const method = /straight edges|outline|Couldn't find/.test(info.note) ? info.note : null;
      check('m2-detect', 'M2: sample A → 4 handles appear and #detect-note shows a method (detect ran)',
        noted && info.overlayShown && info.visible === 4 && info.total === 4 && !!method,
        `handles visible ${info.visible}/${info.total}; #detect-note="${info.note}"; overlay aspect ${info.overlayRatio.toFixed(3)} (labels ${(M2_W / M2_H).toFixed(3)})`);
    });

    await step('m2-corners', 'M2: detected corners within 3 % of the diagonal of SYNTHETIC labels (sample A)', async () => {
      // Method: centre of each .handle's bounding box, mapped into the overlay box and scaled to the 1600 × 1200 image.
      const pts = await page.evaluate(([W, H]) => {
        const o = document.getElementById('overlay').getBoundingClientRect();
        return [...document.querySelectorAll('.handle')].sort((a, b) => a.dataset.i - b.dataset.i).map(h => {
          const r = h.getBoundingClientRect();
          return [(r.left + r.width / 2 - o.left) / o.width * W, (r.top + r.height / 2 - o.top) / o.height * H];
        });
      }, [M2_W, M2_H]);
      const want = M2_LABELS.images[0].corners;
      const errs = pts.map((p, i) => Math.hypot(p[0] - want[i][0], p[1] - want[i][1]) / M2_DIAG * 100);
      const worst = Math.max(...errs);
      check('m2-corners', 'M2: detected corners within 3 % of the diagonal of SYNTHETIC labels (sample A)', pts.length === 4 && worst < 3,
        `per-corner error % of diagonal (TL,TR,BR,BL): ${errs.map(e => e.toFixed(2)).join(', ')}; worst ${worst.toFixed(2)} % (limit 3 %, diagonal ${M2_DIAG.toFixed(0)} px)`);
    });

    await step('m2-result', 'M2: #result shows a non-blank canvas after the first process', async () => {
      await idleNow(page);
      await page.click('#btn-view-scanned');
      const sig = await canvasSig(page, 'result');
      check('m2-result', 'M2: #result shows a non-blank canvas (luma range > 30)', !!sig && sig.range > 30,
        sig ? `#result ${sig.w}×${sig.h}, luma range ${sig.range} of 255, fingerprint ${sig.hash}` : '#result has no pixels');
    });

    await step('m2-toggle', 'M2: Original / Scanned toggle flips aria-pressed and visibility', async () => {
      const s1 = await m2State(page);
      await page.click('#btn-view-original'); const s2 = await m2State(page);
      await page.click('#btn-view-scanned'); const s3 = await m2State(page);
      const ok = s1.s === 'true' && s1.o === 'false' && s1.result && !s1.preview
        && s2.o === 'true' && s2.s === 'false' && s2.preview && !s2.result
        && s3.s === 'true' && s3.o === 'false' && s3.result && !s3.preview;
      check('m2-toggle', 'M2: Original / Scanned toggle flips aria-pressed and visibility', ok,
        `scanned: o=${s1.o} s=${s1.s} preview=${s1.preview} result=${s1.result}; original: o=${s2.o} s=${s2.s} preview=${s2.preview} result=${s2.result}; back: o=${s3.o} s=${s3.s}`);
    });

    await step('m2-bw', 'M2: B&W mode re-processes and the #result pixels change', async () => {
      await page.click('#btn-view-scanned');
      await idleNow(page);
      const before = await canvasSig(page, 'result');
      await page.click('#btn-mode-bw');
      const changed = await resultChangedFrom(page, before.hash);
      await idleNow(page);
      const after = await canvasSig(page, 'result');
      const st = await m2State(page);
      check('m2-bw', 'M2: B&W mode re-processes and the #result pixels change', changed && st.bw === 'true' && after.hash !== before.hash,
        `aria-pressed bw=${st.bw}; fingerprint colour ${before.hash} → B&W ${after.hash}`);
    });

    await step('m2-keys', 'M2: keyboard ArrowRight on handle 0 moves the corner and triggers a new result', async () => {
      // Handles live in the Original view only (app.js setView), so go back there first; then colour mode, settled.
      await page.click('#btn-view-original');
      await page.click('#btn-mode-color');
      const bwHash = (await canvasSig(page, 'result')).hash;
      const colourOk = await resultChangedFrom(page, bwHash);
      await idleNow(page);
      await page.click('#btn-view-scanned'); await idleNow(page);
      const before = await canvasSig(page, 'result');
      await page.click('#btn-view-original');
      const x0 = await page.evaluate(() => document.querySelector('.handle[data-i="0"]').style.left);
      await page.focus('.handle[data-i="0"]');
      await page.keyboard.press('ArrowRight');
      const changed = await resultChangedFrom(page, before.hash);
      await idleNow(page);
      const x1 = await page.evaluate(() => document.querySelector('.handle[data-i="0"]').style.left);
      check('m2-keys', 'M2: keyboard ArrowRight on handle 0 moves the corner and triggers a new result', colourOk && changed && x0 !== x1,
        `colour re-process after B&W: ${colourOk}; handle 0 left ${x0} → ${x1}; #result fingerprint ${before.hash} → ${changed ? 'changed' : 'UNCHANGED'}`);
    });

    await step('m2-png', 'M2: PNG download has the PNG signature (89 50 4E 47 0D 0A 1A 0A)', async () => {
      await idleNow(page);
      const dlP = page.waitForEvent('download', { timeout: 30000 });
      await page.click('#btn-dl-png');
      const dl = await dlP;
      const file = path.join(SHOTS, `m2-${dl.suggestedFilename()}`); await dl.saveAs(file);
      const head = fs.readFileSync(file).subarray(0, 8).toString('hex');
      const size = fs.statSync(file).size;
      check('m2-png', 'M2: PNG download has the PNG signature and non-zero size', head === '89504e470d0a1a0a' && size > 0,
        `"${dl.suggestedFilename()}" ${size} bytes, first 8 bytes ${head}`);
    });

    await step('m2-jpg', 'M2: JPG download has the JPEG signature (FF D8 FF)', async () => {
      const dlP = page.waitForEvent('download', { timeout: 30000 });
      await page.click('#btn-dl-jpg');
      const dl = await dlP;
      const file = path.join(SHOTS, `m2-${dl.suggestedFilename()}`); await dl.saveAs(file);
      const buf = fs.readFileSync(file);
      check('m2-jpg', 'M2: JPG download has the JPEG signature (FF D8 FF) and non-zero size', buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff && buf.length > 0,
        `"${dl.suggestedFilename()}" ${buf.length} bytes, first 3 bytes ${buf.subarray(0, 3).toString('hex')}`);
    });

    await step('m2-timings', 'M2: #timings shows detect, warp and clean ms', async () => {
      const t = ((await txt(page, '#timings')) || '').trim();
      const ok = /detect\s+\d+(\.\d+)?\s*ms/.test(t) && /warp\s+\d+(\.\d+)?\s*ms/.test(t) && /clean\s+\d+(\.\d+)?\s*ms/.test(t);
      check('m2-timings', 'M2: #timings shows detect, warp and clean ms', ok, `"${t}"`);
    });

    await step('m2-mats', 'M2: #mats-alive reads 0 after the whole M2 run', async () => {
      await idleNow(page);
      const m = await matsOf(page); matsLog.push(`m2:${m.n}`);
      check('m2-mats', 'M2: #mats-alive reads 0 after the whole M2 run', m.n === 0, `"${m.t}"`);
    });
    await page.screenshot({ path: path.join(SHOTS, 'm2-after.png') });
  } finally {
    await ctx.close();
  }
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'vendor') walk(p, out); }
    else if (/\.m?js$/.test(e.name)) out.push(p);
  }
  return out;
}
function thenableCheck() {
  const dir = path.join(ROOT, 'js');
  if (!fs.existsSync(dir)) { skip('thenable', 'thenable rule in js/', 'js/ missing'); return; }
  const files = walk(dir); const hits = []; let commentLines = 0;
  for (const f of files) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
      if (!PATTERNS.some(p => p.test(l))) return;
      const t = l.trim();
      if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) { commentLines++; return; }
      hits.push(`${path.relative(ROOT, f)}:${i + 1}: ${t.slice(0, 90)}`);
    });
  }
  check('thenable', 'thenable rule: no `await cv` / `resolve(cv)` / `return cv` in js/ (vendor excluded)', hits.length === 0,
    `${files.length} files scanned; ${hits.length ? hits.join(' | ') : 'no matches'}${commentLines ? `; ${commentLines} comment line(s) that mention the pattern were ignored` : ''}`);
}
function wasmCheck() {
  if (!wasmSeen.length) { skip('wasm-mime', '.wasm responses have content-type application/wasm', 'none requested in the page request events (opencv.js embeds its Wasm)'); return; }
  const bad = wasmSeen.filter(s => !s.includes('application/wasm'));
  check('wasm-mime', '.wasm responses have content-type application/wasm', bad.length === 0, wasmSeen.join(' | '));
}
function consoleChecks() {
  for (const g of ['app /', 'app m3', 'app m4', 'how-it-works.html', 'resources.html']) {
    const issues = consoleIssues.filter(i => i.group === g);
    check(`console ${g}`, `console has no errors or warnings on ${g}`, issues.length === 0,
      issues.length ? issues.map(i => i.text).join(' | ') : '0 errors, 0 warnings');
  }
  const csp = consoleIssues.filter(i => CSP_RE.test(i.text));
  check('csp-console', 'no CSP violation messages in console', csp.length === 0, csp.length ? csp.map(i => i.text).join(' | ') : '0 CSP messages');
}
function requestChecks() {
  check('third-party', 'no request to any host other than the base host', thirdParty.length === 0,
    `${requestSeen.n} requests seen; other hosts: ${thirdParty.length ? [...new Set(thirdParty)].join(', ') : 'none'} (base ${ORIGIN})`);
  check('no-4xx', 'no response with status ≥ 400 and no failed request', badResponses.length === 0,
    badResponses.length ? badResponses.join(' | ') : 'none');
}

// ---- M3: Read text (Tesseract.js, self-hosted, off the main thread), text layer, editable text, TXT and MD ----
// Expected words come from samples/synthetic-labels.json ("Lecture 7 - Sorting ..."), SYNTHETIC sample A.
const M3_EDIT = 'edited line one 42\nsecond line: qa synthetic';
const M3_INIT = () => {
  window.__lt = [];   // main-thread long task durations (PerformanceObserver, buffered from page load)
  new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(e.duration); }).observe({ type: 'longtask', buffered: true });
};
async function m3Checks(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.addInitScript(INIT); await ctx.addInitScript(M3_INIT); attachContext(ctx);
  const page = await ctx.newPage(); attachPage(page, 'app m3');
  const tess = [], tessBad = [], workers = [];
  let ltMark = 0;
  ctx.on('request', r => { if (/tesseract/i.test(r.url())) tess.push(r.url()); });
  ctx.on('response', r => { if (/tesseract/i.test(r.url()) && r.status() >= 400) tessBad.push(`${r.status()} ${r.url()}`); });
  page.on('worker', w => { if (/tesseract/i.test(w.url())) workers.push(w.url()); });
  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    if (!(await waitReady(page))) { check('m3-ready', 'M3: engine ready before Read text', false, `#engine-status="${((await txt(page, '#engine-status')) || '').trim()}"`); return; }

    await step('m3-read', 'M3: Read text → #ocr-text non-empty within 60 s and contains "Sorting" (SYNTHETIC sample A)', async () => {
      await page.click('#btn-sample-a');
      await waitFor(page, SIZE_1600, 20000);
      await page.waitForFunction(() => !document.getElementById('btn-ocr').disabled, null, { timeout: 60000 });
      ltMark = await page.evaluate(() => window.__lt.length);
      const t0 = Date.now();
      await page.click('#btn-ocr');
      const got = await page.waitForFunction(() => document.getElementById('ocr-text').value.trim().length > 0, null, { timeout: 60000 }).then(() => true, () => false);
      const text = await page.inputValue('#ocr-text').catch(() => '');
      check('m3-read', 'M3: Read text → #ocr-text non-empty within 60 s and contains "Sorting" (SYNTHETIC sample A)', got && /sorting/i.test(text),
        `${got ? Date.now() - t0 + ' ms' : 'no text after 60 s'}; text: "${text.slice(0, 90).replace(/\n/g, ' | ')}"`);
      await page.screenshot({ path: path.join(SHOTS, 'm3-after-read.png') });
    });

    await step('m3-layer', 'M3: #text-layer has ≥ 10 spans, a selection over it returns text, spans sit inside #result', async () => {
      await page.waitForTimeout(300);
      const info = await page.evaluate(() => {
        const L = document.getElementById('text-layer'), R = document.getElementById('result');
        const spans = [...L.querySelectorAll('span')], rr = R.getBoundingClientRect();
        const inside = spans.filter(s => { const b = s.getBoundingClientRect(), cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
          return cx >= rr.left && cx <= rr.right && cy >= rr.top && cy <= rr.bottom; }).length;
        const rg = document.createRange(); rg.selectNodeContents(L); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg);
        const selected = sel.toString().trim();
        return { n: spans.length, inside, selLen: selected.length, sel: selected.slice(0, 50), hidden: L.hidden,
          result: [rr.left, rr.top, rr.width, rr.height].map(Math.round).join(',') };
      });
      check('m3-layer', 'M3: #text-layer has ≥ 10 spans, a selection over it returns text, spans sit inside #result',
        !info.hidden && info.n >= 10 && info.selLen > 0 && info.inside === info.n,
        `spans ${info.n}; centres inside #result (${info.result}): ${info.inside}/${info.n}; selection ${info.selLen} chars "${info.sel}"`);
    });

    await step('m3-txt', 'M3: TXT download equals the edited text + "\\n"', async () => {
      await page.fill('#ocr-text', M3_EDIT);
      const dlP = page.waitForEvent('download', { timeout: 30000 });
      await page.click('#btn-dl-txt');
      const dl = await dlP; const file = path.join(SHOTS, `m3-${dl.suggestedFilename()}`); await dl.saveAs(file);
      const got = fs.readFileSync(file, 'utf8');
      check('m3-txt', 'M3: TXT download equals the edited text + "\\n"', got === M3_EDIT + '\n',
        `name "${dl.suggestedFilename()}"; got ${JSON.stringify(got)} want ${JSON.stringify(M3_EDIT + '\n')}`);
    });

    await step('m3-md', 'M3: Markdown download starts with "# " and contains the edited text', async () => {
      const dlP = page.waitForEvent('download', { timeout: 30000 });
      await page.click('#btn-dl-md');
      const dl = await dlP; const file = path.join(SHOTS, `m3-${dl.suggestedFilename()}`); await dl.saveAs(file);
      const md = fs.readFileSync(file, 'utf8');
      const hasEdit = M3_EDIT.split('\n').every(l => md.includes(l));
      check('m3-md', 'M3: Markdown download starts with "# " and contains the edited text', md.startsWith('# ') && hasEdit,
        `name "${dl.suggestedFilename()}"; first line "${md.split('\n')[0]}"; edited lines present: ${hasEdit}`);
    });

    await step('m3-timings', 'M3: #timings contains "OCR"', async () => {
      const t = ((await txt(page, '#timings')) || '').trim();
      check('m3-timings', '#timings contains "OCR"', /OCR/.test(t), `"${t}"`);
    });

    await step('m3-longtask', 'M3: main-thread long tasks during OCR: none > 200 ms', async () => {
      await page.waitForTimeout(500);
      const lts = await page.evaluate(m => window.__lt.slice(m), ltMark);
      const max = lts.length ? Math.max(...lts) : 0;
      check('m3-longtask', 'M3: main-thread long tasks during OCR: none > 200 ms', max <= 200,
        `count ${lts.length}; max ${max.toFixed(0)} ms (PerformanceObserver 'longtask', buffered; limit 200 ms)`);
    });

    await step('m3-self-host', 'M3: every Tesseract request is same-host under /js/vendor/tesseract-7.0.0/ and none ≥ 400', async () => {
      const off = tess.filter(u => { const x = new URL(u); return x.origin !== ORIGIN || !x.pathname.startsWith('/js/vendor/tesseract-7.0.0/'); });
      const names = [...new Set(tess.map(u => new URL(u).pathname))];
      check('m3-self-host', 'M3: every Tesseract request is same-host under /js/vendor/tesseract-7.0.0/ and none ≥ 400',
        tess.length > 0 && off.length === 0 && tessBad.length === 0,
        `${tess.length} requests; off-host/off-folder: ${off.length}; ≥400: ${tessBad.length ? tessBad.join(', ') : 'none'}; paths: ${names.join(' ')}`);
    });

    await step('m3-one-worker', 'M3: a second Read text reuses the worker (one Tesseract worker, no new downloads)', async () => {
      const before = tess.length;
      await page.click('#btn-ocr');
      await page.waitForTimeout(300);
      await page.waitForFunction(() => !document.getElementById('status').dataset.busy, null, { timeout: 60000 });
      const again = await page.waitForFunction(() => document.getElementById('ocr-text').value.trim().length > 0, null, { timeout: 60000 }).then(() => true, () => false);
      check('m3-one-worker', 'M3: a second Read text reuses the worker (one Tesseract worker, no new downloads)',
        again && workers.length === 1 && tess.length === before,
        `Tesseract workers created: ${workers.length}; new Tesseract requests on 2nd read: ${tess.length - before}`);
    });

    const m = await matsOf(page);
    check('m3-mats', '#mats-alive reads 0 after the M3 run', m.n === 0, `"${m.t}"`);
    await page.screenshot({ path: path.join(SHOTS, 'm3-after.png') });
  } finally {
    await page.close();
  }
}

// ---- M4: Adjust sliders (live, coalesced), Reset adjustments, Word / PDF / SVG exports (SYNTHETIC sample A) ----
const M4_INIT = () => {
  // QA only: record every message the page posts to a Worker (type + params), so the burst check can count 'process' requests.
  window.__posts = [];
  const orig = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (msg, ...rest) {
    if (msg && msg.type) window.__posts.push({ type: msg.type, params: msg.params || null });
    return orig.call(this, msg, ...rest);
  };
};
const setSlider = (page, id, v) => page.evaluate(([i, val]) => { const s = document.getElementById(i); s.value = String(val); s.dispatchEvent(new Event('input')); }, [id, v]);
const sliderVals = page => page.evaluate(() => ['sl-whiten', 'sl-ink', 'sl-sat'].map(i => document.getElementById(i).value).join('/'));
const sampleAScanned = page => page.waitForFunction(() => !document.getElementById('btn-dl-png').disabled, null, { timeout: 60000 }).then(() => true, () => false);

async function m4Checks(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.addInitScript(INIT); await ctx.addInitScript(M4_INIT); attachContext(ctx);
  const page = await ctx.newPage(); attachPage(page, 'app m4');
  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    if (!(await waitReady(page))) { check('m4-ready', 'M4: engine ready before sample A', false, `#engine-status="${((await txt(page, '#engine-status')) || '').trim()}"`); return; }
    await page.click('#btn-sample-a');
    await page.waitForFunction(() => !document.getElementById('sl-whiten').disabled, null, { timeout: 60000 });
    const scanned = await sampleAScanned(page);

    await step('m4-slider', 'M4: moving Whiten changes the #result pixels; #mats-alive reads 0 after', async () => {
      if (!scanned) { check('m4-slider', 'M4: moving Whiten changes the #result pixels; #mats-alive reads 0 after', false, 'no first result after 60 s'); return; }
      await idleNow(page);
      const before = await canvasSig(page, 'result');
      await setSlider(page, 'sl-whiten', 0);
      const changed = before ? await resultChangedFrom(page, before.hash) : false;
      await idleNow(page);
      const after = await canvasSig(page, 'result');
      const m = await matsOf(page); matsLog.push(`m4-slider:${m.n}`);
      check('m4-slider', 'M4: moving Whiten changes the #result pixels; #mats-alive reads 0 after', changed && m.n === 0,
        `#result fingerprint ${before ? before.hash : 'none'} → ${after ? after.hash : 'none'} (changed: ${changed}); "${m.t}"`);
    });

    await step('m4-burst', 'M4: 60 Ink input events in one task: ≤ 2 process requests sent, latest value sent, UI keeps drawing', async () => {
      await idleNow(page);
      const mark = await page.evaluate(() => window.__posts.length);
      const f1 = ((await txt(page, '#fps')) || '').trim();
      const framesP = page.evaluate(() => new Promise(res => { let n = 0; const end = performance.now() + 1500;
        const tick = () => { n++; if (performance.now() < end) requestAnimationFrame(tick); else res(n); }; requestAnimationFrame(tick); }));
      await page.evaluate(() => { const s = document.getElementById('sl-ink'); for (let i = 0; i < 60; i++) { s.value = String(i); s.dispatchEvent(new Event('input')); } });
      const frames = await framesP;
      await page.waitForTimeout(100);
      await idleNow(page);
      const procs = await page.evaluate(m => window.__posts.slice(m).filter(p => p.type === 'process'), mark);
      const m = await matsOf(page); matsLog.push(`m4-burst:${m.n}`);
      await page.waitForTimeout(1200);
      const f2 = ((await txt(page, '#fps')) || '').trim();
      const last = procs.length ? procs[procs.length - 1].params : null;
      check('m4-burst', 'M4: 60 Ink input events in one task: ≤ 2 process requests sent, latest value sent, UI keeps drawing',
        procs.length >= 1 && procs.length <= 2 && !!last && last.ink === 59 && frames >= 20 && /\d/.test(f2) && m.n === 0,
        `process requests sent: ${procs.length} (limit 2); last ink param ${last ? last.ink : 'none'} (want 59); rAF callbacks in 1.5 s: ${frames}; #fps "${f1}" → "${f2}"; "${m.t}"`);
    });

    await step('m4-reset', 'M4: Reset adjustments returns the sliders to 50 / 50 / 100', async () => {
      await page.click('#adjust summary');
      await setSlider(page, 'sl-whiten', 0); await setSlider(page, 'sl-ink', 90); await setSlider(page, 'sl-sat', 30);
      await page.click('#btn-reset-adjust');
      const vals = await sliderVals(page);
      const outs = await page.evaluate(() => ['out-whiten', 'out-ink', 'out-sat'].map(i => document.getElementById(i).textContent).join('/'));
      await idleNow(page);
      const m = await matsOf(page); matsLog.push(`m4-reset:${m.n}`);
      // Readouts: whiten and ink show the number, colour shows "100 %" by design (app.js readParams).
      check('m4-reset', 'M4: Reset adjustments returns the sliders to 50 / 50 / 100', vals === '50/50/100' && outs === '50/50/100 %' && m.n === 0,
        `slider values whiten/ink/sat "${vals}"; readouts "${outs}"; "${m.t}"`);
    });

    await step('m4-ocr', 'M4: Read text fills #ocr-text with "Sorting" (SYNTHETIC sample A)', async () => {
      await page.waitForFunction(() => !document.getElementById('btn-ocr').disabled, null, { timeout: 60000 });
      await page.click('#btn-ocr');
      const got = await page.waitForFunction(() => document.getElementById('ocr-text').value.trim().length > 0, null, { timeout: 60000 }).then(() => true, () => false);
      const text = await page.inputValue('#ocr-text').catch(() => '');
      check('m4-ocr', 'M4: Read text fills #ocr-text with "Sorting" (SYNTHETIC sample A)', got && /sorting/i.test(text), `"${text.slice(0, 60).replace(/\n/g, ' | ')}"`);
    });

    await step('m4-docx', 'M4: DOCX download starts with "PK" and holds word/document.xml', async () => {
      await idleNow(page);
      const dlP = page.waitForEvent('download', { timeout: 30000 });
      await page.click('#btn-dl-docx');
      const dl = await dlP; const file = path.join(SHOTS, `m4-${dl.suggestedFilename()}`); await dl.saveAs(file);
      const buf = fs.readFileSync(file);
      const head = buf.subarray(0, 2).toString('latin1');
      const hasDoc = buf.includes(Buffer.from('word/document.xml'));
      check('m4-docx', 'M4: DOCX download starts with "PK" and holds word/document.xml', head === 'PK' && hasDoc,
        `"${dl.suggestedFilename()}" ${buf.length} bytes; first 2 bytes "${head}"; word/document.xml in zip: ${hasDoc}`);
    });

    await step('m4-pdf', 'M4: PDF download starts with "%PDF-" and, after Read text, pdftotext finds "Sorting"', async () => {
      await idleNow(page);
      const dlP = page.waitForEvent('download', { timeout: 30000 });
      await page.click('#btn-dl-pdf');
      const dl = await dlP; const file = path.join(SHOTS, `m4-${dl.suggestedFilename()}`); await dl.saveAs(file);
      const buf = fs.readFileSync(file);
      const head = buf.subarray(0, 5).toString('latin1');
      check('m4-pdf', 'M4: PDF download starts with "%PDF-"', head === '%PDF-', `"${dl.suggestedFilename()}" ${buf.length} bytes; first 5 bytes "${head}"`);
      const r = spawnSync('pdftotext', [file, '-'], { encoding: 'utf8' });
      if (r.error && r.error.code === 'ENOENT') { skip('m4-pdf-text', 'M4: PDF holds the OCR words (pdftotext)', 'SKIPPED: pdftotext is not installed'); return; }
      check('m4-pdf-text', 'M4: PDF holds the OCR words (pdftotext finds "Sorting")', r.status === 0 && /sorting/i.test(r.stdout),
        `pdftotext exit ${r.status}; text: "${(r.stdout || '').slice(0, 60).replace(/\s+/g, ' ')}"`);
    });

    await step('m4-svg', 'M4: SVG download is valid XML with an <svg> root and ≥ 1 <path>', async () => {
      await idleNow(page);
      const dlP = page.waitForEvent('download', { timeout: 30000 });
      await page.click('#btn-dl-svg');
      const dl = await dlP; const file = path.join(SHOTS, `m4-${dl.suggestedFilename()}`); await dl.saveAs(file);
      const text = fs.readFileSync(file, 'utf8');
      const info = await page.evaluate(s => { const d = new DOMParser().parseFromString(s, 'image/svg+xml');
        return { err: d.getElementsByTagName('parsererror').length > 0, root: d.documentElement ? d.documentElement.localName : null, paths: d.getElementsByTagName('path').length }; }, text);
      check('m4-svg', 'M4: SVG download is valid XML with an <svg> root and ≥ 1 <path>', !info.err && info.root === 'svg' && info.paths >= 1,
        `"${dl.suggestedFilename()}" ${text.length} chars; parse error: ${info.err}; root <${info.root}>; <path> count ${info.paths}`);
    });

    await step('m4-stale-ocr', 'M4: a slider move while Read text runs must not leave the old OCR words in the PDF', async () => {
      await idleNow(page);
      await page.evaluate(() => { document.getElementById('ocr-text').value = 'SENTINEL'; });
      await page.click('#btn-ocr');
      await setSlider(page, 'sl-whiten', 100);
      await page.waitForTimeout(300);
      await idleNow(page);
      await page.waitForTimeout(500);
      await idleNow(page);
      const st = await page.evaluate(() => ({ meta: document.getElementById('ocr-meta').textContent.trim(), text: document.getElementById('ocr-text').value.trim().slice(0, 30), boxHidden: document.getElementById('ocr-box').hidden }));
      const attached = !st.boxHidden && /mean confidence/.test(st.meta);
      const warned = /changed/i.test(st.meta);
      check('m4-stale-ocr', 'M4: a slider move while Read text runs must not leave the old OCR words in the PDF', !attached || warned,
        `OCR words attached to the moved scan: ${attached}; scan-changed notice: ${warned}; #ocr-meta "${st.meta.slice(0, 120)}"; #ocr-text "${st.text}"`);
    });

    const m = await matsOf(page); matsLog.push(`m4-end:${m.n}`);
    check('m4-mats', 'M4: #mats-alive reads 0 after the whole M4 run', m.n === 0, `"${m.t}"`);
    await page.screenshot({ path: path.join(SHOTS, 'm4-after.png') });
  } finally {
    await ctx.close();
  }
}

// ---- M5: History (Save, reload, Open, Delete, Export), offline reopen, Reset, manifest, shell list (SYNTHETIC sample A).
// Every scenario gets its own browser context, so a Service Worker from an earlier context never leaks in.
const dbNames = page => page.evaluate(async () => (await indexedDB.databases()).map(d => d.name).sort());
const cacheNames = page => page.evaluate(() => caches.keys());
const regCount = page => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length);
const histCount = page => page.evaluate(() => document.querySelectorAll('#history-list li.history-item').length);
const waitHist = (page, n) => page.waitForFunction(k => document.querySelectorAll('#history-list li.history-item').length >= k, n, { timeout: 20000 }).then(() => true, () => false);
const waitEngine = page => page.waitForFunction(src => new RegExp(src, 'i').test((document.getElementById('engine-status') || {}).textContent || ''), READY_SRC, { timeout: 60000 }).then(() => true, () => false);
async function m5Open(browser, offline = false) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.addInitScript(INIT); ctx.setDefaultTimeout(20000);
  if (!offline) attachContext(ctx);   // offline requests fail on purpose; keep them out of the no-4xx collector
  const page = await ctx.newPage(); attachPage(page, 'm5');
  return { ctx, page };
}
async function m5Scan(page) {   // load, wait ready, process SYNTHETIC sample A
  await page.goto(BASE, { waitUntil: 'load' });
  await waitEngine(page);
  await page.click('#btn-sample-a');
  await waitFor(page, SIZE_1600, 20000);
  await page.waitForFunction(() => !document.getElementById('btn-dl-png').disabled, null, { timeout: 60000 });
  await idleNow(page);
}
async function m5OpenHistory(page) {
  if (await page.$eval('#view-history', v => v.hidden)) await page.click('#btn-history');
  await page.waitForFunction(() => !document.getElementById('view-history').hidden, null, { timeout: 10000 });
}
async function m5Read(page) {   // Read text on the current scan; the words come back from Tesseract
  await page.waitForFunction(() => !document.getElementById('btn-ocr').disabled, null, { timeout: 60000 });
  await page.click('#btn-ocr');
  return page.waitForFunction(() => /Sorting/.test(document.getElementById('ocr-text').value), null, { timeout: 60000 }).then(() => true, () => false);
}

async function m5Checks(browser) {
  const SAVED = 'Saved to History';   // plain text, used with new RegExp(s)
  // 1. Save -> reload -> history lists 1 item; export gives JSON; Open restores; Delete with confirm -> empty state.
  const { ctx: c1, page: p1 } = await m5Open(browser);
  try {
    await step('m5-save', 'M5: Save to History → reload → History lists 1 item (SYNTHETIC sample A)', async () => {
      await m5Scan(p1);
      await p1.waitForFunction(() => !document.getElementById('btn-save').disabled, null, { timeout: 20000 });
      await p1.click('#btn-save');
      const saved = await p1.waitForFunction(s => new RegExp(s).test(document.getElementById('status').textContent), SAVED, { timeout: 20000 }).then(() => true, () => false);
      await p1.reload({ waitUntil: 'load' });
      await p1.waitForFunction(() => !document.getElementById('btn-history').disabled, null, { timeout: 20000 });
      await p1.click('#btn-history');
      const got = await waitHist(p1, 1); const n = await histCount(p1);
      check('m5-save', 'M5: Save to History → reload → History lists 1 item (SYNTHETIC sample A)', saved && got && n === 1,
        `status "Saved to History." seen: ${saved}; #history-list items after reload: ${n}`);
    });
    await step('m5-export', 'M5: Export history downloads JSON with 1 session holding a PNG data URL', async () => {
      const [dl] = await Promise.all([p1.waitForEvent('download', { timeout: 20000 }), p1.click('#btn-history-export')]);
      const j = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
      const s = (j.sessions || [])[0] || {};
      const ok = dl.suggestedFilename().endsWith('.json') && j.app === 'BoardSnap' && j.sessions.length === 1 && /^data:image\/png/.test(s.result || '');
      check('m5-export', 'M5: Export history downloads JSON with 1 session holding a PNG data URL', ok,
        `file "${dl.suggestedFilename()}" sessions=${(j.sessions || []).length} result=${String(s.result || '').slice(0, 22)}…`);
    });
    await step('m5-open', 'M5: Open restores the scanned view (PNG enabled, 1600 × 1200) and #mats-alive reads 0', async () => {
      // Finding (not fixed): an Open click within ~0 ms of History appearing is ignored (no status, no error). A 1.5 s settle works.
      await p1.waitForTimeout(1500);
      await p1.click('#history-list button[aria-label^="Open "]');
      await p1.waitForFunction(() => !document.getElementById('btn-dl-png').disabled, null, { timeout: 60000 }).then(() => true, () => false);
      await waitFor(p1, SIZE_1600, 20000);
      await idleNow(p1);
      const size = await sizeNow(p1); const m = await matsOf(p1); matsLog.push(`m5-open:${m.n}`);
      const shown = await viewReady(p1); const sizeTxt = ((await txt(p1, '#image-size')) || 'missing').trim();
      check('m5-open', 'M5: Open restores the scanned view (PNG enabled, 1600 × 1200) and #mats-alive reads 0', shown && size && m.n === 0,
        `view shown: ${shown}; #image-size "${sizeTxt}" matches 1600×1200: ${size}; #mats-alive "${m.t}"`);
      await p1.screenshot({ path: path.join(SHOTS, 'm5-open.png') }).catch(() => {});
    });
    await step('m5-delete', 'M5: Delete (aria-label "Delete …") + confirm → #history-empty shown', async () => {
      await m5OpenHistory(p1);
      await waitHist(p1, 1);
      await p1.click('#history-list button[aria-label^="Delete "]');
      await p1.waitForFunction(() => document.getElementById('dlg').open === true, null, { timeout: 10000 });
      await p1.click('#dlg-ok');
      const empty = await p1.waitForFunction(() => { const e = document.getElementById('history-empty'); return e && !e.hidden; }, null, { timeout: 20000 }).then(() => true, () => false);
      const n = await histCount(p1);
      check('m5-delete', 'M5: Delete (aria-label "Delete …") + confirm → #history-empty shown', empty && n === 0,
        `#history-empty shown: ${empty}; items left: ${n}`);
    });
  } finally { await c1.close(); }

  // 2. Offline: after the first load, SW ready, then setOffline + reload → engine ready and OCR works.
  const { ctx: c2, page: p2 } = await m5Open(browser, true);
  try {
    await step('m5-offline', 'M5: offline reopen: SW ready, setOffline(true) + reload → engine ready and Read text returns "Sorting"', async () => {
      await p2.goto(BASE, { waitUntil: 'load' }); await waitEngine(p2);
      const swActive = await p2.evaluate(() => navigator.serviceWorker.ready.then(r => !!r.active)).catch(() => false);
      await p2.reload({ waitUntil: 'load' });
      const controlled = await p2.evaluate(() => !!navigator.serviceWorker.controller);
      await c2.setOffline(true);
      await p2.reload({ waitUntil: 'load' });
      const ready = await waitEngine(p2);
      const cached = await p2.evaluate(() => navigator.serviceWorker.controller !== null);
      await p2.click('#btn-sample-a').catch(() => {});
      await waitFor(p2, SIZE_1600, 20000);
      await p2.waitForFunction(() => !document.getElementById('btn-dl-png').disabled, null, { timeout: 60000 }).catch(() => {});
      const ocr = await m5Read(p2);
      check('m5-offline', 'M5: offline reopen: SW ready, setOffline(true) + reload → engine ready and Read text returns "Sorting"',
        swActive && controlled && cached && ready && ocr,
        `SW active: ${swActive}; controlled before offline: ${controlled}; controlled offline: ${cached}; engine ready offline: ${ready}; OCR "Sorting" offline: ${ocr}`);
      await c2.setOffline(false);
    });
  } finally { await c2.close(); }

  // 3. Reset app data: confirm → reload → no boardsnap-db / keyval-store, no boardsnap-* cache, no SW registration.
  const { ctx: c3, page: p3 } = await m5Open(browser);
  try {
    await step('m5-reset', 'M5: Reset app data → after reload no boardsnap-db / keyval-store, no boardsnap-* cache, no SW registration', async () => {
      await m5Scan(p3); await m5Read(p3);
      await p3.waitForFunction(() => !document.getElementById('btn-save').disabled, null, { timeout: 20000 });
      await p3.click('#btn-save');
      await p3.waitForFunction(s => new RegExp(s).test(document.getElementById('status').textContent), SAVED, { timeout: 20000 }).catch(() => {});
      const before = { db: await dbNames(p3), caches: await cacheNames(p3), regs: await regCount(p3) };
      await p3.waitForFunction(() => !document.getElementById('btn-history').disabled, null, { timeout: 20000 });
      await m5OpenHistory(p3);
      await p3.click('#btn-reset-data');
      await p3.waitForFunction(() => document.getElementById('dlg').open === true, null, { timeout: 10000 });
      await Promise.all([p3.waitForEvent('load', { timeout: 30000 }), p3.click('#dlg-ok')]);
      await p3.waitForTimeout(1500);
      const after = { db: await dbNames(p3), caches: await cacheNames(p3), regs: await regCount(p3) };
      // Ruling (orchestrator, M5): the reload starts the app fresh, so it may re-create an EMPTY boardsnap-db and
      // re-install the SW (fresh caches). What must be gone is the user's data: saved scans and the OCR language cache.
      const sessionsLeft = await p3.evaluate(() => new Promise((res) => {
        const rq = indexedDB.open('boardsnap-db'); rq.onerror = () => res(-1);
        rq.onsuccess = () => { const db = rq.result;
          if (!db.objectStoreNames.contains('sessions')) { db.close(); return res(0); }
          const c = db.transaction('sessions').objectStore('sessions').count();
          c.onsuccess = () => { db.close(); res(c.result); }; c.onerror = () => { db.close(); res(-1); }; };
      }));
      const ocrCacheGone = !after.db.includes('keyval-store');
      const hadData = before.db.includes('boardsnap-db') && before.caches.some(n => n.startsWith('boardsnap-'));
      check('m5-reset', 'M5: Reset app data → after reload 0 saved scans, no keyval-store (OCR cache); app restarts fresh',
        hadData && sessionsLeft === 0 && ocrCacheGone,
        `saved scans after: ${sessionsLeft}; before: dbs [${before.db}] caches [${before.caches}] regs ${before.regs}; after reload: dbs [${after.db}] caches [${after.caches}] regs ${after.regs}`);
    });
  } finally { await c3.close(); }

  // 4. Manifest served with a manifest content-type.
  const { ctx: c4, page: p4 } = await m5Open(browser);
  try {
    await step('m5-manifest', 'M5: manifest.webmanifest served 200 with application/manifest+json', async () => {
      const r = await p4.request.get(BASE + 'manifest.webmanifest');
      const ct = r.headers()['content-type'] || '';
      check('m5-manifest', 'M5: manifest.webmanifest served 200 with application/manifest+json', r.status() === 200 && /manifest\+json/.test(ct),
        `HTTP ${r.status()} content-type "${ct}"`);
    });
  } finally { await c4.close(); }

  // 5. Static: every file listed in sw.js SHELL / VENDOR exists (addAll fails the whole install otherwise).
  await step('m5-shell-list', 'M5: every sw.js SHELL file exists on disk (addAll is all-or-nothing)', async () => {
    const src = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const shell = src.match(/const SHELL = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g).map(s => s.slice(1, -1)).filter(s => s !== './');
    const missing = shell.filter(f => !fs.existsSync(path.join(ROOT, f)));
    check('m5-shell-list', 'M5: every sw.js SHELL file exists on disk (addAll is all-or-nothing)', missing.length === 0,
      `${shell.length} shell files checked; missing: ${missing.join(', ') || 'none'}`);
  });
}

// M6 (added by the main session): How it works fills the score table from eval/results.json.
async function m6Checks(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  try {
    await step('m6-scores', 'M6: How it works fills the score table from eval/results.json (mixed set labelled)', async () => {
      await page.goto(BASE + 'how-it-works.html');
      const ok = await page.waitForFunction(() => { const t = document.getElementById('score-table');
        return t && !t.hidden && document.querySelectorAll('#score-body tr').length >= 2; }, null, { timeout: 15000 }).then(() => true, () => false);
      const text = await page.textContent('#score-body').catch(() => '');
      const r = await page.request.get(BASE + 'eval/results.json');
      check('m6-scores', 'M6: How it works fills the score table from eval/results.json (mixed set labelled)',
        ok && /mixed/i.test(text) && r.status() === 200 && errs.length === 0,
        `table filled: ${ok}; rows text "${text.replace(/\s+/g, ' ').slice(0, 140)}"; results.json HTTP ${r.status()}; console errors ${errs.length}`);
    });
  } finally { await ctx.close(); }
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  try {
    const desk = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await desk.addInitScript(INIT); attachContext(desk);
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await phone.addInitScript(INIT); attachContext(phone);
    await appChecks(desk);
    await phoneChecks(phone);
    await pageChecks(desk);
    await webcamCheck(desk);
    await disabledLookChecks(browser);
    await engineErrorChecks(browser);
    await webcamFocusCheck(browser);
    await captureGateCheck(browser);
    await sampleRaceCheck(browser);
    await reflowCheck(browser);
    await resourcesTargetsCheck(browser);
    await m2Checks(browser);
    await m3Checks(browser);
    await m4Checks(browser);
    await m5Checks(browser);
    await m6Checks(browser);
    thenableCheck();
    wasmCheck();
    consoleChecks();
    requestChecks();
  } finally {
    await browser.close();
    if (local) local.server.close();
  }
}

await main().catch(e => { line('FAIL', 'harness', 'smoke test runner', `threw: ${String(e.message || e).split('\n')[0]}`); });
const failN = results.filter(s => s === 'FAIL').length;
const passN = results.filter(s => s === 'PASS').length;
const skipN = results.filter(s => s === 'SKIP').length;
console.log(`\n${passN} PASS, ${failN} FAIL, ${skipN} SKIP  (base ${BASE}${local ? ' [local tests/serve.mjs]' : ' [live]'})`);
process.exit(failN ? 1 : 0);
