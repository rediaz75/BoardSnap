// Runs export-demo.html in headless Chromium, saves every file, and checks each one with real tools:
// file signature, unzip (DOCX contains word/document.xml with the text), pdftotext (PDF text is searchable).
// Run: bash knowledge/_tools/fetch-deps.sh && node knowledge/export-expert/examples/run-export-demo.mjs
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execSync } from 'node:child_process';
import { serve } from '../../_tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const { server, base } = await serve(); const browser = await chromium.launch(); const page = await browser.newPage();
const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
await page.goto(base + 'knowledge/export-expert/examples/export-demo.html');
await page.waitForFunction(() => window.__result, null, { timeout: 60000 });
const result = await page.evaluate(() => window.__result); const files = await page.evaluate(() => window.__files || {});
await browser.close(); server.close();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'boardsnap-export-')); const checks = [];
const sig = { png: '89504e47', jpg: 'ffd8ff', webp: '52494646', docx: '504b0304', pdf: '25504446' };
for (const [name, f] of Object.entries(files)) {
  const p = path.join(dir, name); const buf = Buffer.from(f.b64, 'base64'); fs.writeFileSync(p, buf);
  const ext = name.split('.').pop(); const ok = !sig[ext] || buf.toString('hex').startsWith(sig[ext]);
  checks.push([name, buf.length + ' bytes', f.type, ok ? 'signature ok' : 'BAD SIGNATURE']);
}
const docXml = execSync(`unzip -p ${dir}/boardsnap.docx word/document.xml`).toString();
checks.push(['docx text', /Exam review Monday/.test(docXml) && /bring calculator/.test(docXml) ? 'found in word/document.xml' : 'MISSING']);
checks.push(['docx image', /word\/media\//.test(execSync(`unzip -l ${dir}/boardsnap.docx`).toString()) ? 'embedded' : 'MISSING']);
const pdfText = execSync(`pdftotext ${dir}/boardsnap.pdf -`).toString().replace(/\s+/g, ' ').trim();
checks.push(['pdf searchable text', pdfText]);
checks.push(['webp really webp', files['boardsnap.webp'].type]);
for (const c of checks) console.log(c.join(' | '));
const ok = result.ok && errs.length === 0 && /Exam review Monday bring calculator/.test(pdfText) && !checks.some(c => /BAD|MISSING/.test(c.join()));
console.log(errs.length ? 'errors: ' + errs : 'console clean'); console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
