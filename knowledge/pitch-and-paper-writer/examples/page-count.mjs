// Worked example: render the paper HTML to PDF with headless Chromium (Letter, CSS @page margins) and check the
// page count with pdfinfo, as the rubric requires exactly 2 pages (+ optional references page).
// Run: node knowledge/pitch-and-paper-writer/examples/page-count.mjs [paper.html] [maxPages]
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import os from 'node:os'; import path from 'node:path'; import url from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const html = process.argv[2] || path.join(path.dirname(url.fileURLToPath(import.meta.url)), 'paper-skeleton.html');
const max = Number(process.argv[3] || 2); const out = path.join(os.tmpdir(), 'boardsnap-paper.pdf');
const browser = await chromium.launch(); const page = await browser.newPage();
await page.goto(url.pathToFileURL(html).href); await page.pdf({ path: out, format: 'Letter', preferCSSPageSize: true, printBackground: true });
await browser.close();
const info = execSync(`pdfinfo ${out}`).toString(); const pages = Number(info.match(/Pages:\s+(\d+)/)[1]); const size = info.match(/Page size:\s+(.*)/)[1];
console.log(`pdf: ${out}\npages: ${pages} (limit ${max})\npage size: ${size}`);
console.log(pages <= max && /612 x 792/.test(size) ? 'PASS' : 'FAIL'); process.exit(pages <= max ? 0 : 1);
