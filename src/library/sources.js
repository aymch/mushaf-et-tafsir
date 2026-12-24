// Names of the hadith collections, and the line of references under a step.
export const BUKHARI = { fr: 'Sahih al-Bukhari', en: 'Sahih al-Bukhari', ar: 'صحيح البخاري' };
export const MUSLIM = { fr: 'Sahih Muslim', en: 'Sahih Muslim', ar: 'صحيح مسلم' };
export const ABU_DAWUD = { fr: 'Abu Dawud', en: 'Abu Dawud', ar: 'سنن أبي داود' };
export const TIRMIDHI = { fr: 'At-Tirmidhi', en: 'At-Tirmidhi', ar: 'سنن الترمذي' };
export const IBN_MAJAH = { fr: 'Sunan Ibn Majah', en: 'Sunan Ibn Majah', ar: 'سنن ابن ماجه' };
export const src = (...refs) => Object.fromEntries(['fr', 'en', 'ar'].map(l => [l, refs.map(([book, n]) => `${book[l]} ${n}`).join(' · ')]));
