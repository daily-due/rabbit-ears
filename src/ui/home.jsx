import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { computed } from '@preact/signals';
import { Icon } from './icons.jsx';
import { Card, ChannelTile, Later, Logo, Art, Meter, Remind, Row, ShowCard, StarChannel, StarShow, cx, watch } from './bits.jsx';
import { after, airing, at, best, channels, clock, fame, guide, left, minute, now, rev, said, shows, stale, visible } from '../guide.js';
import { myChannels, myShows, prefs, recent, setPref, taste } from '../store.js';
import * as P from '../player.js';
import { slot, stageSeen, fullScreen } from '../host.js';
import { glow } from '../glow.js';
import { href, open } from '../route.js';

export const JUNK = /paid program|infomercial|to be announced|\btba\b|off.?air|programming resumes|^(program|programming|show|live|tv)$/i;
const BACKDROP = new Set(['Music', 'Ambiance', 'Faith', 'Community', 'Local', 'News']);
const ORDER = ['Movies', 'Game shows', 'Crime', 'Comedy', 'Drama', 'Reality', 'Classics & westerns', 'News', 'Nature & history', 'Sci-fi & horror', 'Food & home', 'Sports', 'Kids', 'Anime & gaming', 'Music', 'En español', 'Lifestyle', 'Ambiance'];

/** One card per show and per channel. */
const once = (l, n = 24) => { const k = new Set(), out = []; for (const p of l) { if (k.has(p.k) || k.has(p.c.id)) continue; k.add(p.k); k.add(p.c.id); out.push(p); if (out.length === n) break; } return out; };
export const listOf = (label, l) => ({ label, ids: l.map(p => (p.c || p).id) });

const rows = computed(() => {
  minute.value; const t = now.peek(), live = airing.value.filter(p => !JUNK.test(p.t));
  const by = {}; for (const p of live) (by[p.c.cat] ||= []).push(p);
  const love = taste.value, cats = ORDER.filter(c => by[c]?.length > 3).map((c, i) => [c, i - Math.min(9, (love[c] || 0) / 40)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  const long = p => p.e - p.s;
  const run = p => { let e = p.e, n = 1; for (const x of after(p.c, p.s, 60)) { if (x.k !== p.k) break; e = x.e; n++; } return n > 2 && e - t > 3.5 * 36e5 && new Set(p.c.list.map(x => x.k)).size > 3; };
  return {
    fresh: once(live.filter(p => t - p.s < 10 * 60000 && long(p) >= 20 * 60000 && long(p) < 4 * 36e5 && !BACKDROP.has(p.c.cat)), 18),
    top: once(live.filter(p => p.c.p), 24),
    marathon: once(live.filter(p => !BACKDROP.has(p.c.cat) && run(p)), 14),
    soon: once(visible.value.map(c => after(c, t)[0]).filter(p => p && p.s - t < 35 * 60000 && p.e - p.s >= 20 * 60000 && p.a && !BACKDROP.has(p.c.cat) && !JUNK.test(p.t) && at(p.c, t)?.k !== p.k).sort((a, b) => (b.c.p || 0) - (a.c.p || 0) || (a.c.k === 'p') - (b.c.k === 'p') || a.s - b.s), 18),
    cats: cats.map(c => [c, by[c]]),
  };
});
export const mine = computed(() => {
  minute.value; rev.value; visible.value; const t = now.peek();
  return Object.keys(myShows.value).map(k => best(k, t)).filter(Boolean).sort((a, b) => (a.s <= t ? 0 : 1) - (b.s <= t ? 0 : 1) || a.s - b.s);
});
/** Well-known shows to start from. Ones that need the Pluto window come after ones that don't. */
const starters = computed(() => {
  const t = now.peek(), ok = new Set(visible.value), here = s => s.air.some(p => p.e > t && p.c.u.length);
  return [...fame.keys()].map(k => shows.get(k)).filter(s => s?.a && s.air.some(p => p.e > t && ok.has(p.c))).sort((a, b) => here(b) - here(a)).slice(0, 30);
});

const Next = ({ c, below }) => { minute.value; const l = c ? after(c, now.peek(), 2) : []; return l.length > 0 && <div class={cx('next', below && 'below')}><h2>Up next</h2>{l.map(n => <div class="next-l" key={n.s}><time>{clock(n.s)}</time><button type="button" onClick={() => open({ show: n.k, at: `${n.c.id}|${n.s}` })}><b>{n.t}</b>{n.sub && <span>{n.sub}</span>}</button><Remind p={n} /></div>)}</div>; };

function Stage() {
  const el = useRef(), light = useRef(), ph = P.phase.value, tuned = P.channel.value, idle = !tuned, p = idle ? airing.value.find(x => x.c.u.length) : P.showing.value, c = tuned || p?.c, [more, setMore] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => { stageSeen.value = e.intersectionRatio > .3; }, { threshold: [0, .3, .6] }); o.observe(el.current); return () => { o.disconnect(); stageSeen.value = true; }; }, []);
  useEffect(() => glow(light.current), []);
  useEffect(() => setMore(false), [c?.id, p?.s]);
  const show = p && (shows.get(p.k) || p); minute.value;
  const text = p?.d || c?.d || '';
  return <section class="stage" aria-label="Now watching">
    <div class="stage-pic" ref={el}><canvas class="glow" ref={light} aria-hidden="true" /><div class="slot" data-slot="stage" ref={slot.stage} />
      {idle && c && <button type="button" class="poster" onClick={() => P.tune(c.id)}><Art a={p.a} c={c} title={p.t} eager /><span class="bigplay"><Icon n="play" /></span></button>}
    </div>
    {c && <div class="about">
      <div class="about-c"><button type="button" class="chan" onClick={() => open({ ch: c.id })} title="Channel schedule"><Logo c={c} size="m" /><span><b>{c.n}</b><span>{c.c ? `Channel ${c.c}` : c.cat}</span></span></button><StarChannel c={c} /></div>
      <h1>{p?.t || c.n}</h1>
      {p?.sub && <p class="ep">{p.sub}</p>}
      {p && <div class="when"><span>{clock(p.s)}</span><Meter p={p} /><span>{clock(p.e)}</span><b>{left(p)}</b></div>}
      {text && <p class={cx('text', more && 'all')} onClick={() => setMore(!more)}>{text}</p>}
      <div class="acts">
        {idle ? <button type="button" class="btn main" onClick={() => P.tune(c.id)}><Icon n="play" />Watch now</button> : <button type="button" class="btn main" onClick={() => fullScreen(true)} disabled={ph === 'window'}><Icon n="full" />Full screen</button>}
        {show && p && <StarShow s={show} big />}
      </div>
      <Next c={c} />
      {p?.c.lo && <p class="fine">Times for this channel come from another service and can be a little off.</p>}
    </div>}
  </section>;
}

/** The channel strip: flip through a list of channels and see what each one is showing. */
export const lists = computed(() => {
  rev.value; const v = visible.value.filter(c => c.u.length), out = [['', 'All channels', v]], fav = myChannels.value.map(id => channels.get(id)).filter(c => c?.u.length);
  if (fav.length) out.push(['mine', 'Your channels', fav]);
  for (const c of ORDER.concat('Local')) { const l = v.filter(x => x.cat === c); if (l.length) out.push([c, c, l]); }
  return out;
});
function Strip() {
  const el = useRef(), now_ = P.chan.value, line = P.lineup.value, found = lists.value.find(l => l[1] === line?.label), items = found?.[2] || line?.ids.map(id => channels.get(id)).filter(c => c?.u.length) || lists.value[0][2];
  const [view, setView] = useState([0, 1400]), rem = parseFloat(getComputedStyle(document.documentElement).fontSize), W = 15.5 * rem, i = items.findIndex(c => c.id === now_); minute.value;
  const look = () => { const e = el.current; if (e) setView([e.scrollLeft, e.clientWidth]); };
  useEffect(() => { look(); const o = new ResizeObserver(look); o.observe(el.current); return () => o.disconnect(); }, []);
  const first = useRef(true);
  useEffect(() => { const e = el.current; if (i < 0) { e.scrollTo({ left: 0 }); return; } const to = i * W - e.clientWidth / 2 + W / 2; e.scrollTo({ left: to, behavior: first.current || Math.abs(e.scrollLeft - to) > 4000 ? 'auto' : 'smooth' }); first.current = false; look(); }, [now_, items.length, items[0]?.id, W]);
  const a = Math.max(0, Math.floor(view[0] / W) - 3), b = Math.min(items.length, Math.ceil((view[0] + view[1]) / W) + 3), t = now.peek();
  const label = found ? found[0] : line ? 'custom' : '';
  return <section class="strip" aria-label="Flip through channels">
    <div class="strip-h"><label><span>Flip through</span><select aria-label="Flip through" value={label} onChange={e => { const l = lists.value.find(x => x[0] === e.currentTarget.value); P.lineup.value = !l || !l[0] ? null : { label: l[1], ids: l[2].map(c => c.id) }; }}>{label === 'custom' && <option value="custom">{line.label}</option>}{lists.value.map(([v, n]) => <option value={v} key={v}>{n}</option>)}</select><Icon n="down" /></label>
      <button type="button" class="btn small" onClick={() => P.surprise()}><Icon n="dice" />Surprise me</button></div>
    <div class="strip-w"><button type="button" class="page prev" tabIndex={-1} aria-hidden="true" hidden={view[0] < 8} onClick={() => el.current.scrollBy({ left: -view[1] * .8, behavior: 'smooth' })}><Icon n="left" /></button>
      <div class="strip-r" ref={el} onScroll={look}><div style={{ width: `${items.length * W}px` }}>{items.slice(a, b).map((c, j) => { const p = at(c, t), on = c.id === now_; return <button type="button" key={c.id} class="flip" aria-current={on ? 'true' : undefined} style={{ left: `${(a + j) * W}px`, width: `${W - .5 * rem}px` }} onClick={() => P.tune(c.id)}><Logo c={c} size="s" /><span><b>{p?.t || c.n}</b><span>{p ? `${c.n}, ${left(p)}` : c.cat}</span></span></button>; })}</div></div>
      <button type="button" class="page next" tabIndex={-1} aria-hidden="true" hidden={view[0] + view[1] > items.length * W - 8} onClick={() => el.current.scrollBy({ left: view[1] * .8, behavior: 'smooth' })}><Icon n="right" /></button></div>
  </section>;
}

export function Home() {
  const r = rows.value, own = mine.value, has = Object.keys(myShows.value).length > 0, fav = myChannels.value.map(id => channels.get(id)).filter(Boolean), seen = recent.value.map(x => channels.get(x.id)).filter(c => c && c.id !== P.chan.value).slice(0, 16);
  const [picks] = useState(() => new Set(Object.keys(myShows.peek())));   // keeps cards still while you star them
  const start = useMemo(() => starters.value.filter(s => !picks.has(s.k)), [starters.value]);
  const picking = !prefs.value.welcomed && start.length > 0;
  return <div class="home">
    <Stage /><Strip /><Next c={P.channel.value} below />
    {stale.value && <p class="notice">The listings haven’t updated since {said(guide.at)}, so times may be missing. Every channel still plays.</p>}
    {own.length > 0 && <Row title="Your shows" more="#/my">{own.slice(0, 24).map((p, i) => <Card key={p.k} p={p} eager={i < 5} />)}</Row>}
    {picking && <Row title={has ? 'Any more favorites?' : 'Pick the shows you like'} className="picking" note={has ? <button type="button" class="link" onClick={() => setPref('welcomed', true)}>I’m done</button> : 'Press the star. Your shows go to the top of this page, and we tell you when they start.'}>{start.map((s, i) => <ShowCard key={s.k} s={s} eager={i < 6} />)}</Row>}
    {fav.length > 0 && <Row title="Your channels" className="tiles" more="#/my">{fav.map(c => <ChannelTile key={c.id} c={c} list={{ label: 'Your channels', ids: fav.map(x => x.id) }} />)}</Row>}
    {r.top.length > 3 && <Row title="Top picks on now">{r.top.map((p, i) => <Card key={p.c.id} p={p} eager={i < 5} />)}</Row>}
    {r.fresh.length > 3 && <Row title="Just started" note="In the last 10 minutes">{r.fresh.map(p => <Card key={p.c.id} p={p} />)}</Row>}
    {seen.length > 2 && <Row title="Watched recently" className="tiles">{seen.map(c => <ChannelTile key={c.id} c={c} />)}</Row>}
    {r.cats.map(([c, l], i) => <Later key={c} h={300}>{() => <><Row title={c === 'Movies' ? 'Movies on now' : c} more={href('channels', c)}>{once(l, 24).map(p => <Card key={p.c.id} p={p} list={listOf(c, l)} />)}</Row>
      {i === 1 && r.soon.length > 3 && <Row title="Starting soon">{r.soon.map(p => <Card key={p.c.id} p={p} />)}</Row>}
      {i === 3 && r.marathon.length > 2 && <Row title="Marathons" note="The same show for hours">{r.marathon.map(p => <Card key={p.c.id} p={p} />)}</Row>}</>}</Later>)}
    <p class="fine foot">Guide updated {said(guide.at)}. {visible.value.length.toLocaleString()} free channels in the US list and thousands more in <a href="#/channels/World">other countries</a>. Paid channels like ESPN and HBO aren’t included.</p>
  </div>;
}
