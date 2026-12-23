// The channel line-up and schedule, loaded once and kept up to date.
import { signal, computed, batch } from '@preact/signals';
import { extras, prefs, hidden } from './store.js';

export const state = signal('loading');        // loading, ready, error
export const rev = signal(0);                  // changes whenever the guide does
export const now = signal(Date.now());
export const minute = computed(() => Math.floor(now.value / 60000));
export const soft = computed(() => Math.floor(now.value / 20000) * 20000);   // slow clock for things that only show minutes
export const channels = new Map();             // id -> channel
export const shows = new Map();                // key -> show
export const fame = new Map();                 // key -> how well known a show is
export const guide = { cats: [], at: 0, end: 0, base: 0, full: false };

const picture = s => s ? { src: `i/${s.slice(0, 10)}.webp`, c: s.slice(10, 17), f: s.endsWith('!') } : null;
export const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['’.…!]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^the /, '');
const get = async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw Error(`${f} ${r.status}`); return r.json(); };

let tables;
const lands = new Map();                       // country -> its channels, once asked for
function read(part) {
  const { T, S, A, R } = tables, base = guide.base;
  for (const [id, flat] of Object.entries(part)) {
    const c = channels.get(id); if (!c) continue;
    for (let i = 0; i < flat.length; i += 6) {
      const s = (base + flat[i]) * 1000, e = s + flat[i + 1] * 1000, t = T[flat[i + 2] - 1] || c.n;
      const p = { c, s, e, t, k: tables.key(t), sub: S[flat[i + 3] - 1] || '', a: A[flat[i + 4] - 1] || null, r: R[flat[i + 5] - 1] || '', d: 0 };
      c.list.push(p);
      let show = shows.get(p.k); if (!show) shows.set(p.k, show = { k: p.k, t, a: null, g: c.cat, air: [] });
      show.a ||= p.a; show.air.push(p);
      if (e > guide.end) guide.end = e;
    }
  }
}

function begin(d) {
  const keys = new Map(), far = [...channels.values()].filter(c => c.far);
  tables = { T: d.T, S: d.S, A: d.A.map(picture), R: d.R, key: t => { let k = keys.get(t); if (!k) keys.set(t, k = fold(t) || t); return k; } };
  channels.clear(); shows.clear(); lands.clear(); fame.clear();
  Object.assign(guide, { cats: d.cats, at: d.at * 1000, base: d.base, end: 0, full: false });
  (d.fame || []).forEach((t, i, l) => fame.set(fold(t), l.length - i));
  for (const c of d.ch) channels.set(c.id, { ...c, cat: d.cats[c.g], l: picture(c.l), u: c.u || [], list: [], d: '' });
  for (const c of [...far, ...Object.values(extras.peek())]) if (!channels.has(c.id)) channels.set(c.id, { list: [], d: '', ...c, far: true });
  read(d.g);
}
function extend(d) {
  tables.T.push(...d.T); tables.S.push(...d.S); tables.A.push(...d.A.map(picture)); tables.R.push(...d.R);
  read(d.g);
  for (const [id, l] of Object.entries(d.d)) channels.get(id)?.list.forEach((p, i) => { p.d = l[i] ? d.D[l[i] - 1] : ''; });
  for (const [id, t] of Object.entries(d.about)) { const c = channels.get(id); if (c) c.d = t; }
  guide.full = true;
}
const order = () => { for (const s of shows.values()) s.air.sort((a, b) => a.s - b.s); };

/** Shows the next few hours as soon as they arrive, then fills in the rest. Later refreshes swap everything at once. */
export async function load() {
  try {
    let d = await get('data/now.json');
    if (state.peek() !== 'ready') { begin(d); order(); batch(() => { rev.value++; state.value = 'ready'; }); }
    else if (d.at * 1000 === guide.at && guide.full) return;
    let more = await get('data/later.json');
    if (more.at !== d.at) [d, more] = await Promise.all([get('data/now.json'), get('data/later.json')]);   // caught mid-update
    if (d.at * 1000 !== guide.at) begin(d);
    if (more.at === d.at && !guide.full) extend(more);
    order(); rev.value++;
  } catch (e) { console.warn(e); if (state.value !== 'ready') state.value = 'error'; }
}

export function startClock() {
  const tick = () => { now.value = Date.now(); };
  setInterval(tick, 5000);
  let last = Date.now();
  const fresh = () => { tick(); if (Date.now() - last > 50 * 60000) { last = Date.now(); load(); } };
  setInterval(fresh, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fresh(); });
}

/** What a channel is showing at a moment, or null. */
export function at(c, t) {
  const l = c?.list; if (!l?.length) return null;
  let lo = 0, hi = l.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (l[m].e <= t) lo = m + 1; else if (l[m].s > t) hi = m - 1; else return l[m]; }
  return null;
}
export const after = (c, t, n = 1) => { const l = c?.list || [], i = l.findIndex(p => p.s > t); return i < 0 ? [] : l.slice(i, i + n); };

/** Channels the person can see, in dial order. */
export const visible = computed(() => {
  rev.value; const off = new Set(hidden.value), pluto = prefs.value.pluto;
  return [...channels.values()].filter(c => !c.far && !off.has(c.id) && (pluto || c.k !== 'p')).sort((a, b) => a.c - b.c);
});

/** True when the listings have not been refreshed for a day. */
export const stale = computed(() => { rev.value; return guide.at > 0 && soft.value - guide.at > 24 * 36e5; });

/** Everything on right now, best known first. */
export const airing = computed(() => {
  minute.value; const t = now.peek();
  return visible.value.map(c => at(c, t)).filter(Boolean).sort((a, b) => weight(b) - weight(a) || a.c.c - b.c.c);
});
const weight = p => (p.c.p || 0) + (p.a ? 60 : 0) - (p.c.k === 'p' ? 45 : 0) - (p.c.lo ? 30 : 0) - (p.c.k === 'c' ? 20 : 0);

/** Where else a show can be watched, soonest first. Channels that play in the page come first. */
export function airings(k, from = now.peek()) {
  const off = new Set(hidden.peek()), pluto = prefs.peek().pluto;
  return (shows.get(k)?.air || []).filter(p => p.e > from && !off.has(p.c.id) && (pluto || p.c.k !== 'p'));
}

/** How well a folded name fits a folded query. Letters buried inside a word count for little, so "ncis" is not San Francisco. */
export const score = (name, q) => name === q ? 100 : name.startsWith(q) ? 80 : name.includes(' ' + q) ? 60 : q.split(' ').every(w => (' ' + name).includes(' ' + w)) ? 45 : name.includes(q) ? 12 : 0;

/** The one showing to offer for a show, the same on every screen: on now, then in this page, then the better-known channel. */
export function best(k, t = now.peek()) {
  const rank = p => (p.c.u.length ? 4000 : 0) - (p.c.lo ? 2000 : 0) + (p.c.p || 0) * 10, l = airings(k, t), live = l.filter(p => p.s <= t);
  return (live.length ? live : l).sort((a, b) => (live.length ? 0 : a.s - b.s) || rank(b) - rank(a) || a.c.c - b.c.c)[0] || null;
}

// Channels from other countries load when asked for.
export const world = signal(null);
export async function loadWorld() { if (!world.value) { const d = await get('data/world.json'); world.value = d; } return world.value; }
export function land(cc) {
  if (!lands.has(cc)) lands.set(cc, get(`data/w/${cc}.json`).then(d => d.ch.map(c => {
    const old = channels.get(c.id); if (old && !old.far) return old;
    const full = { id: c.id, n: c.n, cat: c.g, l: picture(c.l), u: c.u, k: 'w', cc, c: 0, far: true, d: '', list: [] };
    full.list = (c.p || []).map(([s, t], i, a) => ({ c: full, s: s * 1000, e: (a[i + 1]?.[0] || s + 3600) * 1000, t, k: fold(t), sub: '', a: null, r: '', d: '' }));
    channels.set(c.id, full); return full;
  })).catch(e => { lands.delete(cc); throw e; }));
  return lands.get(cc);
}

// Words for times.
const T = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' }), D = new Intl.DateTimeFormat([], { weekday: 'long' });
export const clock = ms => T.format(ms);
export const midnight = (ms, add = 0) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + add); return +d; };
export const day = ms => { const t = now.peek(); return ms < midnight(t, -1) ? D.format(ms) : ms < midnight(t) ? 'Yesterday' : ms < midnight(t, 1) ? 'Today' : ms < midnight(t, 2) ? 'Tomorrow' : D.format(ms); };
/** A past moment inside a sentence: "today at 6:55 PM". */
export const said = ms => { const d = day(ms); return `${/^(To|Ye)/.test(d) ? d.toLowerCase() : d} at ${clock(ms)}`; };
export const span = ms => { const m = Math.max(1, Math.round(ms / 60000)), h = Math.floor(m / 60); return !h ? `${m} min` : m % 60 ? `${h} hr ${m % 60} min` : `${h} hr`; };
export const left = p => `${span(p.e - soft.value)} left`;
export function when(ms) {
  const d = ms - soft.value;
  if (d <= 0) return 'On now';
  if (d < 60 * 60000) return `In ${span(d)}`;
  return ms < midnight(soft.value, 1) ? clock(ms) : `${day(ms)} ${clock(ms)}`;
}
export const part = p => Math.min(1, Math.max(0, (soft.value - p.s) / (p.e - p.s)));
