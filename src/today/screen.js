// "Mon quotidien coranique": the reading of the day and the passages to memorise.
import { $, el } from '../dom.js';
import { core } from '../data.js';
import { t } from '../i18n.js';
import { prefs } from '../state.js';
import { goalRow, label, niceDay, todo, versesLeft } from '../memo/dashboard.js';
import { hifz, store } from '../memo/store.js';
import { show, syncStudyMode } from '../reader/pages.js';
import { showScreen } from '../listen/screen.js';
import { journey, reading, saveJourney, setReading } from './store.js';
import { PAGES, nextPage, portion, readingDay } from './logic.js';
import { wireNote } from './journal.js';
import { wireTracking } from './track.js';
import { canRemind, setReminder } from './reminder.js';

function renderReading() {
  const r = reading(), p = portion(r), next = nextPage(r);
  $('readBox').classList.toggle('done', p.done);
  $('readLeft').textContent = p.done ? t('readDone') : t('readLeft')(p.pages.length - p.count);
  $('readBar').max = p.pages.length; $('readBar').value = p.count;
  $('readState').textContent = `${t('readRange')(p.pages[0], p.to)} · ${t('readCount')(p.count, p.pages.length)}`;
  $('readGo').textContent = p.done ? t('readMore')(next) : t('readGo')(next);
  $('readMark').hidden = p.done;
  $('readSet').textContent = t('readSet')(r.goal, r.start);
  // reading elsewhere than in the portion: offer to go on from there
  $('readHere').hidden = p.pages.includes(prefs.page) || prefs.page === next;
  $('readHere').textContent = t('readHere')(prefs.page);
  for (const [id, v] of [['readGoal', r.goal], ['readFrom', next], ['readStart', r.start]]) if (document.activeElement !== $(id)) $(id).value = v;
}

function renderMemo() {
  const list = todo(), left = list.reduce((n, [, r]) => n + versesLeft(r), 0);
  $('goalLeft').textContent = left ? t('versesLeft')(left) : Object.keys(hifz.items).length ? t('memoNothingDue') : t('goalNone');
  $('goalList').replaceChildren(...list.map(([id, r]) => goalRow(id, r)));
}
function sayAcquired({ detail: { id, previous, next } }) {
  if (document.body.dataset.screen !== 'today') return;
  const undo = el('button', 'quiet', t('goalUndo'));
  undo.onclick = () => { $('goalMsg').replaceChildren(); store(id, previous); };
  $('goalMsg').replaceChildren(`✓ ${t('memoNextReview')(label(next), niceDay(next.due))} `, undo);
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

export function readNow() { const p = nextPage(reading()); showScreen('read'); syncStudyMode(); show(p); }
function wireReading() {
  $('readGo').onclick = readNow;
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

export function wireToday() {
  wireNote(); wireReading(); wireTracking();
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
  document.addEventListener('langchange', () => { renderToday(); renderReminder(); });
  document.addEventListener('acquired', sayAcquired);
  for (const name of ['reading', 'memochange']) document.addEventListener(name, renderToday);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderToday(); });
}
