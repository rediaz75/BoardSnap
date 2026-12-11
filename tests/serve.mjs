// tests/serve.mjs: local static server for BoardSnap (owner: qa-tester).
// Serves the repo root and sends the headers that netlify.toml gives on Netlify, so CSP and MIME
// problems show up locally, not only after a deploy.
// Usage: node tests/serve.mjs [port]      (default 8080)  ->  http://127.0.0.1:8080/
// Module: import { serve } from './serve.mjs'; const { server, base } = await serve(0);
//
// Local assumptions (not Netlify facts): a rule's values override earlier rules for the same key (netlify.toml has no
// clashing rules, so this does not matter today); a Cache-Control default of "no-cache" is used when no rule sets one.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf', '.gz': 'application/gzip',
};

// Tiny parser for the [[headers]] blocks of netlify.toml: `for = "..."` and the [headers.values] key = "value" lines.
// Comments and other tables ([build]) are ignored.
export function parseNetlifyHeaders(tomlText) {
  const rules = []; let cur = null; let inValues = false;
  for (const raw of tomlText.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line === '[[headers]]') { cur = { for: null, values: {} }; rules.push(cur); inValues = false; continue; }
    if (line === '[headers.values]') { inValues = true; continue; }
    if (line.startsWith('[')) { cur = null; inValues = false; continue; }
    const m = line.match(/^([A-Za-z0-9_-]+)\s*=\s*"(.*)"\s*$/);
    if (!m || !cur) continue;
    if (inValues) cur.values[m[1]] = m[2];
    else if (m[1] === 'for') cur.for = m[2];
  }
  return rules.filter(r => r.for);
}

// Netlify-style pattern: "*" matches any run of characters, including "/". Everything else is literal.
export function patternMatches(pattern, pathname) {
  const re = pattern.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
  return new RegExp(`^${re}$`).test(pathname);
}

export function headersFor(rules, pathname) {
  const h = {};
  for (const r of rules) if (patternMatches(r.for, pathname)) Object.assign(h, r.values);
  return h;
}

export function serve(port = 0) {
  const rules = parseNetlifyHeaders(fs.readFileSync(path.join(ROOT, 'netlify.toml'), 'utf8'));
  const server = http.createServer((req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
    catch { res.writeHead(400).end('bad url'); return; }
    const p = path.join(ROOT, pathname);
    const rel = path.relative(ROOT, p);
    if (rel.startsWith('..') || path.isAbsolute(rel)) { res.writeHead(403).end('forbidden'); return; }
    if (rel.split(path.sep).some(seg => seg.startsWith('.') && seg !== '.')) { res.writeHead(404).end('not found'); return; }
    fs.stat(p, (err, st) => {
      const file = !err && st.isDirectory() ? path.join(p, 'index.html') : p;
      fs.readFile(file, (e, buf) => {
        if (e) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('not found'); return; }
        const headers = {
          'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
          'Cache-Control': 'no-cache',
          ...headersFor(rules, pathname),
        };
        res.writeHead(200, headers);
        res.end(buf);
      });
    });
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () =>
    resolve({ server, base: `http://127.0.0.1:${server.address().port}/` })));
}

if (process.argv[1] === url.fileURLToPath(import.meta.url)) {
  const { base } = await serve(Number(process.argv[2] || 8080));
  console.log('serving', ROOT, 'at', base, '(headers from netlify.toml)');
}
