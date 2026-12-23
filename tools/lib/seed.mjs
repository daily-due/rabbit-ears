// Turns raw stream test results into the saved community line-up.
import { candidates } from './community.mjs';

/** @param prev earlier line-up, so one bad day doesn't remove a channel */
export function lineup(api, results, prev = []) {
  const { groups } = candidates(api), ok = new Map(results.filter(r => r.ok).map(r => [r.url, r])), why = new Map(results.filter(r => !r.ok).map(r => [r.url, r.fail])), old = new Map(prev.map(c => [c.id, c]));
  const out = [];
  for (const [id, g] of groups) {
    const good = g.filter(s => ok.has(s.url) && !ok.get(s.url).audio).sort((a, b) => (ok.get(b.url).h || b.q) - (ok.get(a.url).h || a.q));
    const was = old.get(id);
    const refused = g.some(s => /^(http|variant|segment) (403|429|451)$/.test(why.get(s.url) || '')), miss = good.length ? 0 : (was?.miss || 0) + (refused ? 0 : 1);
    if (!good.length && (!was || miss > 2)) continue;
    const s = good[0] || g[0];
    out.push({ id, n: s.name, ct: s.country, k: s.cats, a: s.area.filter(a => /^(s|ct)\//.test(a)), l: s.langs[0] || '', i: s.logo, u: good.length ? [...new Set(good.map(x => x.url))].slice(0, 3) : was.u, ...(miss ? { miss } : {}) });
  }
  return out.sort((a, b) => a.ct.localeCompare(b.ct) || a.n.localeCompare(b.n));
}
