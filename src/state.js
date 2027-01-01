// The reader's settings, saved on the device.
import { read, write } from './storage.js';
import { RENAMED } from './listen/reciters.js';
import { CITIES, isTown, methodNear } from './prayer/cities.js';
import { MUEZZINS, muezzinOf } from './prayer/voices.js';

const KEY = 'mushaf-prefs-v1';
export const prefs = {
  lang: '', theme: 'auto', page: 1, mode: null, readCtx: 'read', tr: 'fr1', tf: 'mukhtasar-fr', showAr: true, showPh: false, showTr: false, showTajweed: false,
  arSize: 30, txtSize: 17, tfScale: 1, marks: [], verseMarks: [],
  reciter: 'mp3q.alafasy', verseRepeat: 1, rangeRepeat: 1, gap: 0, speed: 1, follow: true, chain: true, hifzBy: 'verses', omraTawaf: 0, omraSai: 0,
  prayerCity: '', prayerTown: {}, prayerMethod: 'BEL', prayerMethodCustom: false, prayerMadhab: 'shafi', prayerGps: null, prayerNotifs: false, prayerAsked: false,
  adhan: 'off', muezzin: MUEZZINS[0].id, // 'off': a plain notification; 'short': only the first takbirs; 'full'
  tips: [], // those already seen (ui/tips.js)
  weather: true, // the card of the home screen follows the weather
  tasbih: { what: 'subhan', goal: 33, n: 0 }, // goal 0: none
  recites: false, // has already recited in a session: the model that listens is got ready as soon as one opens
  revise: 0, // the page of the free revision; 0: where one reads
  names: { known: [], on: '' }, // the names of Allah learnt (their transliteration), and the day of the last one
  compass: false, // iPhone: allowed once, asked again without our button
  rev: 6,
};
export async function loadPrefs() {
  const saved = await read(KEY, {});
  Object.assign(prefs, saved);
  if (!saved.rev) prefs.readCtx = 'read'; // before rev 1, the tafsir was ticked without having been chosen
  // before rev 2, Brussels was set without having been chosen: ask, unless the prayer reminders are in use
  if (!(saved.rev >= 2) && prefs.prayerCity === 'brussels' && !prefs.prayerGps && !prefs.prayerNotifs) prefs.prayerCity = '';
  // before rev 5, the times could be set on those of a mosque: back to the calculation of the country, as its button did
  const tuned = !(saved.rev >= 5) && (prefs.prayerMethod === 'Custom' || Object.keys(prefs.prayerAdjust || {}).length > 0);
  if (tuned) { prefs.prayerMethodCustom = false; prefs.prayerMethod = 'BEL'; }
  for (const k of ['prayerAngles', 'prayerAdjust', 'woke']) delete prefs[k];
  // before rev 4, France was at 12° and a border town could have the method of the country next to it; before rev 6, the Netherlands
  // and Germany had that of Belgium, and Tunisia, Algeria and Morocco the most common one: only a method the reader chose stays
  if (!(saved.rev >= 6) && !prefs.prayerMethodCustom) {
    const gps = prefs.prayerGps, city = CITIES.find(c => c.id === prefs.prayerCity), own = prefs.prayerTown;
    if (gps) prefs.prayerMethod = methodNear(gps.lat, gps.lng, gps.town?.cc);
    else if (city) prefs.prayerMethod = city.method;
    else if (isTown(own) && own.name) prefs.prayerMethod = methodNear(own.lat, own.lng, own.cc);
  }
  if (Object.hasOwn(RENAMED, prefs.reciter)) prefs.reciter = RENAMED[prefs.reciter];
  if (!isTown(prefs.prayerTown)) prefs.prayerTown = {};
  repairAdhan();
  prefs.rev = 6;
}
// a muezzin taken out of the list: the first one instead
function repairAdhan() {
  if (!['off', 'short', 'full'].includes(prefs.adhan)) prefs.adhan = 'off';
  prefs.muezzin = muezzinOf(prefs.muezzin).id;
}
export const save = () => write(KEY, prefs);
