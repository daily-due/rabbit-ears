// Downloads and shrinks every picture the site needs, skipping any already done.
//   node tools/build-art.mjs [--logos-only] [--max n]
import fs from 'node:fs';
import crypto from 'node:crypto';
import { pool } from './lib/probe.mjs';
import { artwork, logo, keyOf, shelf } from './lib/image.mjs';

const has = f => process.argv.includes(f), num = (f, d) => { const i = process.argv.indexOf(f); return i > 0 ? +process.argv[i + 1] : d; };
const us = JSON.parse(fs.readFileSync('.cache/us.full.json', 'utf8')), world = JSON.parse(fs.readFileSync('.cache/world.full.json', 'utf8')).world;
const seeds = shelf('seed/logos'), logos = shelf('.cache/logos'), arts = shelf('.cache/art');
const t0 = Date.now();

async function run(label, urls, store, fn, size) {
  const todo = [...new Set(urls)].filter(u => u && !store.has(keyOf(u))).slice(0, num('--max', 1e9)); let bad = 0, n = 0;
  await pool(todo, size, async u => {
    const k = keyOf(u);
    try { store.index[k] = await fn(u, store.file(k)); } catch { bad++; store.index[k] = { x: (store.index[k]?.x || 0) + 1 }; }
    if (++n % 200 === 0) { store.save(); console.log(`  ${label} ${n}/${todo.length}`); }
  });
  store.save(); console.log(`${label}: ${todo.length} new, ${bad} failed, ${Math.round((Date.now() - t0) / 1000)}s`);
}

const all = [...us.ch, ...Object.values(world).flat()], hosted = c => c.id[0] === 's' && /samsung/.test(c.l) || c.k === 'p';
await run('community logos', all.filter(c => !hosted(c)).map(c => c.l), seeds, logo, 14);
await run('channel logos', all.filter(hosted).map(c => c.l), logos, logo, 16);
if (!has('--logos-only')) {
  // Soonest first, so the pictures people see are always there.
  const soon = us.at - us.base + 12 * 3600, first = new Map();
  for (const l of Object.values(us.g)) for (const p of l) if (p[5] && p[0] < soon) first.set(p[5], Math.min(first.get(p[5]) ?? 1e9, p[0]));
  const urls = [...first].sort((a, b) => a[1] - b[1]).map(([i]) => us.A[i - 1]);
  await run('artwork', urls, arts, artwork, 16);

  // One picture used for different shows on several channels is a service's "no artwork" card, so leave it out.
  const uses = new Map();
  for (const [id, l] of Object.entries(us.g)) for (const p of l) {
    const k = p[5] && keyOf(us.A[p[5] - 1]), a = k && arts.index[k]; if (!a || a.x || !arts.has(k)) continue;
    a.h ||= crypto.createHash('md5').update(fs.readFileSync(arts.file(k))).digest('hex').slice(0, 12);
    const u = uses.get(a.h) || uses.set(a.h, { shows: new Set(), channels: new Set() }).get(a.h); u.shows.add(p[2]); u.channels.add(id);
  }
  const cards = new Set([...uses].filter(([, u]) => u.shows.size > 3 && u.channels.size > 2).map(([h]) => h)); let n = 0;
  for (const a of Object.values(arts.index)) if (cards.has(a.h) && !a.p) { a.p = 1; n++; }
  const day = Math.floor(Date.now() / 864e5), need = new Set(us.A.map(keyOf)); let old = 0;
  for (const [k, a] of Object.entries(arts.index)) { if (need.has(k)) a.d = day; else if ((a.d ||= day) < day - 6) { fs.rmSync(arts.file(k), { force: true }); delete arts.index[k]; old++; } }
  arts.save(); if (old) console.log(`${old} old pictures cleared`); if (n) console.log(`${n} placeholder pictures left out`);
}
