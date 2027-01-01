// What the home screen shows, hour by hour. The card, to reflect on: the time of a prayer, the days that stand out (Friday, the
// white days), the weather, a hadith or a verse. The button under it, to recite: the adhkar of the moment. Never the same text in both.
// Only names and references here, without interface: drawn by screen.js, tested by tests/logic.mjs.
import { SKY_VERSES, VERSES, dayNumber, pick, slot, turn, verseNow, verseTitle } from '../home/verses.js';

const dua = (theme, n, title, icon) => ({ dua: [theme, n], title, icon });
const verse = (ref, title, icon = 'book') => ({ verse: ref, title, icon });
// hadiths by their number at HadeethEnc.com: texts in src/library/data/moment.*.json (scripts/build_library.mjs)
const TIMED = [5941, 10412, 11275]; // these speak of the time of the day when they are shown: the early day, the last third of the night, before dawn
const hadith = (id, title = TIMED.includes(id) ? 'hadithNow' : 'hadithThink', icon = 'scroll') => ({ hadith: id, title, icon });

const NIGHT = [null, hadith(10412), hadith(11275), null];
// short ones only: the card is small
const HADITHS = { morning: [5941, 5346, 3295, 5518], noon: [5866, 5913, 5440, 5354, 66519], evening: [66541, 10847, 5496, 65255, 10119] };
// when the time of a prayer comes: until sunrise for Fajr, three quarters of an hour for the others
const SALAT = {
  fajr: [hadith(3366, 'hadithNow', 'mosque'), hadith(5435, 'hadithNow', 'mosque')],
  dhuhr: [verse('2:238', 'verseNow', 'mosque')], asr: [verse('2:238', 'verseNow', 'mosque')], // « the middle prayer »
  maghrib: [hadith('maghrib', 'hadithNow', 'mosque')], // texts of its own: salat.js
  isha: [hadith(3366, 'hadithNow', 'mosque')],
};
/** The adhkar of the moment, one of the themes of data.js: from Fajr to Dhuhr, to Maghrib, to 21 h, then until Fajr. */
export const adhkarNow = (next, now) => ({ morning: 'morning', noon: 'after', evening: 'evening' }[slot(next, now)] || 'sleep');

function ofSky(sky) {
  const turns = {
    rain: () => [dua('weather', 0, 'skyRain', 'rain'), sky.heavy ? dua('weather', 1, 'skyRain', 'rain') : verse(pick(SKY_VERSES.rain, sky.since), 'skyRain', 'rain')],
    after: () => [dua('weather', 2, 'skyAfter', 'rain')],
    storm: () => [dua('weather', 3, 'skyStorm', 'rain'), verse(SKY_VERSES.storm[0], 'skyStorm', 'rain')],
    wind: () => [verse(SKY_VERSES.wind[0], 'skyWind', 'wind')],
    heat: () => [hadith(3106, 'skyHeat', 'flame')],
  }[sky?.kind];
  // two hours out of three: the rest of the day has its turn, even when it rains until the evening
  return turns ? turns()[sky.since % 3] : null;
}
/** `friday`: Al-Kahf is still to be read today; its hadith then comes before the weather and the white days (asked by the author). `white`: the first of the days to fast, when they are near (date.js).
 *  `entered`: the last prayer whose time has come, { key, time }. In the answer, `special`: a day that stands out; `sky`: owed to the weather. */
export function momentItem({ next, now, sky = null, friday = false, white = null, entered = null }) {
  const salat = entered && SALAT[entered.key];
  if (salat && (entered.key === 'fajr' || now - entered.time < 45 * 60e3)) return pick(salat, dayNumber(now));
  const s = slot(next, now), h = now.getHours(), any = n => { const ref = verseNow(next, now, n); return verse(ref, verseTitle(ref, next, now)); };
  if (s === 'sleep') return h === 22 ? hadith(6274, 'beforeSleep', 'bed') : any(turn(now) * 2);
  if (s === 'night') return NIGHT[h % 4] || (h ? any(turn(now) * 2) : verse(pick(VERSES, turn(now)), 'verseThink'));
  if (friday) return { friday, special: true };
  const above = ofSky(sky);
  // on those days the weather keeps one hour out of three, the one of its invocation
  if (white && !(above && sky.since % 3 === 0)) return { ...hadith(10108, 'whiteDays', 'moon'), white: +white, special: true };
  if (above) return { ...above, sky: true };
  const n = turn(now), k = Math.floor(n / 3);
  if (n % 3 === 1) return hadith(pick(HADITHS[s], k));
  if (sky?.sun && n % 3) return { ...verse(pick(SKY_VERSES.sun, k), 'skySun', 'sunrise'), sky: true };
  if (sky?.stars && n % 3) return { ...verse(pick(SKY_VERSES.stars, k), 'skyStars', 'moon'), sky: true };
  return any(n % 3 ? k : k + 17); // two verses for one hadith: never the same
}
