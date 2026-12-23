// Checks the finished site before it goes live, so a bad build never replaces a good one.
//   node tools/verify.mjs
import fs from 'node:fs';
import path from 'node:path';

const bad = [], need = (ok, why) => { if (!ok) bad.push(why); }, read = f => JSON.parse(fs.readFileSync('dist/data/' + f, 'utf8'));
const now = read('now.json'), later = read('later.json'), world = read('world.json'), html = fs.readFileSync('dist/index.html', 'utf8');
const plays = now.ch.filter(c => c.u?.length), t = Date.now() / 1000 - now.base;
const live = Object.values(now.g).filter(l => { for (let i = 0; i < l.length; i += 6) if (l[i] <= t && l[i] + l[i + 1] > t) return true; return false; }).length;

need(plays.length > 400, `only ${plays.length} channels play in the page`);
need(live > 300, `only ${live} channels have something on now`);
need(now.at === later.at, 'the two halves of the guide do not match');
need(Date.now() / 1000 - now.at < 6 * 3600, 'the guide is hours old');
need(world.names.length > 1500, `only ${world.names.length} channels from other countries`);
need(new Set(now.ch.map(c => c.id)).size === now.ch.length, 'two channels share an id');
const dials = now.ch.map(c => c.c); need(new Set(dials).size === dials.length, 'two channels share a number');
need(now.ch.every(c => c.n && now.cats[c.g] && (c.u || []).every(u => u.startsWith('https://'))), 'a channel is missing its name, group or secure address');
need(/noindex/.test(html), 'search engines are not told to stay away');
for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) { need(!/^(https?:)?\/\//.test(m[1]), `the page loads ${m[1]} from elsewhere`); need(fs.existsSync(path.join('dist', m[1])), `${m[1]} is missing`); }

const pics = new Set(fs.readdirSync('dist/i').map(f => f.slice(0, 10))), wants = [...now.ch.map(c => c.l), ...now.A, ...later.A].filter(Boolean);
for (const cc of Object.keys(world.count)) wants.push(...read(`w/${cc}.json`).ch.map(c => c.l).filter(Boolean));
const missing = new Set(wants.map(k => k.slice(0, 10)).filter(k => !pics.has(k))); need(!missing.size, `${missing.size} pictures are missing`);
let size = 0, files = 0; for (const f of fs.readdirSync('dist', { recursive: true, withFileTypes: true })) if (f.isFile()) { files++; size += fs.statSync(path.join(f.parentPath, f.name)).size; }
need(size < 9e8, `the site is ${(size / 1e6).toFixed(0)} MB, near GitHub's limit`);

console.log(`${plays.length} channels play here, ${live} with something on now, ${world.names.length} abroad; ${files} files, ${(size / 1e6).toFixed(0)} MB`);
if (bad.length) { console.error('Not fit to publish:\n- ' + bad.join('\n- ')); process.exit(1); }
