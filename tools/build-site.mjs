// Assembles the finished site in dist/.
//   node tools/build-site.mjs [--dev] [--app-only]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { build } from 'esbuild';
import { pack, pictures } from './lib/pack.mjs';
import { shelf } from './lib/image.mjs';

const dev = process.argv.includes('--dev'), appOnly = process.argv.includes('--app-only');
const kb = f => { const b = fs.readFileSync(f); return `${(b.length / 1024).toFixed(0)} KB (${(zlib.gzipSync(b).length / 1024).toFixed(0)} KB sent)`; };

export async function app() {
  for (const f of fs.existsSync('dist') ? fs.readdirSync('dist') : []) if (/\.(js|css|map)$/.test(f)) fs.rmSync(path.join('dist', f));
  const r = await build({
    entryPoints: { app: 'src/main.jsx', style: 'src/styles/index.css' }, outdir: 'dist', bundle: true, splitting: true, format: 'esm', target: ['es2022', 'safari16.4'],
    minify: !dev, sourcemap: dev, jsx: 'automatic', jsxImportSource: 'preact', entryNames: '[name]-[hash]', chunkNames: 'part-[hash]', assetNames: 'fonts/[name]-[hash]', loader: { '.woff2': 'file' },
    metafile: true, logLevel: 'warning', define: { __BUILT__: JSON.stringify(new Date().toISOString()) },
  });
  const outs = Object.entries(r.metafile.outputs), of = end => outs.find(([f, o]) => o.entryPoint === end)?.[0].replace('dist/', '');
  const js = of('src/main.jsx'), css = of('src/styles/index.css'), font = outs.find(([f]) => /mona-sans-latin-standard-normal/.test(f))?.[0].replace('dist/', '');
  const hls = outs.find(([, o]) => Object.keys(o.inputs || {}).some(i => /hls\.js/.test(i)))?.[0].replace('dist/', '');
  fs.cpSync('public', 'dist', { recursive: true });
  const html = fs.readFileSync('src/index.html', 'utf8').replaceAll('%JS%', js).replaceAll('%CSS%', css).replaceAll('%FONT%', font || '').replaceAll('%HLS%', hls || '');
  fs.writeFileSync('dist/index.html', html);
  console.log(`app ${js}: ${kb('dist/' + js)}, styles ${kb('dist/' + css)}, player ${hls ? kb('dist/' + hls) : '-'}`);
}

export function data() {
  const read = f => JSON.parse(fs.readFileSync(f, 'utf8')), us = read('.cache/us.full.json'), { at, world } = read('.cache/world.full.json');
  const seeds = shelf('seed/logos'), logos = shelf('.cache/logos'), arts = shelf('.cache/art');
  const logo = pictures([seeds, logos]), art = pictures([arts]), parts = pack(us, { art, logo });
  fs.rmSync('dist/data', { recursive: true, force: true }); fs.mkdirSync('dist/data/w', { recursive: true }); fs.mkdirSync('dist/i', { recursive: true });
  const put = (f, o) => { fs.writeFileSync('dist/data/' + f, JSON.stringify(o)); return f; };
  put('now.json', parts.now); put('later.json', parts.later);
  const names = [], count = {}, used = new Set();
  const see = p => { if (p) used.add(p.slice(0, 10)); return p; };
  parts.now.ch.forEach(c => see(c.l)); [...parts.now.A, ...parts.later.A].forEach(see);
  for (const [cc, list] of Object.entries(world)) {
    const l = list.map(c => ({ id: c.id, n: c.n, g: c.g, l: see(logo(c.l)), u: c.u, ...(c.p?.length ? { p: c.p.map(([s, t]) => [s, t]) } : {}) })).sort((a, b) => (b.l ? 1 : 0) - (a.l ? 1 : 0) || a.n.localeCompare(b.n));
    count[cc] = l.length; put(`w/${cc}.json`, { at, ch: l }); names.push(...l.map(c => [cc, c.id, c.n, c.g]));
  }
  put('world.json', { at, count, names });
  let copied = 0; const have = new Set(fs.readdirSync('dist/i'));
  for (const s of [seeds, logos, arts]) for (const k of used) { const f = k + '.webp'; if (!have.has(f) && fs.existsSync(s.file(k))) { fs.copyFileSync(s.file(k), 'dist/i/' + f); have.add(f); copied++; } }
  for (const f of have) if (!used.has(f.slice(0, 10))) fs.rmSync('dist/i/' + f);
  const missing = [...used].filter(k => !have.has(k + '.webp'));
  console.log(`first load ${kb('dist/data/now.json')}, rest of guide ${kb('dist/data/later.json')}, world names ${kb('dist/data/world.json')}; ${used.size} pictures (${copied} new, ${missing.length} missing)`);
  if (missing.length) process.exitCode = 1;
}

if (import.meta.main ?? process.argv[1]?.endsWith('build-site.mjs')) { if (!appOnly) data(); if (!process.argv.includes('--data-only')) await app(); }
