// Verse of the day: references only, the text and its translation come from the app's data.
// Short verses that read well on their own, always shown whole.
export const VERSES = [
  '2:152', '94:5', '2:163', '2:153', '33:41', '16:18', '16:128', '3:8', '55:60', '42:25',
  '2:195', '7:204', '99:7', '5:9', '23:118', '64:13', '54:17', '3:139', '49:10', '51:56',
  '11:115', '33:56', '24:56', '20:8', '38:29', '21:107', '35:15', '73:8', '29:69', '47:24', '4:110',
];
export const dayNumber = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export function verseOfDay(d) {
  return VERSES[dayNumber(d) % VERSES.length].split(':').map(Number);
}
