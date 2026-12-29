// Texts of the library: the 42 hadiths of an-Nawawi, the hadiths quoted with the names of Allah and those of the home card.
// Copied as they are from HadeethEnc.com (see docs/DROITS.md): never edit the generated files by hand.
// Run again (node scripts/build_library.mjs) to follow the updates of the source, then compare with git diff.
import { mkdirSync, writeFileSync } from 'node:fs';
import { NAMES } from '../src/library/names.js';

const API = 'https://hadeethenc.com/api/v1/hadeeths/one/';
// the number in the collection of an-Nawawi is the rank in this list
const NAWAWI = [66511, 4563, 66512, 66513, 66514, 66515, 66516, 4211, 66517, 66518, 66519, 65255, 66520, 4714, 5437, 4709, 66521, 4302, 66522, 66523, 66524,
  66525, 66526, 4810, 4558, 66527, 4308, 66529, 66530, 66510, 4307, 66531, 66532, 65001, 4706, 4801, 66533, 66534, 4216, 4704, 66535, 5456];
// words missing in the text of the source: the translation is left out until it is corrected there, never completed here
const INCOMPLETE = { fr: [4709] };

// hadiths quoted with a name of Allah whose explanation speaks of the name itself: the others (5541, 6326) are only linked
const EXPLAINS = [6209, 8292, 5797, 6015, 3389, 66518, 8290, 8280, 10416];

// hadiths of the card of the home screen, by the time of the day and the weather (src/dua/moment.js): the title given by the
// source, which is the hadith without its narrators. 3366 is not in French there: src/dua/salat.js. 5507 is left out: its title stops before the two words it announces.
// A tap on it opens the whole hadith, its explanation and what is learnt from it.
// The card is small: nothing over 130 characters or so (3106, for the hot days, is the exception).
const MOMENT = [5941, 5346, 3295, 5518, 5866, 5913, 5440, 5354, 66519, 66541, 10847, 5496, 65255, 10119, 6274, 10412, 11275, 3106, 10108, 3366, 5435];

async function get(lang, id) {
  const r = await fetch(`${API}?language=${lang}&id=${id}`, { signal: AbortSignal.timeout(30000) });
  if (r.status === 404 && lang !== 'ar') { console.log(`not translated: ${lang} ${id}`); return null; }
  if (!r.ok) throw new Error(`${r.status} ${lang} ${id}`);
  const h = await r.json(), clean = x => (x || '').replace(/\r/g, '').trim();
  if (!h.hadeeth) throw new Error(`empty ${lang} ${id}`);
  const out = { id, title: clean(h.title), text: clean(h.hadeeth), by: clean(h.attribution), grade: clean(h.grade), about: clean(h.explanation), hints: (h.hints || []).map(clean).filter(Boolean) };
  if (INCOMPLETE[lang]?.includes(id)) out.text = '';
  return out;
}
const quoted = [...new Set(NAMES.map(n => n.hadith).filter(Boolean))];
const dir = new URL('../src/library/data/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const lang of ['ar', 'fr', 'en']) {
  const nawawi = await Promise.all(NAWAWI.map(id => get(lang, id)));
  const names = (await Promise.all(quoted.map(id => get(lang, id)))).filter(Boolean).map(({ id, title, text, by, about }) => ({ id, title, text, by, ...(EXPLAINS.includes(id) && { about }) }));
  writeFileSync(new URL(`nawawi.${lang}.json`, dir), JSON.stringify(nawawi, null, 1) + '\n');
  writeFileSync(new URL(`names.${lang}.json`, dir), JSON.stringify(names, null, 1) + '\n');
  const moment = (await Promise.all(MOMENT.map(id => get(lang, id)))).filter(Boolean).map(({ id, title, text, by, grade, about, hints }) => ({ id, title, text, by, grade, about, hints }));
  writeFileSync(new URL(`moment.${lang}.json`, dir), JSON.stringify(moment, null, 1) + '\n');
  console.log(lang, nawawi.length, 'hadiths,', names.length, 'quoted');
}
