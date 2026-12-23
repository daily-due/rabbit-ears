import test from 'node:test';
import assert from 'node:assert/strict';
import { decode, name, same, stamp, straighten, vague, xmltv } from '../lib/epg.mjs';

const show = (t, channel = 'Some Channel', more = {}) => name({ t, sub: '', ep: '', ...more }, channel);

test('reads times with and without an offset', () => {
  assert.equal(stamp('20261222190000 +0000'), Date.UTC(2026, 11, 22, 19) / 1000);
  assert.equal(stamp('20261222190000 -0500'), Date.UTC(2026, 11, 23, 0) / 1000);
  assert.equal(stamp('nonsense'), 0);
});
test('reads an XMLTV file and keeps only the hours asked for', () => {
  const xml = `<tv><channel id="a"><display-name>A &amp; B</display-name><icon src="https://x/l.png"/></channel>
    <programme start="20261222190000 +0000" stop="20261222193000 +0000" channel="a"><title>Tom &#39;n&#39; Jerry</title><sub-title>One</sub-title><episode-num system="onscreen">S01E02</episode-num></programme>
    <programme start="20261225190000 +0000" stop="20261225193000 +0000" channel="a"><title>Too late</title></programme></tv>`;
  const from = Date.UTC(2026, 11, 22) / 1000, r = xmltv(xml, from, from + 86400);
  assert.equal(r.channels.get('a').name, 'A & B');
  assert.deepEqual(r.progs.get('a').map(p => p.t), ["Tom 'n' Jerry"]);
});
test('drops overlaps and days-long placeholders', () => {
  const l = [{ s: 0, e: 1800 }, { s: 900, e: 2700 }, { s: 1800, e: 3600 }, { s: 3600, e: 3600 + 30 * 3600 }];
  assert.deepEqual(straighten(l).map(p => p.s), [0, 1800]);
});
test('knows when a listing names no show', () => {
  for (const t of ['Episode 4', '#20-17', 'Ep. 12', 'FALLBACK_LOOP']) assert.ok(vague(t), t);
  for (const t of ['48 Hours', 'Episodes', '24', 'Chapter House']) assert.ok(!vague(t), t);
});
test('gives a show one name everywhere', () => {
  assert.deepEqual(show('Episode 4', 'Forensic Files'), { t: 'Forensic Files', sub: 'Episode 4', ep: '' });
  assert.equal(show('Dateline NBC').t, 'Dateline');
  assert.equal(show('"The Big Fight"').t, 'The Big Fight');
  assert.equal(show('Columbo: Columbo').t, 'Columbo');
  assert.equal(show('The F.B.I.').t, 'The F.B.I. (1965)');
  assert.equal(show('FBI').t, 'FBI');
  assert.equal(show('Cheers', 'Cheers', { ep: 'S05E15' }).ep, 'S5 E15');
  assert.equal(show('Cheers', 'Cheers', { ep: 'S00E00' }).ep, '');
});
test('spots the same channel on two services', () => {
  assert.equal(same('Pluto TV Crime Drama'), same('Crime Drama'));
  assert.equal(same('CBS News 24/7'), same('CBS News'));
  assert.notEqual(same('Forensic Files'), same('Cold Case Files'));
});
test('decodes entities', () => assert.equal(decode('A &#x26; B &quot;C&quot;'), 'A & B "C"'));
