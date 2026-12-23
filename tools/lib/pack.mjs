// Splits the guide into a small first download and a larger one that follows.
import { keyOf } from './image.mjs';

export const SOON = 6 * 3600;

/** @param img {art, logo} functions from a source address to a packed "key#colour" string, or '' */
export function pack(us, img, soon = SOON) {
  const cut = us.at - us.base + soon, rows = [];
  for (const [id, l] of Object.entries(us.g)) l.forEach((p, i) => rows.push([p[0], id, i, p]));
  rows.sort((a, b) => a[0] - b[0]);
  const table = src => { const at = new Map(), list = []; return { list, of: i => { if (!i) return 0; if (!at.has(i)) { list.push(src(i)); at.set(i, list.length); } return at.get(i); } }; };
  const T = table(i => us.T[i - 1]), S = table(i => us.S[i - 1]), R = table(i => us.R[i - 1]), D = table(i => us.D[i - 1]), A = table(i => img.art(us.A[i - 1]));
  const g1 = {}, g2 = {}, d = {}; let mark = null;
  for (const [s, id, , p] of rows) {
    if (s >= cut && !mark) mark = [T.list.length, S.list.length, A.list.length, R.list.length];
    (s < cut ? g1 : g2)[id] ||= [];
    (s < cut ? g1 : g2)[id].push(p[0], p[1], T.of(p[2]), S.of(p[3]), A.of(p[5]), R.of(p[6]));
    (d[id] ||= []).push(D.of(p[4]));
  }
  mark ||= [T.list.length, S.list.length, A.list.length, R.list.length];
  const ch = us.ch.map(c => ({ ...c, l: img.logo(c.l), d: undefined })), about = Object.fromEntries(us.ch.filter(c => c.d).map(c => [c.id, c.d]));
  return {
    now: { v: 3, at: us.at, base: us.base, cats: us.cats, fame: us.fame || [], ch, T: T.list.slice(0, mark[0]), S: S.list.slice(0, mark[1]), A: A.list.slice(0, mark[2]), R: R.list.slice(0, mark[3]), g: g1 },
    later: { v: 3, at: us.at, T: T.list.slice(mark[0]), S: S.list.slice(mark[1]), A: A.list.slice(mark[2]), R: R.list.slice(mark[3]), g: g2, D: D.list, d, about },
  };
}

/** Finished pictures as "key#rrggbb", with a trailing ! on logos that fill their tile. */
export function pictures(shelves) {
  const find = u => { if (!u) return ''; const k = keyOf(u); for (const s of shelves) if (s.has(k) && !s.index[k].x && !s.index[k].p) return k + s.index[k].c + (s.index[k].f ? '!' : ''); return ''; };
  return find;
}
