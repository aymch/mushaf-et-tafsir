// The "Aujourd'hui" section.
import { $, el } from '../dom.js';
import { core, surah, surahName } from '../data.js';
import { t } from '../i18n.js';
import { day, fillSurahSelect, openMemo } from '../memo/dashboard.js';
import { hifz, valid } from '../memo/store.js';
import { show } from '../reader/pages.js';
import { go } from '../reader/tafsir.js';
import { showScreen } from '../listen/screen.js';
import { journey, markActive, saveJourney } from './store.js';
import { addDays, streak, portion, khatmaToday, khatmaRead, PAGES } from './logic.js';
import { noteList, wireNote } from './journal.js';
import { startSession, wireSession } from './session.js';
import { canRemind, setReminder } from './reminder.js';

export function renderToday() {
  if (!core) return;
  fillSurahSelect($('pS'));
  const today = day(), n = streak(journey.days, today);
  $('streak').textContent = t('todayStreakLine')(n);
  $('streakSub').textContent = journey.days.includes(today) ? t('todayDone') : t('todayStreakSub')(journey.days.length);
  const set = new Set(journey.days);
  $('dots').replaceChildren(...Array.from({ length: 14 }, (_, k) => {
    const d = addDays(today, k - 13), dot = el('i', set.has(d) ? 'on' : '', d.slice(8));
    dot.setAttribute('aria-label', `${d}`);
    return dot;
  }));

  const p = portion(journey.path, surah(journey.path.s)[3]), done = journey.path.done === today;
  $('pathRange').textContent = t('todayPathRange')(surahName(p.s), p.a, p.b);
  $('pathState').textContent = done ? t('todayPathDone') : t('todayPathDesc');
  $('pathStart').textContent = done ? t('todayContinue') : t('start');
  $('pS').value = journey.path.s; $('pA').max = surah(journey.path.s)[3]; $('pA').value = journey.path.a; $('pN').value = journey.path.n;

  const due = Object.values(hifz.items).filter(r => valid(r) && r.due <= today).length;
  $('dueText').textContent = due ? t('todayDueCount')(due) : t('todayNoDue');

  const k = journey.khatma;
  $('khatmaNew').hidden = !!k; $('khatmaOn').hidden = !k;
  if (k) {
    const kt = khatmaToday(k, today);
    $('khatmaBar').value = k.read;
    $('khatmaState').textContent = kt.finished ? t('khatmaDone') : t('khatmaProgress')(k.read, PAGES, kt.late, kt.daysLeft);
    $('khatmaDay').textContent = kt.finished ? '' : kt.done ? t('khatmaGoalDone')(kt.to) : t('khatmaGoalRange')(kt.from, kt.to);
    $('khatmaDo').hidden = kt.finished;
    $('khatmaPage').value = Math.max(kt.to, k.read);
    $('khatmaRead').onclick = () => { showScreen('read'); show(Math.min(PAGES, Math.max(k.read + 1, 1))); };
  }
  $('notes').replaceChildren(...noteList((s, a) => { showScreen('read'); go(s, a); }));

  $('remindOn').checked = journey.reminder.on; $('remindAt').value = journey.reminder.time;
  if (!canRemind()) $('remindMsg').textContent = t('remindNativeOnly');
}

export function wireToday() {
  fillSurahSelect($('pS'));
  wireNote(); wireSession();
  $('pathStart').onclick = startSession;
  const move = () => {
    const s = +$('pS').value, a = Math.min(surah(s)[3], Math.max(1, Math.round(+$('pA').value) || 1));
    Object.assign(journey.path, { s, a: s === journey.path.s ? a : 1, n: +$('pN').value, done: '' });
    saveJourney(); renderToday();
  };
  $('pS').onchange = $('pA').onchange = $('pN').onchange = move;
  $('dueOpen').onclick = () => { showScreen('read'); openMemo(); };

  $('khatmaStart').onclick = () => {
    journey.khatma = { start: day(), days: +$('khatmaDays').value, read: 0, base: null };
    saveJourney(); renderToday();
  };
  $('khatmaSave').onclick = () => {
    const page = Math.round(+$('khatmaPage').value);
    if (!(page >= 0 && page <= PAGES)) return;
    const more = page > journey.khatma.read;
    journey.khatma = khatmaRead(journey.khatma, page, day());
    if (more) markActive(); else saveJourney();
    renderToday();
  };
  const stop = $('khatmaStop');
  stop.onclick = () => {
    if (!stop.dataset.sure) { stop.dataset.sure = '1'; stop.textContent = t('khatmaStopConfirm'); return; }
    delete stop.dataset.sure; stop.textContent = t('khatmaStop');
    journey.khatma = null; saveJourney(); renderToday();
  };

  const remind = async () => {
    journey.reminder = { on: $('remindOn').checked, time: $('remindAt').value || '08:00' };
    try {
      if (journey.reminder.on && !(await setReminder(true, journey.reminder.time))) {
        journey.reminder.on = false;
        $('remindMsg').textContent = t('remindPermErr');
      } else if (!journey.reminder.on) await setReminder(false);
    } catch (e) { console.warn(e); journey.reminder.on = false; $('remindMsg').textContent = t('remindFailErr'); }
    saveJourney(); renderToday();
  };
  $('remindOn').onchange = $('remindAt').onchange = remind;
  $('remindOn').disabled = $('remindAt').disabled = !canRemind();
  if (!canRemind()) $('remindMsg').textContent = t('remindNativeOnly');

  document.addEventListener('screen', e => { if (e.detail === 'today') renderToday(); });
  document.addEventListener('langchange', () => { renderToday(); });
  for (const id of ['pathDlg', 'memoDlg', 'noteDlg', 'quizDlg']) $(id).addEventListener('close', renderToday);
  document.addEventListener('journal', renderToday);
}
