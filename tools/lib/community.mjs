// Turns the iptv-org community database into a clean candidate list.
import { vet, hostOf } from './rules.mjs';

const NAMES = { UK: 'GB' };
const SKIP_CATS = new Set(['xxx', 'shop']);
const PLAIN_FEED = /^(sd|hd|fhd|uhd|4k|us|usa|main|original)$/i;

/** @param api {streams, channels, feeds, logos, blocklist} parsed JSON from iptv-org.github.io/api */
export function candidates(api) {
  const chan = new Map(api.channels.map(c => [c.id, c]));
  const feeds = new Map(api.feeds.map(f => [f.channel + '@' + f.id, f]));
  const blocked = new Set(api.blocklist.map(b => b.channel));
  const logo = new Map();
  for (const l of api.logos) {
    const k = l.channel + (l.feed ? '@' + l.feed : ''), old = logo.get(k);
    const score = (/\.svg|\.png/i.test(l.url) ? 2 : 0) + ((l.tags || []).includes('white') ? 1 : 0);
    if (!old || score > old.score) logo.set(k, { url: l.url, score });
  }
  const list = [];
  for (const s of api.streams) {
    const c = s.channel && chan.get(s.channel);
    if (!c || c.closed || c.is_nsfw || blocked.has(c.id) || c.categories.some(x => SKIP_CATS.has(x))) continue;
    const f = feeds.get(c.id + '@' + s.feed), plain = !s.feed || PLAIN_FEED.test(s.feed) || (f?.is_main && c.name !== 'ABC' && !/^(ABC|CBS|NBC|Fox|The CW|PBS|Telemundo|Univision|UniMas|MyNetworkTV|Ion)$/i.test(c.name));
    const title = (s.title || c.name).replace(/\s*[([].*$/, '').trim();
    list.push({
      key: c.id + (plain ? '' : '@' + s.feed), name: title.length > c.name.length ? title : plain ? c.name : c.name + ' ' + (f?.name || s.feed),
      base: c.name, country: NAMES[c.country] || c.country, cats: c.categories, area: f?.broadcast_area || [], langs: f?.languages || [],
      logo: (logo.get(c.id + '@' + s.feed) || logo.get(c.id))?.url || '', url: s.url, q: parseInt(s.quality) || 0,
      headers: !!(s.referrer || s.user_agent), geo: /geo/i.test(s.label || ''), site: hostOf(c.website || ''),
    });
  }
  const { keep, drop } = vet(list);
  const by = new Map();
  for (const s of keep) (by.get(s.key) || by.set(s.key, []).get(s.key)).push(s);
  return { groups: by, drop, total: list.length };
}
