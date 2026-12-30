// What a passage asks for today: its parts (verses or pages) spread over the days left. Pure rules, tested by tests/logic.mjs.
const WEEK = 7;
/**
 * all: the parts of the passage, in order; now: those known; had: those already known this morning, so that the share of the day
 * does not grow as it is learned. days: until the date, today included; 0 or less: no date, or a date gone by. pages: followed page by page.
 * -> today: the parts of the day, learned or not (more if the reader went further); left: those still to learn;
 *    every: 1, or one page every so many days.
 */
export function share(all, now, had, days, pages = false) {
  const kept = all.filter(x => had.includes(x) && now.includes(x)), rest = all.length - kept.length;
  const won = all.filter(x => now.includes(x) && !had.includes(x));
  const over = days > 0 ? days : pages ? rest : WEEK; // without a date to keep: a page a day, or a week for the verses
  const n = rest && Math.max(1, Math.ceil(rest / over));
  const left = all.filter(x => !now.includes(x)).slice(0, Math.max(0, n - won.length));
  return { today: all.filter(x => won.includes(x) || left.includes(x)), left, every: pages && rest && over > rest ? Math.floor(over / rest) : 1 };
}
/** Numbers in a row put together: 3, 4, 5, 9 -> [[3, 5], [9, 9]]. */
export function runs(numbers) {
  const out = [];
  for (const x of numbers) { if (out.length && out.at(-1)[1] === x - 1) out.at(-1)[1] = x; else out.push([x, x]); }
  return out;
}
