// The "Aujourd'hui" section: the reading of the day and the passages to memorise.
import { $, el } from '../dom.js';
import { core, surah } from '../data.js';
import { t } from '../i18n.js';
import { prefs } from '../state.js';
import { acquire, day, fillSurahSelect, label, niceDay, todo } from '../memo/dashboard.js';
import { hifz, store } from '../memo/store.js';
import { startPractice } from '../memo/practice.js';
import { show, syncStudyMode } from '../reader/pages.js';
import { showScreen } from '../listen/screen.js';
import { journey, reading, saveJourney, setReading } from './store.js';
import { PAGES, daysBetween, nextPage, portion, readingDay } from './logic.js';
import { wireNote } from './journal.js';
import { wireTracking } from './track.js';
import { canRemind, setReminder } from './reminder.js';

function renderReading() {
  const r = reading(), p = portion(r), next = nextPage(r);
  $('readBox').classList.toggle('done', p.done);
  $('readRange').textContent = t('readRange')(p.pages[0], p.to);
  $('readBar').max = p.pages.length; $('readBar').value = p.count;
  $('readState').textContent = p.done ? t('readDone') : t('readCount')(p.count, p.pages.length);
  $('readGo').textContent = p.done ? t('readMore')(next) : t('readGo')(next);
  $('readMark').hidden = p.done;
  // reading elsewhere than in the portion: offer to go on from there
  $('readHere').hidden = p.pages.includes(prefs.page) || prefs.page === next;
  $('readHere').textContent = t('readHere')(prefs.page);
  for (const [id, v] of [['readGoal', r.goal], ['readFrom', next], ['readStart', r.start]]) if (document.activeElement !== $(id)) $(id).value = v;
}

function deadline(r) {
  if (!r.by) return t('memoDueTodayLabel');
  const n = daysBetween(day(), r.by);
  return `${t('memoFor')} ${niceDay(r.by)}${n > 1 ? ` · ${t('memoDaysLeft')(n)}` : n < 0 ? ` · ${t('memoLate')(-n)}` : ''}`;
}
function renderMemo() {
  const list = todo();
  $('goalList').replaceChildren(...(list.length ? list.map(([id, r]) => {
    const late = r.by && r.by < day();
    const row = el('div', 'goal' + (late ? ' late' : '')), text = el('span'), acts = el('div', 'row');
    text.append(el('b', '', label(r)), el('small', '', `${r.n && r.lvl ? `${t('btnReview')} · ` : ''}${deadline(r)}`));
    const go = el('button', '', r.lvl ? t('btnReview') : t('goalLearn')), ok = el('button', 'primary', t('rateGood')), del = el('button', 'quiet', t('btnRemove'));
    go.onclick = () => startPractice(id);
    ok.onclick = () => {
      const undo = el('button', 'quiet', t('goalUndo')), next = acquire(id);
      undo.onclick = () => { store(id, r); $('goalMsg').replaceChildren(); };
      $('goalMsg').replaceChildren(`✓ ${t('memoNextReview')(label(next), niceDay(next.due))} `, undo);
    };
    del.onclick = () => { if (del.dataset.sure) return store(id, null); del.dataset.sure = '1'; del.textContent = t('btnConfirm'); };
    acts.append(go, ok, del);
    row.append(text, acts);
    return row;
  }) : [el('p', 'hint', t('goalNone'))]));
}

export function renderToday() {
  if (!core || document.body.dataset.screen !== 'today') return;
  renderReading();
  renderMemo();
}
function renderReminder() {
  $('remindOn').checked = journey.reminder.on; $('remindAt').value = journey.reminder.time;
  $('remindOn').disabled = $('remindAt').disabled = !canRemind();
  if (!canRemind()) $('remindMsg').textContent = t('remindNativeOnly');
}

function wireReading() {
  $('readGo').onclick = () => { const p = nextPage(reading()); showScreen('read'); syncStudyMode(); show(p); };
  $('readMark').onclick = () => { const r = reading(); setReading({ read: [...new Set([...r.read, ...portion(r).pages])] }); };
  $('readHere').onclick = () => setReading({ from: prefs.page, read: [] });
  const number = (id, max, use) => {
    $(id).onchange = () => {
      const n = Math.round(+$(id).value);
      if (n >= 1 && n <= max) use(n);
      $(id).blur(); renderToday();
    };
  };
  number('readGoal', PAGES, goal => setReading({ goal }));
  number('readFrom', PAGES, from => setReading({ from, read: [] }));
  // another hour must not close the current day
  $('readStart').onchange = () => { const start = $('readStart').value; if (start) { reading(); setReadingStart(start); } };
}
function setReadingStart(start) {
  journey.reading = { ...journey.reading, start, date: readingDay(Date.now(), start) };
  saveJourney(); renderToday();
}

function wireGoals() {
  fillSurahSelect($('gS'));
  const bounds = () => { $('gA').max = $('gB').max = surah(+$('gS').value)[3]; };
  $('gS').onchange = () => { $('gA').value = 1; $('gB').value = Math.min(5, surah(+$('gS').value)[3]); bounds(); };
  $('gS').onchange();
  $('gBy').value = day(7);
  $('goalForm').onsubmit = e => {
    e.preventDefault();
    const s = +$('gS').value, a = +$('gA').value, b = +$('gB').value, by = $('gBy').value, max = surah(s)[3];
    const ok = Number.isInteger(a) && Number.isInteger(b) && a >= 1 && a <= b && b <= max;
    if (!ok || !by || by < day()) { $('goalMsg').textContent = ok ? t('goalDateErr') : t('memoInvalidRange')(max); return; }
    const id = `${s}-${a}-${b}`;
    $('goalMsg').replaceChildren();
    store(id, { s, a, b, lvl: 0, last: '', n: 0, reps: 0, ...hifz.items[id], due: day(), by });
    $('goalAdd').open = false;
  };
}

export function wireToday() {
  wireNote(); wireReading(); wireGoals(); wireTracking();
  const remind = async () => {
    journey.reminder = { on: $('remindOn').checked, time: $('remindAt').value || '08:00' };
    $('remindMsg').textContent = '';
    try {
      if (journey.reminder.on && !(await setReminder(true, journey.reminder.time))) {
        journey.reminder.on = false;
        $('remindMsg').textContent = t('remindPermErr');
      } else if (!journey.reminder.on) await setReminder(false);
    } catch (e) { console.warn(e); journey.reminder.on = false; $('remindMsg').textContent = t('remindFailErr'); }
    saveJourney(); renderReminder();
  };
  $('remindOn').onchange = $('remindAt').onchange = remind;
  renderReminder();

  document.addEventListener('screen', e => { if (e.detail === 'today') { $('goalMsg').replaceChildren(); renderToday(); } });
  document.addEventListener('langchange', () => { fillSurahSelect($('gS')); renderToday(); renderReminder(); });
  for (const name of ['reading', 'memochange']) document.addEventListener(name, renderToday);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderToday(); });
}
