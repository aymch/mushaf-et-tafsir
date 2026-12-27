// Dou'a (Invocations) screen organized by daily theme, in FR / EN / AR.
import { $, buzz, el, icon } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { verses } from '../library/verse.js';
import { DUA_THEMES } from './data.js';
import { momentDuas } from './moment.js';

// counts the repetitions; nothing is saved
function repeat(max) {
  const b = el('button', 'dua-count', `0 / ${max}`); let n = 0;
  b.type = 'button'; b.dir = 'ltr';
  b.onclick = () => { buzz(); n = n === max ? 0 : n + 1; b.textContent = `${n === max ? '✓ ' : ''}${n} / ${max}`; b.classList.toggle('done', n === max); };
  return b;
}
// `item.verses` come from the Quran data, any other text from the item itself
export function duaCard(item) {
  const code = currentLang(), isAr = code === 'ar', card = el('article', 'dua-card'), foot = el('div', 'dua-foot');
  foot.append(el('small', 'dua-src', item.src[code] || item.src.fr));
  if (item.verses) {
    const box = el('div'); card.append(box, foot);
    Promise.all(item.verses.map(v => verses(...v))).then(all => box.append(...all.flat())).catch(e => { console.warn(e); box.replaceChildren(el('p', 'hint', t('loadFailed'))); });
    return card;
  }
  const ar = el('p', 'dua-ar', item.ar); ar.dir = 'rtl'; ar.lang = 'ar';
  card.append(ar);
  if (!isAr) {
    const ph = el('p', 'ph', item.ph); ph.lang = 'ar-Latn';
    const tr = el('p', 'dua-tr', item[code] || item.fr); tr.lang = code;
    card.append(ph, tr);
  }
  const copy = el('button', 'dua-copy', t('copyBtn'));
  copy.type = 'button';
  copy.onclick = () => {
    const text = isAr ? item.ar : `${item.ar}\n${item.ph}\n${item[code] || item.fr}`;
    navigator.clipboard?.writeText(text).then(() => {
      copy.textContent = t('copiedBtn');
      setTimeout(() => { copy.textContent = t('copyBtn'); }, 1600);
    }).catch(() => {});
  };
  foot.append(copy);
  if (item.count) card.append(repeat(item.count));
  card.append(foot);
  return card;
}

// the drawing of each theme (index.html)
const DRAWINGS = { morning: 'sunrise', evening: 'moon', sleep: 'bed', after: 'beads', home: 'door', mosque: 'mosque', meal: 'bowl', travel: 'case', distress: 'hands' };
let activeTheme = DUA_THEMES[0].id;

function openTheme(id) {
  activeTheme = id;
  renderTheme();
  showScreen('duas');
}
function renderDua() {
  const code = currentLang();
  $('duaThemes').replaceChildren(...DUA_THEMES.map(th => {
    const b = el('button', 'dua-tile'), pic = el('span', 'hub-ico');
    b.type = 'button'; b.dataset.dua = th.id;
    pic.append(icon(DRAWINGS[th.id])); b.append(pic, el('b', '', th[code] || th.fr));
    b.onclick = () => openTheme(th.id);
    return b;
  }));
}
function renderTheme() {
  const code = currentLang(), theme = DUA_THEMES.find(x => x.id === activeTheme);
  $('duasTitle').textContent = theme[code] || theme.fr;
  $('duaContent').replaceChildren(el('p', 'hint p-disclaimer', t('duaNote')), ...theme.items.map(duaCard));
}

// for the home screen: the invocations of the moment, each with what to draw
export function duaCards(next) {
  const m = momentDuas(next), code = currentLang();
  return m && m.items.map(item => {
    const ar = el('p', 'dua-ar', item.ar), nodes = [ar]; ar.dir = 'rtl'; ar.lang = 'ar';
    if (code !== 'ar') { const tr = el('p', 'tr', item[code] || item.fr); tr.lang = code; nodes.push(tr); }
    return { title: t(m.title), ref: item.src[code] || item.src.fr, nodes, open: () => openTheme(m.id) };
  });
}

export function wireDua() {
  document.addEventListener('langchange', () => { renderDua(); renderTheme(); });
  renderDua();
}
