// Daily reading, personal notes and reminder. Saved on the device.
import { read, write } from '../storage.js';
import { prefs } from '../state.js';
import { day } from '../memo/dashboard.js';
import { core, surah, surahName, verseIndex } from '../data.js';
import { HIZB_QUARTERS } from '../hizb.js';
import { t } from '../i18n.js';
import { label, verseOf } from '../memo/passage.js';
import { tally } from '../parcours/log.js';
import { KAHF, covers, freeCount, isFriday, newDay, newReading, newSurah, portion, surahDay, surahDue, surahKey, upgrade, withKahf } from './logic.js';

const KEY = 'mushaf-journey-v1';
export const emptyJourney = () => ({ reading: null, free: null, surahs: [], noKahf: false, notes: {}, evening: { on: true, time: '21:00' } });
export const journey = emptyJourney();
// Older versions also saved `days`, `path` and `khatma`: they are left as they are.
export async function loadJourney() {
  Object.assign(journey, emptyJourney(), await read(KEY, {}));
  if (journey.reading) journey.reading = upgrade(journey.reading);
  delete journey.reminder; // the one of the morning, taken out of the app
}
export const saveJourney = () => write(KEY, journey);

// a khatma of the previous version goes on from the page it had reached
export const fromKhatma = k => (k?.read >= 0 && k.read < 604 ? k.read + 1 : 0);

/** Pages of n quarters of hizb, from quarter q (0 to 239), up to the end of the Quran at most. */
export function bounds(q, n) {
  const first = i => verseIndex(...HIZB_QUARTERS[i]), from = verseOf(first(q))[2];
  return { from, goal: (q + n < 240 ? verseOf(first(q + n) - 1)[2] : 604) - from + 1 };
}
export const SIZE = { hizb: 4, juz: 8 }; // in quarters of hizb
/** "Hizb 5", "Juz’ 1 – 2", "Hizb 5, 2ᵉ moitié". */
export function unitName({ u, n, q }, short = false) {
  const size = SIZE[u], i = Math.floor(q / size) + 1, name = `${t(u + 'Word')} ${i}`;
  if (n > size) return `${name} – ${Math.min(240 / size, i + n / size - 1)}`;
  return n === size || short ? name : `${name}, ${t(n * 2 === size ? 'unitHalf' : 'unitQuarter')(q % size / n)}`;
}

// the reading of the current day; the portion moves on when a new day begins
export function reading() {
  const r = journey.reading || newReading(fromKhatma(journey.khatma) || prefs.page, day());
  const today = newDay(r, day(), bounds);
  if (!today.set) return today; // a suggestion, until the reader chooses
  if (today !== journey.reading) { journey.reading = today; saveJourney(); }
  return today;
}
export function setReading(change) {
  journey.reading = { ...reading(), ...change };
  saveJourney();
  document.dispatchEvent(new Event('reading'));
}

// the pages read freely today (track.js), saved as { date, pages }
export const freePages = () => (journey.free?.date === day() ? journey.free.pages : []);
/** The goal of the day as it stands: portion() of the daily reading, `free`, the pages read freely once they count, and `beside`,
    the surahs of the programme finished today that are long enough (asked by the author: Al-Kahf on a Friday). */
export function dayGoal() {
  const p = portion(reading()), free = freeCount(freePages().length), beside = surahs().filter(g => g.done && freeCount(surahPages(g)));
  return { ...p, free, beside, done: p.done || free > 0 || beside.length > 0 };
}
export function addFree(page) {
  const before = freePages(), pages = [...before, page];
  if (before.includes(page)) return;
  journey.free = { date: day(), pages };
  tally({ p: freeCount(pages.length) - freeCount(before.length) });
  // a surah to read today, read this way: its pages are counted already
  if (freeCount(pages.length)) journey.surahs = surahs().map(g => (!g.done && surahDue(g, day()) && covers(pages, span(g)) ? { ...g, done: true } : g));
  saveJourney();
  document.dispatchEvent(new Event('reading'));
}

// surahs, or some of their verses, read beside the daily reading
export const today = () => day();
export const span = ({ s, a = 1, b = surah(s)[3] }) => [core.vp[s - 1][a - 1], core.vp[s - 1][b - 1]]; // first and last page
export const surahLabel = g => (g.a ? label(g) : surahName(g.s));
export function surahs() {
  let now = journey.surahs.map(g => surahDay(g, day(), span(g)[0])).filter(Boolean);
  if (core) now = withKahf(now, day(), span({ s: KAHF })[0], journey.noKahf).map(g => (g.auto && !g.done && covers(freePages(), span(g)) ? { ...g, done: true } : g));
  if (now.length !== journey.surahs.length || now.some((g, i) => g !== journey.surahs[i])) { journey.surahs = now; saveJourney(); }
  return journey.surahs;
}
function putSurahs(list) {
  journey.surahs = list;
  saveJourney();
  document.dispatchEvent(new Event('reading'));
}
export function addSurah(s, every, a, b) {
  const fresh = newSurah(s, every, day(), span({ s, a, b })[0], a, b), old = surahs().find(g => surahKey(g) === surahKey(fresh));
  if (surahKey(fresh) === KAHF) journey.noKahf = false;
  // the same again: only when it is read changes, unless it was finished
  putSurahs(old && (!old.done || old.auto) ? surahs().map(g => (g === old ? { ...g, every, auto: undefined } : g)) : [...surahs().filter(g => g !== old), fresh]);
}
// k: see surahKey
export function removeSurah(k) {
  const left = surahs().filter(g => surahKey(g) !== k);
  if (k === KAHF && (isFriday(day()) || surahs().some(g => g.s === k && g.every === 'friday'))) journey.noKahf = true; // it would come back by itself
  putSurahs(left);
}
const surahPages = g => { const [first, last] = span(g); return g.done ? last - first + 1 : g.at - first; };
export function setSurah(k, change) {
  const old = surahs().find(g => surahKey(g) === k), next = { ...old, ...change };
  if (!old) return;
  if (next.every !== old.every) delete next.auto; // chosen by the reader from now on
  tally({ p: surahPages(next) - surahPages(old) });
  putSurahs(surahs().map(g => (g === old ? next : g)));
}
