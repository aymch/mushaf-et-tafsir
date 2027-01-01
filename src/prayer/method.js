// How the times are calculated. No interface; tested by tests/logic.mjs.
import { CalculationMethod, CalculationParameters, Coordinates, HighLatitudeRule, Madhab, PrayerTimes } from 'adhan';

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

// In France, minutes added to the noon of the sun and to sunset: those of the calendar of the Grande Mosquée de Paris (read for
// January 2027 on grandemosqueedeparis.fr; for the whole year, horaire-prieres.fr/methode-de-calcul). Asked by the author:
// sunset to the minute showed Maghrib four minutes before the other apps and the mosques.
const FRANCE = { dhuhr: 5, maghrib: 4 };

/** s: prayerMethod, prayerMadhab. */
export function buildParams(s) {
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
  } else if (id === 'A15') params = new CalculationParameters('Other', 15, 15);
  else if (id === 'Egyptian') params = CalculationMethod.Egyptian();
  else if (id === 'UmmAlQura') params = CalculationMethod.UmmAlQura();
  else if (id === 'NorthAmerica') params = CalculationMethod.NorthAmerica();
  else if (id === 'Turkey') params = CalculationMethod.Turkey();
  else params = CalculationMethod.MuslimWorldLeague();
  if (id === 'FR16' || id === 'UOIF') params.methodAdjustments = { ...params.methodAdjustments, ...FRANCE };
  params.madhab = s.prayerMadhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  return params;
}
export const timesOf = (lat, lng, date, s) => new PrayerTimes(new Coordinates(lat, lng), date, buildParams(s));
