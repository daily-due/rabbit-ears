// Keyboard and TV remote. Arrow keys move the highlight to whatever is nearest in that direction.
import * as P from './player.js';
import { channels, shows } from './guide.js';
import { full, fullScreen, host } from './host.js';
import { digits, listOpen, menu, stir } from './ui/tv.jsx';
import { close, go, open, route } from './route.js';
import { toggleShow } from './store.js';
import { toast } from './toast.js';

const REACH = 'button:not(:disabled):not([tabindex="-1"]),a[href],input,select,textarea';
const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

function moveTo(key) {
  const [dx, dy] = DIR[key], scope = document.querySelector('.finder .find-box, .sheet, .menu') || (full.peek() ? host : document), here = document.activeElement, from = here && here !== document.body && scope.contains(here) ? here.getBoundingClientRect() : null;
  const all = [...scope.querySelectorAll(REACH)].filter(e => e !== here && e.offsetParent && !e.closest('[inert],[hidden]'));
  if (!from) { const vis = all.find(e => { const r = e.getBoundingClientRect(); return r.top >= 60 && r.bottom < innerHeight && e.closest('main,.sheet,.menu,.tv'); }) || all[0]; vis?.focus(); return !!vis; }
  const x = from.left + from.width / 2, y = from.top + from.height / 2; let best = null, low = Infinity;
  for (const e of all) {
    const r = e.getBoundingClientRect(); if (!r.width || r.bottom < -900 || r.top > innerHeight + 900) continue;
    const ahead = dx ? (dx > 0 ? r.left - from.left : from.right - r.right) : (dy > 0 ? r.top - from.top : from.bottom - r.bottom); if (ahead < 4) continue;
    const gap = dx ? Math.max(0, dx > 0 ? r.left - from.right : from.left - r.right) : Math.max(0, dy > 0 ? r.top - from.bottom : from.top - r.bottom);
    const side = dx ? Math.max(0, r.top - y, y - r.bottom) : Math.max(0, r.left - x, x - r.right);
    const cost = gap + side * (dx ? 5 : 1.6) + Math.abs(dx ? r.top + r.height / 2 - y : r.left + r.width / 2 - x) * .12;
    if (cost < low) { low = cost; best = e; }
  }
  if (!best) return false; best.focus({ preventScroll: true }); best.scrollIntoView({ block: best.closest('.g-box,.sidelist,.find-out') ? 'nearest' : 'center', inline: 'nearest', behavior: 'smooth' }); return true;
}

let typing = 0;
function digit(d) {
  digits.value = (digits.peek() + d).slice(-4); stir(); clearTimeout(typing);
  typing = setTimeout(() => { const n = digits.peek(), c = [...channels.values()].find(x => String(x.c) === n); digits.value = ''; if (c) P.tune(c.id); else toast(`There’s no channel ${n}`); }, digits.peek().length === 4 ? 350 : 1600);
}

export function startKeys() {
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) { if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); open({ find: 1 }); } return; }
    const el = document.activeElement, field = el?.matches?.('input:not([type=checkbox]):not([type=range]),textarea,select'), over = Object.keys(route.peek().over).length > 0, k = e.key;
    if (k === 'Escape' || k === 'GoBack' || k === 'BrowserBack') {
      if (menu.peek()) menu.value = false; else if (listOpen.peek()) listOpen.value = false; else if (full.peek()) fullScreen(false); else if (over) close(); else if (field) el.blur(); else return;
      e.preventDefault(); return;
    }
    if (field) { if (DIR[k] && !/ArrowLeft|ArrowRight/.test(k) && !el.matches('textarea,select') && !el.closest('.find-box')) { if (moveTo(k)) e.preventDefault(); } return; }
    if (DIR[k]) {
      if (el?.type === 'range' && /Left|Right/.test(k)) return;
      if (full.peek() && !menu.peek() && !listOpen.peek() && !host.contains(el?.closest?.('.ctls,.msg') || null)) { e.preventDefault(); if (k === 'ArrowUp') P.step(1); else if (k === 'ArrowDown') P.step(-1); else if (k === 'ArrowLeft') P.back(10); else P.live(); stir(); return; }
      if (moveTo(k)) e.preventDefault(); return;
    }
    if (over && !/^(m|M|f|F)$/.test(k)) return;
    if (/^\d$/.test(k)) { digit(k); return; }
    const act = { '/': () => open({ find: 1 }), f: () => P.chan.peek() && fullScreen(), m: P.mute, c: P.toggleCaptions, b: P.flipBack, PageUp: () => P.step(1), PageDown: () => P.step(-1), ChannelUp: () => P.step(1), ChannelDown: () => P.step(-1), MediaPlayPause: P.toggle,
      g: () => { if (full.peek()) listOpen.value = !listOpen.peek(); else go('guide'); }, h: () => go('home'), s: () => { const p = P.showing.peek(); if (!p) return; const on = toggleShow(shows.get(p.k) || p); toast(on ? `${p.t} is in your shows` : `${p.t} removed from your shows`); }, '?': () => go('settings') }[k.length === 1 ? k.toLowerCase() : k];
    if (act) { e.preventDefault(); act(); stir(); return; }
    if (k === ' ' && !el?.matches?.('button,a,input')) { e.preventDefault(); if (P.chan.peek()) P.toggle(); }
  });
}
