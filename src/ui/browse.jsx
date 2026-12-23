import { useEffect, useMemo, useState } from 'preact/hooks';
import { Icon } from './icons.jsx';
import { ChannelTile, Chips, Empty, Grid, Head, ShowCard } from './bits.jsx';
import { JUNK, listOf } from './home.jsx';
import { at, channels, fame, fold, guide, land, loadWorld, minute, now, rev, shows, visible, world } from '../guide.js';
import { myChannels, myShows, prefs, setPref } from '../store.js';
import { landName, stateName } from '../places.js';
import { go, route, swap } from '../route.js';

const SHOW_CATS = ['Movies', 'Game shows', 'Crime', 'Comedy', 'Drama', 'Reality', 'Classics & westerns', 'Sci-fi & horror', 'Nature & history', 'Food & home', 'Sports', 'News', 'Kids', 'Anime & gaming', 'Lifestyle', 'Music', 'En español'];

/** Every show in the guide, each with one obvious star. */
export function Shows() {
  const cat = route.value.arg || 'All', [q, setQ] = useState(''), [order, setOrder] = useState('best'); minute.value;
  const all = useMemo(() => {
    const t = now.peek(), ok = new Set(visible.value);
    return [...shows.values()].map(s => { const air = s.air.filter(p => p.e > t && ok.has(p.c)); return air.length && !JUNK.test(s.t) && (s.a || air.length > 1) ? { ...s, air, live: air[0].s <= t, rank: (fame.has(s.k) && s.a ? 200 + fame.get(s.k) : 0) + Math.max(...air.map(p => p.c.p || 0)) / 2 + (s.a ? 25 : 0) + Math.min(20, air.length) + new Set(air.map(p => p.c.id)).size * 8 - (air.every(p => p.c.k === 'p') ? 20 : 0) } : null; }).filter(Boolean);
  }, [visible.value, rev.value, Math.floor(minute.value / 10)]);
  const list = useMemo(() => {
    const f = fold(q), l = all.filter(s => (cat === 'All' || s.air.some(p => p.c.cat === cat)) && (!f || s.k.includes(f)));
    return l.sort(order === 'az' ? (a, b) => a.k.localeCompare(b.k) : order === 'now' ? (a, b) => b.live - a.live || a.air[0].s - b.air[0].s || b.rank - a.rank : (a, b) => b.rank - a.rank || a.k.localeCompare(b.k));
  }, [all, cat, q, order]);
  const stars = Object.keys(myShows.value).length;
  return <div class="pagein"><Head title="Shows"><p>{stars ? `${stars} starred. ` : ''}Press the star to keep a show at the top of Home and hear when it starts.</p></Head>
    <div class="tools"><label class="field"><Icon n="search" /><input type="search" value={q} onInput={e => setQ(e.currentTarget.value)} placeholder="Type a show’s name" aria-label="Find a show" /></label>
      <label class="pick-s"><span>Order</span><select value={order} onChange={e => setOrder(e.currentTarget.value)}><option value="best">Best known first</option><option value="now">On now first</option><option value="az">A to Z</option></select><Icon n="down" /></label><output>{list.length.toLocaleString()} shows</output></div>
    <Chips label="Kind of show" value={cat} onPick={c => swap('shows', c === 'All' ? '' : c)} items={[['All', 'All kinds'], ...SHOW_CATS.map(c => [c, c])]} />
    <Grid items={list} draw={(s, i) => <ShowCard key={s.k} s={s} eager={i < 10} />} empty={<Empty title={`Nothing called “${q}” is scheduled`} icon="search"><p>The guide covers roughly the next day. Try part of the name, or clear the filter.</p><button type="button" class="btn" onClick={() => { setQ(''); swap('shows'); }}>Show everything</button></Empty>} />
  </div>;
}

export function Channels() {
  const arg = route.value.arg || 'All', [q, setQ] = useState(''), abroad = arg.startsWith('World'); minute.value;
  const cats = guide.cats.filter(c => visible.value.some(x => x.cat === c));
  useEffect(() => setQ(''), [abroad]);
  const list = useMemo(() => {
    const f = fold(q), favs = new Set(myChannels.value); let l = visible.value;
    if (arg === 'Yours') l = myChannels.value.map(id => channels.get(id)).filter(Boolean); else if (arg !== 'All') l = l.filter(c => c.cat === arg);
    if (f) l = l.filter(c => fold(c.n).includes(f) || String(c.c).startsWith(f) || (c.st && fold(stateName(c.st)).includes(f)));
    const t = now.peek(), w = c => (favs.has(c.id) ? 500 : 0) + (c.p || 0) + (c.list.length && at(c, t) ? 40 : 0) + (c.l ? 10 : 0) - (c.k === 'p' ? 30 : 0);
    return arg === 'All' || arg === 'Yours' ? (f ? [...l].sort((a, b) => w(b) - w(a)) : l) : [...l].sort((a, b) => w(b) - w(a) || a.c - b.c);
  }, [visible.value, arg, q, myChannels.value]);
  const states = useMemo(() => { if (arg !== 'Local') return null; const m = {}; for (const c of list) (m[c.st || 'More'] ||= []).push(c); return Object.entries(m).sort((a, b) => (a[0] === 'More') - (b[0] === 'More') || stateName(a[0]).localeCompare(stateName(b[0]))); }, [list, arg]);
  return <div class="pagein"><Head title={abroad ? 'World' : 'Channels'}><p>{abroad ? 'Free channels from other countries. Some only work inside their own country.' : 'Press a channel to watch it. Star the ones you want close by.'}</p></Head>
    {!abroad && <div class="tools"><label class="field"><Icon n="search" /><input type="search" value={q} onInput={e => setQ(e.currentTarget.value)} placeholder={arg === 'Local' ? 'Type a state or city' : 'Type a name or number'} aria-label="Find a channel" /></label>
      <label class="tick"><input type="checkbox" checked={prefs.value.pluto} onChange={e => setPref('pluto', e.currentTarget.checked)} /><span>Include Pluto channels</span></label><output>{list.length.toLocaleString()} channels</output></div>}
    <Chips label="Kind of channel" value={abroad ? 'World' : arg} onPick={c => go('channels', c === 'All' ? '' : c)} items={[['All', 'All'], ...(myChannels.value.length ? [['Yours', 'Yours']] : []), ['World', 'World'], ['Local', 'Local'], ...cats.filter(c => c !== 'Local').map(c => [c, c])]} />
    {abroad ? <World cc={arg.split('/')[1]} /> : states && !q ? states.map(([s, l]) => <section class="state" key={s}><h2>{s === 'More' ? 'More local news' : stateName(s)}</h2><div class="grid tiles">{l.map(c => <ChannelTile key={c.id} c={c} list={listOf('Local', list)} />)}</div></section>)
      : <Grid className="tiles" page={90} items={list} draw={c => <ChannelTile key={c.id} c={c} list={listOf(arg === 'All' ? 'All channels' : arg === 'Yours' ? 'Your channels' : arg, list)} />} empty={<Empty title="No channels match" icon="search"><p>Try fewer letters, or look under World for channels from other countries.</p></Empty>} />}
  </div>;
}

const NEAR = ['GB', 'CA', 'MX', 'DE', 'FR', 'ES', 'IT', 'IN', 'BR', 'AU'];
function World({ cc }) {
  const [list, setList] = useState(null), [bad, setBad] = useState(false), [q, setQ] = useState(''), [cat, setCat] = useState('All'), w = world.value;
  useEffect(() => { loadWorld().catch(() => setBad(true)); }, []);
  useEffect(() => { setList(null); setBad(false); setCat('All'); setQ(''); if (cc) land(cc).then(setList).catch(() => setBad(true)); }, [cc]);
  if (bad) return <Empty title="That list didn’t load" icon="world"><p>Check your connection, then go back and try again.</p><button type="button" class="btn" onClick={() => go('channels', 'World')}>All countries</button></Empty>;
  if (!cc) {
    if (!w) return <p class="fine">Loading countries…</p>;
    const f = fold(q), l = Object.entries(w.count).map(([c, n]) => [c, n, landName(c)]).filter(x => !f || fold(x[2]).includes(f)).sort((a, b) => a[2].localeCompare(b[2])), top = f ? [] : NEAR.map(c => l.find(x => x[0] === c)).filter(Boolean);
    const cell = ([c, n, t]) => <button type="button" class="land" key={c} onClick={() => go('channels', `World/${c}`)}><b>{t}</b><span>{n}</span></button>;
    return <><div class="tools"><label class="field"><Icon n="search" /><input type="search" value={q} onInput={e => setQ(e.currentTarget.value)} placeholder="Type a country" aria-label="Find a country" /></label></div>
      {top.length > 0 && <div class="lands big">{top.map(cell)}</div>}<h2 class="sub">{f ? 'Matches' : 'Every country'}</h2><div class="lands">{l.map(cell)}</div></>;
  }
  const cats = list ? [...new Set(list.map(c => c.cat))].sort() : [], f = fold(q), some = (list || []).filter(c => (cat === 'All' || c.cat === cat) && (!f || fold(c.n).includes(f)));
  return <><div class="tools"><button type="button" class="btn small" onClick={() => go('channels', 'World')}><Icon n="left" />All countries</button><h2 class="sub">{landName(cc)}</h2><label class="field"><Icon n="search" /><input type="search" value={q} onInput={e => setQ(e.currentTarget.value)} placeholder="Type a name" aria-label="Find a channel" /></label><output>{list ? `${some.length} channels` : ''}</output></div>
    {cats.length > 2 && <Chips label="Kind of channel" value={cat} onPick={setCat} items={[['All', 'All'], ...cats.map(c => [c, c])]} />}
    {!list ? <p class="fine">Loading channels…</p> : <Grid className="tiles" page={90} items={some} draw={c => <ChannelTile key={c.id} c={c} list={listOf(landName(cc), some)} />} empty={<Empty title="No channels match" icon="search"><p>Try fewer letters.</p></Empty>} />}</>;
}
