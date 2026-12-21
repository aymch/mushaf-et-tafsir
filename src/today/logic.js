// Pure date and progress rules (no page, no storage). Tested by tests/logic.mjs.
export const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const daysBetween = (from, to) => Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 864e5);

// consecutive active days; today still counts as open until it is over
export function streak(days, today) {
  const set = new Set(days);
  let d = set.has(today) ? today : addDays(today, -1), n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

// daily path: n verses at a time, never across two surahs
export const portion = (path, length) => ({ s: path.s, a: path.a, b: Math.min(length, path.a + path.n - 1) });
export function nextStart(path, length) {
  const { b } = portion(path, length);
  return b < length ? { s: path.s, a: b + 1 } : { s: path.s % 114 + 1, a: 1 };
}

// khatma: reading the 604 pages in k.days days, spreading what is left over the days left
export const PAGES = 604;
export function khatmaToday(k, today) {
  const base = k.base?.date === today ? k.base.read : k.read;
  const daysLeft = Math.max(1, k.days - Math.max(0, daysBetween(k.start, today)));
  const to = Math.min(PAGES, base + Math.ceil((PAGES - base) / daysLeft));
  return { from: Math.min(PAGES, base + 1), to, daysLeft, done: k.read >= to, finished: k.read >= PAGES, late: daysBetween(k.start, today) >= k.days };
}
export function khatmaRead(k, page, today) {
  const base = k.base?.date === today ? k.base : { date: today, read: k.read };
  return { ...k, base, read: Math.min(PAGES, Math.max(0, page)) };
}
