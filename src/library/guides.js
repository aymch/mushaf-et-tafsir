// The step-by-step pages of "Pratiquer": ablution, full wash, fasting, special cases of prayer, funeral prayer.
// Only in the edition with the library.
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { CASES } from '../practise/cases.js';
import { FAST_GUIDE, FAST_STEPS } from '../practise/fasting.js';
import { JANAZA_GUIDE, JANAZA_STEPS } from '../practise/janaza.js';
import { GHUSL_GUIDE, GHUSL_STEPS, WUDU_GUIDE, WUDU_STEPS } from '../purify/data.js';
import { prefs } from '../state.js';
import { guideNote, stepCards } from './steps.js';

// `parts`: several subjects on one page, one shown at a time
const SCREENS = {
  wudu: { note: 'wuduNote', label: 'wuduGuide', guide: WUDU_GUIDE, steps: WUDU_STEPS },
  ghusl: { note: 'ghuslNote', label: 'ghuslGuide', guide: GHUSL_GUIDE, steps: GHUSL_STEPS },
  fasting: { note: 'fastingNote', label: 'fastingGuide', guide: FAST_GUIDE, steps: FAST_STEPS },
  cases: { note: 'casesNote', label: 'casesGuide', parts: CASES },
  janaza: { note: 'janazaNote', label: 'janazaGuide', guide: JANAZA_GUIDE, steps: JANAZA_STEPS },
};
const drawn = {}, open = {};
function chips(id, parts, part) {
  const row = el('div', 'mood-chips');
  row.setAttribute('role', 'group');
  row.append(...parts.map(p => {
    const b = el('button', 'mood-chip', t(p.label));
    b.type = 'button'; b.setAttribute('aria-pressed', String(p === part));
    b.onclick = () => { open[id] = p.id; render(id); $(id + 'Content').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); };
    return b;
  }));
  return row;
}
function render(id) {
  const s = SCREENS[id], code = currentLang(), key = [code, prefs.tr, open[id]].join();
  if (!s || drawn[id] === key) return;
  drawn[id] = key;
  const part = s.parts ? s.parts.find(p => p.id === open[id]) || s.parts[0] : s;
  $(id + 'Content').replaceChildren(...(s.parts ? [chips(id, s.parts, part)] : []), guideNote(s.note, s.label, part.guide(code)),
    ...stepCards(part.steps, { failed: () => { drawn[id] = ''; } }));
}
export function wireGuides() {
  document.addEventListener('screen', e => render(e.detail));
  document.addEventListener('langchange', () => render(document.body.dataset.screen));
}
