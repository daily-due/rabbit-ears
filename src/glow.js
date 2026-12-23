// Soft light around the picture, taken from the picture itself.
import { video, phase } from './player.js';
import { prefs } from './store.js';
import { place, stageSeen } from './host.js';
const ok = matchMedia('(hover:hover) and (min-width:900px) and (prefers-reduced-motion:no-preference)');
export function glow(canvas) {
  if (!canvas) return () => {};
  const g = canvas.getContext('2d', { alpha: false }); canvas.width = 32; canvas.height = 18; let on = true;
  const paint = () => {
    if (!on) return;
    const show = ok.matches && prefs.peek().glow && phase.peek() === 'live' && place.peek() === 'stage' && stageSeen.peek() && !document.hidden;
    canvas.classList.toggle('lit', show);
    if (show && video.readyState > 1) { g.globalAlpha = .16; try { g.drawImage(video, 0, 0, 32, 18); } catch { on = false; } }
    setTimeout(() => requestAnimationFrame(paint), show ? 90 : 600);
  };
  paint(); return () => { on = false; };
}
