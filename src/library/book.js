// The names explained by a book, « Allah, que Sa Grandeur soit Magnifiée, Le Compagnon des aimants », by ‘Abdullah ibn Mushabbib al-Qahtani
// (IslamHouse.com; rights: docs/DROITS.md). Its chapters are copied by scripts/build_names.py, nothing is written here: the paragraphs that give
// the meaning first (book-map.js), and the whole chapter one tap away. Allowed in writing on 1 January 2027, for the app, if each
// explanation names the book, its author and its source with the link to its page. Not in the web version (vite.config.js).
import { core, getPage, pageVerses } from '../data.js';
import { $, el } from '../dom.js';
import { think } from '../home/think.js';
import { currentLang, t } from '../i18n.js';
import { arabicBlock } from '../ui/elements.js';
import { opening } from './book-map.js';

const FILES = { fr: () => import('./data/book.fr.json'), en: () => import('./data/book.en.json'), ar: () => import('./data/book.ar.json') };
const BY = { // the title in full, the author, and « Source: IslamHouse.com »: as asked for
  fr: '« Allah, que Sa Grandeur soit Magnifiée, Le Compagnon des aimants », ‘Abdullah ibn Mushabbib al-Qahtani. Source : ',
  en: '“Allah Almighty is the Close Companion of His Loving Servants”, ‘Abdullah ibn Mushabbib al-Qahtani. Source: ',
  ar: '«الله جل جلاله أنيس المحبين»، عبد الله بن مشبب القحطاني. المصدر: ',
};
const PAGES = { fr: 'https://islamhouse.com/fr/books/2838747/', en: 'https://islamhouse.com/en/books/2830513/', ar: 'https://islamhouse.com/ar/books/2829723/' };

// The words quoted by the author, in the Quran data of the app; … where the verse goes on.
// box says which: surah, verse, first word, verse, last word.
async function quote(box) {
  const [s, from, first, to, last] = box.dataset.q.split(',').map(Number), out = [], more = () => el('span', 'more', '…');
  for (let a = from; a <= to; a++) {
    const p = core.vp[s - 1][a - 1], v = pageVerses(await getPage(p)).find(x => x.k === `${s}:${a}`);
    const start = a === from ? first : 0, end = a === to ? last + 1 : v.g.length, cut = l => l.slice(start, end);
    const words = arabicBlock({ ...v, g: cut(v.g), t: cut(v.t), tj: cut(v.tj) }, p);
    if (start) words.prepend(more());
    if (end < v.g.length) words.append(more());
    out.push(words);
  }
  if (box.matches('div')) { box.replaceChildren(...out); return; }
  // in Arabic, the verse is in the sentence of the author; ﴿ ﴾ and the number never stay alone on a line
  const words = out.flatMap(run => [...run.children].filter(g => !g.matches('.more')).map(g => { g.style.fontFamily = run.style.fontFamily; return g; }));
  const tied = (...x) => { const n = el('span', 'book-w'); n.append(...x); return n; };
  if (words.length < 4) box.replaceChildren(tied('﴿', ...words, '﴾'));
  else box.replaceChildren(tied('﴿', words[0]), ...words.slice(1, -2).flatMap(g => [' ', g]), ' ', tied(...words.slice(-2), '﴾'));
}
const waiting = (tag, cls, place) => { const n = el(tag, cls); n.dataset.q = place; return n; };
// <v> the translation of a verse, <d> a hadith, as coloured in the book, <a> words of the Quran. A « : » never starts a line.
function paragraph(text) {
  const p = el('p');
  text.replace(/ (?=[;:!?»}])/g, '\u00a0').split(/﴿?<([vda])>(.*?)<\/\1>﴾?/).forEach((part, i, all) => {
    if (i % 3 === 0) p.append(part); else if (i % 3 === 2) p.append(all[i - 1] === 'a' ? waiting('span', 'book-q', part) : el('span', `book-${all[i - 1]}`, part));
  });
  return p;
}
function block([kind, ...x]) {
  if (kind === 'a') return waiting('div', 'book-ar', x);
  if (kind === 'h') return el('h3', '', x[0]);
  if (kind === 'p') return paragraph(x[0]);
  const line = el('p', 'book-b'); line.append(...x.map(half => el('span', '', half))); // a line of poetry, in two halves
  return line;
}
const quotes = n => n.dataset.q ? [n] : [...n.querySelectorAll('[data-q]')];
function source(lang) {
  const p = el('p', 'hint', BY[lang]), a = el('a', '', 'IslamHouse.com');
  a.href = PAGES[lang]; a.target = '_blank'; a.rel = 'noopener';
  p.append(a);
  return p;
}
// A chapter quotes up to 30 verses from all over the mushaf, each page with its own font: they are drawn when they come near.
function whole(chapter, lang) {
  const near = new IntersectionObserver(seen => seen.filter(x => x.isIntersecting).forEach(async ({ target }) => {
    near.unobserve(target);
    for (const q of quotes(target)) try { await quote(q); } catch (e) { console.warn(e); q.remove(); }
  }), { root: $('thinkBody'), rootMargin: '700px' });
  const nodes = chapter.b.map(block);
  nodes.filter(n => quotes(n).length).forEach(n => near.observe(n));
  return [...nodes, source(lang)];
}
/** What the book says of a name, its meaning first, and the way to the whole chapter; nothing if the name is not in it. */
export async function fromBook(ph) {
  const lang = currentLang(), at = opening(ph, lang);
  if (!at) return null;
  const chapter = (await FILES[lang]()).default[at[0]], box = el('div', 'book'), all = el('button', 'quiet', t('bookAll'));
  const runs = at[1].map(([from, to]) => chapter.b.slice(from, to + 1).map(block));
  await Promise.all(runs.flat().flatMap(quotes).map(quote));
  runs.forEach((run, i) => box.append(...(i ? [el('p', 'book-cut', '[…]')] : []), ...run));
  box.lang = lang;
  all.type = 'button';
  all.onclick = () => think(chapter.t, () => whole(chapter, lang));
  return [el('h3', '', t('hadithAbout')), box, source(lang), all];
}
