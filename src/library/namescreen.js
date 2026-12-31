// The names of Allah, learnt one after the other, one a day unless the reader wants more: no name belongs to a date.
// Each with its meaning, what a book says of it (book.js), and the verse or the hadith where it appears. A name that is not in the book, and
// the whole list in Arabic: what the commentary of the verse says of it, or the explanation of the hadith.
import { core, getTafsir } from '../data.js';
import { $, buzz, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { richText } from '../reader/tafsir.js';
import { prefs, save } from '../state.js';
import { highlight } from '../ui/elements.js';
import { fromBook } from './book.js';
import { EXPLAINED } from './explained.js';
import { arabic, sourceLink } from './hadiths.js';
import { FROM_QURAN, NAMES } from './names.js';
import { verses } from './verse.js';

const AR = () => import('./data/names.ar.json');
const FILES = { ar: AR, fr: () => import('./data/names.fr.json'), en: () => import('./data/names.en.json') };

async function hadith(id) {
  const code = currentLang(), [list, ar] = (await Promise.all([FILES[code](), AR()])).map(m => m.default), find = l => l.find(x => x.id === id), h = find(list);
  const src = el('p', 'hint', h ? `${h.by} · ` : ''); src.append(sourceLink(id, h ? code : 'ar'));
  if (!h) return [arabic(find(ar).text), el('p', 'hint', t('hadithNoTr')), src];
  return [arabic(find(ar).text), ...(code === 'ar' ? [] : [el('p', 'dua-tr lib-text', h.text)]), ...(h.about ? [el('h3', '', t('hadithAbout')), el('p', 'lib-text', h.about)] : []), src];
}
// the commentary of the verse, as published; the words on the name are only highlighted
const COMMENTARY = { fr: ['mukhtasar-fr', 0], en: ['mukhtasar-en', 1], ar: ['muyassar', 2] };
async function commentary(n) {
  const [id, i] = COMMENTARY[currentLang()], [s, a] = n.verse.split(':').map(Number), { hit } = await getTafsir(id, s, a), box = el('div', 'lib-tafsir'), info = core.tf.find(x => x.id === id), words = EXPLAINED[n.ph][i];
  box.lang = info.lang; box.dir = info.lang === 'ar' ? 'rtl' : 'ltr';
  richText(box, hit[3].split('[التفسير]').at(-1)); // in Arabic, the first verse of a surah also carries its presentation
  highlight(box, `{${words}}`);
  return [el('h3', '', t('hadithAbout')), box, el('p', 'hint', info.lang === 'ar' ? `${info.ar} · ${info.by}` : info.by)];
}
const known = n => prefs.names.known.includes(n.ph);
const button = (cls, text, onclick) => Object.assign(el('button', cls, text), { type: 'button', onclick });
function line(n, i) {
  const names = el('span', 'lib-names'), ar = el('b', 'lib-ar', n.ar), code = currentLang();
  ar.lang = 'ar'; ar.dir = 'rtl';
  names.append(el('b', '', n.ph));
  if (code === 'fr') names.append(el('small', '', n.fr));
  return [el('span', 'lib-num', i + 1), ...(code === 'ar' ? [] : [names]), ar];
}
async function explain(n) {
  const body = el('div', 'lib-body'), book = await fromBook(n.ph);
  if (book) body.append(...book, ...(n.verse || n.hadith ? [el('h3', '', t(n.verse ? 'nameVerse' : 'nameHadith'))] : []));
  if (n.verse) body.append(...(await Promise.all([book ? [] : commentary(n), verses(...n.verse.split(':').map(Number))])).flat());
  else if (n.hadith) body.append(...await hadith(n.hadith));
  else if (!book) body.append(el('p', 'hint', t('nameSunna')));
  return body;
}
function card(n, i) {
  const box = el('details', 'fq-card lib-name'), sum = el('summary'), mark = button('name-mark', '', () => {
    // a name taken back may be the one of today: it is offered again at once
    prefs.names = known(n) ? { known: prefs.names.known.filter(x => x !== n.ph), on: '' } : { ...prefs.names, known: [...prefs.names.known, n.ph] };
    save(); paintAll();
  });
  sum.append(...line(n, i)); box.append(sum); box.dataset.name = n.ph;
  box.addEventListener('toggle', async () => {
    if (!box.open || box.children.length > 1) return;
    box.append(mark); paintKnown();
    try { box.append(await explain(n)); } catch (e) { console.warn(e); mark.remove(); box.open = false; }
  });
  return box;
}
// ticks in the list, count on the home screen
function paintKnown() {
  for (const box of $('namesContent').querySelectorAll('.lib-name')) {
    const on = prefs.names.known.includes(box.dataset.name), mark = box.querySelector('.name-mark');
    box.classList.toggle('known', on);
    if (mark) mark.textContent = t(on ? 'nameForgot' : 'nameLearnt');
  }
  const n = prefs.names.known.length, ring = $('goNames').querySelector('circle:last-of-type');
  $('goNamesN').textContent = `${n}/${NAMES.length}`;
  ring.setAttribute('stroke-dasharray', `${n} 99`); ring.style.display = n ? '' : 'none';
}
const today = () => new Date().toDateString();
let further = false, shown = ''; // further: another one today
/** The name to learn, or the one learnt today until tomorrow. */
async function paintNow() {
  const list = prefs.names.known, next = NAMES.find(n => !known(n)), rest = next && prefs.names.on === today() && !further && list.length;
  const n = rest || !next ? NAMES.find(x => x.ph === list.at(-1)) : next, key = [currentLang(), prefs.tr, n.ph, rest, list.length].join(), box = $('nameNow');
  if (shown === key) return;
  shown = key;
  const head = el('p', 'name-head'), bar = Object.assign(el('progress'), { max: NAMES.length, value: list.length }), row = el('div', 'name-line');
  head.append(el('b', '', next ? t(rest ? 'nameLast' : 'nameNext') : ''), el('small', '', t('namesKnown')(list.length)));
  bar.setAttribute('aria-label', t('namesKnown')(list.length));
  row.append(...line(n, NAMES.indexOf(n)));
  const acts = !next ? [el('p', 'name-done', t('namesAll'))]
    : rest ? [el('p', 'name-done', t('nameTomorrow')), button('quiet name-more', t('nameMore'), () => { further = true; paintNow(); })]
      : [button('primary', t('nameLearnt'), () => { further = false; prefs.names = { known: [...prefs.names.known, n.ph], on: today() }; save(); buzz(); paintAll(); })];
  box.replaceChildren(head, bar, row, ...acts);
  try { const body = await explain(n); if (shown === key) box.append(body); } catch (e) { console.warn(e); if (shown === key) shown = ''; }
}
function paintAll() { paintKnown(); paintNow(); }
let drawn = '';
function render() {
  paintNow();
  const key = [currentLang(), prefs.tr].join(); // the verses follow the chosen translation
  if (drawn === key) return;
  drawn = key;
  const cards = NAMES.map(card), head = k => el('h2', 'lib-head', t(k));
  $('namesContent').replaceChildren(head('namesQuran'), ...cards.slice(0, FROM_QURAN), head('namesSunna'), ...cards.slice(FROM_QURAN));
  paintKnown();
}
export function wireNames() {
  document.addEventListener('screen', e => { if (e.detail === 'names') render(); });
  document.addEventListener('langchange', () => { paintKnown(); if (document.body.dataset.screen === 'names') render(); });
}
