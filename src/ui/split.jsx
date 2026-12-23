// Two to four channels at once. One has the sound; press another to move it there.
import { useEffect, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { Icon } from './icons.jsx';
import { Head, Logo, cx } from './bits.jsx';
import { at, channels, now, soft } from '../guide.js';
import { hlsConfig, hlsReady, chan, off, tune, phase } from '../player.js';
import { picker } from './sheets.jsx';
import { go, open } from '../route.js';

const tiles = signal([]), ear = signal(0);

function Pane({ id, i }) {
  const v = useRef(), [st, setSt] = useState('tuning'), c = channels.get(id), p = at(c, now.peek()); soft.value;
  useEffect(() => {
    let hls, dead = false, n = 0, timer; setSt('tuning');
    const run = async () => { const Hls = await hlsReady; if (dead) return; clearTimeout(timer); timer = setTimeout(next, 16000);
      if (!Hls.isSupported()) { v.current.src = c.u[n]; v.current.play().catch(() => {}); return; }
      hls = new Hls({ ...hlsConfig, backBufferLength: 10, maxBufferLength: 14, enableCEA708Captions: false, enableWebVTT: false }); hls.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) d.type === Hls.ErrorTypes.MEDIA_ERROR ? hls.recoverMediaError() : next(); }); hls.on(Hls.Events.MANIFEST_PARSED, () => v.current?.play().catch(() => {})); hls.loadSource(c.u[n]); hls.attachMedia(v.current); };
    const next = () => { hls?.destroy(); if (dead) return; if (++n < c.u.length) run(); else setSt('failed'); };
    run(); return () => { dead = true; clearTimeout(timer); hls?.destroy(); };
  }, [id]);
  const loud = ear.value === i;
  useEffect(() => { if (v.current) v.current.muted = !loud; }, [loud]);
  return <div class={cx('pane', loud && 'loud')}><video ref={v} playsInline autoplay muted onPlaying={() => setSt('live')} />
    <button type="button" class="pane-hit" onClick={() => { ear.value = i; v.current?.play().catch(() => {}); }} aria-label={`Listen to ${c.n}`} aria-pressed={loud} />
    {st !== 'live' && <div class="pane-msg"><Logo c={c} size="l" /><b>{st === 'failed' ? `${c.n} isn’t coming through` : c.n}</b>{st === 'tuning' && <i class="seek" />}</div>}
    <div class="pane-bar"><Logo c={c} size="s" /><span><b>{p?.t || c.n}</b><span>{c.n}</span></span>{loud && <span class="tag here"><Icon n="sound" />Sound</span>}
      <button type="button" class="iconbtn" title="Watch only this" aria-label={`Watch only ${c.n}`} onClick={() => { tiles.value = []; tune(id); go('home'); }}><Icon n="expand" /></button>
      <button type="button" class="iconbtn" title="Remove" aria-label={`Remove ${c.n}`} onClick={() => { tiles.value = tiles.peek().filter((_, j) => j !== i); if (ear.peek() >= tiles.peek().length) ear.value = 0; }}><Icon n="close" /></button></div></div>;
}
export function Split() {
  const box = useRef();
  useEffect(() => {
    const id = chan.peek(); if (!tiles.peek().length && id && channels.get(id)?.u.length) { tiles.value = [id]; ear.value = 0; } if (phase.peek() !== 'off') off();
    return () => { const keep = tiles.peek()[ear.peek()] || tiles.peek()[0]; tiles.value = []; if (keep && !chan.peek()) tune(keep); };
  }, []);
  const add = () => { picker.value = c => { if (!tiles.peek().includes(c.id)) tiles.value = [...tiles.peek(), c.id].slice(0, 4); }; open({ find: 1 }); }, l = tiles.value;
  return <div class="split-p"><Head title="Split screen"><p>Press a picture to hear it. You can have up to four.</p><div class="acts"><button type="button" class="btn small" onClick={() => box.current.requestFullscreen?.()}><Icon n="full" />Full screen</button><button type="button" class="btn small" onClick={() => go('home')}>Done</button></div></Head>
    <div class={cx('panes', `n${Math.min(4, l.length + (l.length < 4 ? 1 : 0))}`)} ref={box}>{l.map((id, i) => <Pane key={id} id={id} i={i} />)}{l.length < 4 && <button type="button" class="pane add" onClick={add}><Icon n="plus" /><b>Add a channel</b></button>}</div></div>;
}
