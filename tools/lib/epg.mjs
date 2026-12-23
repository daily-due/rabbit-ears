// Reads XMLTV schedules and tidies titles so a show has one name everywhere.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(/x/i.test(e[1]) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m).replace(/\s+/g, ' ').trim();

export const stamp = s => {
  const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-])?(\d\d)?(\d\d)?/.exec(s || '');
  if (!m) return 0;
  const t = Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6] || 0) / 1000;
  return m[7] ? t - (m[7] === '-' ? -1 : 1) * (m[8] * 3600 + m[9] * 60) : t;
};

const attr = (s, k) => (s.match(new RegExp(k + '="([^"]*)"')) || [])[1] || '';

export function xmltv(xml, from, to) {
  const channels = new Map(), progs = new Map();
  for (const m of xml.matchAll(/<channel id="([^"]+)">([\s\S]*?)<\/channel>/g))
    channels.set(m[1], { name: decode((m[2].match(/<display-name[^>]*>([^<]*)/) || [])[1] || ''), logo: decode((m[2].match(/<icon src="([^"]*)/) || [])[1] || '') });
  for (const m of xml.matchAll(/<programme ([^>]*)>([\s\S]*?)<\/programme>/g)) {
    const s = stamp(attr(m[1], 'start')), e = stamp(attr(m[1], 'stop'));
    if (e <= from || s >= to || e <= s) continue;
    const g = t => decode((m[2].match(new RegExp('<' + t + '(?: [^>]*)?>([^<]*)')) || [])[1] || '');
    const id = attr(m[1], 'channel');
    if (!progs.has(id)) progs.set(id, []);
    progs.get(id).push({
      s, e, t: g('title'), sub: g('sub-title'), d: g('desc'), rate: g('value').replace(/^(N\/?A|N\/?R|UR|Not Rated|Unrated)$/i, ''),
      img: decode((m[2].match(/<icon src="([^"]*)/) || [])[1] || ''),
      ep: (m[2].match(/<episode-num system="onscreen">([^<]*)/) || [])[1] || '',
      cats: [...m[2].matchAll(/<category>([^<]*)/g)].map(x => decode(x[1])),
    });
  }
  for (const l of progs.values()) l.sort((a, b) => a.s - b.s);
  return { channels, progs };
}

/** Drops overlaps so each channel shows one thing at a time. */
export const straighten = l => l.reduce((kept, p) => { if (p.e - p.s < 20 * 3600 && !(kept.length && p.s < kept[kept.length - 1].e - 60)) kept.push(p); return kept; }, []);   // days-long entries are placeholders

// Channels that run one show around the clock. Their listings often name only the episode.
const SOLO = Object.fromEntries(`Law & Order|Chicago Med|Designated Survivor|Las Vegas|Nashville|Drop Dead Diva|Dawson's Creek|Felicity|Wildfire|Heartland|Baywatch|Nash Bridges|21 Jump Street|Degrassi
Forged In Fire|The Amazing Race|Hell's Kitchen|Storage Wars: LA|Pawn Stars|Wipeout Xtra=Wipeout|American Ninja Warrior|Fear Factor|The Challenge|Survivor|America's Got Talent|American Pickers by History=American Pickers
Ice Road Truckers|Ax Men|Alone By History=Alone|Project Runway|Dallas Cowboys Cheer=Dallas Cowboys Cheerleaders: Making the Team|Wicked Tuna|Death Valley Days|Wanted: Dead or Alive|Lassie|Little House on the Prairie
The Brady Bunch|Murder, She Wrote|Midsomer Murders|I Survived…|Dr. G: Medical Examiner|World’s Most Evil Killers|60 Days In by A&E=60 Days In|The First 48|To Catch a Smuggler|Locked Up Abroad|Dateline 24/7=Dateline
48 Hours|ABC 20/20=20/20|Live PD Presents|COPS|Forensic Files|Cold Case Files|Unsolved Mysteries|The New Detectives|Kitchen Nightmares|Bondi Rescue|Little Women: LA|Dance Moms|Jersey Shore|Teen Mom|Bad Girls Club|Bring It!
Love & Hip Hop|Scare Tactics|Cheaters|Operation Repo|Dog the Bounty Hunter|Untold Stories of the ER|Intervention by A&E=Intervention|Hoarders by A&E=Hoarders|Duck Dynasty|Swamp People|Mountain Men|Life Below Zero
Property Brothers|Tiny House Nation|This Old House|PBS Antiques Roadshow=Antiques Roadshow|Antiques Roadshow UK|America's Test Kitchen|Top Gear|Hot Ones|Mr. Bean Animated=Mr. Bean|Anger Management|Portlandia|The Conners
According to Jim|Family Ties|Saved by the Bell|Just for Laughs GAGS|America’s Funniest Home Videos|Mystery Science Theater 3000|Price is Right=The Price Is Right|Let's Make A Deal Classic=Let's Make a Deal|Supermarket Sweep
Deal or No Deal|Wild 'N Out|Family Feud|Family Feud Classic=Family Feud|Celebrity Name Game|The Bob Ross Channel=The Joy of Painting|The Judge Judy Channel=Judge Judy|Divorce Court|Ghost Hunters|Van Helsing|Z Nation|Tales from the Crypt
Alfred Hitchcock Presents|The Curse of Oak Island|The UnXplained with William Shatner=The UnXplained|Ancient Aliens|Naruto|Sailor Moon|Hunter x Hunter|JoJo's Bizarre Adventure|Dog Whisperer|Lucky Dog|The Yorkshire Vet
The Incredible Dr. Pol|Mayday: Air Disaster|Sesame Street|Caillou|Johnny Test|Pokémon|Yu-Gi-Oh|Power Rangers|Teletubbies|Caso Cerrado|El Señor de los Cielos|Escape Perfecto|In Depth with Graham Bensinger|The Jim Rome Show
Biography: The Icons=Biography|Modern Marvels Presented by History=Modern Marvels|The Hills/Laguna Beach=The Hills|Letterman TV=Letterman|Conan O'Brien TV=Conan|Emeril Lagasse Channel=Emeril|MeatEater|Donut|Crime 24/7
A&E Alaska State Troopers=Alaska State Troopers|A&E Live PD: Greatest Shifts=Live PD: Greatest Shifts|Monster Jam|Grizzy and the Lemmings|Sonic The Hedgehog|The Lone Ranger|Columbo|Star Trek|MacGyver|The Love Boat|Dr. Quinn, Medicine Woman
The Twilight Zone|Jane the Virgin|CSI|NCIS|Matlock|Perry Mason|Gunsmoke|Bonanza|The Rifleman|Walker, Texas Ranger|Cheers|Frasier|Happy Days|Hogan's Heroes|The Carol Burnett Show|I Love Lucy|The Andy Griffith Show`
  .split(/[|\n]/).map(x => { const [k, v] = x.split('='); return [flat(k), v || k]; }));

export function flat(s) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['’.…!]/g, '').replace(/[^\p{L}\p{N}:]+/gu, ' ').replace(/ ?: ?/g, ': ').trim().replace(/^the /, '');
}

const KEEP_CAPS = /^(COPS|NCIS|CSI|UFC|NFL|NBA|MLB|NHL|MMA|PFL|TV|ABC|CBS|NBC|PBS|BBC|CBC|WWE|TNA|ESPN|NASCAR|NHRA|PGA|DP|FIFA|UEFA|SNL|AFV|TMZ|ET|ER|UK|LA|USA|US|LFA|VHS|DIY|FBI|SWAT|MSG|NESN|II|III|IV|VI|VII|VIII|IX|XI|WWII|HD|4K)$/;
const calm = t => /[a-z]/.test(t) || !/[A-Z].*\s.*[A-Z]/.test(t) || t.length < 7 ? t
  : t.split(' ').map((w, i) => KEEP_CAPS.test(w.replace(/[^A-Z0-9]/g, '')) ? w : i && /^(A|AN|AND|OF|THE|IN|ON|TO|FOR|WITH|AT|BY|OR)$/.test(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase()).join(' ');

/** Listings that name no show at all, such as "Episode 4" or an internal file name. */
export const vague = t => /^(episode|ep\.?|season|part|chapter)\s*#?\d+$|^#[\d-]+$|^fallback(\b|_)|-live-\d{6}/i.test(t.trim());
const ALSO = { 'dateline nbc': 'Dateline', afv: 'America’s Funniest Home Videos', 'thomas and friends': 'Thomas & Friends' };
const neat = t => t.replace(/\s*[([](english[^)\]]*|dubbed|subtitulado|cc|hd)[)\]]\s*$/i, '').replace(/^["“](.+)["”]$/, '$1').replace(/\s\d{6}[A-Z]{2}$/, '')
  .replace(/\s*\|\s*(F(U(L(L.*)?)?)?)?$/i, '').replace(/\s*[-–:|]\s*$/, '').replace(/^(.{4,}): \1$/i, '$1').trim();

/** Splits a listing into the show and the episode. */
export function name(p, channel) {
  let t = calm(neat(p.t)) || channel, sub = p.sub.trim();
  if (vague(t)) { const n = /^ep/i.test(t) && t.match(/\d+$/); if (n && !sub) sub = 'Episode ' + n[0]; t = channel; }
  t = /^The F\.B\.I\.$/.test(t) ? 'The F.B.I. (1965)' : ALSO[flat(t)] || t;
  const solo = SOLO[flat(channel)], num = t.match(/^(.{3,}?)[\s,]+(?:EP?\.?\s?|Ep\.?\s?|Episode\s)(\d+)$/);
  if (num) { sub = sub || 'Episode ' + num[2]; t = num[1]; }
  if (solo && flat(t) === flat(solo)) t = solo;
  else if (solo) {
    const f = flat(t), s = flat(solo);
    if (f.startsWith(s) && /^[:\s-]/.test(t.slice(solo.length))) sub = sub || t.slice(solo.length).replace(/^[\s:–-]+/, '');
    else if (!f.includes(s) && !s.includes(f)) sub = sub ? t + ': ' + sub : t;
    else if (sub === '' && f.length > s.length + 3) sub = t;
    t = solo;
  } else if (/^pbs kids$/i.test(channel) && !sub && /: /.test(t)) { sub = t.slice(t.indexOf(': ') + 2); t = t.slice(0, t.indexOf(': ')); }
  if (flat(sub) === flat(t)) sub = '';
  const ep = (p.ep.match(/^S0*(\d+)E0*(\d+)$/i) || []).slice(1);
  return { t: t.slice(0, 110), sub: sub.slice(0, 110), ep: ep.length && +ep[0] && +ep[1] ? `S${ep[0]} E${ep[1]}` : '' };
}

/** Loose form of a channel name, for spotting the same channel on two services. */
export const same = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/&/g, 'and').replace(/^the /, '')
  .replace(/\b(by|presented by) (aande|history|lionsgate|stingray|dust|alter|spotify|a and e)\b/g, '').replace(/\b(pluto tv|filmrise|hd|sd|us|usa|tv|channel|network|24 ?\/ ?7|247|vault)\b/g, '').replace(/[^a-z0-9]/g, '');
