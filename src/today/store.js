// The reader's journey: active days, daily path, khatma, personal notes, reminder. Saved on the device.
import { read, write } from '../storage.js';
import { day } from '../memo/dashboard.js';

const KEY = 'mushaf-journey-v1';
export const emptyJourney = () => ({ days: [], path: { s: 1, a: 1, n: 3, done: '' }, khatma: null, notes: {}, reminder: { on: false, time: '08:00' } });
export const journey = emptyJourney();
export async function loadJourney() { Object.assign(journey, emptyJourney(), await read(KEY, {})); }
export const saveJourney = () => write(KEY, journey);
export function markActive() {
  const today = day();
  if (!journey.days.includes(today)) journey.days.push(today);
  saveJourney();
}
