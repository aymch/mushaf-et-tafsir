// The date in both calendars. The Hijri one is that of Umm al-Qura (Saudi Arabia), calculated:
// where the month starts with the sighting of the moon, it may differ by a day.
const MONTHS = {
  fr: ['mouharram', 'safar', 'rabi‘ al-awwal', 'rabi‘ ath-thani', 'joumada al-oula', 'joumada ath-thania', 'rajab', 'cha‘bane', 'ramadan', 'chawwal', 'dhou al-qi‘da', 'dhou al-hijja'],
  en: ['Muharram', 'Safar', 'Rabi‘ al-awwal', 'Rabi‘ al-thani', 'Jumada al-ula', 'Jumada al-thaniya', 'Rajab', 'Sha‘ban', 'Ramadan', 'Shawwal', 'Dhu al-qi‘dah', 'Dhu al-hijjah'],
  ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
};
const LOCALES = { fr: 'fr-FR', en: 'en-GB', ar: 'ar' };
const upper = s => s[0].toUpperCase() + s.slice(1), noon = (y, m, d) => new Date(y, m, d, 12);
/** In French, the first of the month is "1er". */
const first = (s, lang) => (lang === 'fr' ? s.replace(/\b1(?=[\s–])/g, '1er') : s);

/** "25 décembre", with the day of the week. */
export const civilDate = (date, lang) => {
  return first(upper(new Intl.DateTimeFormat(LOCALES[lang], { weekday: 'long', day: 'numeric', month: 'long' }).format(date)), lang);
};

/** "16 rajab 1448", or '' where the calendar is unknown. */
export function hijriDate(date, lang) {
  const at = hijri(date), n = new Intl.NumberFormat(LOCALES[lang], { useGrouping: false });
  return at && MONTHS[lang][at.month - 1] ? first(`${n.format(at.day)} ${MONTHS[lang][at.month - 1]} ${n.format(at.year)}`, lang) : '';
}

/* the calendar opened from that date (calendar.js) */
const FEASTS = { '10/1': 'fitr', '12/9': 'arafa', '12/10': 'adha', '1/10': 'ashura' };
/** What a day is: 'ramadan', 'fitr', 'arafa', 'adha', 'ashura', 'white' (the 13th, 14th and 15th to fast), or ''. */
export function dayKind(date) {
  const { day, month } = hijri(date) || {};
  if (month === 9) return 'ramadan';
  return FEASTS[`${month}/${day}`] || (day >= 13 && day <= 15 && month !== 12 ? 'white' : '');
}
/** A month as a page of the calendar: its days with their number in both calendars, and what it holds, each from its first day to its last. */
export function monthPage(year, month, lang) {
  const n = new Intl.NumberFormat(LOCALES[lang]), long = new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'long' }), years = new Intl.NumberFormat(LOCALES[lang], { useGrouping: false });
  const days = Array.from({ length: noon(year, month + 1, 0).getDate() }, (_, i) => {
    const date = noon(year, month, i + 1);
    return { date, day: n.format(i + 1), lunar: n.format(hijri(date).day), kind: dayKind(date), label: `${first(long.format(date), lang)}, ${hijriDate(date, lang)}` };
  });
  const events = [];
  for (const { date, kind } of days) {
    if (!kind || events.at(-1)?.kind === kind && events.at(-1).to >= date) continue;
    const from = new Date(date), to = new Date(date);
    while (dayKind(noon(from.getFullYear(), from.getMonth(), from.getDate() - 1)) === kind) from.setDate(from.getDate() - 1);
    while (dayKind(noon(to.getFullYear(), to.getMonth(), to.getDate() + 1)) === kind) to.setDate(to.getDate() + 1);
    events.push({ kind, from, to, when: first(long.formatRange(from, to), lang) });
  }
  const a = hijri(days[0].date), z = hijri(days.at(-1).date), name = x => MONTHS[lang][x.month - 1];
  return {
    days, events, blank: (days[0].date.getDay() - weekStart(lang) + 7) % 7,
    title: upper(new Intl.DateTimeFormat(LOCALES[lang], { month: 'long', year: 'numeric' }).format(days[0].date)),
    lunar: a.month === z.month ? `${name(a)} ${years.format(a.year)}` : `${name(a)}${a.year === z.year ? '' : ` ${years.format(a.year)}`} – ${name(z)} ${years.format(z.year)}`,
  };
}
const weekStart = lang => (lang === 'ar' ? 0 : 1); // Sunday is "the first" in Arabic
export const weekDays = lang => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(LOCALES[lang], { weekday: 'short' }).format(noon(2026, 10, 1 + i + weekStart(lang))).replace('.', ''));
/** The next Ramadan and the next two feasts, the nearest first. */
export function coming(now, lang) {
  const at = new Map(), wanted = { '9/1': 'ramadan', '10/1': 'fitr', '12/10': 'adha' };
  for (let i = 0; i < 400 && at.size < 3; i++) {
    const date = noon(now.getFullYear(), now.getMonth(), now.getDate() + i), h = hijri(date), kind = wanted[`${h.month}/${h.day}`];
    if (kind && !at.has(kind)) at.set(kind, { kind, date, when: first(new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'long' }).format(date), lang), left: new Intl.RelativeTimeFormat(LOCALES[lang], { numeric: 'auto' }).format(i, 'day') });
  }
  return [...at.values()];
}
/** The 13th of the lunar month, from the 11th to the 14th: the days to fast are near. Null otherwise, in Ramadan, and in
 *  dhu al-hijjah, whose 13th is not fasted (al-Bukhari 1997, HadeethEnc.com 65518). */
export function whiteDays(date) {
  const at = hijri(date);
  if (!at || at.day < 11 || at.day > 14 || at.month === 9 || at.month === 12) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 13 - at.day, 12);
}
/** "Jeudi 21 – samedi 23 janvier": the three days from this one. */
export const threeDays = (from, lang) => {
  const s = new Intl.DateTimeFormat(LOCALES[lang], { weekday: 'long', day: 'numeric', month: 'long' })
  .formatRange(from, noon(from.getFullYear(), from.getMonth(), from.getDate() + 2)).replace(/\s*–\s*/, ' – ');
  return first(upper(s), lang);
};
let lunar;
function hijri(date) {
  const f = lunar ??= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' });
  if (f.resolvedOptions().calendar !== 'islamic-umalqura') return null;
  return Object.fromEntries(f.formatToParts(date).map(p => [p.type, parseInt(p.value, 10)]));
}
