// Worked example of the smoke-test shape (tests/smoke.mjs will grow from this): one PASS/FAIL line per check,
// real evidence, exit 1 on any FAIL. Here it smoke-tests the knowledge demo pages instead of the app.
// Run: node knowledge/qa-tester/examples/smoke-skeleton.mjs   (or BASE_URL=http://127.0.0.1:8080/ to test a running server)
import { createRequire } from 'node:module'; import { serve } from '../../_tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const local = process.env.BASE_URL ? null : await serve(); const BASE = process.env.BASE_URL || local.base;
const browser = await chromium.launch(); const results = [];
const check = (name, ok, evidence) => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  — ${evidence}`); };
async function visit(path, fn) {
  const page = await browser.newPage(); const errors = [], thirdParty = [], failed = [];
  page.on('console', m => m.type() === 'error' && errors.push(m.text())); page.on('pageerror', e => errors.push(String(e)));
  page.on('request', r => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) thirdParty.push(r.url()); });
  page.on('requestfailed', r => failed.push(r.url()));
  page.on('response', r => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });   // 404/503 are NOT requestfailed (Playwright docs)
  await page.goto(BASE + path); await fn(page);
  check(`${path}: console clean`, errors.length === 0, errors.length ? errors.join(' | ') : '0 errors');
  check(`${path}: no third-party requests`, thirdParty.length === 0, thirdParty.length ? thirdParty.join(', ') : 'same-origin only');
  check(`${path}: no failed requests`, failed.length === 0, failed.length ? failed.join(', ') : 'none'); await page.close();
}
await visit('knowledge/wasm-expert/examples/cv-worker-demo/', async page => {
  const t0 = Date.now(); await page.waitForFunction(() => !document.getElementById('go').disabled, null, { timeout: 30000 });
  check('worker posts ready → controls enabled', true, `${Date.now() - t0} ms`);
  const r = await page.waitForFunction(() => window.__result).then(h => h.jsonValue());
  const got = r.log.filter(l => 'got' in l);
  check('matsAlive is 0 after every result', got.every(g => g.matsAlive === 0), got.map(g => g.matsAlive).join(','));
});
await visit('knowledge/ui-designer-apple-liquid-glass/examples/glass-toolbar.html', async page => {
  const n = await page.$$eval('button', b => b.filter(x => x.getBoundingClientRect().height < 44).length);
  check('touch targets ≥ 44 px', n === 0, `${n} too small`);
});
await browser.close(); local?.server.close();
const failedN = results.filter(x => !x).length; console.log(`${results.length - failedN}/${results.length} passed`); process.exit(failedN ? 1 : 0);
