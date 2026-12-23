import { useEffect } from 'preact/hooks';
import { Icon, Mark } from './icons.jsx';
import { Logo, cx, Empty } from './bits.jsx';
import { state, now, clock, left, load, rev } from '../guide.js';
import { route, open, go } from '../route.js';
import { toasts, drop } from '../toast.js';
import * as P from '../player.js';
import { place, slot, full } from '../host.js';
import { Home } from './home.jsx';
import { GuidePage } from './guide.jsx';
import { Shows, Channels } from './browse.jsx';
import { MyTv, Settings } from './mine.jsx';
import { Sheets } from './sheets.jsx';
import { Split } from './split.jsx';
import { closePluto, frontPluto } from '../pluto.js';
import { prefs, setPref } from '../store.js';

const NAV = [['home', 'Home', 'home'], ['guide', 'Guide', 'guide'], ['shows', 'Shows', 'shows'], ['channels', 'Channels', 'channels'], ['my', 'My TV', 'star']];
const Nav = ({ className }) => { const at = route.value.page; return <nav class={className} aria-label="Main">{NAV.map(([p, t, i]) => <a key={p} href={p === 'home' ? '#/' : `#/${p}`} aria-current={at === p ? 'page' : undefined} onClick={e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); if (at === p && p === 'home') scrollTo({ top: 0, behavior: 'smooth' }); else go(p); }}><Icon n={i} /><span>{t}</span></a>)}</nav>; };

function Top() {
  return <header class="top"><a class="brand" href="#/" aria-label="Rabbit Ears, home" onClick={e => { e.preventDefault(); if (route.peek().page === 'home') scrollTo({ top: 0, behavior: 'smooth' }); else go('home'); }}><Mark /><span>Rabbit Ears</span></a>
    <Nav className="nav" />
    <button type="button" class="find" onClick={() => open({ find: 1 })} aria-label="Search shows and channels"><Icon n="search" /><span>Search shows and channels</span><kbd>/</kbd></button>
    <time class="wallclock">{clock(now.value)}</time>
    <a class="iconbtn" href="#/settings" aria-label="Settings" title="Settings" aria-current={route.value.page === 'settings' ? 'page' : undefined} onClick={e => { e.preventDefault(); go('settings'); }}><Icon n="settings" /></a>
  </header>;
}

/** Holds the picture in the corner while you look around. */
function Dock() {
  const c = P.channel.value, p = P.showing.value, ph = P.phase.value, on = !!c && place.value === 'dock' && !full.value && route.value.page !== 'split', small = prefs.value.small;
  return <aside class={cx('dock', on && 'on', small && 'small')} aria-label="Now playing" aria-hidden={!on} inert={!on}>
    <div class="slot" data-slot="dock" ref={slot.dock} />
    {c && <div class="dock-t"><button type="button" class="dock-n" onClick={() => go('home')} aria-label={`Back to ${p?.t || c.n}`}><b>{p?.t || c.n}</b><span>{c.n}{p ? `, ${left(p)}` : ''}</span></button>
      {ph === 'window' ? <button type="button" class="iconbtn" aria-label="Show the Pluto window" title="Show the Pluto window" onClick={frontPluto}><Icon n="window" /></button> : <button type="button" class="iconbtn" aria-label={ph === 'paused' ? 'Play' : 'Pause'} onClick={P.toggle}><Icon n={ph === 'paused' || ph === 'failed' ? 'play' : 'pause'} /></button>}
      <button type="button" class="iconbtn shrink" aria-label={small ? 'Show the picture' : 'Hide the picture'} title={small ? 'Show the picture' : 'Hide the picture, keep the sound'} onClick={() => setPref('small', !small)}><Icon n={small ? 'up' : 'down'} /></button>
      <button type="button" class="iconbtn" aria-label="Turn off" title="Turn off" onClick={() => { closePluto(); P.off(); }}><Icon n="close" /></button></div>}
  </aside>;
}

const Toasts = () => <div class="toasts" role="status" aria-live="polite">{toasts.value.map(t => <div class="toast" key={t.id}>{t.logo && <Logo c={t.logo} size="s" />}<span>{t.text}</span>{t.action && <button type="button" class="btn small main" onClick={() => { drop(t.id); t.action(); }}>{t.label}</button>}<button type="button" class="iconbtn" aria-label="Dismiss" onClick={() => drop(t.id)}><Icon n="close" /></button></div>)}</div>;

const PAGES = { home: Home, guide: GuidePage, shows: Shows, channels: Channels, my: MyTv, settings: Settings, split: Split };
export function App() {
  const s = state.value, { page } = route.value, Page = PAGES[page] || Home; rev.value;
  useEffect(() => { document.title = page === 'home' && P.showing.value ? `${P.showing.value.t} on Rabbit Ears` : 'Rabbit Ears'; });
  return <>
    <Top />
    <main class={`p-${page}`} id="main">{s === 'ready' ? <Page key={page} /> : s === 'loading' ? <Skeleton /> : <Empty title="The guide didn’t load" icon="guide"><p>Check your connection and try again.</p><button type="button" class="btn main" onClick={() => { state.value = 'loading'; load(); }}>Try again</button></Empty>}</main>
    <Dock /><Nav className="tabs" /><Sheets /><Toasts />
  </>;
}
const Skeleton = () => <div class="home skeleton" aria-busy="true" aria-label="Loading the guide"><section class="stage"><div class="stage-pic"><div class="slot" /></div><div class="about"><i style={{ width: '40%' }} /><i class="big" /><i style={{ width: '70%' }} /><i style={{ width: '55%' }} /></div></section><div class="row"><i style={{ width: '12rem' }} /><div class="rail">{[1, 2, 3, 4, 5, 6].map(i => <div class="card" key={i}><span class="shot" /></div>)}</div></div></div>;
