// "Mon quotidien coranique": the reading of the day and the passages to memorise.
import { $, el } from '../dom.js';
import { core, surah } from '../data.js';
import { t } from '../i18n.js';
import { prefs } from '../state.js';
import { fillSurahSelect, fillUnits, goalRow, leftText, niceDay, todo } from '../memo/dashboard.js';
import { label } from '../memo/passage.js';
import { hifz, store } from '../memo/store.js';
import { show, syncStudyMode } from '../reader/pages.js';
import { showScreen } from '../listen/screen.js';
import { SIZE, addSurah, bounds, journey, reading, saveJourney, setReading, span, surahLabel, surahs, unitName } from './store.js';
import { PAGES, finish, portion } from './logic.js';
import { wireNote } from './journal.js';
import { follow, resumable, wireTracking } from './track.js';
import { KAHF, readSurah, renderSurahs } from './surahs.js';
import { toast } from '../ui/elements.js';
import { practice } from '../memo/practice.js';
import { openPlaceSettings } from '../prayer/place.js';
import { askEvenings, canRemind, isReadingReminder, refused, setEvenings, setReminder } from './reminder.js';

// What to read: one question, the same way as for the memorisation. By pages, hizb or juz’, it is the daily reading, which
// goes on from day to day; surahs or verses come beside it. Asked first, then behind "Modifier" and "+ Ajouter une lecture".
let editing = false;
const AMOUNTS = { hizb: [1, 2, 4, 8, 12, 16], juz: [4, 8, 16, 24, 40] }; // a day, in quarters of hizb
const option = (value, text) => Object.assign(el('option', '', text), { value });
function fillForm(u) {
  const r = reading();
  $('readBy').value = u;
  $('readForm').querySelectorAll('[data-for]').forEach(n => { n.hidden = !n.dataset.for.split(' ').includes(u); });
  if (u === 'page') { $('readFrom').value = r.at; $('readGoal').value = r.u ? 2 : r.goal; }
  if (u === 'surah') {
    fillSurahSelect($('readSurah')); $('readSurah').value = core.first[prefs.page - 1][0]; wholeSurah();
    $('readEvery').value = 'once';
  }
  if (SIZE[u]) {
    fillUnits($('readUnit'), u, r.at);
    if (r.u) $('readUnit').value = Math.floor(r.q / SIZE[u]) + 1;
    $('readUnitName').textContent = t(u === 'hizb' ? 'fromHizb' : 'fromJuz');
    $('readAmount').replaceChildren(...AMOUNTS[u].map(n => option(n, t('unitAmount')(u, n / SIZE[u]))));
    $('readAmount').value = r.u === u ? r.n : SIZE[u];
  }
  $('readHint').textContent = !r.set ? t('readKept') : u === 'surah' ? t('surahHint') : t('readReplaces');
  $('readHint').hidden = !r.set && u === 'surah';
  $('readSave').textContent = t(u === 'surah' ? 'goalSave' : r.set ? 'saveClose' : 'resumeStart');
  $('readMsg').textContent = '';
  sumUp();
}
function wholeSurah() {
  const n = surah(+$('readSurah').value)[3];
  $('readA').max = $('readB').max = n; $('readA').value = 1; $('readB').value = n;
}
// the form as it stands, or null: a surah { s, a, b }, or what changes in the daily reading
const whole = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
function chosen() {
  const u = $('readBy').value, r = reading();
  if (u === 'surah') {
    const s = +$('readSurah').value, a = +$('readA').value, b = +$('readB').value, n = surah(s)[3];
    return whole(a, 1, n) && whole(b, a, n) ? (a === 1 && b === n ? { s } : { s, a, b }) : null;
  }
  if (u === 'page') {
    const from = +$('readFrom').value, goal = +$('readGoal').value;
    if (!whole(from, 1, PAGES) || !whole(goal, 1, PAGES)) return null;
    // same place: what was read today still counts
    return { u: undefined, n: undefined, q: undefined, goal, ...(r.set && !r.u && from === r.at ? { from: r.from } : { from, at: from }) };
  }
  const i = +$('readUnit').value, n = +$('readAmount').value, same = r.set && r.u === u && Math.floor(r.q / SIZE[u]) === i - 1;
  const q = same && r.q % n === 0 ? r.q : (i - 1) * SIZE[u], part = bounds(q, n);
  return { u, n, q, ...part, ...(same && q === r.q ? {} : { at: part.from }) };
}
// says it in pages, and in how many days the whole Quran is read
function sumUp() {
  const x = chosen(), out = [];
  if (x?.s) { const [a, b] = span(x); out.push(t('readRange')(a, b), t('readPages')(b - a + 1)); }
  else if (x) {
    if (x.u) out.push(unitName(x));
    const { pages, to } = portion({ at: x.from, ...x });
    out.push(t('readRange')(pages[0], to), t('readWhole')(Math.ceil(x.u ? 240 / x.n : PAGES / x.goal)));
  }
  $('readSum').textContent = out.join(' · ');
}
function openForm(u) { editing = true; fillForm(u); }
function renderReading() {
  const r = reading(), p = portion(r), next = r.at, any = r.set || surahs().length > 0;
  if (!any && !editing) openForm('page');
  $('readForm').hidden = !editing; $('readPlan').hidden = editing || !r.set;
  $('surahList').hidden = $('readAdd').hidden = editing; $('readCancel').hidden = !any;
  $('readBox').classList.toggle('done', r.set && p.done);
  $('readLeft').textContent = p.done ? t('readDone') : t('readLeft')(p.pages.length - p.count);
  $('readBar').max = p.pages.length; $('readBar').value = p.count;
  $('readState').textContent = [r.u && unitName(r), t('readRange')(p.pages[0], p.to), t('readCount')(p.count, p.pages.length)].filter(Boolean).join(' · ');
  $('readGo').textContent = p.done ? t('readMore')(next) : t('readGo')(next);
  $('readMark').hidden = p.done;
  $('eveAsk').hidden = !refused;
  $('eveAsk').textContent = t('eveAsk')(journey.evening.time);
}

function renderMemo() {
  const list = todo();
  $('goalLeft').textContent = leftText(list) || (Object.keys(hifz.items).length ? t('memoNothingDue') : t('goalNone'));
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
  $('eveOn').checked = journey.evening.on; $('eveAt').value = journey.evening.time;
  $('eveMsg').textContent = refused ? t('remindPermErr') : '';
  for (const id of ['remindOn', 'remindAt', 'eveOn', 'eveAt']) $(id).disabled = !canRemind();
  if (!canRemind()) $('remindMsg').textContent = t('remindNativeOnly');
}

export function readNow() { const p = reading().at; showScreen('read'); syncStudyMode(); follow('daily'); show(p); }
function wireReading() {
  $('readGo').onclick = readNow;
  $('readMark').onclick = () => setReading(finish(reading()));
  $('modeGo').onclick = () => { const k = resumable(); if (k === 'daily') readNow(); else if (k) readSurah(k); };
  const close = () => { editing = false; renderToday(); };
  $('readEdit').onclick = () => { openForm(reading().u || 'page'); renderToday(); };
  $('readAdd').onclick = () => { openForm(reading().set ? 'surah' : 'page'); renderToday(); };
  $('readCancel').onclick = close;
  $('readStop').onclick = e => {
    const b = e.currentTarget;
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = t('btnConfirm'); return; }
    delete b.dataset.sure; b.textContent = t('btnRemove');
    setReading({ set: false });
  };
  $('readBy').onchange = () => fillForm($('readBy').value);
  $('readSurah').onchange = () => { wholeSurah(); sumUp(); };
  $('readUnit').onchange = $('readAmount').onchange = $('readFrom').oninput = $('readGoal').oninput = $('readA').oninput = $('readB').oninput = sumUp;
  const added = (g, every) => { addSurah(g.s, every, g.a, g.b); close(); toast(t('surahAdded')(surahLabel(g))); };
  $('surahKahf').onclick = () => added({ s: KAHF }, 'friday');
  $('readForm').onsubmit = e => {
    e.preventDefault();
    const x = chosen();
    if (!x) { $('readMsg').textContent = $('readBy').value === 'surah' ? t('memoInvalidRange')(surah(+$('readSurah').value)[3]) : t('readInvalid'); return; }
    if (x.s) return added(x, $('readEvery').value);
    editing = false;
    setReading({ ...x, set: true });
    setEvenings({ ask: true }); // the moment when the reminder of the evening makes sense
  };
}

/** A reminder of the reading was tapped, id: its number. */
export const openReminder = id => { if (isReadingReminder(id) && !practice && document.body.dataset.screen !== 'lang') showScreen('today'); };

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
  $('eveOn').onchange = $('eveAt').onchange = () => {
    journey.evening = { on: $('eveOn').checked, time: $('eveAt').value || '22:00' };
    saveJourney(); setEvenings({ ask: journey.evening.on, again: true });
  };
  $('eveAsk').onclick = async () => { if (!await askEvenings()) { toast(t('remindPermErr')); openPlaceSettings('DENIED'); } };
  document.addEventListener('evenings', () => { renderToday(); renderReminder(); });
  for (const name of ['reading', 'langchange']) document.addEventListener(name, () => setEvenings()); // langchange: also sent when the app starts
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setEvenings({ again: refused }); }); // another day, or back from the settings of the phone
  renderReminder();

  document.addEventListener('screen', e => { editing = false; if (e.detail === 'today') { $('goalMsg').replaceChildren(); renderToday(); } });
  document.addEventListener('langchange', () => { editing = false; renderToday(); renderReminder(); });
  document.addEventListener('acquired', sayAcquired);
  for (const name of ['reading', 'memochange']) document.addEventListener(name, renderToday);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderToday(); });
}
