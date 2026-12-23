// Panels that open over the current screen. Back or Esc always closes them.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { Icon } from './icons.jsx';
import { Art, Empty, Logo, PlutoTag, Remind, StarChannel, StarShow, cx, watch } from './bits.jsx';
import { airing, airings, at, best, channels, clock, day, fame, fold, land, left, loadWorld, minute, now, rev, score, shows, span, visible, when, world } from '../guide.js';
import { faults, hidden, isShow, myChannels, myShows, notes, packPicks, prefs, readPicks, setPref, toggleHidden } from '../store.js';
import * as P from '../player.js';
import { close, go, route } from '../route.js';
import { toast } from '../toast.js';
import { landName } from '../places.js';
import { qr, qrPath } from '../qr.js';

export const picker = signal(null);   // set while choosing a channel for the split screen

/** While a panel is open, Tab stays inside it and the page behind keeps still. */
function useHold(el) {
  useLayoutEffect(() => {
    const root = document.documentElement; root.style.setProperty('--bar', `${innerWidth - root.clientWidth}px`); root.classList.add('held');   // the scrollbar's width, so nothing shifts when it goes
    const trap = e => { if (e.key !== 'Tab') return; const f = [...el.current.querySelectorAll('button:not(:disabled),a,input,textarea,select')].filter(x => x.offsetParent); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } };
    addEventListener('keydown', trap); return () => { removeEventListener('keydown', trap); root.classList.remove('held'); };
  }, []);
}

function Sheet({ label, children, wide }) {
  const el = useRef(); useHold(el);
  useEffect(() => {
    const was = document.activeElement; (el.current.querySelector('.acts .btn.main:not(:disabled)') || el.current).focus({ preventScroll: true });
    return () => was?.focus?.({ preventScroll: true });
  }, []);
  return <div class="veil" onClick={e => e.target === e.currentTarget && close()}><div class={cx('sheet', wide && 'wide')} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={el}><button type="button" class="iconbtn sheet-x" aria-label="Close" onClick={close}><Icon n="close" /></button>{children}</div></div>;
}

const Times = ({ list, showName, bare }) => { const [n, setN] = useState(14); let d = ''; return <div class="agenda">{list.slice(0, n).map(p => { const live = p.s <= now.peek(), h = day(live ? now.peek() : p.s), head = h !== d && !bare ? <h3>{d = h}</h3> : null; return <>{head}<div class={cx('line-a', live && 'live')} key={p.c.id + p.s}><time>{live ? 'Now' : clock(p.s)}</time>
  <button type="button" onClick={() => live ? watch(p.c) : null} disabled={!live}>{!showName && <Logo c={p.c} size="s" />}<span><b>{showName ? p.t : p.c.n}</b><span>{live ? `${left(p)}${p.sub ? `, ${p.sub}` : ''}` : p.sub || span(p.e - p.s)}</span></span></button><PlutoTag c={p.c} />{live ? <button type="button" class="btn small main" onClick={() => watch(p.c)}>Watch</button> : showName ? <><StarShow s={shows.get(p.k) || p} /><Remind p={p} /></> : <Remind p={p} />}</div></>; })}{list.length > n && <button type="button" class="btn" onClick={() => setN(n + 40)}>Show {Math.min(40, list.length - n)} more</button>}</div>; };

function ShowSheet({ k, pick }) {
  minute.value; rev.value; visible.value; const s = shows.get(k), t = now.peek(), all = airings(k, t), want = pick && all.find(p => `${p.c.id}|${p.s}` === pick), kept = myShows.value[k];
  if (!s) return <Sheet label="Show"><Empty title={kept?.t || 'This show isn’t in the guide right now'} icon="shows"><p>It isn’t scheduled in the next day. Star it and it will appear when it comes back.</p>{kept && <StarShow s={{ k, ...kept }} big />}</Empty></Sheet>;
  const live = all.filter(p => p.s <= t).sort((a, b) => (b.c.u.length ? 1 : 0) - (a.c.u.length ? 1 : 0) || b.e - a.e), main = want || best(k, t), later = all.filter(p => p.s > t), on = main && main.s <= t, places = new Set(all.map(p => p.c.id)).size;
  return <Sheet label={s.t}><div class="sheet-art"><Art a={main?.a || s.a} c={main?.c} title={s.t} eager /></div>
    <h1>{s.t}</h1><p class="fine">{s.g}{places > 1 ? `, on ${places} channels` : main ? `, on ${main.c.n}` : ''}{main?.r ? `, rated ${main.r}` : ''}</p>
    {main && <p class="g-w">{on ? <><b class="live">On now</b> {left(main)}</> : <><b>{day(main.s)}</b> {clock(main.s)} to {clock(main.e)} on {main.c.n}</>}</p>}
    <div class="acts">{on ? <button type="button" class="btn main" onClick={() => watch(main.c)}><Icon n="play" />Watch on {main.c.n}</button> : main && <Remind p={main} big />}<StarShow s={s} big /></div>
    {on && main.c.k === 'p' && !main.c.u.length && <p class="fine pl"><Icon n="window" />Pluto only plays in its own window, so this opens a small one.</p>}
    {main?.sub && <p class="ep">{main.sub}</p>}{main?.d && <p class="text all">{main.d}</p>}
    {live.length > 1 && <><h2 class="sub">On now</h2><Times list={live} bare /></>}{later.length > 0 && <><h2 class="sub">Coming up</h2><Times list={later} /></>}
  </Sheet>;
}

function ChannelSheet({ id }) {
  minute.value; rev.value; const c = channels.get(id), t = now.peek(); if (!c) return null;
  const list = c.list.filter(p => p.e > t), off = hidden.value.includes(id);
  return <Sheet label={c.n}><div class="sheet-ch"><Logo c={c} size="l" /><div><h1>{c.n}</h1><p class="fine">{c.c ? `Channel ${c.c}, ` : ''}{c.cat}{c.cc ? `, ${landName(c.cc)}` : ''}</p></div></div>{c.d && <p class="text all">{c.d}</p>}
    <div class="acts"><button type="button" class="btn main" onClick={() => watch(c)}><Icon n="play" />Watch</button><StarChannel c={c} big /><button type="button" class="btn" onClick={() => { const on = toggleHidden(c); toast(on ? `${c.n} is hidden` : `${c.n} is back`, on ? { label: 'Undo', action: () => toggleHidden(c) } : {}); }}><Icon n={off ? 'eye' : 'hide'} />{off ? 'Show again' : 'Hide'}</button></div>
    {list.length ? <><h2 class="sub">Schedule</h2>{c.lo && <p class="fine">These times come from another service and can be a little off.</p>}<Times list={list} showName /></> : <p class="fine">This channel doesn’t publish a schedule.</p>}</Sheet>;
}

function NoteSheet() {
  const [text, setText] = useState(''), c = P.channel.value, p = P.showing.value, box = useRef(); useEffect(() => box.current?.focus(), []);
  const where = { page: route.peek().page, ch: c?.n || '', show: p?.t || '', state: P.phase.peek(), why: P.why.peek(), screen: `${innerWidth}×${innerHeight}` };
  const save = e => { e.preventDefault(); if (!text.trim()) return; notes.value = [...notes.peek(), { at: Date.now(), text: text.trim(), ...where }]; setText(''); toast('Note saved'); };
  const tally = Object.values(faults.value.reduce((m, f) => { (m[f.id] ||= { ...f, x: 0 }).x++; return m; }, {})).sort((a, b) => b.x - a.x);
  const copy = async () => {
    const lines = [`Rabbit Ears notes, ${new Date().toLocaleString()}`, navigator.userAgent, '', ...notes.value.map(n => `- ${new Date(n.at).toLocaleString()} [${n.page}${n.ch ? `, ${n.ch}` : ''}${n.show ? `, ${n.show}` : ''}, ${n.state}, ${n.screen}] ${n.text}`), ...(tally.length ? ['', 'Channels that failed:', ...tally.map(f => `- ${f.n} (${f.why}), ${f.x} time${f.x > 1 ? 's' : ''}`)] : [])].join('\n');
    try { await navigator.clipboard.writeText(lines); toast('Copied. Paste it into a message.'); } catch { setText(lines); toast('Copying was blocked, so the notes are in the box to select'); }
  };
  return <Sheet label="Notes"><h1>Notes</h1><p class="fine">Found a problem or have an idea? Write it here. The screen, channel and time are added for you. Notes stay on this device until you copy them.</p>
    <form onSubmit={save}><textarea ref={box} rows="4" value={text} onInput={e => setText(e.currentTarget.value)} placeholder="What happened?" aria-label="Note" /><div class="acts"><button class="btn main" disabled={!text.trim()}>Save note</button><button type="button" class="btn" onClick={copy} disabled={!notes.value.length && !tally.length}>Copy all notes</button></div></form>
    {notes.value.length > 0 && <><h2 class="sub">Saved</h2>{[...notes.value].reverse().map(n => <div class="line-a note" key={n.at}><span class="plain"><b>{n.text}</b><span>{clock(n.at)}, {n.page}{n.ch ? `, ${n.ch}` : ''}</span></span><button type="button" class="star" aria-label="Delete note" onClick={() => { notes.value = notes.peek().filter(x => x.at !== n.at); }}><Icon n="close" /></button></div>)}</>}
    {tally.length > 0 && <><h2 class="sub">Channels that failed here</h2>{tally.slice(0, 30).map(f => <div class="line-a" key={f.id}><span class="plain"><b>{f.n}</b><span>{f.why}{f.x > 1 ? `, ${f.x} times` : ''}</span></span></div>)}</>}</Sheet>;
}

function MoveSheet() {
  const link = `${location.origin}${location.pathname}#/?add=${packPicks()}`, m = useMemo(() => qr(link), [link]);
  return <Sheet label="Copy to another device"><h1>Copy to another device</h1><p class="fine">{m ? 'Point your phone’s camera at this, or open the link on the other device.' : 'You have too many picks for a camera code, so send yourself this link and open it on the other device.'} It adds your starred shows and channels there. Nothing here changes.</p>
    {m && <svg class="qr" viewBox={`-3 -3 ${m.length + 6} ${m.length + 6}`} role="img" aria-label="QR code with your picks" shape-rendering="crispEdges"><rect x="-3" y="-3" width={m.length + 6} height={m.length + 6} fill="#fff" /><path d={qrPath(m)} fill="#081b22" /></svg>}
    <div class="acts"><button type="button" class="btn main" onClick={async () => { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch { toast('Copying was blocked by the browser'); } }}>Copy the link</button></div></Sheet>;
}
function AddSheet({ code }) {
  const [o] = useState(() => { try { return readPicks(code); } catch { return null; } }); rev.value;
  if (!o || (!o.s.length && !o.c.length)) return <Sheet label="Add picks"><Empty title="That link doesn’t hold any picks"><p>Make a new one from My TV on the other device.</p></Empty></Sheet>;
  const add = () => { const m = { ...myShows.peek() }; for (const t of o.s) { const k = fold(t); if (!(k in m)) m[k] = { t, a: shows.get(k)?.a || null }; } myShows.value = m; myChannels.value = [...new Set([...myChannels.peek(), ...o.c.filter(id => channels.has(id))])]; toast('Your picks are here'); go('my'); };
  return <Sheet label="Add picks"><h1>Add these picks?</h1><p class="fine">They join what’s already on this device.</p><p class="text all">{[...o.s, ...o.c.map(id => channels.get(id)?.n).filter(Boolean)].join(', ')}</p><div class="acts"><button type="button" class="btn main" onClick={add}>Add {o.s.length + o.c.length} picks</button><button type="button" class="btn" onClick={close}>Not now</button></div></Sheet>;
}

function Find() {
  const [q, setQ] = useState(''), [i, setI] = useState(0), box = useRef(), res = useRef(), panel = useRef(); useHold(panel); minute.value; rev.value; const f = fold(q), t = now.peek(), choosing = picker.value;
  useLayoutEffect(() => box.current.focus(), []);
  useEffect(() => { loadWorld().catch(() => {}); return () => { picker.value = null; }; }, []); useEffect(() => setI(0), [f]);
  const found = useMemo(() => {
    if (!f) return null; const sure = [...shows.keys()].some(k => score(k, f) > 12) || visible.value.some(c => score(fold(c.n), f) > 12), by = (l, name, extra, n) => l.map(x => [x, score(name(x), f)]).filter(x => x[1] > (sure ? 12 : 0)).map(([x, s]) => [x, s + extra(x)]).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
    const seen = new Set(visible.value), cs = by(visible.value.filter(c => !choosing || c.u.length), c => fold(c.n), c => (c.p || 0) / 8 + (c.u.length ? 6 : 0), 8); if (/^\d+$/.test(q.trim())) cs.unshift(...visible.value.filter(c => String(c.c).startsWith(q.trim())).slice(0, 6));
    const ss = choosing ? [] : by([...shows.values()], s => s.k, s => (s.a ? 6 : 0) + Math.min(8, s.air.length / 4) + (isShow(s.k) ? 12 : 0) + (s.air.some(p => p.s <= t && p.e > t && seen.has(p.c)) ? 10 : 0), 10).filter(s => s.air.some(p => p.e > t && seen.has(p.c)));
    const ep = choosing || f.length < 4 ? [] : visible.value.flatMap(c => c.list.filter(p => p.e > t && p.sub && score(fold(p.sub), f) > 12)).sort((a, b) => a.s - b.s).filter((p, j, a) => a.findIndex(x => x.k === p.k && x.sub === p.sub) === j).slice(0, 5);
    const w = (world.value?.names || []).map(x => [x, score(fold(x[2]), f)]).filter(x => x[1] > 12).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]);
    const own = cs[0] && (cs[0].p || fold(cs[0].n) === f) && !ss.some(s => fame.has(s.k) && score(s.k, f) > 45);   // they typed a channel's name rather than a show's
    const more = choosing || prefs.value.pluto ? 0 : [...channels.values()].filter(c => c.k === 'p' && !c.u.length && (score(fold(c.n), f) || c.list.some(p => p.e > t && score(p.k, f)))).length;
    return { ss, cs: [...new Set(cs)], ep, w, more, own };
  }, [f, visible.value, world.value, minute.value, rev.value]);
  const take = c => { if (choosing) { choosing(c); close(); } else watch(c); };
  const hits = found && [found.ss.map(s => ({ s })), found.cs.map(c => ({ c }))]; if (found?.own) hits.reverse();
  const items = found ? [...hits.flat(), ...found.ep.map(p => ({ p })), ...found.w.map(w => ({ w }))] : airing.value.filter(p => p.c.p && (!choosing || p.c.u.length)).slice(0, 10).map(p => ({ c: p.c }));
  const press = async x => { if (x.s) go(route.peek().page, route.peek().arg, { show: x.s.k }); else if (x.c) take(x.c); else if (x.p) x.p.s <= now.peek() ? take(x.p.c) : go(route.peek().page, route.peek().arg, { show: x.p.k, at: `${x.p.c.id}|${x.p.s}` }); else { await land(x.w[0]); const c = channels.get(x.w[1]); if (c) take(c); } };
  const key = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); const n = Math.min(items.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1))); setI(n); requestAnimationFrame(() => res.current.querySelector('.sel')?.scrollIntoView({ block: 'nearest' })); } else if (e.key === 'Enter' && items[i]) { e.preventDefault(); press(items[i]); } };
  let head = ''; const title = x => x.s ? 'Shows' : x.p ? 'Episodes' : x.w ? 'Other countries' : found ? 'Channels' : choosing ? 'Good places to start' : 'Try one of these';
  return <div class="veil finder" onClick={e => e.target === e.currentTarget && close()}><div class="find-box" role="dialog" aria-modal="true" aria-label="Search" ref={panel} onKeyDown={key}>
    <label class="find-in"><Icon n="search" /><input ref={box} type="search" value={q} onInput={e => setQ(e.currentTarget.value)} placeholder={choosing ? 'Choose a channel to add' : 'A show, a channel or a number'} aria-label="Search" autocomplete="off" spellcheck={false} enterkeyhint="search" /><button type="button" class="iconbtn" aria-label="Close search" onClick={close}><Icon n="close" /></button></label>
    <div class="find-out" ref={res} role="group" aria-label="Results">{items.map((x, j) => { const h = title(x), hd = h !== head ? <h3>{head = h}</h3> : null; let row;
      if (x.s) { const n = best(x.s.k, t); row = <><span class="mini"><Art a={x.s.a} c={n?.c} title="" /></span><span><b>{x.s.t}</b><span class={n && n.s <= t ? 'live' : ''}>{n ? `${n.s <= t ? 'On now' : when(n.s)}, ${n.c.n}` : ''}</span></span></>; }
      else if (x.c) { const p = at(x.c, t); row = <><Logo c={x.c} size="s" /><span><b>{x.c.n}</b><span>{x.c.c ? `${x.c.c}  ` : ''}{p ? p.t : x.c.cat}</span></span><PlutoTag c={x.c} /></>; }
      else if (x.p) row = <><Logo c={x.p.c} size="s" /><span><b>{x.p.sub}</b><span>{x.p.t}, {x.p.s <= t ? 'on now' : when(x.p.s)}, {x.p.c.n}</span></span></>;
      else row = <><span class="logo s"><Icon n="world" /></span><span><b>{x.w[2]}</b><span>{landName(x.w[0])}</span></span></>;
      return <>{hd}<div class={cx('hit', i === j && 'sel')} key={j}><button type="button" aria-current={i === j ? 'true' : undefined} onClick={() => press(x)} onPointerEnter={() => setI(j)}>{row}</button>{x.s && <StarShow s={x.s} />}{x.c && !choosing && <StarChannel c={x.c} />}</div></>; })}
      {found?.more > 0 && <div class="find-more"><p>{found.more === 1 ? '1 more match is' : `${found.more} more matches are`} on Pluto, which plays in its own window.</p><button type="button" class="btn small" onClick={() => setPref('pluto', true)}>Include Pluto</button></div>}
      {found && !items.length && !found.more && <Empty title={`No match for “${q}”`} icon="search"><p>Check the spelling, or try one word. The guide covers roughly the next day, and paid channels like ESPN and HBO aren’t included.</p></Empty>}</div></div></div>;
}

export function Sheets() {
  const o = route.value.over; if (rev.value === 0) return null;
  if (o.find) return <Find />; if (o.show) return <ShowSheet key={o.show} k={o.show} pick={o.at} />; if (o.ch) return <ChannelSheet key={o.ch} id={o.ch} />;
  if (o.note) return <NoteSheet />; if (o.move) return <MoveSheet />; if (o.add) return <AddSheet code={o.add} />; return null;
}
