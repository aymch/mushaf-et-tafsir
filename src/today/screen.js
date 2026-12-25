// "Mon quotidien coranique": the reading of the day and the passages to memorise.
import { $, el } from '../dom.js';
import { core } from '../data.js';
import { t } from '../i18n.js';
import { prefs } from '../state.js';
import { fillSurahSelect, goalRow, label, niceDay, todo, versesLeft } from '../memo/dashboard.js';
import { hifz, store } from '../memo/store.js';
import { show, syncStudyMode } from '../reader/pages.js';
import { showScreen } from '../listen/screen.js';
import { journey, reading, saveJourney, setReading } from './store.js';
import { PAGES, finish, portion } from './logic.js';
import { wireNote } from './journal.js';
import { follow, wireTracking } from './track.js';
import { renderSurahs, wireSurahs } from './surahs.js';
import { canRemind, setReminder } from './reminder.js';

// the choice of the reading: first thing asked, then behind "Modifier ma lecture"
let editing = false;
const surahAt = p => core.vp.findIndex(v => v.at(-1) >= p) + 1; // the first one on the page
function openForm() {
  const r = reading();
  editing = true;
  fillSurahSelect($('readSurah'));
  $('readFrom').value = r.at; $('readGoal').value = r.goal; $('readSurah').value = surahAt(r.at);
  $('readSave').textContent = t(r.set ? 'saveClose' : 'resumeStart');
}
function renderReading() {
  const r = reading(), p = portion(r), next = r.at;
  if (!r.set && !editing) openForm();
  $('readForm').hidden = !editing; $('readPlan').hidden = editing;
  $('readBox').classList.toggle('done', p.done);
  $('readLeft').textContent = p.done ? t('readDone') : t('readLeft')(p.pages.length - p.count);
  $('readBar').max = p.pages.length; $('readBar').value = p.count;
  $('readState').textContent = `${t('readRange')(p.pages[0], p.to)} · ${t('readCount')(p.count, p.pages.length)}`;
  $('readGo').textContent = p.done ? t('readMore')(next) : t('readGo')(next);
  $('readMark').hidden = p.done;
  // reading elsewhere than in the portion: offer to go on from there
  $('readHere').hidden = p.pages.includes(prefs.page) || prefs.page === next;
  $('readHere').textContent = t('readHere')(prefs.page);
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
  renderSurahs();
  renderMemo();
}
function renderReminder() {
  $('remindOn').checked = journey.reminder.on; $('remindAt').value = journey.reminder.time;
  $('remindOn').disabled = $('remindAt').disabled = !canRemind();
  if (!canRemind()) $('remindMsg').textContent = t('remindNativeOnly');
}

export function readNow() { const p = reading().at; showScreen('read'); syncStudyMode(); show(p); follow('daily'); }
function wireReading() {
  $('readGo').onclick = readNow;
  $('readMark').onclick = () => setReading(finish(reading()));
  $('readHere').onclick = () => setReading({ from: prefs.page, at: prefs.page });
  $('readEdit').onclick = () => { openForm(); renderToday(); };
  $('readSurah').onchange = () => { $('readFrom').value = core.vp[$('readSurah').value - 1][0]; };
  $('readFrom').oninput = () => { const p = +$('readFrom').value; if (p >= 1 && p <= PAGES) $('readSurah').value = surahAt(p); };
  $('readForm').onsubmit = e => {
    e.preventDefault(); // the browser has checked both numbers
    const r = reading(), from = +$('readFrom').value, goal = +$('readGoal').value;
    editing = false;
    // same place: what was read today still counts
    setReading({ goal, set: true, ...(r.set && from === r.at ? {} : { from, at: from }) });
  };
}

export function wireToday() {
  wireNote(); wireReading(); wireSurahs(); wireTracking();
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

  document.addEventListener('screen', e => { editing = false; if (e.detail === 'today') { $('goalMsg').replaceChildren(); renderToday(); } });
  document.addEventListener('langchange', () => { editing = false; renderToday(); renderReminder(); });
  document.addEventListener('acquired', sayAcquired);
  for (const name of ['reading', 'memochange']) document.addEventListener(name, renderToday);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderToday(); });
}
