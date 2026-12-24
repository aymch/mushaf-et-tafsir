// Learning to pray: the steps of the prayer, on their own screen. Only in the edition with the library.
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { SALAH_STEPS, poseSvg } from './guide.js';

function render() {
  const code = currentLang();
  const isAr = code === 'ar';
  const frag = document.createDocumentFragment();
  frag.append(el('p', 'hint p-disclaimer', t('prGuideNote')));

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
    frag.append(card);
  });

  const fiqhBtn = el('button', 'primary wide', t('prSeeFiqh'));
  fiqhBtn.type = 'button';
  fiqhBtn.onclick = () => showScreen('fiqh');
  frag.append(fiqhBtn);
  $('learnContent').replaceChildren(frag);
}

export function wireLearn() {
  document.addEventListener('screen', e => { if (e.detail === 'learn') render(); });
  document.addEventListener('langchange', () => { if (document.body.dataset.screen === 'learn') render(); });
}
