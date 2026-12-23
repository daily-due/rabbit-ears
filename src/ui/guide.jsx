import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { Icon } from './icons.jsx';
import { Art, Chips, Empty, Logo, PlutoTag, cx, watch } from './bits.jsx';
import { airing, at, clock, day, fold, guide, left, midnight, minute, now, rev, said, span, stale, visible } from '../guide.js';
import { isReminder, isShow, myChannels, myShows, prefs, reminders, toggleReminder, toggleShow } from '../store.js';
import * as P from '../player.js';
import { slot } from '../host.js';
import { go, open, route } from '../route.js';

const small = matchMedia('(max-width:899px)');
export const picked = signal(null);
const HALF = 30 * 60000, HOUR = 36e5, last = c => c.list[c.list.length - 1]?.e || 0;
const GROUPS = ['News', 'Movies', 'Game shows', 'Crime', 'Comedy', 'Drama', 'Reality', 'Classics & westerns', 'Sports', 'Kids', 'Nature & history', 'Sci-fi & horror', 'Food & home', 'Lifestyle', 'Music', 'Anime & gaming', 'En español', 'Ambiance', 'Local'];

/** What the pointer or keyboard is on, described above the grid. */
function Detail({ rows }) {
  minute.value; const p = picked.value || P.showing.value || at(rows[0], now.peek()); if (!p) return <div class="g-about" />;
  const live = p.s <= now.peek() && p.e > now.peek();
  return <div class="g-about">
    <div class="g-art"><Art a={p.a} c={p.c} title={p.t} eager /></div>
    <div><p class="g-c"><Logo c={p.c} size="s" /><b>{p.c.n}</b><span>{p.c.c || ''}</span><PlutoTag c={p.c} /></p><h2>{p.t}</h2>{p.sub && <p class="ep">{p.sub}</p>}
      <p class="g-w">{live ? <b class="live">On now</b> : <b>{day(p.s)}</b>} {clock(p.s)} to {clock(p.e)}{live ? `, ${left(p)}` : `, ${span(p.e - p.s)}`}{p.r ? `, rated ${p.r}` : ''}</p><p class="text">{p.d}</p></div>
  </div>;
}

export function GuidePage() {
  const phone = small.matches, arg = route.value.arg || 'All', [find, setFind] = useState(''), box = useRef(), [v, setV] = useState({ x: 0, y: 0, w: 1200, h: 700 });
  const k = { normal: 1, large: 1.15, tv: 1.35 }[prefs.value.size] || 1, M = phone ? { ppm: 5.2 * k, row: 68 * k, col: 84 * k, head: 40 * k } : { ppm: 7.6 * k, row: 64 * k, col: 236 * k, head: 42 * k };
  minute.value; const t = now.peek(), start = Math.floor((t - 10 * 60000) / HALF) * HALF, end = Math.max(guide.end, start + 6 * HOUR), W = (end - start) / 60000 * M.ppm;
  const rows = useMemo(() => {
    let l = visible.value.filter(c => c.list.length);
    if (arg === 'Yours') { const f = new Set(myChannels.value); l = l.filter(c => f.has(c.id)); }
    else if (arg === 'Your shows') { const tt = now.peek(); l = l.filter(c => c.list.some(p => p.e > tt && p.s < tt + 12 * HOUR && isShow(p.k))); }
    else if (arg !== 'All') l = l.filter(c => c.cat === arg);
    const q = fold(find); return q ? l.filter(c => fold(c.n).includes(q) || String(c.c).startsWith(q)) : l;
  }, [visible.value, arg, find, myChannels.value, arg === 'Your shows' ? myShows.value : 0, rev.value]);
  const list = { label: arg === 'All' ? 'All channels' : arg === 'Yours' ? 'Your channels' : arg, ids: rows.map(c => c.id) };

  const look = () => { const e = box.current; if (e) setV({ x: e.scrollLeft, y: e.scrollTop, w: e.clientWidth, h: e.clientHeight }); };
  const queued = useRef(0), onScroll = () => { if (!queued.current) queued.current = requestAnimationFrame(() => { queued.current = 0; look(); }); };
  useEffect(() => { look(); const o = new ResizeObserver(look); o.observe(box.current); return () => { o.disconnect(); picked.value = null; }; }, []);
  useEffect(() => { box.current?.scrollTo({ top: 0 }); look(); }, [arg, find]);
  useEffect(() => { const i = rows.findIndex(c => c.id === P.chan.peek()); if (i > 3) { box.current.scrollTop = (i - 1.5) * M.row; look(); } }, []);

  const a = Math.max(0, Math.floor(v.y / M.row) - 4), b = Math.min(rows.length, Math.ceil((v.y + v.h) / M.row) + 4);
  const t0 = start + (v.x - 500) / M.ppm * 60000, t1 = start + (v.x + v.w + 500) / M.ppm * 60000, x = ms => (ms - start) / 60000 * M.ppm;
  const marks = []; for (let m = Math.max(start, Math.floor(t0 / HALF) * HALF); m < Math.min(end, t1); m += HALF) marks.push(m);
  const hover = useRef(0), pick = p => { clearTimeout(hover.current); hover.current = setTimeout(() => { picked.value = p; }, 70); };
  const jump = ms => box.current.scrollTo({ left: Math.max(0, x(ms) - 20), behavior: 'smooth' }), tonight = midnight(t) + 20 * HOUR;
  const groups = [['All', 'Everything'], ['Yours', 'Your channels'], ['Your shows', 'Your shows'], ...GROUPS.filter(g => visible.value.some(c => c.cat === g && c.list.length)).map(g => [g, g])];
  reminders.value; myShows.value;

  return <div class="guide" style={{ '--col': `${M.col}px`, '--row': `${M.row}px`, '--head': `${M.head}px` }}>
    <h1 class="sr">Guide</h1>
    {!phone && <div class="g-top"><Detail rows={rows} /><div class="g-pic"><div class="slot" ref={slot.guide} />{!P.chan.value && <p>Choose something below and it plays here.</p>}</div></div>}
    <div class="g-bar"><Chips items={groups} value={arg} onPick={g => go('guide', g === 'All' ? '' : g)} label="Filter the guide" />
      <div class="g-jump"><button type="button" class="chip" onClick={() => jump(t)}>Now</button>{tonight > t + HOUR && <button type="button" class="chip" onClick={() => jump(tonight)}>Tonight</button>}{guide.end > midnight(t, 1) + 9 * HOUR && <button type="button" class="chip" onClick={() => jump(midnight(t, 1) + 8 * HOUR)}>Tomorrow</button>}
        <label class="g-find"><Icon n="search" /><input type="search" placeholder="Find a channel" value={find} onInput={e => setFind(e.currentTarget.value)} aria-label="Find a channel in the guide" /></label></div></div>
    {stale.value && <p class="notice">The listings haven’t updated since {said(guide.at)}, so times may be missing. Every channel still plays.</p>}
    <div class="g-box" ref={box} onScroll={onScroll} role="group" aria-label="TV guide">
      {rows.length === 0 ? <Empty title={arg === 'Yours' ? 'No channels starred yet' : arg === 'Your shows' ? 'None of your shows are on in the next 12 hours' : 'No channels match'} icon={arg === 'All' ? 'search' : 'star'}><p>{arg === 'Yours' ? 'Star a channel anywhere on the site and it appears here.' : arg === 'Your shows' ? 'Star a few more shows and this fills up.' : 'Try a shorter name.'}</p>{arg === 'Your shows' && <button type="button" class="btn main" onClick={() => go('shows')}>Browse shows</button>}</Empty> :
        <div class="g-in" style={{ width: `${M.col + W}px`, height: `${M.head + rows.length * M.row}px` }}>
          <div class="g-head"><span class="g-corner">{day(Math.max(t, start + v.x / M.ppm * 60000))}</span>{marks.map(m => <time key={m} style={{ left: `${M.col + x(m)}px` }}>{clock(m)}</time>)}</div>
          <i class="g-now" style={{ left: `${M.col + x(t)}px` }} aria-hidden="true" />
          {rows.slice(a, b).map((c, j) => <div class={cx('g-row', c.id === P.chan.value && P.phase.value !== 'off' && 'tuned')} key={c.id} style={{ top: `${M.head + (a + j) * M.row}px` }} role="group" aria-label={c.n}>
            <button type="button" class="g-ch" onClick={() => watch(c, list)} aria-label={`Watch ${c.n}, channel ${c.c}`} title={c.n}><Logo c={c} size="s" /><span><b>{c.n}</b><small>{c.c}</small></span></button>
            {c.list.filter(p => p.e > Math.max(start, t0) && p.s < t1).map(p => {
              const l = Math.max(0, x(p.s)), w = x(p.e) - l, live = p.s <= t && p.e > t, star = isShow(p.k), bell = !live && isReminder(p), tight = w < (phone ? 215 : 150) * k;
              return <button type="button" key={p.s} class={cx('g-cell', tight && 'tight', live && 'live', p.e <= t && 'past', star && 'mine')} style={{ left: `${M.col + l}px`, width: `${w - 3}px`, '--gone': live ? `${x(t) - l}px` : undefined }} onClick={() => live ? watch(c, list) : open({ show: p.k, at: `${c.id}|${p.s}` })} onPointerEnter={() => !phone && pick(p)} onFocus={() => { picked.value = p; }}
                onKeyDown={e => { if (e.key === 's' || e.key === 'S') { e.stopPropagation(); toggleShow({ k: p.k, t: p.t, a: p.a }); } if (e.key === 'r' && !live) { e.stopPropagation(); toggleReminder(p); } }} aria-label={`${p.t}, ${c.n}, ${clock(p.s)} to ${clock(p.e)}${live ? ', on now' : ''}`}>
                <span class="g-t">{star && <Icon n="star" />}{bell && <Icon n="bell" />}<b>{w > 72 ? p.t : ''}</b></span>{!tight && <span class="g-s">{live ? left(p) : ''}{live && p.sub ? ', ' : ''}{p.sub}</span>}</button>;
            })}
            {last(c) < Math.min(end, t1) && <button type="button" class="g-cell none" style={{ left: `${M.col + Math.max(0, x(last(c)))}px`, width: `${W - Math.max(0, x(last(c))) - 3}px` }} onClick={() => watch(c, list)} tabIndex={last(c) > t ? -1 : undefined} aria-label={`${c.n}, nothing listed`}><span class="g-t"><b>Nothing listed{last(c) > t ? ' yet' : ''}</b></span></button>}
          </div>)}
        </div>}
    </div>
    {!phone && <p class="g-help">{airing.value.length === 1 ? '1 show' : `${airing.value.length.toLocaleString()} shows`} on now. Click one to watch it, or click a later one to set a reminder. On a keyboard, use the arrow keys and Enter, S to star a show, R for a reminder.</p>}
  </div>;
}
