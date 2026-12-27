// The names of Allah: each with its meaning, the verse or the hadith where it appears, and what the commentary says of it.
import { core, getTafsir } from '../data.js';
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { richText } from '../reader/tafsir.js';
import { prefs } from '../state.js';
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
  const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const node = texts.currentNode, at = node.data.indexOf(words);
    if (at < 0) continue;
    const part = node.splitText(at), mark = el('mark', '', words); part.splitText(words.length); part.replaceWith(mark);
    break;
  }
  return [el('h3', '', t('hadithAbout')), box, el('p', 'hint', info.lang === 'ar' ? `${info.ar} · ${info.by}` : info.by)];
}
function card(n, i) {
  const box = el('details', 'fq-card lib-name'), sum = el('summary'), names = el('span', 'lib-names'), ar = el('b', 'lib-ar', n.ar), code = currentLang();
  ar.lang = 'ar'; ar.dir = 'rtl';
  names.append(el('b', '', n.ph));
  if (code === 'fr') names.append(el('small', '', n.fr));
  sum.append(el('span', 'lib-num', i + 1), ...(code === 'ar' ? [] : [names]), ar);
  box.append(sum);
  box.addEventListener('toggle', async () => {
    if (!box.open || box.children.length > 1) return;
    const body = el('div', 'lib-body'); box.append(body);
    try { body.append(...(n.verse ? (await Promise.all([commentary(n), verses(...n.verse.split(':').map(Number))])).flat() : n.hadith ? await hadith(n.hadith) : [el('p', 'hint', t('nameSunna'))])); }
    catch (e) { console.warn(e); body.remove(); box.open = false; }
  });
  return box;
}
let drawn = '';
function render() {
  const key = [currentLang(), prefs.tr].join(); // the verses follow the chosen translation
  if (drawn === key) return;
  drawn = key;
  const cards = NAMES.map(card), head = k => el('h2', 'lib-head', t(k));
  $('namesContent').replaceChildren(head('namesQuran'), ...cards.slice(0, FROM_QURAN), head('namesSunna'), ...cards.slice(FROM_QURAN));
}
export function wireNames() {
  document.addEventListener('screen', e => { if (e.detail === 'names') render(); });
  document.addEventListener('langchange', () => { if (document.body.dataset.screen === 'names') render(); });
}
