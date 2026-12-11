// Worked example: which headers would Netlify attach to each BoardSnap path under netlify.example.toml?
// ASSUMPTION (not stated on the Netlify headers page, verify with check-live.sh): every [[headers]] rule whose `for`
// pattern matches adds its values, and `*` also matches across '/' in this sketch (the real rules avoid depending on that). Run: node knowledge/netlify-deploy/examples/header-rules.mjs [path/to/netlify.toml]
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
const file = process.argv[2] || path.join(path.dirname(url.fileURLToPath(import.meta.url)), 'netlify.example.toml');
const rules = []; let cur = null;
for (const raw of fs.readFileSync(file, 'utf8').split('\n')) { const line = raw.trim();
  if (line === '[[headers]]') { cur = { for: '', values: {} }; rules.push(cur); continue; }
  if (/^\[(?!headers\.values)/.test(line)) { cur = null; continue; }
  const m = line.match(/^([\w-]+)\s*=\s*"(.*)"$/); if (!m || !cur) continue;
  if (m[1] === 'for') cur.for = m[2]; else cur.values[m[1]] = m[2]; }
const match = (pattern, p) => new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(p);
const expect = {
  '/': { 'X-Content-Type-Options': 'nosniff' },
  '/sw.js': { 'Cache-Control': 'no-cache' },
  '/js/vendor/opencv-4.13.0/opencv.js': { 'Cache-Control': 'public, max-age=31536000, immutable' },
  '/js/vendor/tesseract-7.0.0/core/tesseract-core-simd-lstm.wasm': { 'Content-Type': 'application/wasm', 'Cache-Control': 'public, max-age=31536000, immutable' },
  '/js/app.js': { 'Cache-Control': 'no-cache' },   // app code: always revalidate (netlify.toml rule, docs/04 §3)
  '/js/cv-worker.js': { 'Cache-Control': 'no-cache' },
  '/css/style.css': { 'Cache-Control': 'no-cache' },
  '/how-it-works.html': { 'Cache-Control': 'no-cache' },
  '/samples/synthetic-board-01.jpg': { 'Cache-Control': 'no-cache' },   // fixed names, not versioned: revalidate
  '/sw.js': { 'Cache-Control': 'no-cache' },
  '/js/vendor/README.md': { 'Cache-Control': undefined },              // README must NOT be immutable
};
let bad = 0;
for (const [p, want] of Object.entries(expect)) {
  const got = Object.assign({}, ...rules.filter(r => match(r.for, p)).map(r => r.values));
  const ok = Object.entries(want).every(([k, v]) => got[k] === v); if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${p}\n     ${JSON.stringify(got)}`); }
console.log(`${rules.length} rules parsed from ${path.basename(file)}`); process.exit(bad ? 1 : 0);
