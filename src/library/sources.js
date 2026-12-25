// Names of the hadith collections, and the line of references under a step.
export const BUKHARI = { fr: 'Sahih al-Bukhari', en: 'Sahih al-Bukhari', ar: 'صحيح البخاري' };
export const MUSLIM = { fr: 'Sahih Muslim', en: 'Sahih Muslim', ar: 'صحيح مسلم' };
export const ABU_DAWUD = { fr: 'Abu Dawud', en: 'Abu Dawud', ar: 'سنن أبي داود' };
export const TIRMIDHI = { fr: 'At-Tirmidhi', en: 'At-Tirmidhi', ar: 'سنن الترمذي' };
export const IBN_MAJAH = { fr: 'Sunan Ibn Majah', en: 'Sunan Ibn Majah', ar: 'سنن ابن ماجه' };
export const src = (...refs) => Object.fromEntries(['fr', 'en', 'ar'].map(l => [l, refs.map(([book, n]) => `${book[l]} ${n}`).join(' · ')]));

// Pages that support what a card says about the schools: [name in each language, address]. Each one was read before being added (docs/DROITS.md).
const site = name => (path, langs = ['en']) => [{ fr: name, en: name, ar: name }, code => path(langs.includes(code) ? code : langs[0])];
export const islamqa = (id, ...langs) => site(`IslamQA ${id}`)(code => `https://islamqa.info/${code}/answers/${id}`, langs.length ? langs : ['en']);
export const islamweb = id => site(`Islamweb ${id}`)(() => `https://www.islamweb.net/en/fatwa/${id}/`);
/** Al-Jaziri, "al-Fiqh ‘ala al-madhahib al-arba‘a", volume 1: the page of the book. */
export const jaziri = page => [{ fr: `Al-Jaziri, Le fiqh selon les quatre écoles, t. 1, p. ${page}`, en: `Al-Jaziri, Fiqh according to the four schools, vol. 1, p. ${page}`, ar: `الجزيري، الفقه على المذاهب الأربعة، ج 1 ص ${page}` }, () => `https://shamela.ws/book/9849/${page - 2}`];
export const page = (name, url) => site(name)(() => url);
