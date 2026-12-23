// Confirms a stream would really play inside a web page: secure, allowed to be
// used by other sites, not copy-protected, and actually moving.
export const ORIGIN = 'https://example.com';   // stands in for any website
const HEADERS = { Origin: ORIGIN, 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' };

export const get = (u, ms = 8000, extra = {}) => fetch(u, { signal: AbortSignal.timeout(ms), ...extra, headers: { ...HEADERS, ...extra.headers } });
const open = r => { const c = r.headers.get('access-control-allow-origin'); return c === '*' || c === ORIGIN; };
const last = text => text.split(/\r?\n/).filter(l => l && l[0] !== '#').pop();

export async function probe(url, ms = 8000) {
  const bad = fail => ({ ok: false, fail });
  try {
    const a = await get(url, ms);
    if (!a.ok) { await a.body?.cancel(); return bad('http ' + a.status); }
    if (!open(a)) { await a.body?.cancel(); return bad('locked to its own site'); }
    if (a.url.startsWith('http:')) return bad('insecure');
    if (+a.headers.get('content-length') > 3e6) { await a.body?.cancel(); return bad('not a playlist'); }
    const master = await a.text();
    if (!/^\s*#EXTM3U/.test(master)) return bad('not a playlist');
    const vars = [...master.matchAll(/#EXT-X-STREAM-INF:([^\n]*)\n\s*([^#\s][^\n]*)/g)].map(m => ({ a: m[1], u: m[2].trim() }));
    const codecs = [...new Set(vars.flatMap(v => ((v.a.match(/CODECS="([^"]+)"/) || [])[1] || '').split(',')).map(s => s.trim()).filter(Boolean))];
    const h = Math.max(0, ...vars.map(v => +(v.a.match(/RESOLUTION=\d+x(\d+)/) || [])[1] || 0));
    if (codecs.length && codecs.some(c => /^(hvc1|hev1|dvh)/.test(c)) && !codecs.some(c => /^avc/.test(c))) return bad('format browsers lack');
    let media = a.url, text = master;
    if (vars.length) {
      media = new URL(vars[0].u, a.url).href;
      const b = await get(media, ms);
      if (!b.ok) { await b.body?.cancel(); return bad('variant ' + b.status); }
      if (!open(b)) { await b.body?.cancel(); return bad('locked to its own site'); }
      text = await b.text(); media = b.url;
    }
    if (/SAMPLE-AES|widevine|edef8ba9|com\.apple\.streamingkeydelivery/i.test(text + master)) return bad('copy protected');
    if (/#EXT-X-ENDLIST/.test(text)) return bad('not live');
    const seg = last(text);
    if (!seg) return bad('empty');
    const s = await get(new URL(seg, media).href, ms, { headers: { Range: 'bytes=0-199' } });
    await s.body?.cancel();
    if (!s.ok) return bad('segment ' + s.status);
    if (!open(s)) return bad('locked to its own site');
    if (new URL(seg, media).protocol !== 'https:') return bad('insecure');
    return { ok: true, h, audioOnly: codecs.length > 0 && !codecs.some(c => /^(avc|hvc|hev|vp|av01)/.test(c)), cc: /CLOSED-CAPTIONS="|TYPE=SUBTITLES|TYPE=CLOSED/.test(master), media, seg };
  } catch (e) { return bad(e.name === 'TimeoutError' ? 'timed out' : 'unreachable'); }
}

/** True when the playlist has moved on since `seg` was its newest piece. */
export async function moving(p) {
  try { const r = await get(p.media); if (!r.ok) return false; return last(await r.text()) !== p.seg; } catch { return false; }
}

export async function pool(items, size, fn) {
  let i = 0; const out = new Array(items.length);
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}
