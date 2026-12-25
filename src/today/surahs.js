// Surahs, in full or some of their verses, beside the daily reading and without moving it: once, every Friday or every day.
import { $, el } from '../dom.js';
import { t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { show, syncStudyMode } from '../reader/pages.js';
import { EVERY, surahDue, surahKey } from './logic.js';
import { addSurah, removeSurah, setSurah, span, surahLabel, surahs, today } from './store.js';
import { follow } from './track.js';

export const KAHF = 18;
const count = g => { const [first, last] = span(g), n = last - first + 1; return [g.done ? n : g.at - first, n]; };
export const surahState = g => t('readCount')(...count(g));
/** Those to read today and not finished yet. */
export const surahsLeft = () => surahs().filter(g => surahDue(g, today()) && !g.done);

/** Opens a surah where it was left; it is followed page after page. k: see surahKey; a number for a whole surah. */
export function readSurah(k) {
  const find = () => surahs().find(x => surahKey(x) === k);
  if (!find()) addSurah(k, 'once');
  const g = find();
  showScreen('read');
  syncStudyMode();
  follow(k); // before the page opens: it must not move the daily reading
  show(g.done ? span(g)[0] : g.at);
}

function row(g) {
  const box = el('div', 'goal surah'), k = surahKey(g), name = surahLabel(g), [read, n] = count(g), isDue = surahDue(g, today());
  const text = el('div'), acts = el('div', 'row');
  text.append(el('b', '', name), el('small', '', g.done ? t('surahRead') : isDue ? surahState(g) : t('surahFriday')));
  box.append(text);
  if (isDue && !g.done) { const bar = el('progress'); bar.max = n; bar.value = read; bar.setAttribute('aria-label', surahState(g)); box.append(bar); }
  if (isDue && !g.done) {
    const go = el('button', 'primary', t(read ? 'surahGoOn' : 'surahGo')), done = el('button', '', t('surahFinish'));
    go.onclick = () => readSurah(k); done.onclick = () => setSurah(k, { done: true });
    acts.append(go, done);
  }
  const off = el('button', 'quiet', t('btnRemove'));
  off.setAttribute('aria-label', `${t('btnRemove')} ${name}`); off.onclick = () => removeSurah(k);
  const when = el('select');
  when.setAttribute('aria-label', `${t('surahWhen')} ${name}`);
  when.append(...EVERY.map(x => { const o = el('option', '', t(`every_${x}`)); o.value = x; return o; }));
  when.value = g.every; when.onchange = () => setSurah(k, { every: when.value });
  acts.append(when, off); box.append(acts);
  return box;
}
export function renderSurahs() {
  $('surahList').replaceChildren(...surahs().map(row));
}
/** The home screen: what is left to read today, otherwise the surahs chosen, so that none seems lost. */
export function surahsLine() {
  const left = surahsLeft(), list = left.length ? left : surahs(), [g] = list;
  if (!g) return null;
  return {
    name: list.map(surahLabel).join(', '),
    state: list.length > 1 ? t('surahsCount')(list.length) : g.done ? t('surahRead') : left.length ? surahState(g) : t(`every_${g.every}`),
    open: () => (left.length === 1 ? readSurah(surahKey(g)) : showScreen('today')),
  };
}
