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
  const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' });
  if (f.resolvedOptions().calendar !== 'islamic-umalqura') return '';
  const at = Object.fromEntries(f.formatToParts(date).map(p => [p.type, parseInt(p.value, 10)])), n = new Intl.NumberFormat(LOCALES[lang], { useGrouping: false });
  return MONTHS[lang][at.month - 1] ? `${n.format(at.day)} ${MONTHS[lang][at.month - 1]} ${n.format(at.year)}` : '';
}
