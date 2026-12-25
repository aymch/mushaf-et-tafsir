// Daily reading, personal notes and reminder. Saved on the device.
import { read, write } from '../storage.js';
import { prefs } from '../state.js';
import { day } from '../memo/dashboard.js';
import { core } from '../data.js';
import { newDay, newReading, newSurah, surahDay, upgrade } from './logic.js';

const KEY = 'mushaf-journey-v1';
export const emptyJourney = () => ({ reading: null, surahs: [], notes: {}, reminder: { on: false, time: '08:00' } });
export const journey = emptyJourney();
// Older versions also saved `days`, `path` and `khatma`: they are left as they are.
export async function loadJourney() {
  Object.assign(journey, emptyJourney(), await read(KEY, {}));
  if (journey.reading) journey.reading = upgrade(journey.reading);
}
export const saveJourney = () => write(KEY, journey);

// a khatma of the previous version goes on from the page it had reached
export const fromKhatma = k => (k?.read >= 0 && k.read < 604 ? k.read + 1 : 0);

// the reading of the current day; the portion moves on when a new day begins
export function reading() {
  const r = journey.reading || newReading(fromKhatma(journey.khatma) || prefs.page, day());
  const today = newDay(r, day());
  if (!today.set) return today; // a suggestion, until the reader chooses
  if (today !== journey.reading) { journey.reading = today; saveJourney(); }
  return today;
}
export function setReading(change) {
  journey.reading = { ...reading(), ...change };
  saveJourney();
  document.dispatchEvent(new Event('reading'));
}

// surahs read in full, beside the daily reading
export const today = () => day();
export const span = s => [core.vp[s - 1][0], core.vp[s - 1].at(-1)]; // first and last page
export function surahs() {
  const now = journey.surahs.map(g => surahDay(g, day(), span(g.s)[0])).filter(Boolean);
  if (now.length !== journey.surahs.length || now.some((g, i) => g !== journey.surahs[i])) { journey.surahs = now; saveJourney(); }
  return journey.surahs;
}
function putSurahs(list) {
  journey.surahs = list;
  saveJourney();
  document.dispatchEvent(new Event('reading'));
}
export function addSurah(s, every) {
  const old = surahs().find(g => g.s === s); // the same surah again: only when it is read changes
  putSurahs(old && !old.done ? surahs().map(g => (g === old ? { ...g, every } : g)) : [...surahs().filter(g => g !== old), old ? { ...old, every } : newSurah(s, every, day(), span(s)[0])]);
}
export const removeSurah = s => putSurahs(surahs().filter(g => g.s !== s));
export const setSurah = (s, change) => putSurahs(surahs().map(g => (g.s === s ? { ...g, ...change } : g)));
