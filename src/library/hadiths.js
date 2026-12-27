// The 42 hadiths of an-Nawawi, and those of the card of the home screen, as published by HadeethEnc.com.
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';

// by screen: the 42 of an-Nawawi, and those of the home card (src/dua/moment.js)
export const FILES = {
  nawawi: { ar: () => import('./data/nawawi.ar.json'), fr: () => import('./data/nawawi.fr.json'), en: () => import('./data/nawawi.en.json') },
  hadiths: { ar: () => import('./data/moment.ar.json'), fr: () => import('./data/moment.fr.json'), en: () => import('./data/moment.en.json') },
};
export const arabic = text => { const p = el('p', 'dua-ar lib-text', text); p.dir = 'rtl'; p.lang = 'ar'; return p; };
export function sourceLink(id, lang = currentLang()) {
  const a = el('a', '', `HadeethEnc.com · ${id}`);
  a.href = `https://hadeethenc.com/${lang}/browse/hadith/${id}`; a.target = '_blank'; a.rel = 'noopener';
  return a;
}

function body(h, ar) {
  const code = currentLang(), isAr = code === 'ar', box = el('div', 'fq-body lib-body');
  box.lang = code; box.dir = isAr ? 'rtl' : 'ltr';
  box.append(arabic(ar.text));
  if (!isAr) box.append(h.text ? el('p', 'dua-tr lib-text', h.text) : el('p', 'hint', t('hadithIncomplete')));
  box.append(el('p', 'fq-cons', [h.by, h.grade].filter(Boolean).join(' · ')), el('h3', '', t('hadithAbout')), el('p', 'lib-text', h.about));
  if (h.hints.length) {
    const ul = el('ul', 'fq-list');
    ul.append(...h.hints.map(x => el('li', '', x)));
    box.append(el('h3', '', t('hadithHints')), ul);
  }
  const src = el('p', 'hint'); src.append(sourceLink(h.id)); box.append(src);
  return box;
}

const drawn = {};
async function render(name) {
  const code = currentLang(), host = $(`${name}Content`);
  if (drawn[name] === code) return;
  drawn[name] = code;
  try {
    const [list, ar] = (await Promise.all([FILES[name][code](), FILES[name].ar()])).map(m => m.default);
    if (drawn[name] !== code) return;
    host.replaceChildren(...list.map((h, i) => {
      const card = el('details', 'fq-card'), sum = el('summary'), title = el('b', '', h.title);
      card.dataset.hadith = h.id;
      if (code === 'ar') title.className = 'lib-ar';
      sum.append(el('span', 'lib-num', i + 1), title); card.append(sum);
      card.addEventListener('toggle', () => fill(card, h, ar[i]));
      return card;
    }));
  } catch (e) { console.warn(e); drawn[name] = ''; host.replaceChildren(el('p', 'msg', t('loadFailed'))); }
}
const fill = (card, h, ar) => { if (card.open && card.children.length === 1) card.append(body(h, ar)); };
/** From the home card: its hadith, whole, among the others in the library. */
export async function openHadith(id) {
  await render('hadiths');
  showScreen('hadiths');
  for (const card of $('hadithsContent').querySelectorAll('details')) {
    card.open = card.dataset.hadith === String(id);
    if (card.open) { card.dispatchEvent(new Event('toggle')); card.scrollIntoView({ block: 'start' }); } // its text first: there must be something to scroll
  }
}
export function wireHadiths() {
  const here = () => document.body.dataset.screen;
  document.addEventListener('screen', e => { if (FILES[e.detail]) render(e.detail); });
  document.addEventListener('langchange', () => { if (FILES[here()]) render(here()); });
}
