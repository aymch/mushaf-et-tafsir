// The ‘Umrah step by step, with a counter for the seven rounds of the tawaf and of the sa‘i.
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { duaCard } from '../dua/screen.js';
import { verses } from '../library/verse.js';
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
  const list = x => { const ul = el('ul', 'fq-list'); ul.append(...x[code].map(s => el('li', '', s))); return ul; };
  const note = el('p', 'hint p-disclaimer', `${t('omraNote')} `), link = el('a', '', t('omraGuide'));
  link.href = GUIDE; link.target = '_blank'; link.rel = 'noopener'; note.append(link);
  $('omraContent').replaceChildren(note, ...OMRA_STEPS.map((step, i) => {
    const card = el('article', 'pr-step om-step fq-body'), head = el('h2');
    if (code === 'ar') card.dir = 'rtl';
    head.append(el('span', 'lib-num', i + 1), el('span', '', step.title[code]));
    card.append(head, list(step.text));
    if (step.verse) {
      const v = el('div', 'om-verse'); card.append(v);
      verses(...step.verse).then(nodes => v.append(...nodes, ...(step.verseSrc ? [el('p', 'hint', step.verseSrc[code])] : [])))
        .catch(e => { console.warn(e); drawn = ''; v.append(el('p', 'hint', t('loadFailed'))); });
    }
    if (step.after) card.append(list(step.after));
    for (const d of step.duas || []) card.append(...(d.when ? [el('p', '', d.when[code])] : []), duaCard(d));
    if (step.count) card.append(counter(step.count));
    return card;
  }));
}
export function wireOmra() {
  document.addEventListener('screen', e => { if (e.detail === 'omra') render(); });
  document.addEventListener('langchange', () => { if (document.body.dataset.screen === 'omra') render(); });
}
