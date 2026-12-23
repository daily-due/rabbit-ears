// Decides which streams from the community list are fit to include.
//
// The list mixes broadcasters' own free streams with copies of paid channels.
// We keep the first kind and drop the second:
//   1. Subscription networks are dropped by name, wherever they are hosted.
//   2. A server caught carrying a subscription network is dropped entirely.
//   3. Relays, bare IP addresses and streams needing spoofed headers are dropped.

export const hostOf = u => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };

export const baseOf = h => {
  const q = h.split('.');
  return q.length > 2 && q[q.length - 1].length === 2 && q[q.length - 2].length <= 3 ? q.slice(-3).join('.') : q.slice(-2).join('.');
};

const isIp = h => /^\d+(\.\d+){3}$/.test(h);

// Networks sold by subscription.
const PAY = new RegExp('^(' + [
  'espn', 'hbo', 'max\\b', 'cinemax', 'showtime', 'starz', 'mgm\\+', 'epix', 'the movie channel', 'flix\\b',
  'disney', 'nickelodeon', 'nick jr', 'nicktoons', 'teennick', 'nick\\b', 'mtv', 'vh1', 'cmt\\b', 'bet\\b', 'bet her',
  'comedy central', 'paramount network', 'tv land', 'logo\\b', 'cartoon network', 'cartoonito', 'boomerang', 'adult swim',
  'tnt\\b', 'tbs\\b', 'trutv', 'tcm\\b', 'turner classic', 'hln\\b', 'cnn\\b', 'discovery', 'animal planet', 'tlc\\b',
  'investigation discovery', 'hgtv', 'food network', 'cooking channel', 'travel channel', 'own\\b', 'science channel',
  'motortrend', 'a&e', 'ae\\b', 'history\\b', 'h2\\b', 'lifetime', 'lmn\\b', 'fyi\\b', 'vice\\b', 'amc\\b', 'bbc america', 'bbc (one|two|three|four)', 'ifc\\b',
  'sundance', 'we tv', 'fx\\b', 'fxx', 'fxm', 'national geographic', 'nat geo', 'freeform', 'usa network', 'syfy', 'bravo\\b',
  'e!', 'oxygen', 'cnbc', 'msnbc', 'ms now', 'golf channel', 'fox news', 'fox business', 'fox sports', 'fox life', 'fs1', 'fs2',
  'big ten', 'sec network', 'acc network', 'nfl network', 'nfl redzone', 'nba tv', 'mlb network', 'nhl network', 'tennis channel',
  'cbs sports network', 'hallmark', 'game show network', 'reelz', 'axs tv', 'fuse\\b', 'yes network', 'nesn', 'msg\\b', 'marquee sports',
  'willow\\b', 'outdoor channel', 'sportsman channel', 'american heroes', 'destination america', 'crime \\+ investigation',
  'bein', 'sky (sport|cinema|atlantic|max|showcase|one|two|crime|nature|documentaries|witness|comedy|arts|uno|calcio|action|premium)',
  'dazn', 'canal\\+', 'cine\\+', 'ocs\\b', 'tnt sports', 'eurosport', 'supersport', 'ziggo', 'viaplay', 'viasat', 'tv ?1000', 'v (sport|film|series)',
  'star (sports|plus|gold|movies|world|bharat|channel|premium|action|life|jalsha|pravah|vijay|maa|suvarna|utsav)', 'sony (sab|max|ten|sports|pix|entertainment|wah|yay|channel|bbc|marathi|aath)',
  'zee\\b', 'zee (tv|cinema|cafe|anmol|bangla|marathi|tamil|telugu|kannada|punjabi)', '&(tv|pictures|prive|flix|xplor)', 'colors\\b', 'sun tv', 'sun music', 'gemini tv', 'ktv\\b.*india', 'asianet(?! news)', 'jalsha',
  'dsports', 'directv', 'win sports', 'tyc sports', 'axn', 'warner (channel|tv)', 'universal (tv|channel|cinema|premiere)', 'studio universal',
  'cinecanal', 'golden\\b', 'tooncast', 'film ?& ?arts', 'telecine', 'premiere\\b', 'sportv', 'combate', 'gnt\\b', 'multishow', 'megapix', 'space\\b',
  'polsat', 'tvn\\b', 'tvn ?24', 'canal plus', 'eleven sports', 'sport tv', 'sporttv', 'movistar', 'premier sports', 'arena sport', 'nova sport', 'digi (sport|24|animal|life|world)', 'orange sport', 'prima sport',
  'setanta', 'match!', 'sportsnet', 'tsn\\b', 'the sports network', 'bitme', 'distrito comedia', 'tudn', 'afizzionados', 'dreamworks',
  'baby ?tv', 'ducktv', 'jimjam', 'minimax', 'tlnovelas', 'unicable', 'de pelicula', 'pasiones', 'viendomovies', 'diema', 'kino(premium|hit|svidanie|semya|seriya|mix|komediya)',
  'itv\\b', 'channel 4', 'channel 5', 'e4\\b', 'film4', 'more4', 'dave\\b', 'gold\\b', 'alibi\\b', 'u&', 'rtl', 'rtlup', 'vox\\b', 'prosieben', 'sat\\.?1', 'kabel eins', 'sixx', 'tele 5', 'dmax', 'nitro\\b', 'n-tv',
  'tf1', 'm6\\b', 'w9\\b', '6ter', 'tmc\\b', 'tfx', 'paris premiere', 'teva\\b', 'gulli', 'rmc (sport|story|decouverte)',
].join('|') + ')', 'i');

// Free channels that happen to share a name with a paid network.
const FREE = /xtra|fast\b|the ocho|: |adult swim (aqua|black jesus|channel 5|dream corp|infomercial|last stream|metalocalypse|off the air|primal|rick|robot|samurai|the eric|the venture|your pretty)|fox news radio|cnbc (arabiya|awaaz|bajar|tv18)|cnn (headlines|originals|en espanol|fast)|amc (en espanol|thrillers)|e! keeping|hallmark movies & more|bet pluto|vice (tv )?(fast|on)|universal (movies|monsters)|discovery (life )?turbo tv|fox sports news|mtv lebanon|mtv (guyana|chontales|uutiset)|colors rishtey americas|history (hit|365)|nick pluto|gold(en)? (tv|radio|coast)|space ?(tv|city)|dave tv/i;

// Commercial hosts used by real broadcasters. A paid name here only drops that one channel.
const SHARED = new Set(('amagi.tv akamaized.net akamaihd.net akamai.net cloudfront.net wurl.tv wurl.com streamlock.net wowza.com amazonaws.com frequency.stream getpublica.com '
  + 'uplynk.com google.com doubleclick.net bozztv.com cablecast.tv telvue.com swagit.com champds.com streamhoster.com infomaniak.com edgenextcdn.net 5centscdn.com mncdn.com msvdn.net '
  + 'mdstrm.com ercdn.net stingray.com b-cdn.net otteravision.com ottera.tv castr.net tulix.tv cdn77.org sofast.tv transmit.live roku.com tubi.io tubi.video nbcuni.com turner.com foxnews.com '
  + 'brightcove.com brightcovecdn.com azureedge.net fastly.net fastly-edge.com jwplayer.com jwpcdn.com vimeocdn.com livestream.com cbsnews.com cbsivideo.com pbs.org pbskids.org bloomberg.com france24.com '
  + 'getaj.net rtve.es trt.com.tr dps.live rudo.video mjunoon.tv kwikmotion.com vidgyor.com planetcast.in wmncdn.net daioncdn.net radiohub.hr muzickatv.mk oxygenmusic.hu').split(' '));

// Resellers, relays and pay-service feeds.
const DENY = new Set(('tangotv.in pishow.tv smartplaytv.in ottlive.co.in yuppcdn.net vgcdn.net livelegitpro.in cdn-redge.media redge.media antik.sk uplink.kz freem3u.xyz dethich.pw thaimomo.com thestream.cyou '
  + 'televizor-24-tochka.ru rostelekom-tv.xyz tvkaista.net hopslan.com ranapkz.site nxplay.com.br boldmss.com netplaygo.com.br enhdtv.com iptvperu.tv workers.dev pages.dev githubusercontent.com github.io '
  + 'gitlab.io alwaysdata.net duckdns.org tinyurl.com bit.ly mjh.nz c.mjh.nz jmp2.uk vip.hr v2h-cdn.com pdtvhd.com ncare.live live247stream.com giatvcdn.com aynaott.com onnethn.com sattvgo.com.br '
  + 'tvzamora.com rundle.tv siar.us warnermediacdn.com klowdtv.com omxx.net cammonitorplus.net wns.live alticeusa.net univisionnow.com tvnow247.today rezofoot.tv iptv-24.net mangeinde4.lat vercel.app '
  + 'onrender.com herokuapp.com netlify.app glitch.me repl.co deno.dev fly.dev whiplash.cc thatsoretro.com vcdn.fyi twc-tv.com ngrok.io ngrok-free.app hf.space srvif.com otcnet.ru gpcdn.net lgtvplus.tv').split(' '));

const SHADY = /(^|[.-])(iptv|m3u|m3u8|restream|xtream|freetv|cccam|sat4k|premiumtv)([.-]|\d|$)/i;

/** Splits candidate streams into keep and drop, with a reason for every drop. */
export function vet(list) {
  const drop = [], keep = [], tainted = new Set();
  for (const s of list) {
    const b = baseOf(hostOf(s.url));
    if (PAY.test(s.name) && !FREE.test(s.name) && !SHARED.has(b)) tainted.add(b);
  }
  for (const s of list) {
    const h = hostOf(s.url), b = baseOf(h);
    const why = !/^https:/.test(s.url) ? 'insecure link'
      : isIp(h) ? 'bare IP address'
      : s.headers ? 'needs spoofed headers'
      : /\.mpd(\?|$)/.test(s.url) ? 'unsupported format'
      : DENY.has(b) || DENY.has(h) || SHADY.test(h) ? 'reseller or relay'
      : PAY.test(s.name) && !FREE.test(s.name) ? 'paid network'
      : tainted.has(b) ? 'server also carries paid networks'
      : '';
    why ? drop.push({ ...s, why }) : keep.push(s);
  }
  return { keep, drop };
}
