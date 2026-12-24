// Dou'a (Invocations) screen organized by daily theme, in FR / EN / AR.
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { DUA_THEMES } from './data.js';
import { momentDuas } from './moment.js';

let activeTheme = DUA_THEMES[0].id;

function renderDua() {
  const host = $('duaContent'), tabs = $('duaThemes');
  if (!host || !tabs) return;
  const code = currentLang();
  const isAr = code === 'ar';
  const theme = DUA_THEMES.find(x => x.id === activeTheme) || DUA_THEMES[0];

  tabs.replaceChildren(...DUA_THEMES.map(th => {
    const b = el('button', 'dua-chip', th[code] || th.fr);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(th.id === theme.id));
    b.onclick = () => { activeTheme = th.id; renderDua(); };
    return b;
  }));

  const frag = document.createDocumentFragment();
  frag.append(el('p', 'hint p-disclaimer', t('duaNote')));
  theme.items.forEach(item => {
    const card = el('article', 'dua-card');
    const ar = el('p', 'dua-ar', item.ar); ar.dir = 'rtl'; ar.lang = 'ar';
    card.append(ar);
    if (!isAr) {
      const ph = el('p', 'ph', item.ph); ph.lang = 'ar-Latn';
      const tr = el('p', 'dua-tr', item[code] || item.fr); tr.lang = code;
      card.append(ph, tr);
    }
    const foot = el('div', 'dua-foot');
    foot.append(el('small', 'dua-src', item.src[code] || item.src.fr));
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
    card.append(foot);
    frag.append(card);
  });
  host.replaceChildren(frag);
}

// for the home screen: the invocations of the moment, each with what to draw
export function duaCards(next) {
  const m = momentDuas(next), code = currentLang();
  return m && m.items.map(item => {
    const ar = el('p', 'dua-ar', item.ar), nodes = [ar]; ar.dir = 'rtl'; ar.lang = 'ar';
    if (code !== 'ar') { const tr = el('p', 'tr', item[code] || item.fr); tr.lang = code; nodes.push(tr); }
    return { title: t(m.title), ref: item.src[code] || item.src.fr, nodes, open: () => { activeTheme = m.id; showScreen('dua'); } };
  });
}

export function wireDua() {
  document.addEventListener('screen', e => { if (e.detail === 'dua') renderDua(); });
  document.addEventListener('langchange', () => { if (document.body.dataset.screen === 'dua') renderDua(); });
  renderDua();
}
