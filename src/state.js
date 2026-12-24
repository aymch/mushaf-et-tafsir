// The reader's settings, saved on the device.
import { read, write } from './storage.js';

const KEY = 'mushaf-prefs-v1';
export const prefs = {
  lang: '', page: 1, mode: null, readCtx: 'read', tr: 'fr2', tf: 'mukhtasar-fr', showAr: true, showPh: false, showTr: false, showTajweed: false,
  arSize: 30, txtSize: 17, tfScale: 1, marks: [], verseMarks: [],
  reciter: 'ar.alafasy', verseRepeat: 1, rangeRepeat: 1, gap: 0, speed: 1, follow: true, omraTawaf: 0, omraSai: 0,
  prayerCity: 'brussels', prayerMethod: 'BEL', prayerMethodCustom: false, prayerMadhab: 'shafi', prayerGps: null, prayerNotifs: false,
  rev: 1,
};
export async function loadPrefs() {
  const saved = await read(KEY, {});
  Object.assign(prefs, saved);
  if (!saved.rev) prefs.readCtx = 'read'; // before rev 1, the tafsir was ticked without having been chosen
}
export const save = () => write(KEY, prefs);
