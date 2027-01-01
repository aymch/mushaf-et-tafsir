// Pure rules of the daily reading (no page, no storage). Tested by tests/logic.mjs.
export const PAGES = 604;
const wrap = p => (p - 1 + PAGES) % PAGES + 1; // the last page is followed by the first

// r: { goal, date, from, at, set }: `set` once the reader has chosen it (only a suggestion before); pages a day, current day, its first page, page where the reader stopped.
// By hizb or juz’: also u ('hizb' or 'juz'), n quarters of hizb a day, from quarter q (0 to 239); goal and from follow.
// The page where the reader stopped is still to be read: only those before it count.
export const newReading = (page, date) => ({ goal: 2, date, from: page, at: page });
export const read = r => wrap(r.at - r.from + 1) - 1;
/** bounds(q, n): { from, goal } of the n quarters of hizb that begin with quarter q, of the 240. */
export function newDay(r, date, bounds) {
  if (r.date === date) return r;
  if (!r.u) return { ...r, date, from: r.at };
  // by hizb or juz’: the same one until it is finished, then the next; further if the reader went further
  for (let next = { ...r, date }; ;) {
    const more = read(next) - next.goal;
    if (more < 0) return next;
    const q = next.q + next.n < 240 ? next.q + next.n : 0, part = bounds(q, next.n);
    next = { ...next, q, ...part, at: more ? next.at : part.from }; // the page shared by two hizb is read again
    if (!more) return next;
  }
}
export function portion(r) {
  const pages = Array.from({ length: r.goal }, (_, i) => wrap(r.from + i)), count = Math.min(r.goal, read(r));
  return { pages, to: pages.at(-1), count, done: count === r.goal };
}
// Read freely, in any order (Al-Kahf on a Friday, what one knows by heart): from FREE pages in a day they count, and the goal of
// the day is reached, whatever it is; the place of the daily reading does not move. Asked by the author; both numbers are said in
// i18n.js (readOnly, tipFree, pcNote, surahHint). A surah of the programme with as many pages, once finished, reaches it too.
export const FREE = 5;
export const STAY = 60000; // ms before the reader, at least: a page only passed by is not read
export const freeCount = n => (n < FREE ? 0 : n);
/** This page was already read today with the daily reading. */
export const readToday = (r, page) => Boolean(r.set) && wrap(page - r.from + 1) - 1 < read(r);
/** These pages hold the whole surah; its first one is not asked for: it often has only the first verses, read in a moment. */
export const covers = (pages, [first, last]) => last > first && Array.from({ length: last - first }, (_, i) => first + 1 + i).every(p => pages.includes(p));
/** When to remind of a reading left unfinished: each evening to come, today included unless it is done. time: "22:00". */
export function evenings(now, days, time, done) {
  const [h, m] = time.split(':').map(Number), at = d => new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h, m);
  // one already past would be shown at once
  return Array.from({ length: days }, (_, d) => at(d)).filter((x, d) => x - now > 10000 && !(d === 0 && done));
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
export function upgrade({ goal, date, from, at, set, read: pages = [], u, n, q }) {
  if (!at) for (at = from; pages.includes(at) && wrap(at + 1) !== from;) at = wrap(at + 1);
  return { goal, date, from, at, set: set ?? goal !== 2, ...(u && { u, n, q }) };
}

// Surahs read beside the daily reading, in full or verses a to b only. g: { s, every: 'once' | 'friday' | 'day', date, at, done, a, b }.
// Like the daily reading, the page `at` is still to be read.
export const EVERY = ['once', 'friday', 'day'];
export const isFriday = date => new Date(date + 'T12:00').getDay() === 5;
export const surahDue = (g, date) => g.every !== 'friday' || isFriday(date);
export const newSurah = (s, every, date, first, a, b) => ({ s, every, date, at: first, done: false, ...(a && { a, b }) });
export const surahKey = g => (g.a ? `${g.s}:${g.a}-${g.b}` : g.s);
export const KAHF = 18;
/** On Fridays Al-Kahf is in the programme by itself (asked by the author), `auto`: for that day only. Not for whoever took it out (off). */
export const withKahf = (list, date, first, off) => off || !isFriday(date) || list.some(g => surahKey(g) === KAHF) ? list : [...list, { ...newSurah(KAHF, 'friday', date, first), auto: true }];
/** The same surah on a new day: from its beginning if it is read again, gone (null) if it was to be read once and is finished. */
export function surahDay(g, date, first) {
  if (g.date === date) return g;
  if (g.auto) return null; // put back by withKahf on a Friday
  if (g.every === 'once') return g.done ? null : { ...g, date };
  return newSurah(g.s, g.every, date, first, g.a, g.b);
}
/** The reader, who opened this surah from its own button, goes from page `last` to `page`: any of its pages counts. */
export function moveSurah(g, page, last, [first, end]) {
  if (g.done || page === g.at) return g;
  if (last === end && page === end + 1 && g.at === end) return { ...g, done: true };
  return page >= first && page <= end ? { ...g, at: page } : g;
}
