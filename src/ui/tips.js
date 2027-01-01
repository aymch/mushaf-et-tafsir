// Three short tips in the reader, each at the moment it is useful and once for all (prefs.tips): what cannot be guessed.
// That of the tafsir comes when it is ticked, never when the page opens.
// No tour at the start. A tip stays until it is closed, acted on, or the screen is left; one at most per visit.
import { $ } from '../dom.js';
import { t } from '../i18n.js';
import { practice } from '../memo/practice.js';
import { prefs, save } from '../state.js';
import { dayGoal } from '../today/store.js';
import { stage } from './elements.js';

export const TIPS = ['tafsir', 'free', 'memo'];
let timer = 0, visit = false, shown = '';

function hide() { shown = ''; $('tip').hidden = true; }
/** What to say here, if it was never said: { id, text, act, go }. `act` is the button that does it right away. */
function wanted() {
  const fresh = id => !prefs.tips.includes(id);
  if (practice) return fresh('memo') ? { id: 'memo', text: t('tipMemo') } : null;
  // read freely while a daily reading is waiting: the second tab of #readMode goes to it (track.js)
  if (fresh('free') && !$('readMode').hidden && $('readMode').dataset.free === 'true' && !dayGoal().done) return { id: 'free', text: t('tipFree'), act: `${$('modeDay').textContent} ›`, go: () => $('modeDay').click() };
  return null;
}
// just above what is at the bottom of the screen, so that nothing to touch is covered
function place() {
  const tops = ['.opts', 'footer', '#mini', '#memoBar'].map(q => document.querySelector(q)).filter(n => n?.offsetHeight).map(n => n.getBoundingClientRect().top).filter(y => y > innerHeight / 2);
  $('tip').style.bottom = `${Math.round(innerHeight - Math.min(innerHeight, ...tops) + 8)}px`;
}
function look() {
  if (visit || document.body.dataset.screen !== 'read' || document.body.classList.contains('chrome-hidden')) return;
  const tip = wanted();
  if (tip) say(tip);
}
function say(tip) {
  visit = true; shown = tip.id;
  prefs.tips.push(tip.id); save();
  $('tipText').textContent = tip.text;
  $('tipGo').hidden = !tip.act; $('tipGo').textContent = tip.act || '';
  $('tipGo').onclick = () => { hide(); tip.go(); };
  $('tip').hidden = false;
  place();
}
const soon = () => { clearTimeout(timer); timer = setTimeout(look, 900); }; // once the page is there
export function wireTips() {
  $('tipOk').onclick = hide;
  document.addEventListener('screen', () => { hide(); visit = false; soon(); });
  document.addEventListener('page', soon);
  $('showTafsir').addEventListener('change', e => {
    if (!e.target.checked) { if (shown === 'tafsir') hide(); } else if (!prefs.tips.includes('tafsir')) say({ id: 'tafsir', text: t('tipTafsir') });
  });
  stage.addEventListener('click', e => { if (shown === 'tafsir' && !e.target.closest('.opts')) hide(); }); // understood
  addEventListener('resize', () => { if (shown) place(); });
}
