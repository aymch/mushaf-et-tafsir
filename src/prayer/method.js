// How the times are calculated, and how they are set on those of a mosque. No interface; tested by tests/logic.mjs.
import { CalculationMethod, CalculationParameters, Coordinates, HighLatitudeRule, Madhab, PrayerTimes } from 'adhan';
import { METHODS } from './cities.js';

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const MAX_GAP = 30; // minutes: beyond, it is not a margin but another time (iqama, fixed hour)

/** s: prayerMethod, prayerMadhab, prayerAngles ([fajr, isha], for the method 'Custom'), prayerAdjust ({ fajr: 2, … } in minutes). */
export function buildParams(s) {
  const id = s.prayerMethod;
  let params;
  if (id === 'Custom' && s.prayerAngles?.length === 2) {
    params = new CalculationParameters('Other', ...s.prayerAngles);
    if (Math.max(...s.prayerAngles) >= 16) params.highLatitudeRule = HighLatitudeRule.TwilightAngle;
  }
  else if (id === 'UOIF') params = new CalculationParameters('Other', 12, 12);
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
  params.madhab = s.prayerMadhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  for (const k of PRAYERS) params.adjustments[k] = s.prayerAdjust?.[k] || 0;
  return params;
}
export const timesOf = (lat, lng, date, s) => new PrayerTimes(new Coordinates(lat, lng), date, buildParams(s));

const ANGLES = Array.from({ length: 23 }, (_, i) => 9 + i / 2); // 9° to 20°
const CLOSE = 3; // minutes

/**
 * The settings that give the times of the mosque on that day. wanted: { fajr: 'hh:mm', … }, by the clock of the phone.
 * The method explains Fajr and ‘Isha, which move with the seasons; what remains is a margin of a few minutes, kept every day.
 * Returns { wrong: 'dhuhr' } when a time is too far from any calculation.
 */
export function matchMosque(lat, lng, date, wanted, now) {
  const gaps = s => {
    const times = timesOf(lat, lng, date, { ...s, prayerAdjust: {} });
    return Object.fromEntries(PRAYERS.map(k => {
      const [h, m] = wanted[k].split(':').map(Number), d = h * 60 + m - times[k].getHours() * 60 - times[k].getMinutes();
      return [k, ((d + 2160) % 1440) - 720]; // ‘Isha may fall after midnight
    }));
  };
  const s = { prayerMethod: now.prayerMethod, prayerMadhab: now.prayerMadhab, prayerAngles: now.prayerAngles, prayerAdjust: {} };
  const asr = madhab => Math.abs(gaps({ ...s, prayerMadhab: madhab }).asr);
  const other = s.prayerMadhab === 'hanafi' ? 'shafi' : 'hanafi';
  if (asr(other) < asr(s.prayerMadhab)) s.prayerMadhab = other;

  const far = id => { const g = gaps({ ...s, prayerMethod: id }); return Math.max(Math.abs(g.fajr), Math.abs(g.isha)); };
  if (far(s.prayerMethod) > CLOSE) {
    // a fixed time after Maghrib (Umm al-Qura) may agree one day by chance, and no longer a few weeks later
    const [best] = METHODS.filter(m => !buildParams({ ...s, prayerMethod: m.id }).ishaInterval).map(m => [far(m.id), m.id]).sort((a, b) => a[0] - b[0]);
    if (best[0] <= CLOSE) s.prayerMethod = best[1];
    else { // the angles themselves; in summer several give the same time: the nearest to the present ones
      const { fajrAngle, ishaAngle } = buildParams(s);
      const angle = (key, from) => ANGLES.map(a => [Math.abs(gaps({ ...s, prayerMethod: 'Custom', prayerAngles: [a, a] })[key]), Math.abs(a - (from || 15)), a])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][2];
      s.prayerAngles = [angle('fajr', fajrAngle), angle('isha', ishaAngle)];
      s.prayerMethod = 'Custom';
    }
  }
  if (s.prayerMethod !== 'Custom') s.prayerAngles = [];
  const rest = gaps(s), wrong = PRAYERS.find(k => Math.abs(rest[k]) > MAX_GAP);
  if (wrong) return { wrong };
  s.prayerAdjust = Object.fromEntries(Object.entries(rest).filter(([, m]) => m));
  return s;
}
