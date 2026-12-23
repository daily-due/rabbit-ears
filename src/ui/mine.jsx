import { useMemo, useState } from 'preact/hooks';
import { Icon } from './icons.jsx';
import { Card, ChannelTile, Empty, Head, Logo, Remind, Switch, StarShow, cx } from './bits.jsx';
import { mine } from './home.jsx';
import { airings, channels, clock, day, guide, minute, now, rev, said, shows, visible } from '../guide.js';
import { hidden, myChannels, myShows, notes, prefs, recent, reminders, setPref, toggleHidden } from '../store.js';
import { go, open } from '../route.js';
import { toast } from '../toast.js';
import * as P from '../player.js';

/** Your shows as a simple list by time, one line per showing. */
function Agenda() {
  minute.value; rev.value; visible.value; const [n, setN] = useState(20), t = now.peek();
  const list = useMemo(() => {
    const seen = new Set(), out = [];
    for (const k of Object.keys(myShows.value)) for (const p of airings(k, t)) { if (p.s <= t) continue; const before = p.c.list[p.c.list.indexOf(p) - 1]; if (before?.k === p.k && p.s - t > 3 * 36e5) continue; const id = p.k + Math.round(p.s / 9e5); if (seen.has(id)) continue; seen.add(id); out.push(p); }
    return out.sort((a, b) => a.s - b.s);
  }, [myShows.value, minute.value, visible.value]);
  if (!list.length) return <p class="fine">Nothing more from your shows is listed yet. The guide fills in through the day.</p>;
  let d = '';
  return <div class="agenda">{list.slice(0, n).map(p => { const h = day(p.s), head = h !== d ? <h3 key={h}>{d = h}</h3> : null; return <>{head}<div class="line-a" key={p.c.id + p.s}><time>{clock(p.s)}</time><button type="button" onClick={() => open({ show: p.k, at: `${p.c.id}|${p.s}` })}><Logo c={p.c} size="s" /><span><b>{p.t}</b><span>{p.c.n}{p.sub ? `, ${p.sub}` : ''}</span></span></button><Remind p={p} /></div></>; })}{list.length > n && <button type="button" class="btn" onClick={() => setN(n + 30)}>Show more</button>}</div>;
}

export function MyTv() {
  minute.value; const t = now.peek(), live = mine.value.filter(p => p.s <= t), keys = Object.keys(myShows.value), fav = myChannels.value.map(id => channels.get(id)).filter(Boolean), due = reminders.value.filter(r => r.e > t);
  const gone = keys.filter(k => !mine.value.some(p => p.k === k)), seen = recent.value.map(r => channels.get(r.id)).filter(Boolean).slice(0, 12);
  if (!keys.length && !fav.length) return <div class="pagein"><Head title="My TV" /><Empty title="Make it yours"><p>Star the shows and channels you like. They line up here, with what’s on now and what’s coming up next.</p><div class="acts"><button type="button" class="btn main" onClick={() => go('shows')}>Pick shows</button><button type="button" class="btn" onClick={() => go('channels')}>Pick channels</button></div></Empty></div>;
  return <div class="pagein my"><Head title="My TV"><button type="button" class="btn small" onClick={() => open({ move: 1 })}><Icon n="phone" />Copy to another device</button></Head>
    <div class="pilot"><Switch on={prefs.value.pilot} set={v => { setPref('pilot', v); if (v && live.length && !['live', 'window'].includes(P.phase.value)) P.tune(live.find(p => p.c.u.length)?.c.id || live[0].c.id); toast(v ? 'When your show ends, we’ll switch to the next one of yours' : 'Automatic switching is off'); }} title="Keep my shows on">When one of your shows ends, switch to another that’s on.</Switch></div>
    {live.length > 0 && <section><h2 class="sub">On now</h2><div class="grid">{live.map(p => <Card key={p.k} p={p} />)}</div></section>}
    <div class="cols">
      {keys.length > 0 && <section><h2 class="sub">Coming up</h2><Agenda /></section>}
      <div>
        {due.length > 0 && <section><h2 class="sub">Reminders</h2>{due.map(r => <div class="line-a" key={r.id}><time>{clock(r.s)}</time><button type="button" onClick={() => open({ show: r.k })}><span><b>{r.t}</b><span>{day(r.s)}, {r.n}</span></span></button><button type="button" class="star on" aria-label={`Cancel the reminder for ${r.t}`} title="Cancel" onClick={() => { reminders.value = reminders.peek().filter(x => x.id !== r.id); }}><Icon n="close" /></button></div>)}</section>}
        {fav.length > 0 && <section><h2 class="sub">Your channels</h2><div class="stack">{fav.map(c => <ChannelTile key={c.id} c={c} list={{ label: 'Your channels', ids: fav.map(x => x.id) }} />)}</div></section>}
        {gone.length > 0 && <section><h2 class="sub">Not on in the next day</h2><div class="stack">{gone.map(k => { const s = shows.get(k) || { k, ...myShows.value[k] }; return <div class="line-a" key={k}><span class="plain"><b>{s.t}</b></span><StarShow s={s} /></div>; })}</div></section>}
        {seen.length > 0 && <section><h2 class="sub">Watched recently</h2><div class="stack">{seen.map(c => <ChannelTile key={c.id} c={c} />)}</div></section>}
      </div>
    </div></div>;
}

const KEYS = [['/', 'Search'], ['Arrow keys', 'Move around'], ['Enter', 'Choose'], ['Page Up, Page Down', 'Channel up and down'], ['Any number', 'Go to that channel'], ['F', 'Full screen'], ['M', 'Mute'], ['Space', 'Pause or play'], ['B', 'Last channel'], ['C', 'Captions'], ['G', 'Guide, or channel list in full screen'], ['S', 'Star what’s on'], ['Esc', 'Go back']];
export function Settings() {
  const v = prefs.value, off = hidden.value.map(id => channels.get(id)).filter(Boolean), [sure, setSure] = useState(false);
  const Pick = ({ k, items }) => <div class="seg" role="group">{items.map(([x, t]) => <button type="button" key={x} aria-pressed={v[k] === x} onClick={() => setPref(k, x)}>{t}</button>)}</div>;
  return <div class="pagein set"><Head title="Settings" />
    <section><h2 class="sub">Picture and sound</h2>
      <Switch on={v.even} set={x => setPref('even', x)} title="Calm loud adverts">Evens out the volume so adverts don’t blast.</Switch>
      <Switch on={v.captions} set={() => P.toggleCaptions()} title="Captions">Shown whenever a channel sends them.</Switch>
      <Switch on={v.saver} set={x => setPref('saver', x)} title="Use less data">Keeps the picture at 480p or below.</Switch>
      <Switch on={v.glow} set={x => setPref('glow', x)} title="Light behind the picture">A soft glow that follows the colors on screen.</Switch>
      <Switch on={v.preview} set={x => setPref('preview', x)} title="Live previews">Rest the mouse on a card to see what’s on, without sound.</Switch></section>
    <section><h2 class="sub">Your shows</h2>
      <Switch on={v.tell} set={x => setPref('tell', x)} title="Tell me when my shows start">A short message while Rabbit Ears is open.</Switch>
      <Switch on={v.swap} set={x => setPref('swap', x)} title="Switch channels for reminders">Changes the channel when a reminder is due.</Switch>
      <Switch on={v.pilot} set={x => setPref('pilot', x)} title="Keep my shows on">When one of your shows ends, switch to another that’s on.</Switch></section>
    <section><h2 class="sub">Text size</h2><Pick k="size" items={[['normal', 'Normal'], ['large', 'Large'], ['tv', 'From the couch']]} /></section>
    <section><h2 class="sub">Pluto TV</h2>
      <Switch on={v.pluto} set={x => setPref('pluto', x)} title="Include channels that only Pluto has">Pluto only lets these play in its own window, so Rabbit Ears opens one small window, changes its channel for you and closes it when you’re done. Everything else plays right here.</Switch></section>
    {off.length > 0 && <section><h2 class="sub">Hidden channels</h2><div class="stack">{off.map(c => <div class="line-a" key={c.id}><Logo c={c} size="s" /><span class="plain"><b>{c.n}</b></span><button type="button" class="btn small" onClick={() => toggleHidden(c)}>Show again</button></div>)}</div></section>}
    <section><h2 class="sub">Your picks</h2><p class="fine">Your shows, channels and settings stay in this browser. Nothing is sent anywhere.</p><div class="acts"><button type="button" class="btn" onClick={() => open({ move: 1 })}><Icon n="phone" />Copy to another device</button><button type="button" class="btn" onClick={() => open({ note: 1 })}><Icon n="note" />Notes{notes.value.length ? ` (${notes.value.length})` : ''}</button>
      <button type="button" class={cx('btn', sure && 'danger')} onClick={() => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return; } Object.keys(localStorage).filter(k => k.startsWith('rabbit-ears:')).forEach(k => localStorage.removeItem(k)); location.hash = '#/'; location.reload(); }}>{sure ? 'Press again to erase' : 'Start over'}</button></div></section>
    <section><h2 class="sub">Keyboard</h2><dl class="keys">{KEYS.map(([k, t]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{t}</dd></div>)}</dl></section>
    <section><h2 class="sub">About</h2><p class="fine">Rabbit Ears puts free live channels in one guide. It doesn’t record or store any video. Each picture comes straight from the channel’s own stream, and channels can change or drop out without notice. Listings updated {said(guide.at)}.</p></section>
  </div>;
}
