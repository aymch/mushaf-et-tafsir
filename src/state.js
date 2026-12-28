// The reader's settings, saved on the device.
import { read, write } from './storage.js';
import { RENAMED } from './listen/reciters.js';
import { CITIES, isTown, methodNear } from './prayer/cities.js';
import { MUEZZINS, muezzinOf } from './prayer/voices.js';

const KEY = 'mushaf-prefs-v1';
export const prefs = {
  lang: '', theme: 'auto', page: 1, mode: null, readCtx: 'read', tr: 'fr2', tf: 'mukhtasar-fr', showAr: true, showPh: false, showTr: false, showTajweed: false,
  arSize: 30, txtSize: 17, tfScale: 1, marks: [], verseMarks: [],
  reciter: 'mp3q.alafasy', verseRepeat: 1, rangeRepeat: 1, gap: 0, speed: 1, follow: true, chain: true, hifzBy: 'verses', omraTawaf: 0, omraSai: 0,
  prayerCity: '', prayerTown: {}, prayerMethod: 'BEL', prayerMethodCustom: false, prayerMadhab: 'shafi', prayerAngles: [], prayerAdjust: {}, prayerGps: null, prayerNotifs: false, prayerAsked: false,
  adhan: 'off', muezzin: MUEZZINS[0].id, // 'off': a plain notification; 'short': only the first takbirs; 'full'
  tips: [], // those already seen (ui/tips.js)
  weather: true, woke: 0, // the card of the home screen: follows the weather; when the app was first opened that day
  rev: 4,
};
export async function loadPrefs() {
  const saved = await read(KEY, {});
  Object.assign(prefs, saved);
  if (!saved.rev) prefs.readCtx = 'read'; // before rev 1, the tafsir was ticked without having been chosen
  // before rev 2, Brussels was set without having been chosen: ask, unless the prayer reminders are in use
  if (!(saved.rev >= 2) && prefs.prayerCity === 'brussels' && !prefs.prayerGps && !prefs.prayerNotifs) prefs.prayerCity = '';
  // before rev 3, 'BEL' was the angle of 15°: margins set on it stay on it
  if (!(saved.rev >= 3) && prefs.prayerMethod === 'BEL' && Object.keys(prefs.prayerAdjust || {}).length) prefs.prayerMethod = 'A15';
  // before rev 4, France was at 12° and a border town could have the method of the country next to it: only a method the reader chose stays
  if (!(saved.rev >= 4) && !prefs.prayerMethodCustom) {
    const gps = prefs.prayerGps, city = CITIES.find(c => c.id === prefs.prayerCity);
    if (gps) prefs.prayerMethod = methodNear(gps.lat, gps.lng, gps.town?.cc);
    else if (city) prefs.prayerMethod = city.method;
  }
  if (Object.hasOwn(RENAMED, prefs.reciter)) prefs.reciter = RENAMED[prefs.reciter];
  if (!isTown(prefs.prayerTown)) prefs.prayerTown = {};
  repairAdhan();
  prefs.rev = 4;
}
// a muezzin taken out of the list: the first one instead
export function repairAdhan() {
  if (!['off', 'short', 'full'].includes(prefs.adhan)) prefs.adhan = 'off';
  prefs.muezzin = muezzinOf(prefs.muezzin).id;
}
export const save = () => write(KEY, prefs);
