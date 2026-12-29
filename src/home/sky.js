// What the sky looks like at the top of the home screen. No interface here: tested by tests/logic.mjs.
const MIN = 60000, SUNUP = 20, SUNSET = 40, DARK = 30; // minutes: after sunrise, before Maghrib, after Maghrib

/** The part of the day: 'night', 'dawn', 'day' or 'dusk'. `at`: Fajr, sunrise and Maghrib of the day where the user is; null: by the clock alone. */
export function partOfDay(now, at = null) {
  if (!at) { const h = now.getHours(); return h < 6 || h >= 20 ? 'night' : h < 8 ? 'dawn' : h < 18 ? 'day' : 'dusk'; }
  if (now < at.fajr || now >= +at.maghrib + DARK * MIN) return 'night';
  return now < +at.sunrise + SUNUP * MIN ? 'dawn' : now < at.maghrib - SUNSET * MIN ? 'day' : 'dusk';
}
/** What covers it, from the drawing of the weather (weather.js): 'clear' too when the weather is not known. */
export const coverOf = drawing => ({ cloudsun: 'some', cloudmoon: 'some', cloud: 'cloud', fog: 'fog', rain: 'rain', snow: 'snow', storm: 'storm' })[drawing] || 'clear';
/** The time left, as 1:05:09 or 05:09. */
export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), two = n => String(n).padStart(2, '0'), h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ''}${two(Math.floor(s % 3600 / 60))}:${two(s % 60)}`;
}
