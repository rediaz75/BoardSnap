// Worked example: Wren's automated accessibility pass on Sable's glass toolbar with axe-core (self-hosted copy),
// plus checks axe can't do: 44 px targets and keyboard movement of the corner handle. Light AND dark mode, and
// reduced transparency. Run: bash knowledge/_tools/fetch-deps.sh && node knowledge/ux-designer-apple-hig/examples/a11y-check.mjs
import { createRequire } from 'node:module'; import { serve } from '../../_tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const { server, base } = await serve(); const browser = await chromium.launch(); let failed = 0;
for (const opts of [{ colorScheme: 'light' }, { colorScheme: 'dark' }, { colorScheme: 'light', reducedMotion: 'reduce' }]) {
  const page = await browser.newPage(opts);
  await page.goto(base + 'knowledge/ui-designer-apple-liquid-glass/examples/glass-toolbar.html');
  await page.addScriptTag({ url: base + 'knowledge/.cache/axe-core-4.14.1/axe.min.js' });
  const axe = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] }));
  const small = await page.$$eval('button, [role=slider]', els => els.map(e => { const r = e.getBoundingClientRect(); return { n: e.getAttribute('aria-label') || e.textContent, w: r.width, h: r.height }; }).filter(r => r.w < 44 || r.h < 44));
  await page.focus('#tl'); await page.keyboard.press('Shift+ArrowRight'); await page.keyboard.press('ArrowDown');
  const moved = await page.getAttribute('#tl', 'aria-valuetext');
  const v = axe.violations.map(x => `${x.id} (${x.nodes.length})`);
  const ok = v.length === 0 && small.length === 0 && moved === 'x 190, y 121'; if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${JSON.stringify(opts)}: axe violations ${v.length ? v : 'none'} | passes ${axe.passes.length} | targets < 44px ${small.length} | keyboard handle -> ${moved}`);
  await page.close();
}
await browser.close(); server.close(); process.exit(failed ? 1 : 0);
