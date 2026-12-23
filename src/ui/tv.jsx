// Everything drawn over the picture: controls, channel banner, tuning card and messages.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { signal, computed } from '@preact/signals';
import { Icon } from './icons.jsx';
import { Logo, Art, cx } from './bits.jsx';
import { now, at, left, clock, visible, channels, after, minute } from '../guide.js';
import * as P from '../player.js';
import { prefs, setPref } from '../store.js';
import { frontPluto, closePluto, plutoUp } from '../pluto.js';
import { full, fullScreen, place, host } from '../host.js';
import { go, open } from '../route.js';

export const digits = signal('');
export const listOpen = signal(false);
export const menu = signal(false);
const awake = signal(true);
let nap = 0;
/** Shows the controls, then lets them fade. */
export function stir(ms = 2800) { awake.value = true; clearTimeout(nap); nap = setTimeout(() => { if (!menu.peek() && !host.querySelector('.tv-ui :focus-visible')) awake.value = false; }, ms); }

// The row of buttons drops the least used ones as the picture narrows. They move to the More menu.
const wide = signal(0);
new ResizeObserver(() => { wide.value = host.clientWidth; }).observe(host);
const short = computed(() => { prefs.value.size; const room = wide.value / parseFloat(getComputedStyle(document.documentElement).fontSize) - (full.value ? 10 : 0); return !wide.value || room >= 43 ? 0 : room >= 37 ? 1 : room >= 31 ? 2 : 3; });

const B = ({ i, t, on, children, ...r }) => <button type="button" class={cx('ctl', on && 'on')} aria-label={t} data-tip={t} {...r}><Icon n={i} />{children}</button>;

const TIMES = [[0, 'Off'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [90, '90 min']];
function SleepPicker() {
  const p = P.showing.value, set = P.sleepAt.value, pick = ms => { P.sleepIn(ms); menu.value = false; };
  return <div class="pickline" role="group" aria-label="Sleep timer">
    {TIMES.map(([m, t]) => <button type="button" class="chip" key={m} aria-pressed={m === 0 && !set} onClick={() => pick(m * 60000)}>{t}</button>)}
    {p && p.e - now.value > 60000 && <button type="button" class="chip" aria-pressed={!!set && Math.abs(set - p.e) < 2000} onClick={() => pick(p.e - Date.now())}>When this ends, {clock(p.e)}</button>}
  </div>;
}
function Menu() {
  const el = useRef(); useEffect(() => { const out = e => { if (!el.current?.contains(e.target) && !e.target.closest?.('[data-menu]')) menu.value = false; }; addEventListener('pointerdown', out); el.current?.querySelector('button')?.focus({ preventScroll: true }); return () => removeEventListener('pointerdown', out); }, []);
  const c = P.channel.value, act = f => () => { menu.value = false; f(); }, v = prefs.value;
  return <div class="menu" ref={el} role="dialog" aria-label="Picture and sound">
    {short.value > 1 && <><button type="button" class="line" onClick={act(() => P.back(10))}><Icon n="back10" /><span>Back 10 seconds</span></button><button type="button" class="line" onClick={act(P.flipBack)}><Icon n="flip" /><span>Last channel</span></button></>}
    <h3><Icon n="moon" />Sleep timer{P.sleepLabel.value && <em>{P.sleepLabel.value} to go</em>}</h3><SleepPicker />
    <button type="button" class="line" role="switch" aria-checked={v.even} onClick={() => setPref('even', !v.even)}><Icon n="sound" /><span>Calm loud adverts</span><em>{v.even ? 'On' : 'Off'}</em></button>
    <button type="button" class="line" role="switch" aria-checked={v.saver} onClick={() => setPref('saver', !v.saver)}><Icon n="settings" /><span>Use less data</span><em>{v.saver ? 'On, up to 480p' : P.height.value ? `Off, ${P.height.value}p now` : 'Off'}</em></button>
    {P.canPip && <button type="button" class="line" onClick={act(P.pip)}><Icon n="pip" /><span>Keep on top of other apps</span></button>}
    <button type="button" class="line" onClick={act(() => { fullScreen(false); go('split'); })}><Icon n="split" /><span>Watch two or more at once</span></button>
    {c && <button type="button" class="line" onClick={act(() => { fullScreen(false); open({ ch: c.id }); })}><Icon n="list" /><span>{c.n}: full schedule</span></button>}
    <button type="button" class="line" onClick={act(() => { fullScreen(false); open({ note: 1 }); })}><Icon n="note" /><span>Leave a note about a problem</span></button>
  </div>;
}

function Sound() {
  const v = prefs.value, off = v.mute || P.quiet.value, level = off ? 0 : v.volume;
  return <span class="vol"><B i={off || !level ? 'mute' : level < .5 ? 'low' : 'sound'} t={off ? 'Sound on (M)' : 'Mute (M)'} onClick={P.mute} />
    {!short.value && <input type="range" min="0" max="1" step=".05" value={level} aria-label="Volume" style={{ '--v': level }} onInput={e => P.loud(+e.currentTarget.value)} />}</span>;
}

function Controls() {
  const ph = P.phase.value, go10 = P.lag.value > 14, big = place.value !== 'dock' || full.value, few = short.value > 1, snug = short.value > 2;
  if (!big) return <div class="ctls mini"><B i={ph === 'paused' ? 'play' : 'pause'} t={ph === 'paused' ? 'Play' : 'Pause'} onClick={P.toggle} /><B i={prefs.value.mute || P.quiet.value ? 'mute' : 'sound'} t="Sound" onClick={P.mute} /></div>;
  return <div class={cx('ctls', snug && 'snug')} onClick={e => e.stopPropagation()}>
    <B i={ph === 'paused' ? 'play' : 'pause'} t={ph === 'paused' ? 'Play (space)' : 'Pause (space)'} onClick={P.toggle} />
    {!few && <B i="back10" t="Back 10 seconds" onClick={() => P.back(10)} />}
    <Sound />
    {(!snug || go10) && <button type="button" class={cx('livebtn', go10 && 'behind')} onClick={P.live} disabled={!go10} aria-label={go10 ? 'Go back to live' : 'Live'}><i />{go10 && !snug ? 'Go to live' : 'Live'}</button>}
    <span class="gap" />
    <span class="updown" role="group" aria-label="Channel"><B i="down" t="Channel down (Page Down)" onClick={() => P.step(-1)} />{!snug && <em>CH</em>}<B i="up" t="Channel up (Page Up)" onClick={() => P.step(1)} /></span>
    {!few && <B i="flip" t="Last channel (B)" onClick={P.flipBack} />}
    {full.value && <B i="list" t="Channels (G)" on={listOpen.value} onClick={() => { listOpen.value = !listOpen.value; }} />}
    {P.hasCaptions.value && <B i="cc" t="Captions (C)" on={prefs.value.captions} onClick={P.toggleCaptions} />}
    <B i={P.sleepAt.value ? 'moon' : 'more'} t="More" data-menu on={menu.value} onClick={() => { menu.value = !menu.value; }} />
    <B i={full.value ? 'unfull' : 'full'} t={full.value ? 'Leave full screen (F)' : 'Full screen (F)'} onClick={() => fullScreen()} />
  </div>;
}

/** Channel, show and time left, as a strip along the top or a card while tuning. */
const Banner = ({ c, p }) => <div class="banner"><Logo c={c} size="m" /><div><b>{p?.t || c.n}</b><span>{c.c ? <em>{c.c}</em> : null}{c.n}{p ? `, ${left(p)}` : ''}</span></div></div>;

const BARS = ['#ece9dc', '#f2c92e', '#36bfc9', '#41b05a', '#c94fa8', '#dd4a3f', '#3a62c9'];
export const ColorBars = () => <div class="bars" aria-hidden="true">{BARS.map(b => <i key={b} style={{ background: b }} />)}</div>;

function Message({ c, p, ph }) {
  const small = place.value === 'dock' && !full.value;
  if (ph === 'failed') return <div class="msg failed"><ColorBars /><div class="msg-in">
    <h2>{c.n} isn’t coming through</h2>{!small && <p>{P.why.value}. Free channels drop out now and then.</p>}
    <div class="acts"><button type="button" class="btn main" onClick={P.retry}>Try again</button>{!small && <button type="button" class="btn" onClick={() => P.step(1)}>Next channel</button>}</div>
    {!small && P.instead.value.length > 0 && <div class="instead"><h3>Watch one of these instead</h3>{P.instead.value.map(x => <button type="button" key={x.c.id} onClick={() => P.tune(x.c.id)}><Logo c={x.c} size="s" /><span><b>{x.t}</b><span>{p && x.k === p.k ? 'Same show on ' : ''}{x.c.n}, {left(x)}</span></span></button>)}</div>}
  </div></div>;
  if (ph === 'window') return <div class="msg window"><Art a={p?.a} c={c} title={c.n} eager /><div class="msg-in"><h2>{p?.t || c.n}</h2>
    {plutoUp.value ? <><p>{small ? 'Playing in the Pluto window' : 'Playing in the Pluto window. Pick any other channel here and the window follows along.'}</p><div class="acts"><button type="button" class="btn main" onClick={frontPluto}>Show the window</button>{!small && <button type="button" class="btn" onClick={() => { closePluto(); P.off(); }}>Stop</button>}</div></>
      : <><p>{small ? 'The Pluto window is closed' : 'The Pluto window was closed. Pluto only lets its channels play in its own window.'}</p><div class="acts"><button type="button" class="btn main" onClick={() => P.tune(c.id)}>Open it again</button></div></>}</div></div>;
  if (ph === 'asleep') return <div class="msg asleep"><div class="msg-in"><Icon n="moon" /><h2>Good night</h2><p>The sleep timer switched this off.</p><div class="acts"><button type="button" class="btn main" onClick={P.wake}>Keep watching</button></div></div></div>;
  return null;
}

/** Full-screen channel list, so you can browse without leaving the picture. */
function SideList() {
  minute.value; const box = useRef(), c = P.channel.value, t = now.peek();
  const all = P.dial.value, i = Math.max(0, all.findIndex(x => x.id === c?.id)), [[from, to], reach] = useState([Math.max(0, i - 30), i + 50]), tall = useRef(0), some = all.slice(from, to);
  const look = () => { const b = box.current; if (from > 0 && b.scrollTop < 700) { tall.current = b.scrollHeight; reach([Math.max(0, from - 60), to]); } else if (to < all.length && b.scrollTop + b.clientHeight > b.scrollHeight - 900) reach([from, to + 60]); };
  useLayoutEffect(() => { if (tall.current) { box.current.scrollTop += box.current.scrollHeight - tall.current; tall.current = 0; } }, [from]);
  useEffect(() => { const b = box.current.querySelector('[aria-current]') || box.current.querySelector('button'); b?.scrollIntoView({ block: 'center' }); b?.focus({ preventScroll: true }); }, []);
  return <div class="sidelist" ref={box} onScroll={look} role="group" aria-label="Channels"><h3>{P.lineup.value?.label || 'All channels'}</h3>{some.map(x => { const p = at(x, t), n = after(x, t)[0]; return <button type="button" key={x.id} aria-current={x.id === c?.id ? 'true' : undefined} onClick={() => { P.tune(x.id); if (wide.peek() < 700) listOpen.value = false; }}><Logo c={x} size="s" /><span><b>{p?.t || x.n}</b><span>{x.c ? `${x.c} ` : ''}{p ? x.n : x.cat}</span>{n && <span>{clock(n.s)} {n.t}</span>}</span></button>; })}</div>;
}

export function TvUi() {
  const c = P.channel.value, p = P.showing.value, ph = P.phase.value, [fresh, setFresh] = useState(false), where = place.value, dock = where === 'dock' && !full.value;
  useEffect(() => { if (!c) return; setFresh(true); stir(5000); const t = setTimeout(() => setFresh(false), 5000); return () => clearTimeout(t); }, [c?.id]);
  useEffect(() => { if (!full.value) listOpen.value = false; }, [full.value]);
  useEffect(() => { menu.value = false; }, [where, full.value]);
  const up = awake.value || ph === 'paused' || menu.value;
  const tap = e => {
    if (e.target.closest('button,input,.menu,.sidelist')) return;
    if (listOpen.peek()) { listOpen.value = false; return; }
    if (dock) { go('home'); return; }
    if (e.pointerType === 'mouse' || e.detail === 0) { if (['live', 'paused', 'stuck'].includes(ph)) P.toggle(); } else if (awake.peek()) awake.value = false; else stir(4000);
  };
  if (!c) return null;
  return <div class={cx('over', up && 'up', dock && 'docked', full.value && 'is-full', (menu.value || listOpen.value) && 'busy', listOpen.value && full.value && 'listing', `ph-${ph}`)} onPointerMove={e => e.pointerType === 'mouse' && stir()} onPointerLeave={() => { clearTimeout(nap); nap = setTimeout(() => { if (!menu.peek()) awake.value = false; }, 500); }} onFocusIn={() => stir(6000)} onClick={tap} onDblClick={e => !dock && !e.target.closest('button,input,.menu') && fullScreen()}>
    {ph === 'tuning' && <div class="tuning" key={c.id}><Art a={p?.a} c={c} title={c.n} eager /><div class="ident"><Logo c={c} size="l" /><b>{p?.t || c.n}</b>{!dock && <span>{c.c ? `${c.c} ` : ''}{c.n}</span>}<i class="seek" /></div></div>}
    {ph === 'stuck' && <i class="seek top" aria-label="Catching up" />}
    <Message c={c} p={p} ph={ph} />
    {(full.value || where === 'guide') && ['live', 'paused', 'stuck'].includes(ph) && <div class={cx('topstrip', (up || fresh) && 'show')}><Banner c={c} p={p} />{full.value && <span class="wall">{clock(now.value)}</span>}</div>}
    {P.quiet.value && ph === 'live' && <button type="button" class="soundon" onClick={P.mute}><Icon n="mute" />{dock ? '' : 'Turn on sound'}</button>}
    {ph === 'paused' && !dock && <button type="button" class="bigplay" aria-label="Play" onClick={P.toggle}><Icon n="play" /></button>}
    {['live', 'paused', 'stuck', 'tuning'].includes(ph) && <Controls />}
    {menu.value && <Menu />}
    {listOpen.value && full.value && <SideList key={P.lineup.value?.label} />}
    {digits.value && <div class="digits">{digits.value}<small>{[...channels.values()].find(x => String(x.c) === digits.value)?.n || 'Channel'}</small></div>}
  </div>;
}
