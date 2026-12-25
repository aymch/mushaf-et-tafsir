// "A surah in full", beside the daily reading and without moving it: once, every Friday or every day.
import { $, el } from '../dom.js';
import { surahName } from '../data.js';
import { t } from '../i18n.js';
import { fillSurahSelect } from '../memo/dashboard.js';
import { showScreen } from '../listen/screen.js';
import { show, syncStudyMode } from '../reader/pages.js';
import { surahDue } from './logic.js';
import { addSurah, removeSurah, setSurah, span, surahs, today } from './store.js';
import { follow } from './track.js';

export const KAHF = 18;
const count = g => { const [first, last] = span(g.s), n = last - first + 1; return [g.done ? n : g.at - first, n]; };
export const surahState = g => t('readCount')(...count(g));
/** Those to read today and not finished yet. */
export const surahsLeft = () => surahs().filter(g => surahDue(g, today()) && !g.done);

/** Opens a surah where it was left; it is followed page after page. */
export function readSurah(s) {
  if (!surahs().some(g => g.s === s)) addSurah(s, 'once');
  const g = surahs().find(x => x.s === s);
  showScreen('read');
  syncStudyMode();
  show(g.done ? span(s)[0] : g.at);
  follow(g.done ? 0 : s);
}

function row(g) {
  const box = el('div', 'goal surah'), name = surahName(g.s), [read, n] = count(g), isDue = surahDue(g, today());
  const text = el('div'), acts = el('div', 'row');
  text.append(el('b', '', name), el('small', '', [t(`every_${g.every}`), g.done ? t('surahRead') : isDue ? surahState(g) : ''].filter(Boolean).join(' · ')));
  box.append(text);
  if (isDue && !g.done) { const bar = el('progress'); bar.max = n; bar.value = read; bar.setAttribute('aria-label', surahState(g)); box.append(bar); }
  if (isDue && !g.done) {
    const go = el('button', 'primary', t(read ? 'surahGoOn' : 'surahGo')), done = el('button', '', t('surahFinish'));
    go.onclick = () => readSurah(g.s); done.onclick = () => setSurah(g.s, { done: true });
    acts.append(go, done);
  }
  const off = el('button', 'quiet', t('btnRemove'));
  off.setAttribute('aria-label', `${t('btnRemove')} ${name}`); off.onclick = () => removeSurah(g.s);
  acts.append(off); box.append(acts);
  return box;
}
export function renderSurahs() {
  const list = surahs();
  $('surahList').replaceChildren(...list.map(row));
  $('surahKahf').hidden = list.some(g => g.s === KAHF && g.every === 'friday');
}
export function wireSurahs() {
  $('surahAdd').onclick = () => {
    const open = $('surahForm').hidden;
    $('surahForm').hidden = !open; $('surahAdd').setAttribute('aria-expanded', String(open));
    if (open) { const first = !$('surahPick').value; fillSurahSelect($('surahPick')); if (first) $('surahPick').value = KAHF; }
  };
  const close = () => { $('surahForm').hidden = true; $('surahAdd').setAttribute('aria-expanded', 'false'); };
  $('surahForm').onsubmit = e => { e.preventDefault(); close(); addSurah(+$('surahPick').value, $('surahEvery').value); };
  $('surahKahf').onclick = () => { close(); addSurah(KAHF, 'friday'); };
}
