// Builds the channel line-up and schedule the site loads.
//   node tools/build-data.mjs [--src dir]   (dir: reuse downloaded sources)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { xmltv, straighten, name, same, flat, vague } from './lib/epg.mjs';
import { get, pool } from './lib/probe.mjs';
import { tidy, merge, worldGroup } from './lib/tidy.mjs';
import { vet, hostOf } from './lib/rules.mjs';

const arg = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : ''; };
const OUT = 'dist/data', CACHE = '.cache/src', RAW = 'https://raw.githubusercontent.com/matthuisman/i.mjh.nz/master/';
const HOUR = 3600, now = Math.floor(Date.now() / 1000), from = now - HOUR, to = now + 40 * HOUR;
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(CACHE, { recursive: true });
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const warnings = [];

/** Fetches a gzipped source, falling back to the last good copy. */
async function source(file) {
  const keep = path.join(arg('src') || CACHE, file.replace(/[/\\]/g, '-').replace(/^-/, ''));
  if (arg('src') && fs.existsSync(keep)) return zlib.gunzipSync(fs.readFileSync(keep)).toString();
  try {
    const r = await get(RAW + file, 60000); if (!r.ok) throw Error(r.status);
    const b = Buffer.from(await r.arrayBuffer()), text = zlib.gunzipSync(b).toString();
    fs.writeFileSync(keep, b); return text;
  } catch (e) {
    warnings.push(`${file}: ${e.message}`);
    return fs.existsSync(keep) ? zlib.gunzipSync(fs.readFileSync(keep)).toString() : '';
  }
}

export const CATS = ['News', 'Movies', 'Drama', 'Crime', 'Comedy', 'Reality', 'Game shows', 'Sports', 'Food & home', 'Classics & westerns', 'Sci-fi & horror', 'Nature & history', 'Lifestyle', 'Kids', 'Anime & gaming', 'En español', 'Music', 'Ambiance', 'Local', 'Faith', 'Community'];
const cat = n => CATS.indexOf(n);
const SAM_CAT = { 'News & Opinion': 'News', Movies: 'Movies', 'Action & Drama': 'Drama', Crime: 'Crime', Comedy: 'Comedy', 'Reality TV': 'Reality', 'Reality Competition': 'Reality', 'Game Shows': 'Game shows', 'Sports & Outdoors': 'Sports', 'Motor Sports': 'Sports', 'Home & Food': 'Food & home', 'Western & Classic TV': 'Classics & westerns', 'Sci-Fi & Horror': 'Sci-fi & horror', 'Nature, History & Science': 'Nature & history', 'Lifestyle & Pop Culture': 'Lifestyle', Kids: 'Kids', 'Anime & Gaming': 'Anime & gaming', Latino: 'En español', Music: 'Music', Ambiance: 'Ambiance' };
const COM_CAT = [['religious', 'Faith'], ['kids', 'Kids'], ['animation', 'Kids'], ['family', 'Kids'], ['news', 'News'], ['weather', 'News'], ['business', 'News'], ['sports', 'Sports'], ['auto', 'Sports'], ['outdoor', 'Sports'], ['music', 'Music'], ['movies', 'Movies'], ['comedy', 'Comedy'], ['classic', 'Classics & westerns'], ['cooking', 'Food & home'], ['documentary', 'Nature & history'], ['science', 'Nature & history'], ['travel', 'Lifestyle'], ['lifestyle', 'Lifestyle'], ['culture', 'Lifestyle'], ['series', 'Drama'], ['entertainment', 'Lifestyle'], ['relax', 'Ambiance'], ['legislative', 'Community'], ['public', 'Community'], ['education', 'Community'], ['general', 'Lifestyle']];
const PLUTO_CAT = [['En español', /^(en espa|latino|noticias|telenovela)/i], ['Kids', /^(children|kids)/i], ['News', /^news/i], ['Sports', /^sports|wrestling|racing|mma/i], ['Music', /^(music|pop|rock|hip|country|r&b)/i], ['Anime & gaming', /^anime/i], ['Game shows', /game show/i], ['Food & home', /^(food|home|cooking)/i], ['Crime', /true crime|crime/i], ['Sci-fi & horror', /sci-?fi|horror|thriller/i], ['Classics & westerns', /western|classic/i], ['Reality', /reality/i], ['Comedy', /comedy|sitcom|stand/i], ['Nature & history', /documentary|history|science|nature|animals/i], ['Movies', /^movie/i], ['Drama', /drama|action/i]];

const STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR'.split(' ');
const clip = (s, n) => s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[\s,;:.–-]+$/, '') + '…';

async function main() {
  const [samJson, samXml, plutoXml, rokuXml, plexXml] = await Promise.all(['SamsungTVPlus/.channels.json.gz', 'SamsungTVPlus/us.xml.gz', 'PlutoTV/us.xml.gz', 'Roku/all.xml.gz', 'Plex/us.xml.gz'].map(source));
  const sam = samJson ? JSON.parse(samJson).regions : {};
  const found = readJson('.cache/samsung.json', {}), seedUrls = { ...readJson('seed/samsung.json', {}), ...found }, saved = readJson('seed/community.json', []), numbers = readJson('seed/numbers.json', {}), pick = readJson('seed/picks.json', { top: [] });
  const E = { sam: xmltv(samXml, from, to), pluto: xmltv(plutoXml, from, to), roku: xmltv(rokuXml, from, to), plex: xmltv(plexXml, from, to) };

  // Rules may have been tightened since the last full stream check, so apply them again.
  const fine = new Set(vet(saved.flatMap(c => c.u.map(url => ({ url, name: c.n })))).keep.map(s => s.url)), abroad = [];
  const community = merge(saved.map(c => ({ ...c, u: c.u.filter(u => fine.has(u)) })).filter(c => c.u.length).map(c => {
    if (c.ct !== 'US') return c;
    const st = STATES.find(s => c.n.endsWith(' ' + s)) || (c.a || []).map(a => (a.match(/^s\/US-(\w\w)/) || [])[1]).find(Boolean) || '';
    const local = /^(ABC|CBS|NBC|FOX|CW|MyTV|News ?12|CBS News) .+/i.test(c.n) && !/^(abc news live|nbc comedy)/i.test(c.n) && (st || /^(CBS News|News 12) /.test(c.n));
    const t = tidy(c, st, local ? 'Local' : (COM_CAT.find(([k]) => c.k.includes(k)) || [, 'Community'])[1]);
    if (t?.abroad) { abroad.push({ ...c, n: t.n, ct: t.abroad }); return null; }
    return t && { ...c, ...t };
  }).filter(Boolean)).concat(abroad);

  // New Samsung channels since the last full check need their address looked up.
  const missing = Object.keys(sam.us?.channels || {}).filter(id => !(id in seedUrls));
  await pool(missing.slice(0, 80), 8, async id => { try { const r = await get('https://jmp2.uk/stvp-' + id, 9000, { redirect: 'manual' }); const u = r.headers.get('location'); if (u) seedUrls[id] = found[id] = u; } catch { /* next run */ } });

  fs.writeFileSync('.cache/samsung.json', JSON.stringify(found));

  const byName = new Map(), channels = [];
  const add = c => { channels.push(c); const k = same(c.n); if (k.length > 1 && !byName.has(k)) byName.set(k, c); return c; };
  const comByName = new Map();
  for (const c of community) if (c.ct === 'US') { const k = same(c.n); if (k.length > 2) (comByName.get(k) || comByName.set(k, []).get(k)).push(c); }

  // 1. Samsung's free US channels: exact schedules, artwork and categories.
  for (const [id, c] of Object.entries(sam.us?.channels || {}).sort((a, b) => a[1].chno - b[1].chno)) {
    const extra = (comByName.get(same(c.name)) || []).flatMap(x => x.u), own = seedUrls[id], u = [...new Set([...(own ? [own] : []), ...extra])].slice(0, 3);
    if (!u.length) continue;
    (comByName.get(same(c.name)) || []).forEach(x => { x.used = true; });
    add({ id: 's' + id, n: c.name.trim(), c: c.chno, g: cat(SAM_CAT[c.group] || 'Lifestyle'), logo: c.logo, d: clip(c.description || '', 220), u, src: 's', list: E.sam.progs.get(id) || (c.programs || []).map(([s, t], i, a) => ({ s, e: a[i + 1]?.[0] || s + 1800, t, sub: '', d: '', img: '', rate: '', ep: '' })).filter(p => p.e > from) });
  }
  // 2. Broadcasters, local stations and community channels.
  for (const c of community) {
    if (c.ct !== 'US' || c.used) continue;
    add({ id: c.id, n: c.n, g: cat(c.g), logo: c.i, d: '', u: c.u, st: c.st, src: 'c', list: [] });
  }
  // 3. Pluto, for shows that air nowhere else here.
  let twins = 0;
  for (const [id, c] of E.pluto.channels) {
    const l = E.pluto.progs.get(id) || []; let twin = byName.get(same(c.name));
    // A match needs the same full name, or at least one show in common.
    if (twin && flat(twin.n) !== flat(c.name)) { const shows = new Set(twin.list.map(p => flat(name(p, twin.n).t))); if (twin.list.length && !l.some(p => shows.has(flat(name(p, c.name).t)))) twin = null; }
    if (twin) { if (twin.src !== 'p') { twins++; if (!twin.list.length) twin.maybe = l; } continue; }
    if (!l.length) continue;
    const tally = {}; for (const p of l) for (const k of p.cats) tally[k] = (tally[k] || 0) + 1;
    const g = /^(CBS News|KIRO|NBC Los|FOX LOCAL|WeatherNation Los)/.test(c.name) ? 'Local' : /^(QVC|HSN|Shop LC)/.test(c.name) ? 'Lifestyle' : (PLUTO_CAT.find(([, re]) => Object.keys(tally).some(k => re.test(k) && tally[k] / l.length > .5)) || ['Drama'])[0];
    add({ id: 'p' + id, n: c.name.replace(/^Pluto TV (.+)$/, '$1').replace(/ Pluto TV$/, ''), c: 0, g: cat(g), logo: c.logo, d: '', u: [], src: 'p', list: l });
  }

  // Look further ahead using a second service, but only where it agrees with what is on now.
  const alt = new Map(); for (const k of ['roku', 'plex']) for (const [id, c] of E[k].channels) { const n = same(c.name); if (n.length > 2 && !alt.has(n) && E[k].progs.has(id)) alt.set(n, E[k].progs.get(id)); }
  let longer = 0, borrowed = 0;
  for (const c of channels) {
    if (c.src === 'p') continue;
    if (!c.list.length && c.maybe?.length) { c.list = c.maybe; c.loose = 1; borrowed++; continue; }
    const other = alt.get(same(c.n)); if (!other) continue;
    if (!c.list.length) { c.list = other; c.loose = 1; borrowed++; continue; }
    const starts = other.map(p => p.s), hit = c.list.filter(p => starts.some(s => Math.abs(s - p.s) < 100)).length;
    if (hit / c.list.length < .6) continue;
    const end = c.list[c.list.length - 1].e;
    for (const p of c.list) { const o = other.find(o => Math.abs(o.s - p.s) < 100); if (o) { if (vague(p.t) && !vague(o.t)) { p.t = o.t; p.d ||= o.d; } p.ep ||= o.ep; p.sub ||= o.sub; p.rate ||= o.rate; } }
    c.list = c.list.concat(other.filter(p => p.s >= end - 60)); longer++;
  }

  // Every channel gets a number to type. Samsung's own come first, then ours, which never change.
  const taken = new Set(channels.filter(c => c.src === 's').map(c => c.c).concat(Object.values(numbers))), next = { c: 5000, p: 7000 };
  for (const c of channels.filter(c => c.src !== 's').sort((a, b) => a.g - b.g || a.n.localeCompare(b.n))) {
    if (!numbers[c.id]) { while (taken.has(++next[c.src])); taken.add(numbers[c.id] = next[c.src]); }
    c.c = numbers[c.id];
  }
  fs.writeFileSync('seed/numbers.json', JSON.stringify(numbers));

  // Pack: shared strings are stored once and referred to by position.
  const pool_ = () => { const m = new Map(), a = []; return { a, i: s => { if (!s) return 0; let k = m.get(s); if (k === undefined) { k = a.length + 1; a.push(s); m.set(s, k); } return k; } }; };
  const T = pool_(), S = pool_(), D = pool_(), A = pool_(), R = pool_(), base = Math.floor(from / HOUR) * HOUR, art = new Map();
  for (const c of channels) for (const p of c.list) if (p.img) { const k = flat(name(p, c.n).t); if (!art.has(k) || (/pluto\.tv/.test(art.get(k)) && !/pluto\.tv/.test(p.img))) art.set(k, p.img); }
  const pack = (l, c) => straighten(l).map(p => { const x = name(p, c.n); return [p.s - base, p.e - p.s, T.i(x.t), S.i([x.ep, x.sub].filter(Boolean).join(' · ')), D.i(clip(p.d, 240)), A.i((vague(p.t) && p.img) || art.get(flat(x.t)) || ''), R.i(p.rate)]; });
  const g = Object.fromEntries(channels.filter(c => c.list.length).map(c => [c.id, pack(c.list, c)]));
  const top = new Map(pick.top.map((n, i) => [same(n), pick.top.length - i]));
  const listed = new Set(T.a.map(flat)), fame = (pick.shows || []).filter(t => listed.has(flat(t)));
  const out = { v: 2, at: now, base, cats: CATS, fame, ch: channels.map(c => ({ id: c.id, n: c.n, c: c.c, g: c.g, l: c.logo, d: c.d || undefined, u: c.u, st: c.st || undefined, k: c.src, lo: c.loose, p: top.get(same(c.n)) })), T: T.a, S: S.a, D: D.a, A: A.a, R: R.a, g };
  fs.writeFileSync('.cache/us.full.json', JSON.stringify(out));

  // 4. Everywhere else, one small file per country.
  const world = {};
  for (const [r, reg] of Object.entries(sam)) {
    if (r === 'us') continue; const cc = r.toUpperCase();
    for (const [id, c] of Object.entries(reg.channels)) if (seedUrls[id]) (world[cc] ||= []).push({ id: 's' + id, n: c.name.trim(), g: worldGroup(c.group), l: c.logo, u: [seedUrls[id]], p: (c.programs || []).filter(([s], i, a) => (a[i + 1]?.[0] || s + 7200) > now).slice(0, 8) });
  }
  for (const c of community) if (c.ct !== 'US') { const k = same(c.n), w = world[c.ct] ||= []; const twin = k.length > 2 && w.find(x => same(x.n) === k); if (twin) twin.u = [...new Set([...twin.u, ...c.u])].slice(0, 3); else w.push({ id: c.id, n: c.n, g: (COM_CAT.find(([k]) => c.k.includes(k))?.[1] || 'Entertainment').replace(/^(Lifestyle|Community)$/, 'Entertainment'), l: c.i, u: c.u }); }
  fs.writeFileSync('.cache/world.full.json', JSON.stringify({ at: now, world }));

  const progs = Object.values(g).reduce((a, l) => a + l.length, 0);
  console.log(`US ${channels.length} channels: ${channels.filter(c => c.src === 's').length} Samsung, ${channels.filter(c => c.src === 'c').length} broadcasters, ${channels.filter(c => c.src === 'p').length} Pluto only (${twins} Pluto channels also play here)`);
  console.log(`schedule: ${Object.keys(g).length} channels, ${progs} programmes, ${T.a.length} titles, ${art.size} with art; ${longer} extended, ${borrowed} borrowed`);
  console.log(`world: ${Object.keys(world).length} countries, ${Object.values(world).reduce((a, l) => a + l.length, 0)} channels`);
  const raw = JSON.stringify(out); console.log(`size ${(raw.length / 1e6).toFixed(1)} MB, ${(zlib.gzipSync(raw).length / 1024).toFixed(0)} KB compressed`);
  if (warnings.length) console.log('warnings', warnings);
  if (channels.length < 300 || progs < 1500) { console.error('Too little data; refusing to publish.'); process.exit(1); }
}
await main();
