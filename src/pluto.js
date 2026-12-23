// Pluto's own player only works on Pluto's own page, so its channels play in one small window
// that this site opens over the picture, retunes and closes.
import { signal } from '@preact/signals';
import { toast } from './toast.js';

let win = null, showing = '';
export const plutoUp = signal(false);
export const plutoOpen = () => !!win && !win.closed;
const address = c => `https://pluto.tv/us/live-tv/${c.id.slice(1)}`;

function place() {
  const r = document.querySelector('[data-slot=stage]')?.getBoundingClientRect(), w = Math.round(Math.min(screen.availWidth, Math.max(720, r?.width || 960))), h = Math.round(Math.min(screen.availHeight, w * 9 / 16 + 60));
  const side = (outerWidth - innerWidth) / 2, top = outerHeight - innerHeight - side;
  return `popup=yes,width=${w},height=${h},left=${Math.round(screenX + side + (r && r.bottom > 80 ? r.left : (innerWidth - w) / 2))},top=${Math.round(screenY + top + (r && r.bottom > 80 ? r.top : 80))}`;
}
export function openPluto(c, by) {
  if (plutoOpen()) { if (showing !== c.id) { win.location.href = address(c); showing = c.id; } if (by !== 'auto') win.focus(); return true; }
  win = window.open(address(c), 'rabbit-ears-pluto', place());
  if (!win) { toast(by === 'auto' ? `${c.n} is on Pluto. Press to open it.` : 'Your browser blocked the Pluto window. Allow pop-ups for this site, then try again.', { ms: 12000, ...(by === 'auto' ? { label: 'Open', action: () => openPluto(c) } : {}) }); return false; }
  showing = c.id; plutoUp.value = true; return true;
}
export const frontPluto = () => { if (plutoOpen()) win.focus(); };
export function closePluto() { if (plutoOpen()) win.close(); win = null; showing = ''; plutoUp.value = false; }
setInterval(() => { if (win && win.closed) { win = null; showing = ''; plutoUp.value = false; } }, 700);
addEventListener('pagehide', () => { if (plutoOpen()) win.close(); });
