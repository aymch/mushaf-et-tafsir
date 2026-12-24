// Which invocations suit the moment, from the prayer that comes next. Tested by tests/logic.mjs.
import { dayNumber } from '../home/verses.js';
import { DUA_THEMES } from './data.js';

const MOMENTS = {
  sunrise: ['morning', 'duaMorning'], dhuhr: ['morning', 'duaMorning'],
  maghrib: ['evening', 'duaEvening'], isha: ['evening', 'duaEvening'],
  fajr: ['sleep', 'duaSleep'], // from ‘Isha to Fajr
};
// Another one comes first each day. Between Dhuhr and ‘Asr there is none: null.
export function momentDuas(next, date) {
  if (!MOMENTS[next]) return null;
  const [id, title] = MOMENTS[next];
  let { items } = DUA_THEMES.find(x => x.id === id);
  if (id === 'sleep') items = items.slice(0, 1); // the second one is said on waking up
  const first = dayNumber(date) % items.length;
  return { id, title, items: [...items.slice(first), ...items.slice(0, first)] };
}
