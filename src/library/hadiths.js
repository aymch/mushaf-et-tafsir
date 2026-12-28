// The 42 hadiths of an-Nawawi, as published by HadeethEnc.com.
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';

const AR = () => import('./data/nawawi.ar.json');
const FILES = { ar: AR, fr: () => import('./data/nawawi.fr.json'), en: () => import('./data/nawawi.en.json') };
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

let drawn = '';
async function render() {
  const code = currentLang(), host = $('nawawiContent');
  if (drawn === code) return;
  drawn = code;
  try {
    const [list, ar] = (await Promise.all([FILES[code](), AR()])).map(m => m.default);
    if (drawn !== code) return;
    host.replaceChildren(...list.map((h, i) => {
      const card = el('details', 'fq-card'), sum = el('summary'), title = el('b', '', h.title);
      if (code === 'ar') title.className = 'lib-ar';
      sum.append(el('span', 'lib-num', i + 1), title); card.append(sum);
      card.addEventListener('toggle', () => { if (card.open && card.children.length === 1) card.append(body(h, ar[i])); });
      return card;
    }));
  } catch (e) { console.warn(e); drawn = ''; host.replaceChildren(el('p', 'msg', t('loadFailed'))); }
}
export function wireHadiths() {
  document.addEventListener('screen', e => { if (e.detail === 'nawawi') render(); });
  document.addEventListener('langchange', () => { if (document.body.dataset.screen === 'nawawi') render(); });
}
