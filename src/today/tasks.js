// What there is to do today, one line each, the same on the home screen and in "Mon programme du jour" (asked by the author, who found
// the two frames and the bars hard to understand): what to do ("Lire 5 pages"), where, how far; then a tick. Nothing is counted here.
import { core, surahName } from '../data.js';
import { listed, t } from '../i18n.js';
import { day } from '../memo/dashboard.js';
import { newDay, surahDue } from './logic.js';
import { SIZE, bounds, dayGoal, reading, span, surahLabel, surahs, today, unitName } from './store.js';

/* A line: kind ('read', 'surah' or 'memo'); what; where; part, from 0 to 1, and count, once begun; done; add: nothing is chosen yet.
Once done: soon, what the home screen says under it, and next, the same in full, for the programme.
What it opens: set (the daily reading), g (a surah) or id (a passage); none of them where there is nothing to open. */
const low = name => name[0].toLowerCase() + name.slice(1);
const count = (n, total, text = 'taskCount') => (n && n < total ? t(text)(n, total) : '');

/** The daily reading. Its page is where the reader is, not what is asked for: once the goal is reached, by any reading, it is said for tomorrow. */
export function readingTask() {
  const r = reading(), p = dayGoal(), at = page => surahName(core.first[page - 1][0]);
  if (!r.set) return p.free ? { kind: 'read', done: true, part: 1, what: t('hubRead'), soon: t('freeShort')(p.free), next: t('freeShort')(p.free) } : { kind: 'read', add: true, what: t('readChoose') };
  const { at: then } = newDay(r, day(1), bounds), soon = t('shareNext')(`${t('somePages')(then, 1)} · ${at(then)}`), total = p.pages.length;
  const thanks = p.count === total ? '' : p.beside.length ? t('bySurah')(listed(p.beside.map(surahLabel))) : p.free ? t('byFree')(p.free) : '';
  return {
    kind: 'read', set: true, done: p.done, part: p.count / total, count: count(p.count, total, r.u ? 'taskPages' : 'taskCount'),
    what: r.u ? t('taskUnit')(low(unitName(r)), r.n > SIZE[r.u]) : t('taskRead')(r.goal),
    where: `${t('pageWord')} ${r.at} · ${at(r.at)}`, soon, next: [thanks, soon].filter(Boolean).join(' '),
  };
}

/** A surah of the programme, or some of its verses; later: not today. */
export function surahTask(g) {
  const [first, last] = span(g), total = last - first + 1, n = g.done ? total : g.at - first, later = !surahDue(g, today());
  const where = [t('readPages')(total), g.every !== 'once' && low(t(`every_${g.every}`))].filter(Boolean).join(' · ');
  return { kind: 'surah', g, later, done: g.done, part: later ? 0 : n / total, count: count(n, total), what: t('taskSurah')(surahLabel(g)), where: later ? t('surahFriday') : where, next: where };
}
/** Those of today in one line, for the home screen, where there is no room for more; null without any. */
export function surahsTask() {
  const due = surahs().filter(g => surahDue(g, today())), left = due.filter(g => !g.done), n = due.length - left.length;
  if (due.length < 2) return due.length ? surahTask(due[0]) : null;
  return { kind: 'surah', g: left.length === 1 && left[0], done: !left.length, part: n / due.length, count: count(n, due.length), what: t('taskSurahs')(due.length), where: listed(left.map(surahLabel)) };
}
