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
