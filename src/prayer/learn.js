// Learning to pray: the steps of the prayer, on their own screen. Only in the edition with the library.
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { go } from '../reader/tafsir.js';
import { viewLinks } from '../library/steps.js';
import { SALAH_OVERVIEW, SALAH_STEPS, poseSvg } from './guide.js';

function render() {
  const code = currentLang();
  const isAr = code === 'ar';
  const frag = document.createDocumentFragment();
  frag.append(el('p', 'hint p-disclaimer', t('prGuideNote')));

  // Daily prayers overview (rak‘at & aloud/quiet)
  const over = el('article', 'pr-step om-step fq-body');
  if (isAr) over.dir = 'rtl';
  const oh = el('h2');
  oh.append(el('span', '', SALAH_OVERVIEW.title[code] || SALAH_OVERVIEW.title.fr));
  const ul = el('ul', 'fq-list');
  ul.append(...SALAH_OVERVIEW.rows.map(r => el('li', '', r[code] || r.fr)));
  over.append(oh, ul, el('p', 'hint', SALAH_OVERVIEW.structure[code] || SALAH_OVERVIEW.structure.fr));
  frag.append(over);

  // Salah steps
  SALAH_STEPS.forEach(st => {
    const card = el('article', 'pr-step');
    const head = el('div', 'pr-step-head');
    const iconWrap = el('div', 'pr-pose-wrap');
    iconWrap.innerHTML = poseSvg(st.pose);
    const meta = el('div');
    meta.append(el('b', '', st.title[code] || st.title.fr), el('p', 'hint', st.desc[code] || st.desc.fr));
    head.append(iconWrap, meta);
    const ar = el('p', 'dua-ar', st.ar); ar.dir = 'rtl'; ar.lang = 'ar';
    card.append(head, ar);
    if (!isAr) {
      const ph = el('p', 'ph', st.ph);
      const tr = el('p', 'dua-tr', st.tr[code] || st.tr.fr);
      card.append(ph, tr);
    }
    if (st.openSurah) {
      const b = el('button', '', `${t('pRead')} · Al-Fatiha`);
      if (isAr) b.textContent = `${t('pRead')} · الفاتحة`;
      b.type = 'button';
      b.onclick = () => { showScreen('read'); go(st.openSurah, 1); };
      card.append(b);
    }
    if (st.src) card.append(el('p', 'hint om-src', st.src[code] || st.src.fr));
    card.append(...viewLinks(st));
    frag.append(card);
  });

  $('learnContent').replaceChildren(frag);
}

export function wireLearn() {
  document.addEventListener('screen', e => { if (e.detail === 'learn') render(); });
  document.addEventListener('langchange', () => { if (document.body.dataset.screen === 'learn') render(); });
}
