// Everything the site remembers. It stays in this browser.
import { signal, effect } from '@preact/signals';

const NS = 'rabbit-ears:';
const all = new Map();
function saved(key, init) {
  const plain = !Array.isArray(init) && typeof init === 'object';
  const parse = s => plain ? { ...init, ...JSON.parse(s) } : JSON.parse(s);
  let v = init; try { const s = localStorage.getItem(NS + key); if (s !== null) v = parse(s); } catch { /* start fresh */ }
  const s = signal(v); let first = true;
  effect(() => { const x = s.value; if (first) { first = false; return; } try { localStorage.setItem(NS + key, JSON.stringify(x)); } catch { /* private window */ } });
  all.set(NS + key, x => { try { s.value = x === null ? init : parse(x); } catch { /* ignore */ } });
  return s;
}
// Keep other open tabs in step.
addEventListener('storage', e => all.get(e.key)?.(e.newValue));

const mouse = matchMedia('(hover:hover) and (pointer:fine)').matches;
export const prefs = saved('prefs', { size: 'normal', volume: 1, mute: false, even: false, captions: false, preview: mouse, glow: true, pluto: mouse, saver: false, tell: true, swap: false, pilot: false, small: false, welcomed: false });
export const setPref = (k, v) => { prefs.value = { ...prefs.value, [k]: v }; };

export const myShows = saved('shows', {});            // key -> {t, a}
export const myChannels = saved('channels', []);      // ids, newest last
export const hidden = saved('hidden', []);
export const reminders = saved('reminders', []);      // {id, ch, n, s, e, t, k}
export const recent = saved('recent', []);            // {id, at}
export const taste = saved('taste', {});              // category -> minutes watched
export const extras = saved('extras', {});            // channels from other countries that were kept
export const last = saved('last', { id: '' });
export const notes = saved('notes', []);              // {at, text, where}
export const faults = saved('faults', []);            // {at, id, n, why}

export const isShow = k => k in myShows.value;
export const isChannel = id => myChannels.value.includes(id);

export function keep(c) {
  if (c.far && !extras.peek()[c.id]) extras.value = { ...extras.peek(), [c.id]: { id: c.id, n: c.n, cat: c.cat, l: c.l, u: c.u, k: 'w', cc: c.cc, c: 0 } };
}
export function toggleShow(s) {
  const m = { ...myShows.peek() }, on = !(s.k in m);
  if (on) m[s.k] = { t: s.t, a: s.a || null }; else delete m[s.k];
  myShows.value = m; return on;
}
export function toggleChannel(c) {
  const l = myChannels.peek(), on = !l.includes(c.id);
  if (on) keep(c);
  myChannels.value = on ? [...l, c.id] : l.filter(x => x !== c.id); return on;
}
export function toggleHidden(c) {
  const l = hidden.peek(), on = !l.includes(c.id);
  hidden.value = on ? [...l, c.id] : l.filter(x => x !== c.id); return on;
}
export const remindId = p => p.c.id + '|' + p.s;
export const isReminder = p => reminders.value.some(r => r.id === remindId(p));
export function toggleReminder(p) {
  const id = remindId(p), l = reminders.peek(), on = !l.some(r => r.id === id);
  reminders.value = on ? [...l, { id, ch: p.c.id, n: p.c.n, s: p.s, e: p.e, t: p.t, k: p.k }].sort((a, b) => a.s - b.s) : l.filter(r => r.id !== id);
  return on;
}

// Moving your picks to another device: a short code that fits in a link.
export function packPicks() {
  const o = { s: Object.values(myShows.peek()).map(x => x.t), c: myChannels.peek().filter(id => !extras.peek()[id]) };
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function readPicks(code) {
  const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
  return { s: (Array.isArray(o.s) ? o.s : []).filter(x => typeof x === 'string').slice(0, 400), c: (Array.isArray(o.c) ? o.c : []).filter(x => typeof x === 'string').slice(0, 400) };
}
