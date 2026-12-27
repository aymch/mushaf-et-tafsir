// The weather where the user is, for the home screen (its card, and the sky beside the date): Open-Meteo.com (free without ads, CC BY 4.0, docs/DROITS.md).
// Only the position rounded to 0.1 degree (about 10 km) is sent, and nothing if prefs.weather is off.
// One answer covers the 12 hours to come: the card goes on without a connection. Given to the home screen by src/more.js.
import { read, write } from '../storage.js';

const KEY = 'mushaf-weather-v1'; // a copy of the last answer, not part of the backup
const HOUR = 3600e3, FRESH = HOUR / 2, FIELDS = ['weather_code', 'wind_gusts_10m', 'temperature_2m', 'is_day'];
const round = x => Math.round(x * 10) / 10;

// codes of the World Meteorological Organization
function kindOf([code, gust, temp]) {
  if (code >= 95) return 'storm';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if (gust >= 50) return 'wind'; // km/h
  return temp >= 32 ? 'heat' : '';
}
// the drawing of the sky (index.html)
function drawingOf([code, , , day]) {
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 51) return 'rain';
  if (code >= 45) return 'fog';
  if (code === 3) return 'cloud';
  return code === 2 ? (day ? 'cloudsun' : 'cloudmoon') : day ? 'sun' : 'moon';
}
/** What the sky is like: { kind, since (hours it has lasted), heavy, sun, stars, drawing, temp (°C) }, or null if it is not known. */
export function skyAt(data, now) {
  if (!data) return null;
  const i = Math.floor(now / HOUR) - data.from, at = n => data.hours[n];
  const seen = Math.abs(now - data.at) < HOUR * 0.75 ? data.now : at(i);
  if (!seen || i < 0) return null;
  const look = { drawing: drawingOf(seen), temp: Math.round(seen[2]) || 0 }; // never "-0"
  const kind = kindOf(seen), before = at(i - 1) ? kindOf(at(i - 1)) : '';
  if (kind !== 'rain' && kind !== 'storm' && (before === 'rain' || before === 'storm')) return { kind: 'after', since: 0, ...look };
  let since = 0;
  while (kind && at(i - since - 1) && kindOf(at(i - since - 1)) === kind) since++;
  const clear = !kind && seen[0] <= 1;
  return { kind, since, heavy: [65, 82].includes(seen[0]), sun: clear && seen[3] === 1, stars: clear && seen[3] === 0, ...look };
}

let data, tried = 0, asking = false;
export const skyNow = (now = new Date()) => skyAt(data, +now);
/** Reads the last answer kept, then asks again if it is old or from elsewhere. Tells the page with a "sky" event. */
export async function lookUp(place) {
  if (asking || !place) return;
  const lat = round(place.lat), lng = round(place.lng), now = Date.now();
  asking = true;
  try {
    if (data === undefined) { data = await read(KEY, null); if (data) document.dispatchEvent(new Event('sky')); }
    const here = data && data.lat === lat && data.lng === lng;
    if (data && !here) data = null;
    if ((here && now >= data.at && now - data.at < FRESH) || (now >= tried && now - tried < FRESH / 3)) return;
    tried = now;
    const list = FIELDS.join();
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=${list}&hourly=${list}&past_hours=12&forecast_hours=13&timeformat=unixtime&timezone=GMT`, { signal: AbortSignal.timeout?.(10000), referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const { current, hourly } = await r.json();
    data = { at: now, lat, lng, from: hourly.time[0] / 3600, now: FIELDS.map(f => current[f]), hours: hourly.time.map((_, i) => FIELDS.map(f => hourly[f][i])) };
    write(KEY, data);
    document.dispatchEvent(new Event('sky'));
  } catch (e) { console.warn('weather', e); } finally { asking = false; }
}
