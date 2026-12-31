// The calendar opened from the date of the home screen: a month in both calendars, what it holds in gold, and the next Ramadan and
// feasts. Only dates and names, calculated on the phone (date.js); they may differ by a day from the sighting of the moon, and it says so.
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { coming, monthPage, weekDays } from './date.js';

let year = 0, month = 0;
const nameOf = kind => (kind === 'white' ? t('whiteDays') : t('calKinds')[kind]);
const FEASTS = ['fitr', 'arafa', 'adha', 'ashura'];
const colours = kind => (kind ? `gold${FEASTS.includes(kind) ? ' feast' : ''}` : '');

function paint() {
  const now = new Date(), page = monthPage(year, month, currentLang()), cells = [...Array(page.blank).fill(null), ...page.days];
  $('calMonth').textContent = page.title; $('calLunar').textContent = page.lunar;
  $('calToday').hidden = year === now.getFullYear() && month === now.getMonth();
  $('calCells').replaceChildren(...Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) => {
    const row = el('tr');
    row.append(...cells.slice(i * 7, i * 7 + 7).map(d => {
      const cell = el('td', d ? colours(d.kind) : '');
      if (!d) return cell;
      cell.append(d.day, el('small', '', d.lunar));
      cell.setAttribute('aria-label', [d.label, d.kind && nameOf(d.kind)].filter(Boolean).join(', '));
      if (d.date.toDateString() === now.toDateString()) cell.setAttribute('aria-current', 'date');
      return cell;
    }));
    return row;
  }));
  $('calKey').replaceChildren(...page.events.map(e => {
    const li = el('li'); li.append(el('i', colours(e.kind)), t('calLine')(nameOf(e.kind), e.when));
    return li;
  }));
}
function open(date) { year = date.getFullYear(); month = date.getMonth(); paint(); }
const turn = by => open(new Date(year, month + by, 1, 12));

export function openCalendar() {
  const now = new Date(), lang = currentLang();
  $('calDays').replaceChildren(...weekDays(lang).map(d => { const th = el('th', '', d); th.scope = 'col'; return th; }));
  $('calSoon').replaceChildren(...coming(now, lang).map(x => { // a tap shows the month
    const b = el('button'), text = el('span'); b.type = 'button';
    text.append(el('b', '', nameOf(x.kind)), ' ', el('small', '', t('calAbout')(x.when)));
    b.append(text, el('em', '', x.left)); b.onclick = () => open(x.date);
    return b;
  }));
  open(now);
  $('calDlg').showModal();
  $('calDlg').querySelector('.dbody').scrollTop = 0;
}

export function wireCalendar() {
  $('homeDate').onclick = openCalendar;
  $('calPrev').onclick = () => turn(-1); $('calNext').onclick = () => turn(1); $('calToday').onclick = () => open(new Date());
  // the month also follows the finger, in the direction of the writing
  const zone = $('calMove'); let from = null;
  zone.addEventListener('touchstart', e => { from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  zone.addEventListener('touchend', e => {
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from[0], dy = e.changedTouches[0].clientY - from[1];
    from = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 2) turn((dx < 0) === (document.documentElement.dir !== 'rtl') ? 1 : -1);
  }, { passive: true });
}
