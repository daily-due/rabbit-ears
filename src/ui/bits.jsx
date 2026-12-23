// Small pieces used on every screen.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './icons.jsx';
import { best, left, part, when, minute, shows, at, now } from '../guide.js';
import { isShow, isChannel, isReminder, toggleShow, toggleChannel, toggleReminder, reminders, myShows, prefs } from '../store.js';
import { stateName } from '../places.js';
import { toast } from '../toast.js';
import { open, go, route } from '../route.js';
import { tune, chan, phase } from '../player.js';
import { peek, unpeek } from '../preview.js';

export const cx = (...a) => a.filter(Boolean).join(' ');

/** Watching always brings the big picture back, except on the guide, which has its own. */
export function watch(c, list) {
  if (tune(c.id, { list }) === false) return;
  const r = route.peek(); if (r.page === 'guide' && !matchMedia('(max-width:899px)').matches) return;
  if (r.page !== 'home' || Object.keys(r.over).length) go('home'); else scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}

export const Logo = ({ c, size = '' }) => {
  const l = c.l, [bad, setBad] = useState(false);
  return <span class={cx('logo', size, l && !bad && l.f && 'fills')} style={l && !bad ? { background: l.c } : null}>
    {l && !bad ? <img src={l.src} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} /> : <b>{c.n.replace(/^The /, '').split(/\s+/).slice(0, 2).map(w => w[0]).join('')}</b>}
  </span>;
};

/** Show artwork, or a tidy stand-in made from the channel's logo. */
export const Art = ({ a, c, title, eager }) => {
  const [bad, setBad] = useState(false);
  if (a && !bad) return <img class="art" src={a.src} width="640" height="360" alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" style={{ background: a.c }} onError={() => setBad(true)} />;
  return <span class="art stand" style={{ '--tint': c?.l?.c || '#17343f' }}>{c ? <Logo c={c} /> : null}<b>{title}</b></span>;
};

const say = (on, yes, no, undo) => toast(on ? yes : no, on ? {} : { label: 'Undo', action: undo });
export function StarShow({ s, big }) {
  const on = isShow(s.k);
  const press = e => { e.stopPropagation(); const now = toggleShow(s); say(now, `${s.t} is in your shows`, `${s.t} removed from your shows`, () => toggleShow(s)); };
  return <button type="button" class={cx(big ? 'btn' : 'star', big && on && 'on')} aria-pressed={on} aria-label={big ? undefined : `${on ? 'Remove' : 'Add'} ${s.t} ${on ? 'from' : 'to'} your shows`} title={big ? undefined : on ? 'In your shows' : 'Add to your shows'} onClick={press}><Icon n="star" />{big && <span>{on ? 'In your shows' : 'Add to your shows'}</span>}</button>;
}
export function StarChannel({ c, big }) {
  const on = isChannel(c.id);
  const press = e => { e.stopPropagation(); const now = toggleChannel(c); say(now, `${c.n} is in your channels`, `${c.n} removed from your channels`, () => toggleChannel(c)); };
  return <button type="button" class={cx(big ? 'btn' : 'star', big && on && 'on')} aria-pressed={on} aria-label={big ? undefined : `${on ? 'Remove' : 'Add'} ${c.n} ${on ? 'from' : 'to'} your channels`} title={big ? undefined : on ? 'In your channels' : 'Add to your channels'} onClick={press}><Icon n="star" />{big && <span>{on ? 'In your channels' : 'Add channel'}</span>}</button>;
}
export function Remind({ p, big }) {
  reminders.value; const on = isReminder(p);
  const press = async e => {
    e.stopPropagation(); const set = toggleReminder(p);
    toast(set ? `We’ll tell you when ${p.t} starts. Keep Rabbit Ears open.` : 'Reminder removed');
    if (set && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  };
  return <button type="button" class={cx(big ? 'btn' : 'star bell', on && 'on')} aria-pressed={on} aria-label={big ? undefined : `${on ? 'Cancel the reminder' : 'Remind me'}: ${p.t}`} title={big ? undefined : on ? 'Reminder set' : 'Remind me'} onClick={press}><Icon n="bell" />{big && <span>{on ? 'Reminder set' : 'Remind me'}</span>}</button>;
}

export const Meter = ({ p }) => <span class="meter" role="presentation"><i style={{ width: `${part(p) * 100}%` }} /></span>;
export const PlutoTag = ({ c }) => c.k === 'p' && !c.u.length ? <span class="tag" title="Opens in Pluto’s own small window"><Icon n="window" />Pluto</span> : null;

/** A programme as a picture card. */
export function Card({ p, list, eager }) {
  const c = p.c, live = p.s <= now.peek(), box = useRef(); minute.value;
  const on = chan.value === c.id && phase.value !== 'off' && live;
  const press = () => live ? watch(c, list) : open({ show: p.k, at: `${c.id}|${p.s}` });
  return <article class={cx('card', on && 'playing')} ref={box} onPointerEnter={e => e.pointerType === 'mouse' && live && prefs.peek().preview && peek(c, box.current)} onPointerLeave={unpeek}>
    <button type="button" class="face" onClick={press} title={p.t} aria-label={`${live ? 'Watch' : 'See'} ${p.t} on ${c.n}, ${live ? left(p) : when(p.s)}`}>
      <span class="shot"><Art a={p.a} c={c} title={p.t} eager={eager} /><PlutoTag c={c} />{live && <Meter p={p} />}{on && <span class="tag here">Watching</span>}</span>
    </button>
    <div class="cap"><Logo c={c} size="s" /><div class="cap-t"><b>{p.t}</b><span>{c.n}</span><span class={live ? '' : 'soon'}>{live ? left(p) : when(p.s)}</span></div><StarShow s={shows.get(p.k) || p} /></div>
  </article>;
}

/** A show as a picture card with a big obvious star. */
export function ShowCard({ s, eager }) {
  minute.value; myShows.value;
  const t = now.peek(), p = best(s.k, t), live = p && p.s <= t;
  return <article class="card pick">
    <button type="button" class="face" onClick={() => open({ show: s.k })} title={s.t} aria-label={`About ${s.t}`}><span class="shot"><Art a={s.a} c={p?.c} title={s.t} eager={eager} />{p && <PlutoTag c={p.c} />}{live && <Meter p={p} />}</span></button>
    <div class="cap"><div class="cap-t"><b>{s.t}</b><span class={live ? 'live' : ''}>{!p ? 'Nothing scheduled right now' : live ? `On now, ${p.c.n}` : `${when(p.s)}, ${p.c.n}`}</span></div><StarShow s={s} /></div>
  </article>;
}

/** A channel with what's on it. */
export function ChannelTile({ c, list }) {
  minute.value; const p = at(c, now.peek()), on = chan.value === c.id && phase.value !== 'off';
  return <article class={cx('tile', on && 'playing')}>
    <button type="button" class="face" onClick={() => watch(c, list)} aria-label={`Watch ${c.n}${p ? `, showing ${p.t}` : ''}`}>
      <Logo c={c} size="m" /><span class="tile-t"><b><span>{c.n}</span>{c.c ? <small>{c.c}</small> : null}</b><span>{p ? p.t : c.st ? `${c.cat}, ${stateName(c.st)}` : c.cat}</span>{p ? <Meter p={p} /> : null}</span>
    </button><PlutoTag c={c} /><StarChannel c={c} />
  </article>;
}

/** A titled strip of cards that scrolls sideways. It starts with the cards in view and builds the rest when touched. */
export function Row({ title, note, more, children, className }) {
  const rail = useRef(), [edge, setEdge] = useState([true, false]), [all, setAll] = useState(false), some = Math.ceil(innerWidth / 200) + 3, build = all ? undefined : () => setAll(true);
  const look = () => { const r = rail.current; if (r?.scrollLeft > 0) setAll(true); if (r) setEdge([r.scrollLeft < 8, r.scrollLeft + r.clientWidth > r.scrollWidth - 8]); };
  useEffect(() => { look(); const o = new ResizeObserver(look); o.observe(rail.current); return () => o.disconnect(); }, [children?.length]);
  const page = d => rail.current.scrollBy({ left: d * rail.current.clientWidth * .86, behavior: 'smooth' });
  return <section class={cx('row', className)}>
    <header><h2>{title}</h2>{note && <p>{note}</p>}{more && <a class="more" href={more}>See all<Icon n="right" /></a>}</header>
    <div class="rail-wrap" onPointerEnter={build} onPointerDown={build} onFocusIn={build}>
      <button type="button" class="page prev" tabIndex={-1} aria-hidden="true" hidden={edge[0]} onClick={() => page(-1)}><Icon n="left" /></button>
      <div class="rail" ref={rail} onScroll={look}>{all || !children.slice ? children : children.slice(0, some)}</div>
      <button type="button" class="page next" tabIndex={-1} aria-hidden="true" hidden={edge[1]} onClick={() => page(1)}><Icon n="right" /></button>
    </div>
  </section>;
}

/** Builds its contents only when nearly on screen. */
export function Later({ h, children }) {
  const el = useRef(), [near, setNear] = useState(false);
  useEffect(() => { if (near) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); }, { rootMargin: '900px 0px' }); o.observe(el.current); return () => o.disconnect(); }, [near]);
  return near ? children() : <div ref={el} style={{ height: `${h}px` }} />;
}
/** Shows a long list a page at a time. */
export function Grid({ items, draw, className, page = 48, empty }) {
  const [n, setN] = useState(page), end = useRef(), key = items.length + '|' + (items[0]?.k || items[0]?.id || '');
  useEffect(() => setN(page), [key]);
  useEffect(() => { if (n >= items.length) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) setN(x => x + page); }, { rootMargin: '1200px 0px' }); o.observe(end.current); return () => o.disconnect(); }, [n, items.length]);
  if (!items.length) return empty || null;
  return <><div class={cx('grid', className)}>{items.slice(0, n).map(draw)}</div><div ref={end} /></>;
}

export function Chips({ items, value, onPick, label }) {
  const box = useRef(), [edge, setEdge] = useState('');
  const look = () => { const e = box.current; if (e) setEdge((e.scrollLeft > 8 ? 'l' : '') + (e.scrollLeft + e.clientWidth < e.scrollWidth - 8 ? 'r' : '')); }, page = d => box.current.scrollBy({ left: d * box.current.clientWidth * .7, behavior: 'smooth' });
  useEffect(() => { look(); const o = new ResizeObserver(look); o.observe(box.current); return () => o.disconnect(); }, [items.length]);
  useEffect(() => { box.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [value]);
  return <div class="chips-w"><div class="chips" role="group" aria-label={label} ref={box} onScroll={look}>{items.map(([v, t]) => <button type="button" key={v} class="chip" aria-pressed={v === value} onClick={() => onPick(v)}>{t}</button>)}</div>
    <button type="button" class="nudge prev" tabIndex={-1} aria-hidden="true" hidden={!edge.includes('l')} onClick={() => page(-1)}><Icon n="left" /></button>
    <button type="button" class="nudge next" tabIndex={-1} aria-hidden="true" hidden={!edge.includes('r')} onClick={() => page(1)}><Icon n="right" /></button></div>;
}
export const Empty = ({ title, children, icon = 'star' }) => <div class="empty"><span class="empty-i"><Icon n={icon} /></span><h3>{title}</h3>{children}</div>;
export const Head = ({ title, children }) => <header class="head"><h1>{title}</h1>{children}</header>;
export const Switch = ({ on, set, title, children }) => <label class="switch"><span><b>{title}</b>{children && <span>{children}</span>}</span><input type="checkbox" role="switch" checked={on} onChange={e => set(e.currentTarget.checked)} /><i aria-hidden="true" /></label>;
