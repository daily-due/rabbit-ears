import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { vet } from '../lib/rules.mjs';
import { lineup } from '../lib/seed.mjs';

const why = (name, url, more) => vet([{ name, url, ...more }]).drop[0]?.why || 'kept';

test('leaves out paid networks wherever they are hosted', () => {
  for (const n of ['ESPN', 'ESPN2', 'HBO', 'Disney Channel', 'CNN', 'Nickelodeon', 'FX', 'TNT', 'Sky Sports News', 'Hallmark Channel', 'USA Network']) assert.equal(why(n, 'https://a.akamaized.net/x.m3u8'), 'paid network', n);
});
test('keeps free channels, including ones that share a name with a paid one', () => {
  for (const n of ['CBS News 24/7', 'PBS Kids', 'CNN Headlines', 'NBC News NOW', 'France 24', 'Hallmark Movies & More']) assert.equal(why(n, 'https://a.akamaized.net/x.m3u8'), 'kept', n);
});
test('drops everything on a server caught carrying a paid network', () => {
  const { keep, drop } = vet([{ name: 'HBO', url: 'https://tv.shadybox.example/hbo.m3u8' }, { name: 'Local 5', url: 'https://cdn.shadybox.example/5.m3u8' }]);
  assert.equal(keep.length, 0); assert.equal(drop.length, 2);
});
test('drops relays, bare addresses and streams that need tricks', () => {
  assert.equal(why('A', 'http://good.example/x.m3u8'), 'insecure link');
  assert.equal(why('A', 'https://10.2.3.4/x.m3u8'), 'bare IP address');
  assert.equal(why('A', 'https://good.example/x.m3u8', { headers: true }), 'needs spoofed headers');
  assert.equal(why('A', 'https://iptv.good.example/x.m3u8'), 'reseller or relay');
});
test('no paid network is in the saved line-up', () => {
  const saved = JSON.parse(fs.readFileSync('seed/community.json', 'utf8')), all = saved.flatMap(c => c.u.map(url => ({ name: c.n, url })));
  assert.ok(saved.length > 3000);
  const names = new Set(vet(all).keep.map(s => s.name.toLowerCase()));
  for (const n of ['espn', 'hbo', 'disney channel', 'cartoon network', 'tnt', 'cnn', 'fox news channel', 'showtime', 'starz']) assert.ok(!names.has(n), n);
});
test('one bad week does not remove a channel, three do', () => {
  const api = { channels: [{ id: 'A.us', name: 'Alpha', country: 'US', categories: [] }], feeds: [], logos: [], blocklist: [], streams: [{ channel: 'A.us', url: 'https://a.example/x.m3u8', quality: '720p' }] };
  const url = 'https://a.example/x.m3u8', good = [{ url, ok: true, h: 720 }], dead = [{ url, ok: false, fail: 'http 404' }], shut = [{ url, ok: false, fail: 'http 403' }];
  let l = lineup(api, good); assert.equal(l.length, 1);
  l = lineup(api, dead, l); assert.equal(l[0].miss, 1); l = lineup(api, dead, l); assert.equal(l[0].miss, 2);
  assert.equal(lineup(api, dead, l).length, 0);
  assert.equal(lineup(api, good, l)[0].miss, undefined);
  let s = lineup(api, good); for (let i = 0; i < 5; i++) s = lineup(api, shut, s); assert.equal(s.length, 1, 'a server refusing the checker is not a dead channel');
});
