// Daily reading, personal notes and reminder. Saved on the device.
import { read, write } from '../storage.js';
import { prefs } from '../state.js';
import { day } from '../memo/dashboard.js';
import { newDay, newReading, upgrade } from './logic.js';

const KEY = 'mushaf-journey-v1';
export const emptyJourney = () => ({ reading: null, notes: {}, reminder: { on: false, time: '08:00' } });
export const journey = emptyJourney();
// Older versions also saved `days`, `path` and `khatma`: they are left as they are.
export async function loadJourney() {
  Object.assign(journey, emptyJourney(), await read(KEY, {}));
  if (journey.reading) journey.reading = upgrade(journey.reading);
}
export const saveJourney = () => write(KEY, journey);

// a khatma of the previous version goes on from the page it had reached
export const fromKhatma = k => (k?.read >= 0 && k.read < 604 ? k.read + 1 : 0);

// the reading of the current day; the portion moves on when a new day begins
export function reading() {
  const r = journey.reading || newReading(fromKhatma(journey.khatma) || prefs.page, day());
  const today = newDay(r, day());
  if (!today.set) return today; // a suggestion, until the reader chooses
  if (today !== journey.reading) { journey.reading = today; saveJourney(); }
  return today;
}
export function setReading(change) {
  journey.reading = { ...reading(), ...change };
  saveJourney();
  document.dispatchEvent(new Event('reading'));
}
