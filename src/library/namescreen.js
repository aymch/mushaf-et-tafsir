// The names of Allah: each with its meaning and the verse or the hadith where it appears.
import { $, el } from '../dom.js';
import { core, getPage, getTr, getTrNotes, pageVerses, surahName, verseIndex } from '../data.js';
import { currentLang, t } from '../i18n.js';
import { translation } from '../reader/study.js';
import { prefs } from '../state.js';
import { arabicBlock } from '../ui/elements.js';
import { arabic, sourceLink } from './hadiths.js';
import { FROM_QURAN, NAMES } from './names.js';

const AR = () => import('./data/names.ar.json');
const FILES = { ar: AR, fr: () => import('./data/names.fr.json'), en: () => import('./data/names.en.json') };

async function verse(ref) {
  const [s, a] = ref.split(':').map(Number), p = core.vp[s - 1][a - 1], ar = currentLang() === 'ar', info = core.tr.find(x => x.id === prefs.tr);
  const [d, tr, notes] = await Promise.all([getPage(p), ar ? null : getTr(), !ar && info.notes ? getTrNotes(info.id) : null]);
  const out = [arabicBlock(pageVerses(d).find(x => x.k === ref), p)];
  if (!ar) out.push(translation(tr[verseIndex(s, a)], info, notes?.[ref] || null));
  return [...out, el('p', 'hint', `${surahName(s)} ${ref}${ar ? '' : ` · ${info.by}`}`)];
}
async function hadith(id) {
  const code = currentLang(), [list, ar] = (await Promise.all([FILES[code](), AR()])).map(m => m.default), find = l => l.find(x => x.id === id), h = find(list);
  const src = el('p', 'hint', `${h.by} · `); src.append(sourceLink(id));
  return [arabic(find(ar).text), ...(code === 'ar' ? [] : [el('p', 'dua-tr lib-text', h.text)]), src];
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
    try { body.append(...(n.verse ? await verse(n.verse) : n.hadith ? await hadith(n.hadith) : [el('p', 'hint', t('nameSunna'))])); }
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
