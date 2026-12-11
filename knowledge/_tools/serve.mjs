// Tiny static server for the knowledge examples (serves the repo root). Usage: node knowledge/_tools/serve.mjs [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.wasm':'application/wasm', '.png':'image/png', '.jpg':'image/jpeg', '.svg':'image/svg+xml',
  '.gz':'application/gzip', '.webmanifest':'application/manifest+json' };
export function serve(port = 0) {
  const server = http.createServer((req, res) => {
    const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    fs.stat(p, (err, st) => {
      const file = !err && st.isDirectory() ? path.join(p, 'index.html') : p;
      fs.readFile(file, (e, buf) => {
        if (e) { res.writeHead(404).end('not found'); return; }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
        res.end(buf);
      });
    });
  });
  return new Promise(r => server.listen(port, '127.0.0.1', () => r({ server, base: `http://127.0.0.1:${server.address().port}/` })));
}
if (process.argv[1] === url.fileURLToPath(import.meta.url)) {
  const { base } = await serve(Number(process.argv[2] || 8080)); console.log('serving', ROOT, 'at', base);
}
