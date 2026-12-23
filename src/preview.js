// A silent live glimpse of a channel when the pointer rests on its card.
import { hlsReady, hlsConfig, chan } from './player.js';
let timer = 0, hls = null, tv = null, box = null;

export function peek(c, el) {
  unpeek(); if (!c.u.length || c.id === chan.peek()) return;
  timer = setTimeout(async () => {
    const Hls = await hlsReady; if (!Hls.isSupported() || !el.isConnected) return;
    box = el.querySelector('.shot'); if (!box) return;
    tv = document.createElement('video'); Object.assign(tv, { muted: true, autoplay: true, playsInline: true, className: 'glimpse' }); tv.setAttribute('aria-hidden', 'true');
    tv.addEventListener('playing', () => tv?.classList.add('on'), { once: true });
    hls = new Hls({ ...hlsConfig, maxBufferLength: 6, backBufferLength: 0, enableCEA708Captions: false, enableWebVTT: false, abrEwmaDefaultEstimate: 9e5 });
    hls.on(Hls.Events.ERROR, (_, d) => d.fatal && unpeek());
    hls.on(Hls.Events.MANIFEST_PARSED, () => { const i = hls.levels.findIndex(l => l.height >= 240); hls.autoLevelCapping = Math.max(0, i); });
    hls.loadSource(c.u[0]); hls.attachMedia(tv); box.append(tv);
  }, 650);
}
export function unpeek() { clearTimeout(timer); hls?.destroy(); hls = null; tv?.remove(); tv = null; box = null; }
