// What was read and learned each day, saved on the device. Filled by the readings of the programme (today/store.js, track.js)
// and by the memorisation (memo/dashboard.js); reading freely counts as in the programme, from a few pages a day on; revising freely does not.
import { day } from '../memo/dashboard.js';
import { read, write } from '../storage.js';
import { active, rested, streak } from './rules.js';

const KEY = 'mushaf-log-v1';
export const log = { days: {}, pause: '' };
export async function loadLog() { Object.assign(log, await read(KEY, {})); }
function saved() {
  write(KEY, log);
  document.dispatchEvent(new Event('log'));
}
/** Adds to the current day: p pages, v verses (less than zero: taken back), h: worked on the memorisation. */
export function tally({ p = 0, v = 0, h = 0 }) {
  const k = day(), old = log.days[k] || {};
  if (!p && !v && (!h || old.h)) return;
  const now = { ...old, ...(p && { p: (old.p || 0) + p }), ...(v && { v: (old.v || 0) + v }), ...(h && { h: 1 }) };
  log.days[k] = now;
  if (log.pause && active(now)) goOn(); else saved();
}
export const streakNow = () => streak(log.days, day(), log.pause);
export function pause() { log.pause = day(); saved(); }
export function goOn() { log.days = rested(log.days, log.pause, day()); log.pause = ''; saved(); }
