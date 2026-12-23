import { render } from 'preact';
import { effect } from '@preact/signals';
import { App } from './ui/app.jsx';
import { TvUi } from './ui/tv.jsx';
import { load, startClock, state, airing, channels, visible } from './guide.js';
import { chrome } from './host.js';
import { tune, chan } from './player.js';
import { last, prefs } from './store.js';
import { startKeys } from './keys.js';
import { startAlerts } from './alerts.js';
import { route } from './route.js';

effect(() => { document.documentElement.dataset.size = prefs.value.size; });
render(<App />, document.getElementById('app'));
render(<TvUi />, chrome);
startKeys(); startClock(); startAlerts();

// Turn on to whatever was on last, like a real set.
load();
const stop = effect(() => {
  if (state.value !== 'ready' || chan.peek()) return;
  queueMicrotask(() => {
    stop(); if (navigator.connection?.saveData || route.peek().page === 'split') return;
    const c = channels.get(last.peek().id), first = airing.peek().find(p => p.c.u.length)?.c || visible.peek().filter(c => c.u.length).sort((a, b) => (b.p || 0) - (a.p || 0))[0];
    if (c?.u.length) tune(c.id, { by: 'auto' }); else if (first) tune(first.id, { by: 'auto' });
  });
});
