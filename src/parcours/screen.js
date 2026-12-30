// "Mon bilan": the days in a row (a book, open once today is done), and what was read and learned in a week, a month or a year.
import { $, el, icon } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { day } from '../memo/dashboard.js';
import { goOn, log, pause, streakNow } from './log.js';
import { UNITS, numberOf, period, stateOf, summary } from './rules.js';

let unit = 'week', offset = 0;
const format = options => new Intl.DateTimeFormat({ fr: 'fr-FR', en: 'en-GB', ar: 'ar' }[currentLang()], { timeZone: 'UTC', ...options });
const say = (n, options) => format(options).format(new Date(n * 864e5));
const upper = s => s[0].toUpperCase() + s.slice(1);

function paintStreak() {
  const { count, best, done } = streakNow(), paused = Boolean(log.pause);
  for (const id of ['goStreak', 'todayStreak', 'pcStreak']) { $(id).dataset.done = done; $(id).querySelector('use').setAttribute('href', done ? '#i-open' : '#i-shut'); }
  $('goStreakN').textContent = count;
  $('goStreak').setAttribute('aria-label', `${t('pcTitle')} : ${count} ${t('pcDaysWord')(count)}`);
  $('todayStreakN').textContent = paused ? t('pcPausedShort') : `${count} ${t('pcDaysWord')(count)}`;
  $('pcN').textContent = count;
  $('pcWord').textContent = t('pcDaysWord')(count);
  $('pcSay').textContent = paused ? t('pcPaused') : done ? t('pcDone') : t('pcOut')(count);
  $('pcBest').textContent = best ? t('pcBest')(best) : '';
  $('pcPause').hidden = !count && !paused;
  $('pcPause').textContent = t(paused ? 'pcResume' : 'pcPause');
  // the seven days of this week
  const now = numberOf(day()), state = stateOf(log.days, log.pause), [from] = period('week', day());
  $('pcWeek').replaceChildren(...Array.from({ length: 7 }, (_, i) => {
    const n = from + i, s = n > now ? 'next' : state(n), li = el('li'), dot = el('i');
    if (s === 'on') dot.append(icon('check'));
    li.dataset.state = s; if (n === now) li.setAttribute('aria-current', 'date');
    li.append(dot, el('span', '', say(n, { weekday: 'narrow' })));
    li.setAttribute('aria-label', `${say(n, { weekday: 'long' })}${s === 'on' ? ' ✓' : ''}`);
    return li;
  }));
}

const barName = n => (unit === 'year' ? upper(say(n, { month: 'long' })) : upper(say(n, { weekday: 'short', day: 'numeric', month: 'short' })));
// one measure, one chart: a bar for each day, or each month of the year. A touch says how much.
function chart(key, bars) {
  const max = Math.max(...bars.map(b => b[key])), box = el('figure', `pc-chart ${key}`), head = el('figcaption'), told = el('span');
  const name = t(key === 'p' ? 'pcPages' : 'pcVerses'), plot = el('div', 'pc-plot'), days = bars.length > 12;
  head.append(el('b', '', name), told);
  const cols = bars.map((b, i) => {
    const col = el('div', 'pc-col'), bar = el('i');
    bar.style.height = `${b[key] / max * 100}%`; bar.hidden = !b[key];
    const mark = days ? (i % 7 ? '' : i + 1) : say(b.n, unit === 'year' ? { month: 'narrow' } : { weekday: 'narrow' });
    const track = el('div'); track.append(bar);
    col.append(track, el('small', '', mark));
    return col;
  });
  const pick = i => { cols.forEach((c, j) => c.classList.toggle('on', i === j)); told.textContent = i < 0 ? '' : `${barName(bars[i].n)} : ${bars[i][key]}`; };
  const at = e => cols.findIndex(c => { const r = c.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; });
  plot.onclick = e => pick(at(e));
  plot.onpointermove = e => { if (e.pointerType === 'mouse') pick(at(e)); };
  plot.setAttribute('role', 'img');
  plot.setAttribute('aria-label', `${name} : ${bars.filter(b => b[key]).map(b => `${barName(b.n)}, ${b[key]}`).join(' ; ')}`);
  plot.append(el('small', 'pc-max', String(max)), ...cols);
  box.append(head, plot);
  return box;
}
function paintSummary() {
  const s = summary(log.days, unit, day(), offset), first = Object.keys(log.days).sort()[0] || day();
  for (const b of $('pcUnit').children) b.setAttribute('aria-pressed', b.dataset.unit === unit);
  $('pcWhen').textContent = upper(unit === 'week' ? format({ day: 'numeric', month: 'short' }).formatRange(new Date(s.from * 864e5), new Date(s.to * 864e5))
    : say(s.from, unit === 'month' ? { month: 'long', year: 'numeric' } : { year: 'numeric' }));
  $('pcPrev').disabled = s.from <= numberOf(first); $('pcNext').disabled = offset >= 0;
  $('pcP').textContent = s.p; $('pcV').textContent = s.v; $('pcOn').textContent = s.on;
  $('pcCharts').replaceChildren(...['p', 'v'].filter(k => s[k]).map(k => chart(k, s.bars)));
  if (!$('pcCharts').children.length) $('pcCharts').append(el('p', 'hint', t(offset ? 'pcNone' : 'pcSoon')));
  $('pcNote').textContent = t('pcNote')(say(numberOf(first), { day: 'numeric', month: 'long', year: 'numeric' }));
}
function paint() {
  paintStreak();
  if (document.body.dataset.screen === 'parcours') paintSummary();
}
export function wireParcours() {
  $('goStreak').onclick = $('todayStreak').onclick = () => showScreen('parcours');
  $('pcUnit').replaceChildren(...UNITS.map(u => { const b = el('button', '', t(`pc_${u}`)); b.type = 'button'; b.dataset.unit = u; b.dataset.i18n = `pc_${u}`; b.onclick = () => { unit = u; offset = 0; paintSummary(); }; return b; }));
  $('pcPrev').onclick = () => { offset--; paintSummary(); };
  $('pcNext').onclick = () => { offset++; paintSummary(); };
  $('pcPause').onclick = () => (log.pause ? goOn() : pause());
  document.addEventListener('screen', e => { if (e.detail === 'parcours') offset = 0; if (['home', 'today', 'parcours'].includes(e.detail)) paint(); });
  for (const name of ['log', 'langchange']) document.addEventListener(name, paint);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paint(); }); // another day
}
