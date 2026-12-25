// The reader's settings, saved on the device.
import { read, write } from './storage.js';

const KEY = 'mushaf-prefs-v1';
export const prefs = {
  lang: '', theme: 'auto', page: 1, mode: null, readCtx: 'read', tr: 'fr2', tf: 'mukhtasar-fr', showAr: true, showPh: false, showTr: false, showTajweed: false,
  arSize: 30, txtSize: 17, tfScale: 1, marks: [], verseMarks: [],
  reciter: 'ar.alafasy', verseRepeat: 1, rangeRepeat: 1, gap: 0, speed: 1, follow: true, chain: true, hifzBy: 'verses', omraTawaf: 0, omraSai: 0,
  prayerCity: '', prayerMethod: 'BEL', prayerMethodCustom: false, prayerMadhab: 'shafi', prayerAngles: [], prayerAdjust: {}, prayerGps: null, prayerNotifs: false, prayerAsked: false,
  rev: 3,
};
export async function loadPrefs() {
  const saved = await read(KEY, {});
  Object.assign(prefs, saved);
  if (!saved.rev) prefs.readCtx = 'read'; // before rev 1, the tafsir was ticked without having been chosen
  // before rev 2, Brussels was set without having been chosen: ask, unless the prayer reminders are in use
  if (!(saved.rev >= 2) && prefs.prayerCity === 'brussels' && !prefs.prayerGps && !prefs.prayerNotifs) prefs.prayerCity = '';
  // before rev 3, 'BEL' was the angle of 15°: margins set on it stay on it
  if (!(saved.rev >= 3) && prefs.prayerMethod === 'BEL' && Object.keys(prefs.prayerAdjust || {}).length) prefs.prayerMethod = 'A15';
  prefs.rev = 3;
}
export const save = () => write(KEY, prefs);
