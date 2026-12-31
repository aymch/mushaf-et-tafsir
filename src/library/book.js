// The names explained by a book, « Allah, que Sa Grandeur soit Magnifiée, Le Compagnon des aimants », by ‘Abdullah ibn Mushabbib al-Qahtani
// (IslamHouse.com; rights: docs/DROITS.md). Its chapters are copied by scripts/build_names.py, nothing is written here: the paragraphs that give
// the meaning first (book-map.js), and the whole chapter one tap away. Not in the web version until the author agrees (vite.config.js).
import { core, getPage, pageVerses } from '../data.js';
import { $, el } from '../dom.js';
import { think } from '../home/think.js';
import { currentLang, t } from '../i18n.js';
import { arabicBlock } from '../ui/elements.js';
import { opening } from './book-map.js';

const FILES = { fr: () => import('./data/book.fr.json'), en: () => import('./data/book.en.json') };
const BY = { fr: '‘Abdullah ibn Mushabbib al-Qahtani, « Le Compagnon des aimants »', en: '‘Abdullah ibn Mushabbib al-Qahtani, “The Close Companion of His Loving Servants”' };
const PAGES = { fr: 'https://islamhouse.com/fr/books/2838747/', en: 'https://islamhouse.com/en/books/2830513/' };

// The words quoted by the author, in the Quran data of the app; … where the verse goes on.
async function quotation([, s, from, first, to, last]) {
  const box = el('div', 'book-ar'), more = () => el('span', 'more', '…');
  for (let a = from; a <= to; a++) {
    const p = core.vp[s - 1][a - 1], v = pageVerses(await getPage(p)).find(x => x.k === `${s}:${a}`);
    const start = a === from ? first : 0, end = a === to ? last + 1 : v.g.length, cut = l => l.slice(start, end);
    const words = arabicBlock({ ...v, g: cut(v.g), t: cut(v.t), tj: cut(v.tj) }, p);
    if (start) words.prepend(more());
    if (end < v.g.length) words.append(more());
    box.append(words);
  }
  return box;
}
// <v> the translation of a verse, <d> a hadith, as coloured in the book. A « : » never starts a line.
function paragraph(text) {
  const p = el('p');
  text.replace(/ (?=[;:!?»}])/g, '\u00a0').split(/<([vd])>(.*?)<\/\1>/).forEach((part, i, all) => { if (i % 3 === 0) p.append(part); else if (i % 3 === 2) p.append(el('span', `book-${all[i - 1]}`, part)); });
  return p;
}
const block = b => b[0] === 'a' ? quotation(b) : b[0] === 'h' ? el('h3', '', b[1]) : paragraph(b[1]);
function source(lang) {
  const p = el('p', 'hint', `${BY[lang]} · `), a = el('a', '', 'IslamHouse.com');
  a.href = PAGES[lang]; a.target = '_blank'; a.rel = 'noopener';
  p.append(a);
  return p;
}
// A chapter quotes up to 27 verses from all over the mushaf, each page with its own font: they are drawn when they come near.
function whole(chapter, lang) {
  const near = new IntersectionObserver(seen => seen.filter(x => x.isIntersecting).forEach(async ({ target }) => {
    near.unobserve(target);
    try { target.replaceWith(await quotation(chapter.b[target.dataset.b])); } catch (e) { console.warn(e); target.remove(); }
  }), { root: $('thinkBody'), rootMargin: '700px' });
  const nodes = chapter.b.map((b, i) => {
    if (b[0] !== 'a') return block(b);
    const later = el('div', 'book-ar'); later.dataset.b = i; near.observe(later);
    return later;
  });
  return [...nodes, source(lang)];
}
/** What the book says of a name, its meaning first, and the way to the whole chapter; nothing if the name is not in it. */
export async function fromBook(ph) {
  const lang = currentLang(), at = opening(ph, lang);
  if (!at) return null;
  const chapter = (await FILES[lang]()).default[at[0]], box = el('div', 'book'), all = el('button', 'quiet', t('bookAll'));
  const runs = await Promise.all(at[1].map(([from, to]) => Promise.all(chapter.b.slice(from, to + 1).map(block))));
  runs.forEach((run, i) => box.append(...(i ? [el('p', 'book-cut', '[…]')] : []), ...run));
  box.lang = lang;
  all.type = 'button';
  all.onclick = () => think(chapter.t, () => whole(chapter, lang));
  return [el('h3', '', t('hadithAbout')), box, source(lang), all];
}
