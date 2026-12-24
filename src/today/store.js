// Daily reading, personal notes and reminder. Saved on the device.
import { read, write } from '../storage.js';
import { prefs } from '../state.js';
import { newDay, newReading, readingDay } from './logic.js';

const KEY = 'mushaf-journey-v1';
export const emptyJourney = () => ({ reading: null, notes: {}, reminder: { on: false, time: '08:00' } });
export const journey = emptyJourney();
// Older versions also saved `days`, `path` and `khatma`: they are left as they are.
export async function loadJourney() { Object.assign(journey, emptyJourney(), await read(KEY, {})); }
export const saveJourney = () => write(KEY, journey);

// a khatma of the previous version goes on from the page it had reached
export const fromKhatma = k => (k?.read >= 0 && k.read < 604 ? k.read + 1 : 0);

// the reading of the current day; the portion moves on when a new day begins
export function reading() {
  const now = Date.now();
  const r = journey.reading || newReading(fromKhatma(journey.khatma) || prefs.page, readingDay(now, '05:00'));
  const today = newDay(r, readingDay(now, r.start));
  if (today !== journey.reading) { journey.reading = today; saveJourney(); }
  return today;
}
export function setReading(change) {
  journey.reading = { ...reading(), ...change };
  saveJourney();
  document.dispatchEvent(new Event('reading'));
}
