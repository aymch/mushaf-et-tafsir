// "Mon programme du jour": what to read and to memorise today, as a list; and the form of the reading.
import { $, el } from '../dom.js';
import { core, surah } from '../data.js';
import { t } from '../i18n.js';
import { prefs } from '../state.js';
import { aimText, fillSurahSelect, fillUnits, memoTask, niceDay, openAdd, openEdit, openKnow, passageTask, todo, work } from '../memo/dashboard.js';
import { tally } from '../parcours/log.js';
import { label } from '../memo/passage.js';
import { store } from '../memo/store.js';
import { show, syncStudyMode } from '../reader/pages.js';
import { showScreen } from '../listen/screen.js';
import { SIZE, addSurah, bounds, dayGoal, journey, reading, removeSurah, saveJourney, setReading, setSurah, span, surahLabel, surahs, unitName } from './store.js';
import { KAHF, PAGES, finish, portion, surahKey } from './logic.js';
import { wireNote } from './journal.js';
import { follow, wireTracking } from './track.js';
import { readSurah } from './surahs.js';
import { readingTask, surahTask } from './tasks.js';
import { tick, toast } from '../ui/elements.js';
import { practice, startPractice } from '../memo/practice.js';
import { openPlaceSettings } from '../prayer/place.js';
import { askEvenings, canRemind, isReadingReminder, refused, setEvenings } from './reminder.js';

// What to read: one question, the same way as for the memorisation. By pages, hizb or juz’, it is the daily reading, which
// goes on from day to day; surahs or verses come beside it. Asked first, then behind "Modifier" and "+ Ajouter".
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
function startForm(u) { openForm(u); renderToday(); $('today').scrollTop = 0; }
function renderReading() {
  const r = reading(), any = r.set || surahs().some(g => !g.auto);
  if (!any && !editing) openForm('page');
  $('readBox').hidden = !editing; $('readCancel').hidden = !any;
  $('dayList').hidden = editing && any; $('dayAdd').hidden = editing && (any || Boolean(memoTask().add)); // at first, the form and the line of the passages are enough
  $('eveAsk').hidden = !refused || editing;
  $('eveAsk').textContent = t('eveAsk')(journey.evening.time);
}

/* The list: what to do today, one line each (tasks.js), with one button; all the rest is behind "Modifier" (asked by the author). */
function renderList() {
  const read = readingTask(), passages = todo().map(([id, r]) => passageTask(id, r)), beside = surahs().map(surahTask);
  const lines = [...(read.add && editing ? [] : [read]), ...beside.filter(x => !x.later), ...(passages.length ? passages : [memoTask()]), ...beside.filter(x => x.later)];
  const first = lines.find(x => !x.done && !x.add && !x.later);
  $('dayList').replaceChildren(...lines.map(x => line(x, x === first)));
}
const start = x => { if (x.set) readNow(); else if (x.g) readSurah(surahKey(x.g)); else startPractice(x.id); };
function line(x, first) {
  const button = (kind, name, act) => { const b = el('button', kind, name); b.type = 'button'; b.onclick = act; return b; };
  if (x.add) {
    const b = button('task add', '', () => { if (x.kind === 'read') startForm('page'); else openAdd(); }), go = el('i', '', '›');
    b.dataset.kind = x.kind; go.setAttribute('aria-hidden', 'true'); b.append(tick(x), el('b', '', x.what), go);
    return b;
  }
  const box = el('div', `task${x.done ? ' done' : ''}${x.later ? ' later' : ''}`), small = el('small', '', x.done ? x.next : x.where);
  box.dataset.kind = x.kind;
  if (!x.done && x.count) small.append(' · ', el('span', '', x.count));
  box.append(tick(x), el('b', '', x.what), small);
  if (!x.set && !x.g && !x.id) return box; // read freely, or nothing to review: only said
  const edit = button('edit', t('btnEdit'), () => openTask(x));
  edit.setAttribute('aria-label', `${t('btnEdit')} : ${x.what}`); edit.setAttribute('aria-haspopup', 'dialog'); small.before(edit);
  if (x.later) return box;
  if (!x.done) box.append(button(first ? 'primary go' : 'go', t(x.part ? 'goOn' : 'goStart'), () => start(x)));
  box.classList.add('open'); box.onclick = e => { if (!e.target.closest('button')) start(x); }; // the whole line opens it, done or not
  return box;
}
/** "Modifier" on a line, or "+ Ajouter": everything that can be done, one under the other. sure: asked twice. */
function ask(title, state, acts, { note = '', every = '' } = {}) {
  $('taskTitle').textContent = title;
  $('taskState').textContent = state; $('taskState').hidden = !state;
  $('taskNote').textContent = note; $('taskNote').hidden = !note;
  $('taskWhen').hidden = !every; if (every) $('taskEvery').value = every;
  $('taskActs').replaceChildren(...acts.filter(Boolean).map(({ name, hint, run, sure }) => {
    const b = el('button'), what = el('b', '', name);
    b.type = 'button'; b.append(what); if (hint) b.append(el('small', '', t(hint)));
    b.onclick = () => {
      if (sure && !b.dataset.sure) { b.dataset.sure = '1'; what.textContent = t('btnConfirm'); return; }
      $('taskDlg').close(); run();
    };
    return b;
  }));
  $('taskDlg').showModal();
}
function openTask(x) {
  const act = (name, run, more) => ({ name: t(name), run, ...more }), remove = run => act('taskRemove', run, { sure: true });
  if (x.set) {
    const r = reading(), p = dayGoal();
    ask(t('readTitle'), [r.u && unitName(r), t('readRange')(p.pages[0], p.to), t('readCount')(p.count, p.pages.length), p.free && t('readFreely')(p.free)].filter(Boolean).join(' · '), [
      x.done && { name: t('readMore')(r.at), run: readNow },
      act('readEdit', () => startForm(r.u || 'page'), { hint: 'readEditHint' }),
      !x.done && act('readMark', () => { const now = reading(), { pages, count } = portion(now); tally({ p: pages.length - count }); setReading(finish(now)); }, { hint: 'elsewhere' }),
      remove(() => setReading({ set: false })),
    ], { note: t('readOnly') });
  } else if (x.g) {
    const k = surahKey(x.g);
    $('taskEvery').onchange = () => setSurah(k, { every: $('taskEvery').value });
    ask(surahLabel(x.g), x.later ? x.where : x.done ? x.next : [x.where, x.count].filter(Boolean).join(' · '), [
      !x.done && !x.later && act('surahFinish', () => setSurah(k, { done: true }), { hint: 'elsewhere' }),
      remove(() => removeSurah(k)),
    ], { every: x.g.every });
  } else ask(label(x.r), aimText(x.r), [
    x.done && act('goAhead', () => startPractice(x.id)),
    act('knowBtn', () => openKnow(x.id), { hint: 'knowHint' }),
    act('editMemo', () => openEdit(x.id)),
    remove(() => store(x.id, null)),
  ]);
}
const openPlus = () => ask(t('addAsk'), '', [
  { name: t('addRead'), hint: reading().set ? 'addReadBeside' : 'addReadFirst', run: () => startForm(reading().set ? 'surah' : 'page') },
  { name: t('addMemo'), hint: 'addMemoHint', run: openAdd },
]);
function sayAcquired({ detail: { id, previous, next } }) {
  if (document.body.dataset.screen !== 'today') return;
  const undo = el('button', 'quiet', t('goalUndo'));
  undo.onclick = () => { $('goalMsg').replaceChildren(); work(id, previous); };
  $('goalMsg').replaceChildren(`✓ ${t('memoNextReview')(label(next), niceDay(next.due))} `, undo);
}

export function renderToday() {
  if (!core || document.body.dataset.screen !== 'today') return;
  renderReading();
  renderList();
}
function renderReminder() {
  $('eveOn').checked = journey.evening.on; $('eveAt').value = journey.evening.time;
  $('eveMsg').textContent = !canRemind() ? t('remindNativeOnly') : refused ? t('remindPermErr') : '';
  for (const id of ['eveOn', 'eveAt']) $(id).disabled = !canRemind();
}

export function readNow() { const p = reading().at; showScreen('read'); syncStudyMode(); follow('daily'); show(p); }
function wireReading() {
  $('dayAdd').onclick = openPlus;
  const close = () => { editing = false; renderToday(); };
  $('readCancel').onclick = close;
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
  wireNote(); wireReading(); wireTracking(k => (k === 'daily' ? readNow() : readSurah(k)));
  $('eveOn').onchange = $('eveAt').onchange = () => {
    journey.evening = { on: $('eveOn').checked, time: $('eveAt').value || '21:00' };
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
