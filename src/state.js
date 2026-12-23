// The reader's settings, saved on the device.
import { read, write } from './storage.js';

const KEY = 'mushaf-prefs-v1';
export const prefs = {
  lang: '', page: 1, mode: null, readCtx: 'tafsir', tr: 'fr2', tf: 'mukhtasar-fr', showAr: true, showPh: false, showTr: false, showTajweed: false,
  arSize: 30, txtSize: 17, tfScale: 1, marks: [], verseMarks: [],
  reciter: 'ar.alafasy', verseRepeat: 1, rangeRepeat: 1, gap: 0, speed: 1, follow: true, madhhab: 'maliki',
  prayerCity: 'brussels', prayerMethod: 'BEL', prayerMethodCustom: false, prayerMadhab: 'shafi', prayerGps: null, prayerNotifs: false, kidPrayers: null,
};
export async function loadPrefs() { Object.assign(prefs, await read(KEY, {})); }
export const save = () => write(KEY, prefs);
