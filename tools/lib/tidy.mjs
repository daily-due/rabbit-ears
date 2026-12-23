// Gives community channels clear names, sensible categories and one entry each.
import { flat } from './epg.mjs';

// Local stations are listed by call sign. Checked against the picture on 22 Dec 2026.
const STATIONS = `ABC.us@KTRKTV=ABC 13 Houston,TX|ABC.us@WWAY=ABC 3 Wilmington,NC|CBS.us@KIROTV=KIRO 7 Seattle,WA|ABC.us@KITV=KITV 4 Honolulu,HI|NBC.us@KNTV=NBC Bay Area,CA|Roar.us@KOKITV=FOX 23 Tulsa,OK
NBC.us@KRISTV=KRIS 6 Corpus Christi,TX|Fox.us@KRIV=FOX 26 Houston,TX|Fox.us@KSAZTV=FOX 10 Phoenix,AZ|NBC.us@KSBY=KSBY 6 San Luis Obispo,CA|NBC.us@KSHBTV=KSHB 41 Kansas City,MO|Fox.us@KTBC=FOX 7 Austin,TX
NBC.us@KXASTV=NBC 5 Dallas–Fort Worth,TX|NBC.us@WBTSCD=NBC 10 Boston,MA|CBS.us@WDEFTV=News 12 Chattanooga,TN|MNT.us@WFLD=FOX 32 Chicago,IL|Fox.us@WFTXTV=FOX 4 Fort Myers,FL|Fox.us@WHBQTV=FOX 13 Memphis,TN
CBS.us@WHIOTV=WHIO 7 Dayton,OH|Fox.us@WITI=FOX 6 Milwaukee,WI|CBS.us@WJAXTV=Action News Jax Jacksonville,FL|Fox.us@WNYW=FOX 5 New York,NY|NBC.us@WPTVTV=WPTV 5 West Palm Beach,FL|NBC.us@WPXI=WPXI 11 Pittsburgh,PA
ABC.us@WSOCTV=WSOC 9 Charlotte,NC|WSOCNow.us=WSOC 9 Charlotte,NC|Fox.us@WDRB=WDRB 41 Louisville,KY|NBC.us@WKYC=WKYC 3 Cleveland,OH|CBS.us@WCBITV=WCBI 4 Columbus,MS|PBS.us@WJXT=News4JAX Jacksonville,FL
NBC.us@WMGTTV=41 NBC Macon,GA|Fox.us@WXXVTV=WXXV 25 Gulfport,MS|ABC.us@WTVQDT=ABC 36 Lexington,KY|WCOT.us=WCOT 13 Tallahassee,FL|NBC.us@WVIT=NBC Connecticut Hartford,CT`;
const BY_ID = new Map(STATIONS.split(/[|\n]/).map(x => { const [id, v] = x.split('='), [n, st] = v.split(','); return [id, { n, st, g: 'Local' }]; }));

const BY_NAME = new Map(`Fox 25 Boston=Boston 25,MA,Local|NBC 5 Chicago Live News=NBC 5 Chicago,IL,Local|Lake Havasu City 4=Lake Havasu City 4,AZ,Community|Pac-12 Insider=Pac-12 Insider,,Sports|Wine Watches & Whiskey=Wine Watches & Whiskey,,Lifestyle|Sony KAL Hindi=Sony KAL Hindi,,Drama|Dungeon TV=Dungeon TV,,Anime & gaming|World Channel WGTV=World Channel,,Nature & history|World Channel KOCE-TV=World Channel,,Nature & history|World Channel=World Channel,,Nature & history|beIN SPORTS XTRA en Espanol=beIN SPORTS XTRA en Español,,En español|Runtime Espanol=Runtime Español,,En español|KQED-DT2=KQED Plus,CA,Community|KVIE-DT2=PBS KVIE 2,CA,Community|WEDQ-DT4=WEDQ Tampa,FL,Community|WMPT-DT2=MPT2 Create,MD,Food & home
PBS KCET=PBS KCET Los Angeles,CA,Community|KPVM Prime TV25=KPVM 25 Pahrump,NV,Community|KPVM AWE Plus=AWE Plus,,Lifestyle|KPVM Newsmax 2=Newsmax 2,,News|TV4=TV4 Bullhead City,AZ,Community|Channel 10=Channel 10 Santa Paula,CA,Community
W14DK-D 14.1 TV Delmarva=TV Delmarva,DE,Community|W14DK-D 14.2 NEWSNET=TV Delmarva 2,DE,Community|WATC-DT 57.1=WATC 57 Atlanta,GA,Faith|Atlanta's 57 WATC TOO 57.2=WATC TOO Atlanta,GA,Faith|WVVH-CD 18.1=WVVH Hamptons TV,NY,Community
WGGS-TV 16.1=WGGS 16 Greenville,SC,Faith|KTOO 360TV 3=KTOO 360TV,AK,Community|WCETV Digital Channel 31.8=WCETV 31.8,,Community|KIIO-LD 10.4=KIIO 10.4 Los Angeles,CA,Community|WWON-TV Channel 48=WWON 48,,Community|KCKS-LD 25.3=Ace TV,,Lifestyle
MetaleitorTV=Metaleitor TV,,En español|A&E: Crime 360=Crime 360,,Crime|AMC: ALLBLK Gems=ALLBLK Gems,,Drama|AMC: All Reality We TV=All Reality We TV,,Reality|AMC: Portlandia=Portlandia,,Comedy|AMC: The Walking Dead Universe=The Walking Dead Universe,,Sci-fi & horror
The Price is Right: Drew Carey=The Price Is Right: Drew Carey,,Game shows|Top Stories by Newsy=Scripps News Top Stories,,News|CMC-USA Country Music Channel=CMC USA,,Music|Movies! KPVM-LD=Movies!,,Movies|Story Television WCIU-TV=Story Television,,Nature & history
Nashua ETV Channel 22 Nashua NH=Nashua ETV Channel 22,NH,Community|Nashua GTV Channel 16 Nashua NH=Nashua GTV Channel 16,NH,Community|CNN en Espanol=CNN en Español,,En español|Love Nature en Espanol=Love Nature en Español,,En español
The Pet Collective Spain=The Pet Collective en Español,,En español|Radio y Television Marti=Martí Noticias,,En español|Yu-Gi-Oh! en espanol=Yu-Gi-Oh! en Español,,En español|CBN Espanol=CBN Español,,En español|Daystar TV Espanol=Daystar Español,,En español|RAV Espanol=RAV Español,,En español`
  .split(/[|\n]/).map(x => { const [k, v] = x.split('='), [n, st, g] = v.split(','); return [flat(k), { n, st, g }]; }));

// Paid, unofficial, or a second copy of something already listed.
const DROP = /^(MBC (1|3|4|5|Drama|Masr|Action) USA|The Weather Channel|KZTV-DT1|WGGS-DT2|WSLF-LD 35\.1|WSBS-DT1|Botflix Radioo|Fail ?Army International|FailArmy|The Pet Collective International|Bloomberg TV (Asia Live|EMEA Live|US Live|US Politics)|MovieSphere Gold WFXT|SBN TV Global|Scientology Network \w+-TV)/i;

const ABROAD = { Poland: 'PL', UK: 'GB', AU: 'AU', Australia: 'AU', Italy: 'IT', Sweden: 'SE', India: 'IN', Canada: 'CA', 'Canada West': 'CA', China: 'CN', Pakistan: 'PK' };

const GROUPS = [
  ['Comedy', /^adult swim|johnny carson|lol! network|^roar$|people are awesome|camera smile/i],
  ['Game shows', /price is right|quiz show|game show/i],
  ['Crime', /crime|on patrol|mystery tv|deadly women|cops\b/i],
  ['Reality', /^judge|dr\.? phil|undercover boss|reality|dog the bounty|binge$/i],
  ['Sci-fi & horror', /^comet$|dark matter|doctor who|scares by shudder|frightflix|watch it scream|spoopy/i],
  ['Food & home', /homes under|antiques road|design network|flowers tv|cooking|chef/i],
  ['Nature & history', /mythbusters|story television|true history|atlas|^fnx$|magellan|popular science|pet collective|drone|bark tv/i],
  ['Movies', /^(hi-yah|asiancrush|shout! factory|24 hour free|classic cinema|tribeca|charge!)/i],
  ['News', /^(ntd|cbn news|rtvi|amu tv|diya|newsmax|bloomberg|local now|now ?media|america's voice|real america)/i],
  ['Faith', /church|gospel|bible|christ|faith|ministr|pure flix|impact network|his glory|vbs tv|sent tv|lighting lives|spirit|walk tv|tbn|spark tv/i],
  ['Music', /classic arts|music|vevo|radio .*fm|botflix/i],
  ['Kids', /pbs kids|meTV toons|kidsflix|babyfirst|smurf|sonic|hasbro/i],
  ['Anime & gaming', /anime|pinball|yu-gi-oh/i],
  ['Sports', /motorsport|pickleball|golf|racing|vsin|poker|boxing/i],
  ['Community', /^bx |access|community|public|educational|government|municipal|council|county|\bchannel \d|city (tv|channel)|citytv|\btv ?\d+$|akaku|olelo|can tv|media center|pac\b|batv|rvtv|mrvtv|sfgovtv|atxn|big (civic|community)|nashua|natick|concord tv|scvtv|cctv|civic|town of|village of|phillycam|(huntington|palm) beach|(cerritos|carlsbad|lompoc|gilroy|midpen|mcn6|cvtv|hctv|fresno|detroit channel|berks|pocono|willamette|wcetv|pacific coast|vegas life|tele boston|monterey|akaku|tin tv|hmong|payam|kajou|ganj|filam|galxy|global ?world|rcsd|rancho|sound view)/i],
];

/** Returns null to drop the channel, or its corrected fields. `abroad` sends it to another country's list. */
export function tidy(c, st, group) {
  if (DROP.test(c.n)) return null;
  const fix = BY_ID.get(c.id) || BY_NAME.get(flat(c.n));
  if (fix) return { n: fix.n, st: fix.st || st, g: fix.g || group };
  const away = c.n.match(/^(.+?) (Poland|UK|AU|Australia|Italy|Sweden|India|Canada West|Canada|China|Pakistan)$/);
  if (away) return { n: away[1], abroad: ABROAD[away[2]] };
  let n = c.n.replace(/ Televsion\b/, ' Television').replace(/^Fox (?=\d)/, 'FOX ').replace(/\s+[KW][A-Z]{2,3}(-(TV|LD|DT\d?|CD\d?|LP))$/, '').replace(/\s*,?\s([A-Z]{2})$/, (m, s) => s === st ? '' : m).trim();
  const g = c.l === 'spa' ? 'En español' : group === 'Local' ? group : GROUPS.find(([, re]) => re.test(n))?.[0] || group;
  return { n, st, g };
}

/** Joins entries that share a name, or numbers them when they are different channels. */
export function merge(list) {
  const by = new Map(), out = [];
  for (const c of list) {
    const k = flat(c.n) + '|' + (c.st || ''), old = by.get(k);
    if (!old) { by.set(k, c); out.push(c); continue; }
    const host = u => u.split('/')[2];
    if (c.g === 'Community' && old.u.some(u => c.u.some(x => host(x) === host(u)))) { let i = 2; while (by.has(flat(c.n + ' ' + i) + '|' + (c.st || ''))) i++; c.n += ' ' + i; by.set(flat(c.n) + '|' + (c.st || ''), c); out.push(c); }
    else old.u = [...new Set([...old.u, ...c.u])].slice(0, 3);
  }
  return out;
}

// Samsung names its categories in each country's language.
const WORLD = [
  ['News', /news|nachricht|actualit|notici|뉴스|시사/i], ['Kids', /kids|niños|jeunesse|bambini|어린이/i], ['Sports', /sport|deporte|fußball|calcio|auto & motor|스포츠|motor/i],
  ['Movies', /movie|film|cin[eé]|영화/i], ['Crime', /crim/i], ['Comedy', /comed/i], ['Music', /mus[iu]|음악|relax/i], ['Anime & gaming', /anime/i], ['Ambiance', /ambian/i], ['Game shows', /game show/i],
  ['Sci-fi & horror', /sci-?fi/i], ['Reality', /reality|réalité/i], ['Nature & history', /doku|docu|nature|infotain/i], ['Food & home', /food|cocina|gastron|cucina|home/i], ['Faith', /devotion/i], ['Drama', /seri|séri|telenovela|드라마/i],
];
export const worldGroup = g => WORLD.find(([, re]) => re.test(g))?.[0] || 'Entertainment';
