// Fiqh al-'Ibadat screen with a 4-madhhab selector (Hanafi, Maliki, Shafi'i, Hanbali).
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { prefs, save } from '../state.js';
import { FIQH_TOPICS, MADHHABS } from './data.js';

function renderFiqh() {
  const host = $('fiqhContent');
  if (!host) return;
  const code = currentLang();
  const mId = MADHHABS.some(m => m.id === prefs.madhhab) ? prefs.madhhab : 'maliki';
  const mObj = MADHHABS.find(m => m.id === mId);

  const picker = $('fiqhSchools');
  if (picker) {
    picker.replaceChildren(...MADHHABS.map(m => {
      const b = el('button', 'fq-school');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(m.id === mId));
      const label = el('b', '', m[code] || m.fr);
      const sub = el('small', '', code === 'ar' ? m.imam : m.ar);
      b.append(label, sub);
      b.onclick = () => { prefs.madhhab = m.id; save(); renderFiqh(); };
      return b;
    }));
  }

  const frag = document.createDocumentFragment();
  frag.append(el('p', 'hint p-disclaimer', t('fiqhNote')));
  FIQH_TOPICS.forEach((topic, idx) => {
    const det = el('details', 'fq-card');
    if (idx === 0) det.open = true;
    const tr = topic[code] || topic.fr;
    const sum = el('summary');
    const titleBox = el('div');
    titleBox.append(el('b', '', tr.title), el('small', '', tr.sub));
    sum.append(titleBox);
    const body = el('div', 'fq-body');
    body.dir = code === 'ar' ? 'rtl' : 'ltr';
    body.lang = code;
    const cons = el('p', 'fq-cons', `${t('fiqhConsensus')} ${topic.consensus[code] || topic.consensus.fr}`);
    const head = el('h3', '', `${t('fiqhSchoolTitle')} ${mObj[code] || mObj.fr} (${mObj.ar})`);
    const ul = el('ul', 'fq-list');
    const items = topic.schools[mId]?.[code] || topic.schools[mId]?.fr || [];
    items.forEach(txt => ul.append(el('li', '', txt)));
    body.append(cons, head, ul);
    det.append(sum, body);
    frag.append(det);
  });
  host.replaceChildren(frag);
}

export function wireFiqh() {
  document.addEventListener('screen', e => { if (e.detail === 'fiqh') renderFiqh(); });
  document.addEventListener('langchange', () => { if (document.body.dataset.screen === 'fiqh') renderFiqh(); });
  renderFiqh();
}
