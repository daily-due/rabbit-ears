// Serves dist/ on this computer the way GitHub Pages does.   node tools/dev.mjs [port] [--watch]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const port = +process.argv[2] || 4177, base = '/rabbit-ears/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
http.createServer((q, s) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p === '/') { s.writeHead(302, { location: base }); s.end(); return; }
  const f = path.resolve('dist', '.' + path.posix.normalize('/' + p.replace(base, '')) + (p.endsWith('/') ? 'index.html' : ''));
  if (!f.startsWith(path.resolve('dist')) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end('Not found'); return; }
  const type = TYPES[path.extname(f)] || 'application/octet-stream', b = fs.readFileSync(f), zip = /text|json|svg|manifest/.test(type) && /gzip/.test(q.headers['accept-encoding'] || '');
  s.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache', 'access-control-allow-origin': '*', ...(zip ? { 'content-encoding': 'gzip' } : {}) }); s.end(zip ? zlib.gzipSync(b) : b);
}).listen(port, 'localhost', () => console.log(`http://localhost:${port}${base}`));
if (process.argv.includes('--watch')) { const { app } = await import('./build-site.mjs'); let t; for (const d of ['src', 'public']) fs.watch(d, { recursive: true }, () => { clearTimeout(t); t = setTimeout(() => app().catch(e => console.error(e.message)), 120); }); }
