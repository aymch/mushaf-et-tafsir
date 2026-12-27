// The weather where the user is, for the home screen (its card, and the sky beside the date): MET Norway, the Norwegian
// Meteorological Institute (free, CC BY 4.0, docs/DROITS.md). Given to the home screen by src/more.js.
// Only the position rounded to 0.1 degree (about 10 km) is sent, and nothing if prefs.weather is off.
// One answer covers the 12 hours to come: the card goes on without a connection.
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { read, write } from '../storage.js';

const KEY = 'mushaf-weather-v1'; // a copy of the last answer, not part of the backup
const SERVICE = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
// their terms ask every app to say who it is and where its author can be reached (https://api.met.no/doc/TermsOfService)
const WHO = 'Al-Khalil/1.0 (https://aymch.github.io/mushaf-et-tafsir/privacy.html)';
const HOUR = 3600e3, KEPT = 12; // hours kept before the present one, and after
const round = x => Math.round(x * 10) / 10;

// An hour is [symbol, mean wind in m/s, temperature]. Symbols: https://api.met.no/weatherapi/weathericon/2.0/documentation
function kindOf([symbol, wind, temp]) {
  if (symbol.includes('thunder')) return 'storm';
  if (/rain|sleet/.test(symbol)) return 'rain';
  if (wind >= 8) return 'wind'; // Beaufort 5: the gusts, not given everywhere, are then of 50 km/h or so
  return temp >= 32 ? 'heat' : '';
}
// the drawing of the sky (index.html)
function drawingOf(symbol) {
  const [name, time] = symbol.split('_'), night = time === 'night';
  if (name.includes('thunder')) return 'storm';
  if (name.includes('snow')) return 'snow';
  if (/rain|sleet/.test(name)) return 'rain';
  if (name === 'clearsky' || name === 'fair') return night ? 'moon' : 'sun';
  if (name === 'partlycloudy') return night ? 'cloudmoon' : 'cloudsun';
  return name === 'fog' ? 'fog' : 'cloud';
}
/** What the sky is like: { kind, since (hours it has lasted), heavy, sun, stars, drawing, temp (°C) }, or null if it is not known. */
export function skyAt(data, now) {
  const i = data ? Math.floor(now / HOUR) - data.from : -1, at = n => data.hours[n], seen = i < 0 ? null : at(i);
  if (!seen) return null;
  const look = { drawing: drawingOf(seen[0]), temp: Math.round(seen[2]) || 0 }; // never "-0"
  const kind = kindOf(seen), before = at(i - 1) ? kindOf(at(i - 1)) : '';
  if (kind !== 'rain' && kind !== 'storm' && (before === 'rain' || before === 'storm')) return { kind: 'after', since: 0, ...look };
  let since = 0;
  while (kind && at(i - since - 1) && kindOf(at(i - since - 1)) === kind) since++;
  return { kind, since, heavy: /^heavy(rain|sleet)/.test(seen[0]), sun: !kind && look.drawing === 'sun', stars: !kind && look.drawing === 'moon', ...look };
}
/** The hours of an answer, after those already known: the service only gives those to come, and "after the rain" needs the last one. */
export function hoursOf(answer, old) {
  const next = answer.properties.timeseries.filter(x => x.data.next_1_hours).slice(0, KEPT + 1)
    .map(({ data: { instant: { details: d }, next_1_hours: n } }) => [n.summary.symbol_code, d.wind_speed, d.air_temperature]);
  const first = Date.parse(answer.properties.timeseries[0].time) / HOUR, known = old ? first - old.from : 0;
  const past = known > 0 && known <= old.hours.length ? old.hours.slice(Math.max(0, known - KEPT), known) : [];
  return { from: first - past.length, hours: [...past, ...next] };
}

// On a phone the request leaves from the app itself, which can then say who it is; a browser says it with its "Origin".
async function ask(lat, lng, modified) {
  const url = `${SERVICE}?lat=${lat}&lon=${lng}`;
  if (!Capacitor.isNativePlatform()) {
    const r = await fetch(url, { signal: AbortSignal.timeout?.(10000), referrerPolicy: 'no-referrer' });
    return { status: r.status, answer: r.ok && await r.json(), header: name => r.headers.get(name) };
  }
  const headers = { 'User-Agent': WHO, ...(modified ? { 'If-Modified-Since': modified } : {}) };
  const r = await CapacitorHttp.get({ url, headers, connectTimeout: 10000, readTimeout: 10000 });
  return { status: r.status, answer: r.data, header: name => Object.entries(r.headers).find(([k]) => k.toLowerCase() === name)?.[1] };
}

let data, tried = 0, asking = false;
export const skyNow = (now = new Date()) => skyAt(data, +now);
/** Reads the last answer kept, then asks again once it has expired, or from elsewhere. Tells the page with a "sky" event. */
export async function lookUp(place) {
  if (asking || !place || document.hidden) return;
  const lat = round(place.lat), lng = round(place.lng), now = Date.now();
  asking = true;
  try {
    if (data === undefined) {
      data = await read(KEY, null);
      if (!data?.until) data = null; // kept by an older version, from another service
      if (data) document.dispatchEvent(new Event('sky'));
    }
    if (data && (data.lat !== lat || data.lng !== lng)) data = null;
    const wait = data ? data.until - now : 0;
    if ((wait > 0 && wait <= 2 * HOUR) || (now >= tried && now - tried < HOUR / 6)) return;
    tried = now;
    const { status, answer, header } = await ask(lat, lng, data?.modified);
    if (status !== 304 && (status < 200 || status > 299)) throw new Error(`HTTP ${status}`);
    // never again before the time they give, nor within half an hour
    const until = Math.min(Math.max(Date.parse(header('expires')) || 0, now + HOUR / 2), now + 2 * HOUR);
    data = status === 304 ? { ...data, until } : { lat, lng, until, modified: header('last-modified') || '', ...hoursOf(answer, data) };
    write(KEY, data);
    document.dispatchEvent(new Event('sky'));
  } catch (e) { console.warn('weather', e); } finally { asking = false; }
}
