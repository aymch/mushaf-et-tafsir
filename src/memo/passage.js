// What is memorised, whatever the way it was chosen. A record holds one of:
//   { s, a, b }            verses a to b of surah s
//   { u: 'page', p, q }    pages p to q
//   { u: 'hizb' | 'juz', i }
// Its parts are what is marked one by one, "known" or "hesitant": verses up to one page, pages beyond.
// A verse is known here by its rank in the Quran, from 0 to 6235.
import { core, surah, surahName, verseIndex } from '../data.js';
import { HIZB_QUARTERS } from '../hizb.js';
import { currentLang, t } from '../i18n.js';
import { runs } from './share.js';

export const UNITS = ['verses', 'page', 'hizb', 'juz'];
const COUNT = { hizb: 60, juz: 30 }, VERSES = 6236, PAGES = 604;

let table = null;
/** [surah, verse, page] of a verse. */
export const verseOf = i => (table ||= core.vp.flatMap((pages, s) => pages.map((p, a) => [s + 1, a + 1, p])))[i];
const rank = ([s, a]) => verseIndex(s, a);
/** The first verse of a hizb or of a juz’: [surah, verse]. */
export const startOf = (u, i) => (u === 'juz' ? core.juz[i - 1] : HIZB_QUARTERS[(i - 1) * 4]);
/** The hizb or the juz’ of a verse. */
export function unitOf(u, s, a) { let i = COUNT[u]; while (i > 1 && rank(startOf(u, i)) > rank([s, a])) i--; return i; }

const list = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
/** First and last verse. */
export function span(r) {
  if (!r.u) return [rank([r.s, r.a]), rank([r.s, r.b])];
  if (r.u === 'page') return [rank(core.first[r.p - 1]), r.q < PAGES ? rank(core.first[r.q]) - 1 : VERSES - 1];
  return [rank(startOf(r.u, r.i)), r.i < COUNT[r.u] ? rank(startOf(r.u, r.i + 1)) - 1 : VERSES - 1];
}
export const size = r => { const [first, last] = span(r); return last - first + 1; };
export const pagesOf = r => { const [first, last] = span(r); return list(verseOf(first)[2], verseOf(last)[2]); };
/** Is it followed page by page? */
export const byPage = r => Boolean(r.u) && pagesOf(r).length > 1;
export const parts = r => (byPage(r) ? pagesOf(r) : r.u ? list(...span(r)).map(i => i + 1) : list(r.a, r.b));
export const partName = (r, x) => (r.u && !byPage(r) ? verseOf(x - 1)[1] : x);
export const partPage = (r, x) => (byPage(r) ? x : r.u ? verseOf(x - 1)[2] : core.vp[r.s - 1][x - 1]);
export function partVerses(r, x) {
  if (!byPage(r)) return [r.u ? x - 1 : rank([r.s, x])];
  const [first, last] = span(r), [a, b] = span({ u: 'page', p: x, q: x });
  return list(Math.max(first, a), Math.min(last, b));
}
/** The same verses surah by surah, for the player: [[surah, from, to], …]. */
export function surahsOf(first, last) {
  const out = [];
  for (let i = first; i <= last;) {
    const [s, a] = verseOf(i), b = Math.min(surah(s)[3], a + last - i);
    out.push([s, a, b]); i += b - a + 1;
  }
  return out;
}

/**
 * What comes after a passage, as long as it: the next verses, then the next surah not known yet; after the last one, the one before
 * (An-Nas, then Al-Falaq). known: the verses known, by their rank. null: nothing left.
 */
export function following(r, known) {
  const open = x => { const [a, b] = span(x); return list(a, b).some(i => !known.has(i)); };
  const near = (from, max, make) => [...list(from + 1, max), ...list(1, from - 1).reverse()].find(i => open(make(i)));
  if (r.u === 'page') {
    const n = r.q - r.p, p = near(r.q, PAGES, i => ({ u: 'page', p: i, q: i }));
    return !p ? null : p > r.q ? { u: 'page', p, q: Math.min(PAGES, p + n) } : { u: 'page', p: Math.max(1, p - n), q: p };
  }
  if (r.u) { const i = near(r.i, COUNT[r.u], x => ({ u: r.u, i: x })); return i ? { u: r.u, i } : null; }
  const n = r.b - r.a + 1, last = s => surah(s)[3], free = (s, a) => !known.has(rank([s, a]));
  let s = r.s, a = list(r.b + 1, last(s)).find(x => free(s, x));
  if (!a) {
    s = near(r.s, 114, i => ({ s: i, a: 1, b: last(i) }));
    if (!s) return null;
    a = list(1, last(s)).find(x => free(s, x));
  }
  let b = a;
  while (b < last(s) && free(s, b + 1) && (b - a + 1 < n || last(s) - b <= n / 2)) b++; // no verse or two left alone at the end of a surah
  return { s, a, b };
}

/** What is marked in a passage, found again in another one: the parts of `to` whose verses are all (or some) among these parts of r. */
export function carry(r, xs, to, some = false) {
  const marked = new Set(xs.flatMap(x => partVerses(r, x)));
  return parts(to).filter(x => partVerses(to, x)[some ? 'some' : 'every'](i => marked.has(i)));
}

export const idOf = r => (r.u === 'page' ? `page-${r.p}-${r.q}` : r.u ? `${r.u}-${r.i}` : `${r.s}-${r.a}-${r.b}`);
const ref = r => { const x = `${r.s}:${r.a}${r.b > r.a ? '–' + r.b : ''}`; return currentLang() === 'ar' ? `\u2066${x}\u2069` : x; }; // from left to right, inside Arabic too
/** Some of its parts, in words: « versets 190 et 191 », « pages 22, 24 et 25 », « Al-Ikhlas 112:4 · Al-Falaq 113:1–2 ». */
export function partsText(r, xs) {
  if (r.u && !byPage(r)) return runs(xs).flatMap(([a, b]) => surahsOf(a - 1, b - 1)).map(([s, a, b]) => label({ s, a, b })).join(' · ');
  const names = runs(xs).flatMap(([a, b]) => (b > a + 1 ? [`${a}${t('toWord')}${b}`] : b > a ? [a, b] : [a])), last = names.pop();
  return t(r.u ? 'somePages' : 'someVerses')(names.length ? names.join(currentLang() === 'ar' ? '، ' : ', ') + t('andWord') + last : last, xs.length);
}
/** The passage without its verses: its surah, or its name. */
export const shortLabel = r => (r.u ? label(r) : surahName(r.s));
export const label = r => (r.u === 'page' ? t('readRange')(r.p, r.q) : r.u ? `${t(r.u + 'Word')} ${r.i}` : `${surahName(r.s)} ${ref(r)}`);

const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
/** Does it name a passage that exists? */
export function exists(r) {
  if (r.u === undefined) return int(r.s, 1, 114) && int(r.a, 1, surah(r.s)[3]) && int(r.b, r.a, surah(r.s)[3]);
  return r.u === 'page' ? int(r.p, 1, PAGES) && int(r.q, r.p, PAGES) : Object.hasOwn(COUNT, r.u) && int(r.i, 1, COUNT[r.u]);
}
