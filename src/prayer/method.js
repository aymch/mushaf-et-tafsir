// How the times are calculated. No interface; tested by tests/logic.mjs.
import { CalculationMethod, CalculationParameters, Coordinates, HighLatitudeRule, Madhab, PrayerTimes } from 'adhan';

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

// In France, minutes added to the noon of the sun and to sunset: those of the calendar of the Grande Mosquée de Paris (read for
// January 2027 on grandemosqueedeparis.fr; for the whole year, horaire-prieres.fr/methode-de-calcul). Asked by the author:
// sunset to the minute showed Maghrib four minutes before the other apps and the mosques.
const FRANCE = { dhuhr: 5, maghrib: 4 };

// In Tunisia, 18° for both, and these minutes: read on the times of the Ministry of Religious Affairs as Muslim Pro, Tunisie
// Numérique, Assabile and Pagex give them for January 2027, and on two calendars of Ramadan 2026 for Fajr and Maghrib.
const TUNISIA = { dhuhr: 7, maghrib: 3, isha: 1 };
// In Morocco, 19° and 17°, and these minutes: the times of the Habous for Casablanca, Rabat, Tangier and Agadir in January 2027
// (priere.ma), for Casablanca in December 2026 (madar21.com) and for Rabat in June 2026 (almosaly.com).
const MOROCCO = { sunrise: -3, dhuhr: 5, maghrib: 5 };
// In Algeria, 18° and 17°, and these minutes: the official times of 19 wilayas for the first day of Ramadan 2026 (rasselmal.com),
// and January 2027 in Algiers (dzmeteo.com, Assabile, Muslim Pro).
const ALGERIA = { dhuhr: 1, maghrib: 4 };

// In the north of Europe, the Diyanet does not use the angles of Turkey: 16° for ‘Isha, and in summer, when the night is never
// dark, a part of how low the sun goes at midnight. Measured on its calendars of 2027, every day, for Amsterdam, Rotterdam,
// Berlin, Hamburg, Cologne, Frankfurt and Munich: 3 minutes at most, and 10 in summer for Fajr and ‘Isha.
const NORTH = 47;
const rad = Math.PI / 180;
/** How far the sun is from the equator on that day, in degrees. */
function declination(date) {
  const n = (date - Date.UTC(2000, 0, 1, 12)) / 864e5, g = (357.528 + 0.9856003 * n) * rad;
  const l = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  return Math.asin(Math.sin(23.439 * rad) * Math.sin(l)) / rad;
}
function diyanet(lat, date) {
  const params = CalculationMethod.Turkey();
  if (lat < NORTH) return params;
  const low = 90 - lat - declination(date); // of the sun under the horizon at midnight
  params.fajrAngle = Math.min(18, low * 2 / 3); params.ishaAngle = Math.min(16, low * 5 / 8);
  return params;
}

/** s: prayerMethod, prayerMadhab. */
function buildParams(s, lat, date) {
  const id = s.prayerMethod;
  let params;
  if (id === 'UOIF') params = new CalculationParameters('Other', 12, 12);
  else if (id === 'FR16') {
    // The default in France, chosen by the author of the app: 16° for both. In June, a share of the night, as for Belgium.
    params = new CalculationParameters('Other', 16, 16);
    params.highLatitudeRule = HighLatitudeRule.TwilightAngle;
  } else if (id === 'BEL') {
    // What the calendars of Brussels show (compared on 25 December 2026 with Muslim Pro, Yabiladi, IslamicFinder, Vaktija,
    // prieres.date and heure-priere.org): 18° and 17°, Maghrib two minutes after sunset. In summer, when the night is
    // never dark, a share of the night instead of the middle of it.
    params = new CalculationParameters('Other', 18, 17);
    params.methodAdjustments = { ...params.methodAdjustments, maghrib: 2 };
    params.highLatitudeRule = HighLatitudeRule.TwilightAngle;
  } else if (id === 'Tunisia') {
    params = new CalculationParameters('Other', 18, 18);
    params.methodAdjustments = { ...params.methodAdjustments, ...TUNISIA };
  } else if (id === 'Morocco') {
    params = new CalculationParameters('Other', 19, 17);
    params.methodAdjustments = { ...params.methodAdjustments, ...MOROCCO };
  } else if (id === 'Algeria') {
    params = new CalculationParameters('Other', 18, 17);
    params.methodAdjustments = { ...params.methodAdjustments, ...ALGERIA };
  } else if (id === 'A15') params = new CalculationParameters('Other', 15, 15);
  else if (id === 'Egyptian') params = CalculationMethod.Egyptian();
  else if (id === 'UmmAlQura') params = CalculationMethod.UmmAlQura();
  else if (id === 'NorthAmerica') params = CalculationMethod.NorthAmerica();
  else if (id === 'Turkey') params = diyanet(lat, date);
  else params = CalculationMethod.MuslimWorldLeague();
  if (id === 'FR16' || id === 'UOIF') params.methodAdjustments = { ...params.methodAdjustments, ...FRANCE };
  params.madhab = s.prayerMadhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  return params;
}
export const timesOf = (lat, lng, date, s) => new PrayerTimes(new Coordinates(lat, lng), date, buildParams(s, lat, date));
