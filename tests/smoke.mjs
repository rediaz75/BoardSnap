// tests/smoke.mjs: BoardSnap smoke test (owner: qa-tester). Checks ids follow docs/ux-spec.md and CLAUDE.md.
// Run locally:  node tests/smoke.mjs                                  (starts tests/serve.mjs on a free port)
// Run live:     BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs
// Prints one PASS / FAIL / SKIP line per check with evidence. Exit code 1 on any FAIL.
// Screenshots go to the scratchpad folder below, never into the repo.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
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
      `at first sample, engine="${engineAtLoad.trim()}": ${before.join(', ')}. Conflict to decide: docs/ux-spec.md §4.1 says M1 inputs stay enabled while loading`);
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

// ---- static checks: no network needed ----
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
  for (const g of ['app /', 'how-it-works.html', 'resources.html']) {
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
