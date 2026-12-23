// One television: tunes channels, recovers from trouble and keeps the sound right.
import { signal, computed, effect, batch } from '@preact/signals';
import { channels, at, now, airing, visible, span, rev } from './guide.js';
import { prefs, setPref, last, recent, taste, faults, keep, myShows } from './store.js';
import { toast } from './toast.js';
import { openPluto, closePluto, plutoOpen } from './pluto.js';

export const video = document.createElement('video');
Object.assign(video, { playsInline: true, autoplay: true, preload: 'auto' });
video.setAttribute('playsinline', ''); video.setAttribute('aria-label', 'Live picture');

/** off, tuning, live, paused, stuck, failed, window (playing in Pluto's window), asleep */
export const phase = signal('off');
export const chan = signal('');
export const why = signal('');
export const quiet = signal(false);          // the browser would only start without sound
export const lag = signal(0);                // seconds behind live
export const height = signal(0);
export const hasCaptions = signal(false);
export const lineup = signal(null);          // {label, ids} the list being surfed, or null for everything
export const channel = computed(() => { rev.value; return channels.get(chan.value) || null; });
export const showing = computed(() => at(channel.value, now.value));
/** What channel up and down moves through, which is also what the full-screen list shows. */
export const dial = computed(() => (lineup.value?.ids.map(id => channels.get(id)) || visible.value).filter(c => c?.u.length));

let Hls = null, hls = null, ticket = 0, deadline = 0, source = 0, medicine = 0, moved = 0, lastTime = -1, since = 0;
export const hlsReady = import('hls.js').then(m => { Hls = m.default; return Hls; });
export const hlsConfig = {
  workerPath: 'hls.worker.js', capLevelToPlayerSize: true, backBufferLength: 90, maxBufferLength: 24, maxMaxBufferLength: 60, abrEwmaDefaultEstimate: 2.5e6,
  liveSyncDurationCount: 3, manifestLoadPolicy: { default: { maxTimeToFirstByteMs: 8000, maxLoadTimeMs: 12000, timeoutRetry: { maxNumRetry: 1, retryDelayMs: 0, maxRetryDelayMs: 0 }, errorRetry: { maxNumRetry: 1, retryDelayMs: 600, maxRetryDelayMs: 2000 } } },
};
const wanted = () => channels.get(chan.peek());

function unplug() {
  clearTimeout(deadline); lag.value = 0; height.value = 0; hasCaptions.value = false;
  if (hls) { hls.destroy(); hls = null; }
  if (video.src) { video.removeAttribute('src'); video.load(); }
}

async function plug(c, i, slow = 16000) {
  const mine = ++ticket; unplug(); source = i; medicine = 0; moved = Date.now(); lastTime = -1;
  phase.value = 'tuning'; why.value = '';
  await hlsReady; if (mine !== ticket) return;
  deadline = setTimeout(() => mine === ticket && trouble('It took too long to answer'), slow);
  if (Hls.isSupported()) {
    hls = new Hls(hlsConfig);
    hls.on(Hls.Events.ERROR, (_, d) => mine === ticket && hiccup(d));
    hls.on(Hls.Events.MANIFEST_PARSED, () => { if (mine !== ticket) return; if (prefs.peek().saver) capQuality(); start(); });
    hls.on(Hls.Events.LEVEL_SWITCHED, (_, d) => { height.value = hls?.levels[d.level]?.height || 0; });
    hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, captions);
    hls.loadSource(c.u[i]); hls.attachMedia(video);
  } else if (video.canPlayType('application/vnd.apple.mpegurl')) { video.src = c.u[i]; start(); }
  else trouble('This browser can’t play live TV');
}

function hiccup(d) {
  if (!d.fatal) return;
  if (d.type === Hls.ErrorTypes.MEDIA_ERROR && medicine < 2) { medicine++; if (medicine === 2) hls.swapAudioCodec(); hls.recoverMediaError(); video.play().catch(() => {}); return; }
  trouble(d.response?.code === 403 ? 'It isn’t available from here' : d.type === Hls.ErrorTypes.NETWORK_ERROR ? 'The broadcaster isn’t answering' : 'The picture can’t be read');
}

/** Tries the next address for this channel, then gives up and says so. */
function trouble(reason) {
  const c = wanted(); if (!c) return;
  if (!navigator.onLine) { ticket++; unplug(); why.value = 'You’re offline'; phase.value = 'failed'; return; }
  if (source + 1 < c.u.length) { plug(c, source + 1); return; }
  ticket++; unplug(); why.value = reason; phase.value = 'failed';
  faults.value = [...faults.peek().slice(-199), { at: Date.now(), id: c.id, n: c.n, why: reason }];
}

async function start() {
  sound();
  try { await video.play(); }
  catch (e) {
    if (e.name !== 'NotAllowedError') return;
    quiet.value = true; sound();
    try { await video.play(); } catch { phase.value = 'paused'; }
  }
}
function sound() { video.volume = prefs.peek().volume; video.muted = prefs.peek().mute || quiet.peek(); }
effect(() => { prefs.value; quiet.value; sound(); });

video.addEventListener('playing', () => { clearTimeout(deadline); moved = Date.now(); batch(() => { if (phase.peek() !== 'asleep') phase.value = 'live'; }); captions(); if (prefs.peek().even) evenOut(); });
video.addEventListener('pause', () => { if (phase.peek() === 'live') phase.value = 'paused'; });
video.addEventListener('waiting', () => { if (phase.peek() === 'live') phase.value = 'stuck'; });
video.addEventListener('timeupdate', () => { if (phase.peek() === 'stuck' && !video.paused) phase.value = 'live'; });
video.addEventListener('ended', () => { const c = wanted(); if (c?.u.length) plug(c, source); });
video.addEventListener('error', () => { if (!hls && video.src && phase.peek() !== 'off') trouble('The picture can’t be read'); });
video.textTracks?.addEventListener('addtrack', () => captions());
addEventListener('online', () => { if (phase.peek() === 'failed') retry(); });

// A picture that stops moving gets a nudge, then a fresh start, then an honest message.
setInterval(() => {
  const p = phase.peek(); if (p !== 'live' && p !== 'stuck') return;
  if (video.currentTime !== lastTime) { lastTime = video.currentTime; moved = Date.now(); }
  const still = (Date.now() - moved) / 1000, edge = hls?.liveSyncPosition;
  if (still > 24) { const c = wanted(); moved = Date.now(); if (c) (++medicine > 3 ? trouble('The picture stopped') : plug(c, source)); }
  else if (still > 7 && hls) { hls.startLoad(); if (edge && Math.abs(edge - video.currentTime) > 2) video.currentTime = edge; }
  const end = edge || (video.seekable.length ? video.seekable.end(video.seekable.length - 1) - 6 : 0);
  lag.value = end ? Math.max(0, Math.round(end - video.currentTime)) : 0;
}, 1000);

/** Tune to a channel. `by` says who asked: 'you' (default), 'auto'. */
export function tune(id, { by = 'you', list } = {}) {
  const c = channels.get(id); if (!c) return false;
  if (list !== undefined) lineup.value = list;
  if (by === 'you') quiet.value = false;
  if (c.k === 'p' && !c.u.length) {
    const opened = openPluto(c, by); if (!opened) return false;
    if (chan.peek() !== id) remember(); batch(() => { ticket++; unplug(); chan.value = id; phase.value = 'window'; }); last.value = { id: last.peek().id }; return true;
  }
  if (chan.peek() === id && ['live', 'tuning', 'stuck'].includes(phase.peek())) return true;
  if (plutoOpen()) closePluto();
  remember(); if (c.far) keep(c);
  chan.value = id; since = Date.now(); last.value = { id };
  plug(c, 0); return true;
}
let before = '';
function remember() {
  const id = chan.peek(); if (!id) return; before = id; settle();
}
/** Notes what was watched long enough to count. */
function settle() {
  const c = wanted(), mins = Math.min(240, (Date.now() - since) / 60000); if (!c || !since || mins < .75) return;
  recent.value = [{ id: c.id, at: Date.now() }, ...recent.peek().filter(r => r.id !== c.id)].slice(0, 24);
  if (c.far) keep(c);
  taste.value = { ...taste.peek(), [c.cat]: Math.round((taste.peek()[c.cat] || 0) + mins) }; since = Date.now();
}
setInterval(() => { if (phase.peek() === 'live') settle(); else since = Date.now(); }, 60000);

export const retry = () => { const c = wanted(); if (c) c.k === 'p' && !c.u.length ? tune(c.id) : plug(c, 0); };
export const flipBack = () => { if (before && before !== chan.peek()) tune(before); else toast('No earlier channel yet'); };
export function step(n) {
  const ids = dial.peek().map(c => c.id); if (!ids.length) return;
  const i = ids.indexOf(chan.peek()); tune(ids[(i < 0 ? 0 : i + n + ids.length) % ids.length]);
}
export function surprise() {
  const pool = airing.peek().filter(p => p.c.u.length && p.c.id !== chan.peek() && p.e - Date.now() > 8 * 60000 && !/^(Faith|Community|Ambiance|Kids|En español)$/.test(p.c.cat));
  const p = pool[Math.floor(Math.random() ** 1.6 * Math.min(pool.length, 220))]; if (p) { tune(p.c.id); toast(`${p.t} on ${p.c.n}`); }
  return p;
}
export function off() { settle(); ticket++; unplug(); closePluto(); batch(() => { chan.value = ''; phase.value = 'off'; }); last.value = { id: '' }; }

export function toggle() {
  const p = phase.peek();
  if (p === 'asleep') { wake(); return; }
  if (p === 'failed') { retry(); return; }
  if (video.paused) { video.play().catch(() => {}); if (lag.peek() > 80) live(); } else { video.pause(); phase.value = 'paused'; }
}
export function back(s = 10) { if (!video.seekable.length) return; video.currentTime = Math.max(video.seekable.start(0) + 1, video.currentTime - s); if (video.paused) video.play().catch(() => {}); }
export function live() { const to = hls?.liveSyncPosition || (video.seekable.length ? video.seekable.end(video.seekable.length - 1) - 6 : 0); if (to) video.currentTime = to; video.play().catch(() => {}); }
export function mute() { if (quiet.peek()) quiet.value = false; else setPref('mute', !prefs.peek().mute); }
export function loud(v) { v = Math.min(1, Math.max(0, v)); quiet.value = false; prefs.value = { ...prefs.peek(), volume: Math.round(v * 20) / 20, mute: v === 0 }; }

export function captions() {
  const on = prefs.peek().captions, tracks = [...(video.textTracks || [])].filter(t => /captions|subtitles/.test(t.kind));
  hasCaptions.value = tracks.length > 0 || !!hls?.subtitleTracks.length;
  if (hls) { hls.subtitleDisplay = on; if (on && hls.subtitleTracks.length && hls.subtitleTrack < 0) hls.subtitleTrack = Math.max(0, hls.subtitleTracks.findIndex(t => /^en/i.test(t.lang || ''))); }
  const pick = tracks.find(t => t.mode === 'showing') || tracks.find(t => /^en/i.test(t.language)) || tracks[0];
  for (const t of tracks) { const want = on && t === pick ? 'showing' : 'hidden'; if (t.mode !== want && !(t.mode === 'disabled' && want === 'hidden')) t.mode = want; }
}
export function toggleCaptions() { setPref('captions', !prefs.peek().captions); captions(); toast(prefs.peek().captions ? hasCaptions.peek() ? 'Captions on' : 'Captions on. This channel isn’t sending any right now.' : 'Captions off'); }
function capQuality() { if (!hls) return; const ok = hls.levels.map((l, i) => [l.height || 0, i]).filter(([h]) => h <= 480).sort((a, b) => b[0] - a[0])[0]; hls.autoLevelCapping = prefs.peek().saver && ok ? ok[1] : -1; }
effect(() => { prefs.value.saver; if (hls?.levels?.length) capQuality(); });

// Evens out loud adverts by gently squeezing the loudest moments.
let ctx, squeeze, input;
export function evenOut() {
  const on = prefs.peek().even; if (!on && !ctx) return;
  if (!hls && !ctx) return;
  if (!ctx) {
    ctx = new AudioContext(); input = ctx.createMediaElementSource(video); squeeze = ctx.createDynamicsCompressor();
    for (const [k, v] of [['threshold', -34], ['knee', 20], ['ratio', 9], ['attack', .004], ['release', .3]]) squeeze[k].value = v;
    squeeze.lift = ctx.createGain(); squeeze.lift.gain.value = 1.35; squeeze.connect(squeeze.lift).connect(ctx.destination);
  }
  input.disconnect(); input.connect(on ? squeeze : ctx.destination); ctx.resume();
}
effect(() => { prefs.value.even; if (video.currentTime) evenOut(); });

export const canPip = 'requestPictureInPicture' in video || 'webkitSetPresentationMode' in video;
export async function pip() {
  try { if (document.pictureInPictureElement) await document.exitPictureInPicture(); else if (video.requestPictureInPicture) await video.requestPictureInPicture(); else video.webkitSetPresentationMode('picture-in-picture'); }
  catch { toast('Start a channel first, then pop it out'); }
}

// Sleep timer: a time in ms, or 0.
export const sleepAt = signal(0);
export const sleepLabel = computed(() => sleepAt.value ? span(sleepAt.value - now.value) : '');
let fading = 0;
export function sleepIn(ms) { sleepAt.value = ms ? Date.now() + ms : 0; clearInterval(fading); sound(); toast(ms ? `Turning off in ${span(ms)}` : 'Sleep timer is off', { key: 'sleep' }); }
effect(() => {
  const t = sleepAt.value; if (!t) return; const d = t - now.value;
  if (d <= 60000 && d > 52000) toast('Turning off in 1 minute', { label: 'Stay on', action: () => sleepIn(0), ms: 50000, key: 'sleep' });
  if (d <= 0) { sleepAt.value = 0; let v = video.volume; clearInterval(fading); fading = setInterval(() => { v -= .05; if (v <= 0) { clearInterval(fading); video.pause(); phase.value = 'asleep'; } else video.volume = v; }, 400); }
});
export function wake() { phase.value = 'live'; sound(); live(); }

// Lock-screen and keyboard media controls.
if ('mediaSession' in navigator) {
  const set = (k, f) => { try { navigator.mediaSession.setActionHandler(k, f); } catch { /* not offered here */ } };
  set('play', () => toggle()); set('pause', () => toggle()); set('previoustrack', () => step(-1)); set('nexttrack', () => step(1)); set('seekbackward', () => back(10)); set('seekforward', () => live());
  effect(() => { const c = channel.value, p = showing.value; if (!c) return; const art = p?.a || c.l; navigator.mediaSession.metadata = new MediaMetadata({ title: p?.t || c.n, artist: c.n, artwork: art ? [{ src: new URL(art.src, location.href).href, type: 'image/webp', sizes: '640x360' }] : [] }); });
}

/** Other places to watch when a channel fails: the same show first, then something similar. */
export const instead = computed(() => {
  if (phase.value !== 'failed') return [];
  const c = channel.value, p = showing.value, open = airing.value.filter(x => x.c.id !== c?.id && x.c.u.length);
  return [...open.filter(x => p && x.k === p.k), ...open.filter(x => x.k in myShows.value), ...open.filter(x => x.c.cat === c?.cat)].filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
});
