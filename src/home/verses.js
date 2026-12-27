// Verses of the home card: references only, the text and its translation come from the app's data.
// They read well on their own, are short (the card is small) and always shown whole.
export const VERSES = [
  '2:152', '94:5', '2:163', '2:153', '33:41', '16:18', '16:128', '3:8', '55:60', '42:25',
  '2:195', '7:204', '99:7', '5:9', '23:118', '64:13', '54:17', '3:139', '49:10', '51:56',
  '11:115', '33:56', '24:56', '20:8', '38:29', '21:107', '35:15', '73:8', '29:69', '47:24', '4:110',
];
// those that speak of a time of the day
export const TIMED = {
  morning: ['30:17', '28:73', '76:25', '25:47', '7:205'],
  noon: ['28:73', '14:33'],
  evening: ['24:44', '30:17', '7:205', '76:25', '14:33'],
  sleep: ['30:23', '73:6', '76:26'],
  night: ['73:6', '76:26'],
};
// and those that speak of the sky
export const SKY_VERSES = { rain: ['42:28', '50:9', '16:65', '22:63'], storm: ['13:12'], sun: ['14:33', '36:40'], stars: ['6:97', '15:16', '25:61'] };

export const dayNumber = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
/** Goes up by one every hour, and every day at the same hour. */
export const turn = now => dayNumber(now) + now.getHours();
export const pick = (list, n) => list[n % list.length];

/** The time of the day, from the prayer that comes next. The evening starts at Maghrib, going to bed at 21 h. */
export function slot(next, now) {
  const h = now.getHours();
  if (h >= 21) return 'sleep';
  if (h < 4 || (next === 'fajr' && h < 12)) return 'night';
  return { sunrise: 'morning', dhuhr: 'morning', asr: 'noon', maghrib: 'noon' }[next] || 'evening';
}
/** Every hour another verse: one about the time of the day, then any other. */
export function verseNow(next, now, n = turn(now)) {
  return n % 2 ? pick(VERSES, n >> 1) : pick(TIMED[slot(next, now)], n >> 1);
}
/** The title of a verse: "of the moment" only if it speaks of this time of the day, "to reflect on" otherwise. */
export const verseTitle = (ref, next, now) => (TIMED[slot(next, now)].includes(ref) ? 'verseNow' : 'verseThink');
