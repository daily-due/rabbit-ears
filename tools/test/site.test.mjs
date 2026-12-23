import test from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { pack } from '../lib/pack.mjs';

// The site's own modules expect a browser.
const kept = new Map();
Object.assign(globalThis, { localStorage: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, matchMedia: () => ({ matches: true, addEventListener() {} }), addEventListener() {}, document: { hidden: false, addEventListener() {} } });
const { qr } = await import('../../src/qr.js'), store = await import('../../src/store.js'), G = await import('../../src/guide.js');

function scan(m) {
  const k = 4, q = 4, n = (m.length + q * 2) * k, d = new Uint8ClampedArray(n * n * 4).fill(255);
  m.forEach((r, y) => r.forEach((on, x) => { if (on) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const i = (((y + q) * k + a) * n + (x + q) * k + b) * 4; d[i] = d[i + 1] = d[i + 2] = 0; } }));
  return jsQR(d, n, n)?.data;
}
test('QR codes scan back to the same link at every length', () => {
  for (const n of [1, 17, 60, 130, 250, 400, 600, 800]) { const s = 'https://example.com/rabbit-ears/#/?add='.padEnd(39 + n, 'aZ9-_'); assert.equal(scan(qr(s)), s, `${n} characters`); }
});
test('a link too long for a code says so instead of breaking', () => assert.ok(!qr('x'.repeat(5000))));

test('starred shows and channels survive the trip to another device', () => {
  store.myShows.value = { a: { t: 'Café Olé & Friends' }, b: { t: '48 Hours' } }; store.myChannels.value = ['sUS1', 'KABC.us@SD'];
  assert.deepEqual(store.readPicks(store.packPicks()), { s: ['Café Olé & Friends', '48 Hours'], c: ['sUS1', 'KABC.us@SD'] });
  assert.throws(() => store.readPicks('!!'));
});

const base = Math.floor(Date.now() / 1000) - 3600, us = {
  at: base + 3600, base, cats: ['News', 'Drama'], fame: ['Beta'], ch: [{ id: 'x', n: 'X', c: 1, g: 0, l: 'logo', u: ['https://x/1.m3u8'], k: 's', d: 'About X' }, { id: 'y', n: 'Y', c: 2, g: 1, l: '', u: [], k: 'p' }],
  T: ['Alpha', 'Beta', 'Gamma'], S: ['S1 E1'], D: ['Text one', 'Text two'], A: ['art'], R: ['TV-G'],
  g: { x: [[0, 7200, 1, 1, 1, 1, 1], [7200, 1800, 2, 0, 0, 0, 0], [36000, 1800, 3, 0, 2, 1, 0]], y: [[3000, 3600, 2, 0, 2, 0, 1]] },
};
test('the guide reads back exactly what the build wrote', async () => {
  const p = pack(us, { art: u => u && 'aaaaaaaaaa#112233', logo: u => u && 'bbbbbbbbbb#445566!' }), files = { 'data/now.json': p.now, 'data/later.json': p.later };
  globalThis.fetch = async f => ({ ok: true, json: async () => JSON.parse(JSON.stringify(files[f])) });
  await G.load();
  const x = G.channels.get('x'), y = G.channels.get('y');
  assert.deepEqual(x.list.map(q => [q.t, q.sub, q.d, q.r, (q.s / 1000) - base, (q.e - q.s) / 1000]), [['Alpha', 'S1 E1', 'Text one', 'TV-G', 0, 7200], ['Beta', '', '', '', 7200, 1800], ['Gamma', '', 'Text two', '', 36000, 1800]]);
  assert.equal(x.d, 'About X'); assert.equal(x.l.f, true); assert.equal(x.list[0].a.src, 'i/aaaaaaaaaa.webp');
  assert.equal(G.at(x, Date.now()).t, 'Alpha'); assert.equal(G.after(x, Date.now())[0].t, 'Beta'); assert.equal(G.at(x, (base + 20000) * 1000), null);
  assert.equal(y.list[0].t, 'Beta'); assert.equal(G.shows.get('beta').air.length, 2); assert.equal(G.airing.value.length, 2);
});
test('a refresh replaces the listings without doubling them', async () => {
  const p = pack({ ...us, at: us.at + 60 }, { art: () => '', logo: () => '' });
  globalThis.fetch = async f => ({ ok: true, json: async () => JSON.parse(JSON.stringify(f === 'data/now.json' ? p.now : p.later)) });
  await G.load(); assert.equal(G.channels.get('x').list.length, 3); assert.equal(G.shows.get('beta').air.length, 2);
});
test('one spelling finds a show however it is written', () => {
  assert.equal(G.fold('The Price Is Right'), 'price is right'); assert.equal(G.fold('Café & Co.'), 'cafe and co'); assert.equal(G.fold('Hell’s Kitchen'), G.fold("Hell's Kitchen"));
});
test('times read naturally', () => { assert.equal(G.span(60000), '1 min'); assert.equal(G.span(3600000), '1 hr'); assert.equal(G.span(5400000), '1 hr 30 min'); assert.equal(G.when(Date.now() - 60000), 'On now'); });
test('search prefers whole words', () => {
  assert.ok(G.score('ncis', 'ncis') > G.score('ncis new orleans', 'ncis')); assert.ok(G.score('ncis new orleans', 'ncis') > G.score('streets of san francisco', 'ncis'));
  assert.ok(G.score('forensic files', 'files forensic') > 12); assert.equal(G.score('cheers', 'frasier'), 0);
});
test('one showing is offered for a show: on now, and in the page before Pluto', () => {
  const t = Date.now(), at = (c, s, e) => ({ c, s: t + s * 60000, e: t + e * 60000, k: 'z' }), here = { id: 'h', c: 2, u: ['u'], k: 's' }, pluto = { id: 'q', c: 1, u: [], k: 'p' };
  const pick = (...air) => { G.shows.set('z', { k: 'z', air }); return G.best('z', t); };
  assert.equal(pick(at(pluto, -5, 30), at(here, -9, 10)).c.id, 'h'); assert.equal(pick(at(pluto, -5, 30), at(here, 5, 30)).c.id, 'q'); assert.equal(pick(at(pluto, 20, 30), at(here, 5, 30)).c.id, 'h'); assert.equal(pick(at(here, -30, -1)), null);
});
