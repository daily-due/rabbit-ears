// Tests every stream again and refreshes seed/. Runs weekly on GitHub and takes about ten minutes.
//   node tools/update-seed.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { get, pool, probe } from './lib/probe.mjs';
import { lineup } from './lib/seed.mjs';

const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const stop = why => { console.error(why, 'The saved list was left alone.'); process.exit(1); };
fs.mkdirSync('.cache/api', { recursive: true });

// 1. The community list.
const api = {};
await Promise.all(['channels', 'streams', 'feeds', 'logos', 'blocklist'].map(async f => {
  const r = await get(`https://iptv-org.github.io/api/${f}.json`, 90000); if (!r.ok) stop(`${f}.json answered ${r.status}.`);
  const text = await r.text(); fs.writeFileSync(`.cache/api/${f}.json`, text); api[f] = JSON.parse(text);
}));
const shards = 4, out = i => `.cache/api/result-${i}.json`;
await Promise.all(Array.from({ length: shards }, (_, i) => new Promise((ok, no) => spawn(process.execPath, ['tools/check-streams.mjs', '.cache/api', out(i), String(i), String(shards), '50'], { stdio: 'inherit' }).on('exit', c => c ? no(Error('check failed')) : ok()))));
const results = Array.from({ length: shards }, (_, i) => read(out(i), [])).flat(), old = read('seed/community.json', []), next = lineup(api, results, old);
const playing = next.filter(c => !c.miss).length, before = old.filter(c => !c.miss).length;
if (playing < before * .6) stop(`Only ${playing} of ${before} channels answered, which looks like a network problem.`);
fs.writeFileSync('seed/community.json', JSON.stringify(next));
console.log(`community: ${playing} playing, ${next.length - playing} given another chance, ${old.length} before`);

// 2. Samsung's addresses. Only ones that stopped answering are looked up again.
const saved = { ...read('seed/samsung.json', {}), ...read('.cache/samsung.json', {}) }, list = await get('https://raw.githubusercontent.com/matthuisman/i.mjh.nz/master/SamsungTVPlus/.channels.json.gz', 60000);
if (!list.ok) stop(`The Samsung list answered ${list.status}.`);
const ids = [...new Set(Object.values(JSON.parse(zlib.gunzipSync(Buffer.from(await list.arrayBuffer()))).regions).flatMap(r => Object.keys(r.channels)))], gone = [];
await pool(ids.filter(id => saved[id]), 40, async id => { const p = await probe(saved[id]); if (!p.ok && /^(http|variant) (400|404|410)$/.test(p.fail)) gone.push(id); });
const ask = [...ids.filter(id => !saved[id]), ...gone].slice(0, 80); let fresh = 0;
await pool(ask, 4, async id => { try { const u = (await get('https://jmp2.uk/stvp-' + id, 9000, { redirect: 'manual' })).headers.get('location'); if (u && u !== saved[id]) { saved[id] = u; fresh++; } } catch { /* next week */ } });
fs.writeFileSync('seed/samsung.json', JSON.stringify(Object.fromEntries(Object.entries(saved).filter(([id]) => ids.includes(id)))));
console.log(`samsung: ${ids.length} listed, ${gone.length} stopped answering, ${fresh} addresses refreshed`);
