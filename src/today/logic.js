// Pure rules of the daily reading (no page, no storage). Tested by tests/logic.mjs.
export const PAGES = 604;
const wrap = p => (p - 1 + PAGES) % PAGES + 1; // the last page is followed by the first

// r: { goal, date, from, at, set }: `set` once the reader has chosen it (only a suggestion before); pages a day, current day, its first page, page where the reader stopped.
// The page where the reader stopped is still to be read: only those before it count.
export const newReading = (page, date) => ({ goal: 2, date, from: page, at: page });
const read = r => wrap(r.at - r.from + 1) - 1;
export const newDay = (r, date) => (r.date === date ? r : { ...r, date, from: r.at });
export function portion(r) {
  const pages = Array.from({ length: r.goal }, (_, i) => wrap(r.from + i)), count = Math.min(r.goal, read(r));
  return { pages, to: pages.at(-1), count, done: count === r.goal };
}
export const finish = r => ({ ...r, at: wrap(r.from + r.goal) });
// The reader goes from page `last` to `page`: the place follows page after page, back and forth, and anywhere in the
// portion of the day. A page opened elsewhere (search, index, bookmark) does not move it.
export function moveTo(r, page, last) {
  const ahead = wrap(page - r.from + 1) - 1;
  const step = last === r.at && (page === r.at + 1 || (page === r.at - 1 && read(r) > 0));
  return page !== r.at && (step || ahead <= r.goal) ? { ...r, at: page } : r;
}
// readings saved by older versions listed the pages read: { goal, start, date, from, read }
// or had no `set`: the suggestion was 2 pages a day, any other number was chosen
export function upgrade({ goal, date, from, at, set, read: pages = [] }) {
  if (!at) for (at = from; pages.includes(at) && wrap(at + 1) !== from;) at = wrap(at + 1);
  return { goal, date, from, at, set: set ?? goal !== 2 };
}

// Surahs read in full, beside the daily reading. g: { s, every: 'once' | 'friday' | 'day', date, at, done }.
// Like the daily reading, the page `at` is still to be read.
export const EVERY = ['once', 'friday', 'day'];
export const isFriday = date => new Date(date + 'T12:00').getDay() === 5;
export const surahDue = (g, date) => g.every !== 'friday' || isFriday(date);
export const newSurah = (s, every, date, first) => ({ s, every, date, at: first, done: false });
/** The same surah on a new day: from its beginning if it is read again, gone (null) if it was to be read once and is finished. */
export function surahDay(g, date, first) {
  if (g.date === date) return g;
  if (g.every === 'once') return g.done ? null : { ...g, date };
  return newSurah(g.s, g.every, date, first);
}
/** The reader goes from page `last` to `page`. opened: the surah was opened from its own button, any of its pages counts. */
export function moveSurah(g, page, last, [first, end], opened) {
  if (g.done || page === g.at) return g;
  if (last === end && page === end + 1 && g.at === end) return { ...g, done: true };
  const step = last === g.at && Math.abs(page - g.at) === 1;
  return page >= first && page <= end && (opened || step) ? { ...g, at: page } : g;
}
