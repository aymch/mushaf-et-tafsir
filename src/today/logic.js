// Pure rules of the daily reading (no page, no storage). Tested by tests/logic.mjs.
export const PAGES = 604;
// A page counts as read after 20 s on screen, or 5 s when the reader then turns to the next one.
// Less than that is leafing through.
export const SECONDS_TO_READ = 20, SECONDS_BEFORE_NEXT = 5;
const after = p => p % PAGES + 1; // the last page is followed by the first
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// the day a moment belongs to, when days begin at `start` ("05:00"): 2 a.m. is still the day before
export function readingDay(now, start) {
  const [h, m] = start.split(':').map(Number), d = new Date(now);
  if (d.getHours() * 60 + d.getMinutes() < h * 60 + m) d.setDate(d.getDate() - 1);
  return iso(d);
}

// r: { goal, start, date, from, read }: pages a day, when days begin, current day, its first page, pages read in it
export const newReading = (page, date) => ({ goal: 2, start: '05:00', date, from: page, read: [] });
export function nextPage(r) { // the first page not read yet
  let p = r.from;
  for (let i = 0; i < PAGES && r.read.includes(p); i++) p = after(p);
  return p;
}
export const newDay = (r, date) => (r.date === date ? r : { ...r, date, from: nextPage(r), read: [] });
export const readPage = (r, page) => (r.read.includes(page) ? r : { ...r, read: [...r.read, page] });
export function portion(r) {
  const pages = [r.from];
  while (pages.length < r.goal) pages.push(after(pages.at(-1)));
  const count = pages.filter(p => r.read.includes(p)).length;
  return { pages, to: pages.at(-1), count, done: count === pages.length };
}
