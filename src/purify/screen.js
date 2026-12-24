// Ablution and full wash, each on its own screen. Only in the edition with the library.
import { $ } from '../dom.js';
import { currentLang } from '../i18n.js';
import { guideNote, stepCards } from '../library/steps.js';
import { prefs } from '../state.js';
import { GHUSL_GUIDE, GHUSL_STEPS, WUDU_GUIDE, WUDU_STEPS } from './data.js';

const SCREENS = { wudu: ['wuduNote', 'wuduGuide', WUDU_GUIDE, WUDU_STEPS], ghusl: ['ghuslNote', 'ghuslGuide', GHUSL_GUIDE, GHUSL_STEPS] };
const drawn = {};
function render(id) {
  const code = currentLang(), key = [code, prefs.tr].join();
  if (!SCREENS[id] || drawn[id] === key) return;
  drawn[id] = key;
  const [note, label, guide, steps] = SCREENS[id];
  $(id + 'Content').replaceChildren(guideNote(note, label, guide(code)), ...stepCards(steps, { failed: () => { drawn[id] = ''; } }));
}
export function wirePurify() {
  document.addEventListener('screen', e => render(e.detail));
  document.addEventListener('langchange', () => render(document.body.dataset.screen));
}
