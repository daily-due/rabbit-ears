// Tests community streams and writes the ones that play.
//   node tools/check-streams.mjs <apiDir> <out.json> [shard] [shards] [concurrency]
import fs from 'node:fs';
import { candidates } from './lib/community.mjs';
import { probe, moving, pool } from './lib/probe.mjs';

const [, , dir, out, shard = 0, shards = 1, conc = 60] = process.argv;
const J = f => JSON.parse(fs.readFileSync(`${dir}/${f}.json`, 'utf8'));
const { groups } = candidates({ streams: J('streams'), channels: J('channels'), feeds: J('feeds'), logos: J('logos'), blocklist: J('blocklist') });
const all = [...groups.values()].flatMap(g => g.sort((a, b) => b.q - a.q).slice(0, 4)).filter((_, i) => i % shards === +shard);
const t0 = Date.now(), rows = await pool(all, +conc, async s => ({ s, at: Date.now(), p: await probe(s.url) }));
const live = rows.filter(r => r.p.ok);
await pool(live, +conc, async r => { const wait = r.at + 25000 - Date.now(); if (wait > 0) await new Promise(f => setTimeout(f, wait)); r.p.moving = await moving(r.p); });
const why = {}; for (const r of rows) { const k = r.p.ok ? (r.p.moving ? 'plays' : 'frozen') : r.p.fail; why[k] = (why[k] || 0) + 1; }
fs.writeFileSync(out, JSON.stringify(rows.map(({ s, p }) => ({ key: s.key, url: s.url, ok: p.ok && p.moving, h: p.h, cc: p.cc, audio: p.audioOnly, fail: p.ok ? (p.moving ? undefined : 'frozen') : p.fail }))));
console.log(`shard ${shard}: ${rows.length} streams in ${Math.round((Date.now() - t0) / 1000)}s`, why);
