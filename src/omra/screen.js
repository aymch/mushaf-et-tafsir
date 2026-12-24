// The ‘Umrah step by step, with a counter for the seven rounds of the tawaf and of the sa‘i.
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { guideNote, stepCards } from '../library/steps.js';
import { prefs, save } from '../state.js';
import { GUIDE, OMRA_STEPS } from './data.js';

const ROUNDS = 7;
// `key`: where the number of finished rounds is saved, so that closing the app does not lose it
function counter(key) {
  const box = el('div', 'om-count'), num = el('b', 'om-num'), next = el('p', 'hint'), more = el('button', 'primary', t('omraRound')), less = el('button', '', '−1');
  num.dir = less.dir = 'ltr'; num.setAttribute('aria-live', 'polite'); more.type = less.type = 'button'; less.setAttribute('aria-label', t('omraLess'));
  const draw = () => {
    const n = prefs[key], done = n >= ROUNDS;
    box.classList.toggle('done', done);
    num.textContent = `${done ? '✓ ' : ''}${n} / ${ROUNDS}`;
    next.textContent = done ? t('omraDone') : key === 'omraSai' ? t(n % 2 ? 'omraBack' : 'omraGo') : t('omraNext')(n + 1);
    more.textContent = t(done ? 'omraReset' : 'omraRound');
    less.disabled = !n;
  };
  const set = n => { prefs[key] = n; save(); draw(); };
  more.onclick = () => set(prefs[key] >= ROUNDS ? 0 : prefs[key] + 1);
  less.onclick = () => set(Math.max(0, prefs[key] - 1));
  const row = el('div', 'row'); row.append(less, more);
  box.append(num, next, row); draw();
  return box;
}

let drawn = '';
function render() {
  const code = currentLang(), key = [code, prefs.tr].join();
  if (drawn === key) return;
  drawn = key;
  $('omraContent').replaceChildren(guideNote('omraNote', 'omraGuide', GUIDE),
    ...stepCards(OMRA_STEPS, { extra: step => step.count && counter(step.count), failed: () => { drawn = ''; } }));
}
export function wireOmra() {
  document.addEventListener('screen', e => { if (e.detail === 'omra') render(); });
  document.addEventListener('langchange', () => { if (document.body.dataset.screen === 'omra') render(); });
}
