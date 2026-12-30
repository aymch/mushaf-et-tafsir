// Pure rules of "Mon parcours": the flame and the summaries (no page, no storage). Tested by tests/logic.mjs.
// days: { 'YYYY-MM-DD': { p, v, h, x } }: pages read, verses learned, memorisation worked on, day of rest (flame paused).
// p and v can fall below zero when a page or a verse of another day is taken back: they then count for nothing.
const DAY = 864e5;
export const numberOf = iso => Math.round(Date.parse(iso + 'T00:00:00Z') / DAY);
export const isoOf = n => new Date(n * DAY).toISOString().slice(0, 10);
export const active = d => Boolean(d && (d.p > 0 || d.v > 0 || d.h));

const SPARED = 7; // one missed day in so many does not put the flame out
/** 'on', 'rest' or '' for a day given by its number. pause: the day the flame was paused, or ''. */
export const stateOf = (days, pause) => n => {
  const d = days[isoOf(n)];
  return active(d) ? 'on' : d?.x || (pause && n >= numberOf(pause)) ? 'rest' : '';
};
// active days up to `end`, going back until the flame was out
function back(state, end) {
  for (let n = end, count = 0, missed = Infinity; ; n--) {
    const s = state(n);
    if (s === 'on') count++;
    else if (!s) {
      if (missed - n < SPARED || !state(n - 1)) return count;
      missed = n;
    }
  }
}
/** The flame: { count, best, lit }. Today never puts it out: there is still time. */
export function flame(days, today, pause = '') {
  const now = numberOf(today), state = stateOf(days, pause), lit = state(now) === 'on';
  const count = back(state, lit || pause ? now : now - 1);
  const best = Object.keys(days).filter(k => active(days[k])).reduce((max, k) => Math.max(max, back(state, numberOf(k))), count);
  return { count, best, lit };
}
/** The flame is lit again: the days without anything since the pause become days of rest. */
export function rested(days, pause, today) {
  const out = { ...days };
  for (let n = numberOf(pause); n < numberOf(today); n++) { const k = isoOf(n); if (!active(out[k])) out[k] = { ...out[k], x: 1 }; }
  return out;
}
export const UNITS = ['week', 'month', 'year'];
/** First day of the period, `offset` periods away from today (-1: the one before), and of the next one. Weeks begin on Monday. */
export function period(unit, today, offset = 0) {
  const n = numberOf(today), [y, m] = today.split('-').map(Number), first = (yy, mm) => Math.round(Date.UTC(yy, mm, 1) / DAY);
  if (unit === 'week') { const from = n - (new Date(n * DAY).getUTCDay() + 6) % 7 + 7 * offset; return [from, from + 7]; }
  return unit === 'month' ? [first(y, m - 1 + offset), first(y, m + offset)] : [first(y + offset, 0), first(y + offset + 1, 0)];
}
/** What was done: { from, to, bars, p, v, on }, a bar for each day, or for each month of a year. */
export function summary(days, unit, today, offset = 0) {
  const [from, end] = period(unit, today, offset), bars = [];
  for (let n = from; n < end; n++) {
    const k = isoOf(n), d = days[k];
    if (unit !== 'year' || k.endsWith('-01')) bars.push({ n, p: 0, v: 0, on: 0 });
    const bar = bars.at(-1);
    bar.p += Math.max(0, d?.p || 0); bar.v += Math.max(0, d?.v || 0); bar.on += active(d) ? 1 : 0;
  }
  const sum = key => bars.reduce((t, b) => t + b[key], 0);
  return { from, to: end - 1, bars, p: sum('p'), v: sum('v'), on: sum('on') };
}
