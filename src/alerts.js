// Speaks up when a reminder is due or one of your shows begins, and keeps your shows on if asked.
import { effect } from '@preact/signals';
import { at, channels, now, state, airing } from './guide.js';
import { myShows, prefs, reminders } from './store.js';
import { chan, phase, showing, tune } from './player.js';
import { toast } from './toast.js';
import { go } from './route.js';

const told = new Set();
function ring(title, body, c) {
  const see = () => { tune(c.id); go('home'); };
  toast(`${title}. ${body}`, { logo: c, label: 'Watch', action: see, ms: 45000, key: 'show' + c.id });
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') try { const n = new Notification(title, { body, icon: c.l?.src, tag: c.id }); n.onclick = () => { focus(); see(); n.close(); }; } catch { /* phones refuse this */ }
}

export function startAlerts() {
  let minute = 0, was = null;
  effect(() => {
    const t = now.value; if (state.value !== 'ready') return;
    for (const r of reminders.peek()) {
      if (told.has(r.id)) continue; const c = channels.get(r.ch); if (!c || r.e < t) continue;
      if (prefs.peek().swap && t >= r.s) { told.add(r.id); told.add('now' + r.id); if (chan.peek() !== r.ch && tune(r.ch, { by: 'auto' })) toast(`Switched to ${c.n} for ${r.t}`); }
      else if (!prefs.peek().swap && r.s - t <= 60000) { told.add(r.id); if (chan.peek() !== r.ch) ring(`${r.t} ${r.s > t ? 'starts in a minute' : 'has started'}`, `On ${c.n}`, c); }
    }
    // Keep my shows on.
    const cur = at(channels.get(chan.peek()), t);
    if (prefs.peek().pilot && phase.peek() === 'live' && was && cur && cur !== was && was.c.id === cur.c.id && was.k in myShows.peek() && !(cur.k in myShows.peek())) {
      const next = airing.peek().filter(p => p.k in myShows.peek() && p.c.u.length && p.e - t > 5 * 60000).sort((a, b) => b.s - a.s)[0], from = chan.peek();
      if (next) { tune(next.c.id, { by: 'auto' }); toast(`${was.t} ended. Now showing ${next.t}.`, { label: 'Go back', action: () => tune(from), ms: 15000 }); }
    }
    was = cur;

    if (Math.floor(t / 60000) === minute) return; minute = Math.floor(t / 60000);
    if (reminders.peek().some(r => r.e < t)) reminders.value = reminders.peek().filter(r => r.e >= t);

    // A show of yours just began somewhere (not simply its next episode in a marathon).
    if (prefs.peek().tell) for (const p of airing.peek()) {
      if (!(p.k in myShows.peek()) || t - p.s > 90000 || p.c.id === chan.peek() || showing.peek()?.k === p.k) continue;
      const id = `${p.k}|${p.s}`; if (told.has(id)) continue; const i = p.c.list.indexOf(p); if (i > 0 && p.c.list[i - 1].k === p.k) continue;
      told.add(id); if (reminders.peek().some(r => r.k === p.k && r.s === p.s)) continue; ring(`${p.t} just started`, `On ${p.c.n}`, p.c); break;
    }
  });
}
