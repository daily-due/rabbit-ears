// The one picture. It moves between the big screen, the guide and the corner without stopping.
import { signal, effect } from '@preact/signals';
import { video, phase } from './player.js';
import { route } from './route.js';

export const host = document.createElement('div'); host.className = 'tv';
host.append(video);
export const chrome = document.createElement('div'); chrome.className = 'tv-ui'; host.append(chrome);

const slots = signal({});
export const stageSeen = signal(true);
export const place = signal('');
export const full = signal(false);
const put = name => el => { const s = slots.peek(); if ((s[name] || null) === el) return; slots.value = { ...s, [name]: el }; };
export const slot = { stage: put('stage'), guide: put('guide'), dock: put('dock') };   // fixed functions, so redraws never move the picture

const calm = matchMedia('(prefers-reduced-motion:reduce)');
function move(name, el) {
  if (!el || host.parentNode === el) { place.value = name; return; }
  const a = host.isConnected && !full.peek() ? host.getBoundingClientRect() : null, playing = !video.paused;
  if (el.moveBefore && host.isConnected) try { el.moveBefore(host, null); } catch { el.append(host); } else el.append(host);
  if (playing && video.paused) video.play().catch(() => {});
  place.value = name; const b = host.getBoundingClientRect();
  if (a && a.width && b.width && !calm.matches && !full.peek()) host.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
effect(() => {
  const s = slots.value, page = route.value.page, seen = stageSeen.value; phase.value;
  if (page === 'home' && s.stage && seen) move('stage', s.stage);
  else if (page === 'guide' && s.guide) move('guide', s.guide);
  else if (s.dock) move('dock', s.dock);
});

export async function fullScreen(on = !full.peek()) {
  try {
    if (on) { if (host.requestFullscreen) await host.requestFullscreen({ navigationUI: 'hide' }); else throw 0; screen.orientation?.lock?.('landscape').catch(() => {}); }
    else if (document.fullscreenElement) await document.exitFullscreen();
    else throw 0;
  } catch { full.value = on; document.documentElement.classList.toggle('filled', on); host.classList.toggle('fill', on); }
}
document.addEventListener('fullscreenchange', () => { full.value = document.fullscreenElement === host; });
