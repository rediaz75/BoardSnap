// Open a knowledge demo page in headless Chromium, print its console, wait for window.__result, exit 1 on failure.
// Usage: node knowledge/_tools/run-page.mjs knowledge/<agent>/<page>.html [timeoutMs]
import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');   // pre-installed globally; ESM import would not find it
const [, , page = '', timeout = '60000'] = process.argv;
const { server, base } = await serve();
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const p = await browser.newPage();
const errors = [];
p.on('console', m => { console.log(`[${m.type()}] ${m.text()}`); if (m.type() === 'error') errors.push(m.text()); });
p.on('pageerror', e => errors.push(String(e)));
let ok = false;
try {
  await p.goto(base + page);
  const result = await p.waitForFunction(() => window.__result, null, { timeout: Number(timeout) });
  const r = await result.jsonValue();
  console.log('RESULT', JSON.stringify(r, null, 1));
  ok = r.ok === true && errors.length === 0;
} catch (e) { console.log('FAIL', e.message); }
if (errors.length) console.log('CONSOLE ERRORS', errors);
console.log(ok ? 'PASS' : 'FAIL');
await browser.close(); server.close(); process.exit(ok ? 0 : 1);
