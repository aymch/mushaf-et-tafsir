// The reader's settings, saved on the device.
import { read, write } from './storage.js';

const KEY = 'mushaf-prefs-v1';
export const prefs = {
  lang: '', page: 1, mode: null, tr: 'fr2', tf: 'mukhtasar-fr', showAr: true, showPh: true, showTr: true,
  arSize: 30, txtSize: 17, tfScale: 1, marks: [],
  reciter: 'ar.alafasy', verseRepeat: 1, rangeRepeat: 1, gap: 0, speed: 1, follow: true,
};
export async function loadPrefs() { Object.assign(prefs, await read(KEY, {})); }
export const save = () => write(KEY, prefs);
