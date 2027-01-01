// Keeps the place of the daily reading, and of the surahs beside it, on the page where the reader stops. Only what was opened
// from its own button moves: opened any other way, the mushaf is read freely, and only reaches the goal of the day from a few pages
// on (FREE in logic.js). #readMode says which: two tabs, to go from one to the other (asked for by a tester, lost between the two).
import { $ } from '../dom.js';
import { page, setPage, show } from '../reader/pages.js';
import { closeTafsir } from '../reader/tafsir.js';
import { practice } from '../memo/practice.js';
import { prefs } from '../state.js';
import { t } from '../i18n.js';
import { toast } from '../ui/elements.js';
import { tally } from '../parcours/log.js';
import { FREE, STAY, moveSurah, moveTo, portion, read, readToday, surahKey } from './logic.js';
import { addFree, dayGoal, freePages, reading, setReading, setSurah, span, surahLabel, surahs, today } from './store.js';

let last = 0;
let only = null; // what is being read: 'daily', a surah (surahKey), or null when reading freely
let left = null; // what was being read before going elsewhere in the mushaf
let base = null; // the reading, 'free' or as `only`, in which a tab of #readMode was touched: back returns there first
export const follow = what => { only = what; left = base = null; };
const surahOf = k => surahs().find(g => surahKey(g) === k);
/** The second tab: the surah that was left, otherwise the daily reading, if there is one. Also once the goal is reached: there on
 * some days only, it looked like a fault (asked for by the author). */
function resumable() {
  if (left && left !== 'daily' && surahOf(left)) return left;
  return reading().set ? 'daily' : null;
}

/** From the free reading to the one of the programme, or back to the page read freely. open(k): opens the daily reading or a surah. */
function swap(open, to) {
  const from = only || 'free', first = base;
  if (!to || to === from) return;
  closeTafsir();
  if (to === 'free') { left = only; only = null; show(prefs.page); } else open(to);
  base = first === to ? null : first ?? from;
}
function advance(from) {
  if (only === 'daily') {
    const before = reading(), after = moveTo(before, page, from);
    if (after === before) return;
    const reached = dayGoal().done; // also by what was read freely
    tally({ p: read(after) - read(before) });
    setReading({ at: after.at });
    if (portion(after).done && !reached) toast(t('readGoalToast'));
    return;
  }
  const g = surahOf(only), after = g && moveSurah(g, page, from, span(g));
  if (after === g) return;
  const reached = dayGoal().done;
  setSurah(only, after);
  if (after.done) toast(t(!reached && reading().set && dayGoal().done ? 'surahGoalToast' : 'surahToast')(surahLabel(g)));
}
function inside() {
  if (only === 'daily') { const r = reading(); return r.at === page || portion(r).pages.includes(page); }
  const g = surahOf(only), [first, end] = g ? span(g) : [];
  return page >= first && page <= end;
}
function turned(e) {
  const from = last;
  last = page;
  if (practice || document.body.dataset.screen !== 'read') return;
  if (only && page !== from) {
    advance(from);
    // turning a page keeps to the reading; going elsewhere (index, search, bookmark, slider) leaves it
    if (Math.abs(page - from) !== 1 && !inside()) { left = only; only = base = null; }
  }
  if (only) e.preventDefault(); // the place of the free reading stays where it was
  paintMode();
}
// How long each page read freely stayed on the screen today, in one or several times; nothing runs while the app is hidden.
let since = 0, seen = 0, timer = 0, spent = { date: '', ms: {} };
function watch() {
  clearTimeout(timer);
  if (since) spent.ms[seen] = (spent.ms[seen] || 0) + performance.now() - since;
  since = 0;
  if (spent.date !== today()) spent = { date: today(), ms: {} };
  if (only || practice || document.hidden || document.body.dataset.screen !== 'read' || freePages().includes(page) || readToday(reading(), page)) return;
  since = performance.now(); seen = page;
  timer = setTimeout(stayed, STAY - (spent.ms[page] || 0));
}
function stayed() {
  const before = dayGoal().done;
  since = 0;
  addFree(seen);
  const now = dayGoal();
  if (!before && now.done) toast(reading().set ? t('readGoalToast') : t('freeDone')(now.free));
}
/** Is the name of a tab cut? To a fraction of a pixel: scrollWidth rounds, and « … » comes for less. */
function isCut(id) {
  const name = $(id).firstChild, text = document.createRange();
  text.selectNodeContents(name);
  return text.getBoundingClientRect().width > name.getBoundingClientRect().width + 0.01;
}
function paintMode() {
  if (document.body.dataset.screen !== 'read') return;
  const second = only || resumable(), g = only && only !== 'daily' ? surahOf(only) : null, r = reading(), p = portion(r);
  $('readMode').hidden = !second;
  $('readMode').dataset.free = String(!only);
  $('modeBar').hidden = true;
  const tabs = { modeFree: t('hubRead'), modeDay: second && surahOf(second) ? surahLabel(surahOf(second)) : t('readTitle') };
  for (const [id, name] of Object.entries(tabs)) { $(id).firstChild.textContent = name; $(id).setAttribute('aria-pressed', String((id === 'modeDay') === Boolean(only))); }
  // the whole sentence, or only its numbers where the tabs need the room (narrow screen, large text)
  const say = (long, short) => { $('modeState').textContent = long; if (isCut('modeFree') || isCut('modeDay')) $('modeState').textContent = short; };
  const count = (n, total) => say(t('modeCount')(n, total), `${n} / ${total}`);
  if (!only) {
    const free = r.set ? freePages().length : 0;
    if (r.set && dayGoal().done) say(t('modeDone'), '✓');
    else if (free) count(free, FREE);
    else say('', '');
    return;
  }
  const [first, end] = g ? span(g) : [], total = g ? end - first + 1 : p.pages.length, n = g ? (g.done ? total : g.at - first) : p.count;
  if (n >= total) say(t(g ? 'surahRead' : 'modeDone'), '✓'); else count(n, total);
  $('modeBar').hidden = false; $('modeBar').max = total; $('modeBar').value = n;
}
export function wireTracking(open) {
  $('modeFree').onclick = () => swap(open, 'free');
  $('modeDay').onclick = () => swap(open, only || resumable());
  new ResizeObserver(paintMode).observe($('readMode')); // out of full screen, or the phone turned: the room is measured again
  document.addEventListener('back', e => {
    if (base === null || practice || document.body.dataset.screen !== 'read' || (base !== 'free' && base !== 'daily' && !surahOf(base))) return;
    e.preventDefault();
    swap(open, base);
  });
  document.addEventListener('page', turned);
  document.addEventListener('screen', e => {
    if (e.detail === 'read') return;
    if (only) setPage(prefs.page); // the mushaf opens again where it was read freely
    only = left = base = null;
  });
  for (const name of ['reading', 'langchange']) document.addEventListener(name, paintMode);
  for (const name of ['page', 'screen', 'visibilitychange']) document.addEventListener(name, watch); // after the ones above: they say what is being read
}
