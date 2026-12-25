// "A surah in full", beside the daily reading and without moving it: once, every Friday or every day.
import { $, el } from '../dom.js';
import { surahName } from '../data.js';
import { t } from '../i18n.js';
import { fillSurahSelect } from '../memo/dashboard.js';
import { showScreen } from '../listen/screen.js';
import { show, syncStudyMode } from '../reader/pages.js';
import { EVERY, surahDue } from './logic.js';
import { addSurah, removeSurah, setSurah, span, surahs, today } from './store.js';
import { follow } from './track.js';
import { toast } from '../ui/elements.js';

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
  text.append(el('b', '', name), el('small', '', g.done ? t('surahRead') : isDue ? surahState(g) : t('surahFriday')));
  box.append(text);
  if (isDue && !g.done) { const bar = el('progress'); bar.max = n; bar.value = read; bar.setAttribute('aria-label', surahState(g)); box.append(bar); }
  if (isDue && !g.done) {
    const go = el('button', 'primary', t(read ? 'surahGoOn' : 'surahGo')), done = el('button', '', t('surahFinish'));
    go.onclick = () => readSurah(g.s); done.onclick = () => setSurah(g.s, { done: true });
    acts.append(go, done);
  }
  const off = el('button', 'quiet', t('btnRemove'));
  off.setAttribute('aria-label', `${t('btnRemove')} ${name}`); off.onclick = () => removeSurah(g.s);
  const when = el('select');
  when.setAttribute('aria-label', `${t('surahWhen')} ${name}`);
  when.append(...EVERY.map(x => { const o = el('option', '', t(`every_${x}`)); o.value = x; return o; }));
  when.value = g.every; when.onchange = () => setSurah(g.s, { every: when.value });
  acts.append(when, off); box.append(acts);
  return box;
}
export function renderSurahs() {
  const list = surahs(), pick = $('surahPick'), ask = el('option', '', t('surahAdd'));
  $('surahList').replaceChildren(...list.map(row));
  $('surahKahf').hidden = list.some(g => g.s === KAHF && g.every === 'friday');
  ask.value = ''; pick.value = '';
  fillSurahSelect(pick); pick.prepend(ask); pick.value = '';
}
/** The home screen: what is left to read today, otherwise the surahs chosen, so that none seems lost. */
export function surahsLine() {
  const left = surahsLeft(), list = left.length ? left : surahs(), [g] = list;
  if (!g) return null;
  return {
    name: list.map(x => surahName(x.s)).join(', '),
    state: list.length > 1 ? t('surahsCount')(list.length) : g.done ? t('surahRead') : left.length ? surahState(g) : t(`every_${g.every}`),
    open: () => (left.length === 1 ? readSurah(g.s) : showScreen('today')),
  };
}
export function wireSurahs() {
  // choosing is enough: nothing else to confirm
  $('surahPick').onchange = () => {
    const s = +$('surahPick').value, old = surahs().find(g => g.s === s);
    if (!s) return;
    if (old?.done) { const { every } = old; removeSurah(s); addSurah(s, every); } else if (!old) addSurah(s, 'once');
    renderSurahs();
    toast(t('surahAdded')(surahName(s)));
  };
  $('surahKahf').onclick = () => { addSurah(KAHF, 'friday'); toast(t('surahAdded')(surahName(KAHF))); };
}
