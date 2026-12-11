// Proves the offline flow in headless Chromium: first visit → SW controls page → vendor file cached on use →
// an old cache name is deleted on activate → go offline → reload → page and vendor file still load.
// Run: node knowledge/pwa-offline-expert/examples/run-sw-demo.mjs
import { createRequire } from 'node:module'; import { serve } from '../../_tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const { server, base } = await serve(); const browser = await chromium.launch(); const ctx = await browser.newContext(); const page = await ctx.newPage();
const url = base + 'knowledge/pwa-offline-expert/examples/sw-demo/';
await page.goto(url);
await page.evaluate(() => caches.open('boardsnap-app-v1').then(c => c.put('stale', new Response('old'))));   // pretend an old release
await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r && r.unregister()));
await page.reload(); await page.evaluate(() => window.__ready);
await page.reload();                                                         // now controlled from the start
await page.addScriptTag({ url: url + 'vendor-1.0.0/lib.js' });             // vendor file fetched once → cached
const cachesOnline = await page.evaluate(async () => (await caches.keys()).sort());
await ctx.setOffline(true);
await page.reload();
const offline = await page.evaluate(async () => {
  const s = document.createElement('script'); s.src = 'vendor-1.0.0/lib.js'; document.head.append(s);
  await new Promise(r => { s.onload = s.onerror = r; });
  return { heading: document.getElementById('h')?.textContent, cssColor: getComputedStyle(document.getElementById('h')).color, vendorLoaded: self.VENDOR_LOADED === true };
});
await browser.close(); server.close();
console.log('caches while online:', cachesOnline);
console.log('offline reload:', offline);
const ok = !cachesOnline.includes('boardsnap-app-v1') && offline.heading === 'BoardSnap offline demo' && offline.vendorLoaded && offline.cssColor === 'rgb(0, 170, 85)';
console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
