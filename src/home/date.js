// The date in both calendars. The Hijri one is that of Umm al-Qura (Saudi Arabia), calculated:
// where the month starts with the sighting of the moon, it may differ by a day.
const MONTHS = {
  fr: ['mouharram', 'safar', 'rabi‘ al-awwal', 'rabi‘ ath-thani', 'joumada al-oula', 'joumada ath-thania', 'rajab', 'cha‘bane', 'ramadan', 'chawwal', 'dhou al-qi‘da', 'dhou al-hijja'],
  en: ['Muharram', 'Safar', 'Rabi‘ al-awwal', 'Rabi‘ al-thani', 'Jumada al-ula', 'Jumada al-thaniya', 'Rajab', 'Sha‘ban', 'Ramadan', 'Shawwal', 'Dhu al-qi‘dah', 'Dhu al-hijjah'],
  ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
};
const LOCALES = { fr: 'fr-FR', en: 'en-GB', ar: 'ar' };

/** "25 décembre", with the day of the week. */
export const civilDate = (date, lang) => {
  const s = new Intl.DateTimeFormat(LOCALES[lang], { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
  return s[0].toUpperCase() + s.slice(1);
};

/** "16 rajab 1448", or '' where the calendar is unknown. */
export function hijriDate(date, lang) {
  const at = hijri(date), n = new Intl.NumberFormat(LOCALES[lang], { useGrouping: false });
  return at && MONTHS[lang][at.month - 1] ? `${n.format(at.day)} ${MONTHS[lang][at.month - 1]} ${n.format(at.year)}` : '';
}
/** The 13th of the lunar month, from the 11th to the 14th: the days to fast are near. Null otherwise, in Ramadan, and in
 *  dhu al-hijjah, whose 13th is not fasted (al-Bukhari 1997, HadeethEnc.com 65518). */
export function whiteDays(date) {
  const at = hijri(date);
  if (!at || at.day < 11 || at.day > 14 || at.month === 9 || at.month === 12) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 13 - at.day, 12);
}
/** "Jeudi 21 – samedi 23 janvier": the three days from this one. */
export const threeDays = (first, lang) => {
  const s = new Intl.DateTimeFormat(LOCALES[lang], { weekday: 'long', day: 'numeric', month: 'long' })
  .formatRange(first, new Date(first.getFullYear(), first.getMonth(), first.getDate() + 2, 12)).replace(/\s*–\s*/, ' – ');
  return s[0].toUpperCase() + s.slice(1);
};
function hijri(date) {
  const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' });
  if (f.resolvedOptions().calendar !== 'islamic-umalqura') return null;
  return Object.fromEntries(f.formatToParts(date).map(p => [p.type, parseInt(p.value, 10)]));
}
