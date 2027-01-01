import { core, juzOf, surah, surahName } from '../data.js';
import { $, el } from '../dom.js';
import { startPractice } from './practice.js';
import { openQuiz } from '../quiz/view.js';
import { hizbInfo } from '../hizb.js';
import { currentLang, listed, t } from '../i18n.js';
import { UNITS, byPage, carry, exists, following, idOf, label, pagesOf, partName, partPage, partVerses, parts, partsText, shortLabel, span, startOf, surahsOf } from './passage.js';
import { share } from './share.js';
import { prefs, save } from '../state.js';
import { hifz, store, valid } from './store.js';
import { tally } from '../parcours/log.js';
import { page } from '../reader/pages.js';
import { selected } from '../reader/tafsir.js';
import { toast } from '../ui/elements.js';

/* ---------- memorisation: schedule and dashboard ---------- */
export const STEPS = [1, 3, 7, 14, 30, 60];
export const day = (offset = 0) => { const n = new Date(); n.setDate(n.getDate() + offset); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
export const niceDay = iso => {
  if (iso === day()) return t('todayWord');
  if (iso === day(1)) return t('tomorrowWord');
  const loc = currentLang() === 'ar' ? 'ar' : currentLang() === 'en' ? 'en-GB' : 'fr-BE';
  return t('dateOnPrefix') + new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long' }).format(new Date(iso + 'T12:00:00'));
};
const status = r => !r.n ? t('memoStatusNew') : r.lvl === 0 ? t('memoStatusLearning') : r.lvl < 3 ? t('memoStatusConsolidate') : t('memoStatusSolid');
const records = () => Object.entries(hifz.items).filter(([, r]) => valid(r));

function laterRow(id, r) {
  const row = el('div', 'pass'), text = el('span');
  text.append(el('b', '', label(r)), el('small', '', `${status(r)} · ${t('memoPlannedPrefix')} ${niceDay(r.due)}`));
  const go = el('button', '', t('btnPractice')), test = el('button', '', t('btnTest')), edit = el('button', '', t('btnEdit'));
  test.onclick = () => openQuiz(r);
  go.onclick = () => startPractice(id);
  edit.onclick = () => openEdit(id);
  row.append(text, test, go, edit);
  return row;
}
export function fillSurahSelect(sel) {
  if (!sel || !core) return;
  const val = sel.value;
  sel.replaceChildren(...core.surahs.map((x, i) => {
    const o = el('option', '', `${i + 1}. ${surahName(i + 1)}`);
    o.value = i + 1;
    return o;
  }));
  if (val) sel.value = val;
}
// what is left to work on: passages with a deadline (by) until they are known, and reviews of the day
const todo = () => records().filter(([, r]) => r.by || r.due <= day()).sort((x, y) => (x[1].by || x[1].due).localeCompare(y[1].by || y[1].due) || span(x[1])[0] - span(y[1])[0]);
// Parts of a passage (verses or pages, see passage.js) already known: r.ok while it is being learned, all of them once it is acquired.
// r.hes: parts still hesitant.
const acquired = r => !r.by && r.lvl > 0 && r.due > day();
export const learned = r => (acquired(r) ? parts(r) : r.ok || []);
const partsLeft = r => parts(r).length - learned(r).length;
/** The page where the work goes on. */
export const nextPage = r => { const all = parts(r), done = learned(r); return partPage(r, all.find(x => !done.includes(x)) || all[0]); };
const daysTo = by => Math.round((Date.parse(by + 'T12:00:00Z') - Date.parse(day() + 'T12:00:00Z')) / 864e5);
// so many verses or pages a day, today included, or one page every so many days
function rhythm(r, by, ok = []) {
  const { today, every } = share(parts(r), ok, ok, daysTo(by) + 1, byPage(r));
  return t(byPage(r) ? 'memoRhythm' : 'versesRhythm')(today.length, every);
}
/* The share of the day (share.js). r.had: the parts known on the morning of the day r.on, kept as soon as something is marked. */
const knownBefore = r => (r.on === day() && Array.isArray(r.had) ? r.had : learned(r));
const daysFor = r => (r.by ? daysTo(r.by) + 1 : r.lvl > 0 ? 1 : 0); // a review is for today; a page marked freely has no date
const shareOf = r => share(parts(r), learned(r), knownBefore(r), daysFor(r), byPage(r));
const nextShare = r => share(parts(r), learned(r), learned(r), daysFor(r) - 1, byPage(r));
const toLearn = (review, n, pages) => t(review ? 'taskReview' : 'taskLearn')(n, pages);
const begun = (n, total) => (n && n < total ? t('taskCount')(n, total) : '');
/** What a passage asks for today, as a line of the programme (see today/tasks.js). */
function passageTask(id, r) {
  const x = shareOf(r), total = x.today.length, n = total - x.left.length, done = !x.left.length, next = done && nextShare(r);
  const where = shortLabel(r), then = next && next.today.length && t(next.every > 1 ? 'shareAfter' : 'shareNext')(partsText(r, next.today)), soon = [where, then].filter(Boolean).join(' · ');
  return {
    kind: 'memo', id, r, done, part: total ? n / total : 1, count: begun(n, total), what: total ? toLearn(isReview(r), total, byPage(r)) : t('memoTitle'),
    where: [where, partsText(r, x.today), x.every > 1 && t('memoRhythm')(1, x.every)].filter(Boolean).join(' · '), soon, next: soon,
  };
}
/** The passages of the day, a line each: two passages are never added up (the home screen said « 7 versets » for Qaf and Ali 'Imran together). */
export function memoLines() {
  const lines = todo().map(([id, r]) => passageTask(id, r));
  if (lines.length) return lines;
  return [records().length ? { kind: 'memo', done: true, part: 1, what: t('memoTitle'), soon: t('resumeUpToDate'), next: t('resumeUpToDate') } : { kind: 'memo', add: true, what: t('dailyChoose') }];
}
/** The same for the home screen, in so many lines: what is left to do first; the passages there is no room for are only counted, and those left named first. */
export function memoShort(room) {
  const lines = memoLines();
  if (lines.length <= room) return lines;
  const first = lines.filter(x => !x.done).slice(0, room - 1), others = lines.filter(x => !first.includes(x)).sort((x, y) => x.done - y.done), n = others.filter(x => x.done).length;
  const names = [...new Set(others.map(x => shortLabel(x.r)))], where = listed(names.slice(0, 3)) + (names.length > 3 ? '…' : '');
  return [...first, { kind: 'memo', done: n === others.length, part: n / others.length, count: begun(n, others.length), what: t(first.length ? 'taskOthers' : 'taskPassages')(others.length), where, soon: where }];
}

/** The verses known, each once whatever the passages, by their rank. */
function knownVerses(items = hifz.items) {
  const known = new Set();
  Object.values(items).filter(valid).forEach(r => (r.lvl >= 1 ? parts(r) : learned(r)).forEach(x => partVerses(r, x).forEach(i => known.add(i))));
  return known;
}
/** Saves the work done on a passage, or takes it back, and counts it for the day (parcours/log.js). h: worked on, not taken back. */
export function work(id, rec, h = 0) {
  const n = knownVerses().size;
  store(id, rec);
  tally({ v: knownVerses().size - n, h });
}
const before = new Map(); // passage -> its state before "Acquis", to undo it
// "Acquis": the deadline is met, the next review moves further away
export function acquire(id, r = hifz.items[id]) {
  const lvl = Math.min(STEPS.length, r.lvl + 1);
  const next = { ...r, lvl, due: day(STEPS[lvl - 1]), last: day(), n: (r.n || 0) + 1 };
  for (const k of ['by', 'ok', 'hes', 'on', 'had']) delete next[k];
  before.set(id, r);
  work(id, next, 1);
  document.dispatchEvent(new CustomEvent('acquired', { detail: { id, previous: r, next } }));
}
/* Acquired: what comes next is offered, one touch away (#nextDlg). */
const aWeek = r => day(Math.max(7, pagesOf(r).length - 1)); // a page a day, a week at least
const follow = (r, by) => { const id = idOf(r); store(id, { ...r, lvl: 0, last: '', n: 0, ...hifz.items[id], due: day(), by }); return id; };
// after a review: the next one of the day; otherwise what follows in the Quran, as it was already chosen if it was
function nextOf(id, previous) {
  const others = records().filter(([k, r]) => k !== id && !acquired(r)), review = previous.lvl > 0 && others.find(([, r]) => r.lvl > 0 && r.due <= day());
  if (review) return review;
  const r = following(hifz.items[id], knownVerses());
  if (!r) return null;
  const at = span(r)[0];
  return others.find(([, x]) => span(x)[0] <= at && at <= span(x)[1]) || [idOf(r), r];
}
export function offerNext({ id, previous, next }) {
  const found = nextOf(id, previous);
  $('nextSaid').textContent = t('memoNextReview')(label(next), niceDay(next.due));
  $('nextGo').hidden = !found;
  if (found) {
    $('nextWhat').textContent = label(found[1]);
    $('nextGo').onclick = () => { $('nextDlg').close(); if (!hifz.items[found[0]]) follow(found[1], aWeek(found[1])); startPractice(found[0]); };
  }
  $('nextOther').onclick = () => { $('nextDlg').close(); openAdd(); };
  if (!$('nextDlg').open) $('nextDlg').showModal();
}
/* "J’ai appris" (#knowDlg): the verses or the pages of a passage. A touch: known (green); another: hesitant (orange); a third: neither. */
let asked = null; // the passage shown there
let draft = null; // free revision: the page on the screen, followed as a passage as long as something is marked
let fresh = false; // and it was not followed yet when the window opened
const shown = () => hifz.items[asked] || draft;
const NEXT = { '': 'ok', ok: 'hes', hes: '' };
const stateOf = (r, a) => (learned(r).includes(a) ? 'ok' : r.hes?.includes(a) ? 'hes' : '');
function markPart(id, a) {
  const r = shown(), next = NEXT[stateOf(r, a)];
  // a verse taken back from an acquired passage: the passage has to be learned again
  const base = acquired(r) ? before.get(id) || { ...r, lvl: 0, due: day() } : r;
  const list = (known, kind) => [...known.filter(x => x !== a), ...(next === kind ? [a] : [])].sort((x, y) => x - y);
  work(id, { ...base, ok: list(learned(r), 'ok'), hes: list(r.hes || [], 'hes'), on: day(), had: knownBefore((acquired(r) && before.get(id)) || r) }, next === 'ok' ? 1 : 0);
}
/** « 3 versets acquis sur 16 · 1 hésitant » */
export function doneText(r) {
  const pages = byPage(r), total = parts(r).length, unsure = r.hes?.length || 0;
  return t(pages ? 'pagesDone' : 'versesDone')(total - partsLeft(r), total) + (unsure ? ` · ${t(pages ? 'pagesUnsure' : 'versesUnsure')(unsure)}` : '');
}
/** « 3/16 acquis » */
export const doneShort = r => t('knownShort')(parts(r).length - partsLeft(r), parts(r).length, byPage(r));
function paintKnow() {
  const id = asked, r = shown();
  if (!r) return $('knowDlg').close();
  $('knowWhat').textContent = label(r); $('knowCount').textContent = doneText(r);
  $('knowHow').textContent = t(byPage(r) ? 'knowPages' : 'knowVerses');
  $('knowAll').hidden = acquired(r);
  $('knowChips').replaceChildren(...parts(r).map(a => {
    const name = partName(r, a), b = el('button', '', name), state = stateOf(r, a); b.type = 'button';
    b.dataset.state = state;
    b.setAttribute('aria-label', `${byPage(r) ? `${t('pageWord')} ${name}` : t('verseSingle')(name)} : ${t(state === 'ok' ? 'markOk' : state ? 'markHes' : 'markNone')}`);
    b.onclick = () => markPart(id, a);
    return b;
  }));
}
/** The same for page p, without a passage chosen beforehand; what is already known there is green. */
export function openPage(p) {
  const r = { u: 'page', p, q: p }, known = knownVerses();
  draft = { ...r, lvl: 0, last: '', n: 0, due: day(), ok: parts(r).filter(x => partVerses(r, x).every(i => known.has(i))), hes: [] };
  fresh = !hifz.items[idOf(r)];
  openKnow(idOf(r));
}
export function openKnow(id) {
  asked = id;
  paintKnow();
  $('knowDlg').showModal();
  $('knowDlg').querySelector('.dbody').scrollTop = 0;
}
export function wireKnow() {
  $('knowAll').onclick = () => { acquire(asked, shown()); $('knowDlg').close(); };
  // all of it known, one by one: acquired once the window is closed, for the last one may still be changed
  $('knowDlg').addEventListener('close', () => {
    const id = asked, r = hifz.items[id], start = draft, marks = x => [x.ok, x.hes].map(l => (l || []).join()).join('/');
    asked = draft = null;
    if (!r || acquired(r)) return;
    if (!partsLeft(r)) acquire(id);
    else if (start && !r.n && !r.by) {
      if (marks(r) === '/' || (fresh && marks(r) === marks(start))) store(id, null);
      else if (fresh) toast(t('pageFollowed')(label(r)));
    }
  });
  document.addEventListener('memochange', () => { if (asked) paintKnow(); });
}
// what to learn today; once it is done, what comes next
function shareText(r, x) {
  const next = x.left.length ? null : nextShare(r);
  if (next?.today.length) return t(next.every > 1 ? 'shareAfter' : 'shareNext')(partsText(r, next.today));
  const what = partsText(r, x.today);
  return x.every > 1 ? t('shareSlow')(what, t('memoRhythm')(1, x.every)) : t(r.by || !r.lvl ? 'shareNow' : 'shareReview')(what);
}
/** The same above the page, during the session; nothing when all of the passage is for today. */
export function dayText(r) {
  const x = shareOf(r);
  return acquired(r) || x.today.length === parts(r).length ? '' : shareText(r, x);
}
/** How far the whole passage is, and its date. */
export function aimText(r) {
  const late = r.by ? -daysTo(r.by) : 0;
  return [doneText(r), r.by && `${t('memoFor')} ${niceDay(r.by)}`, late > 0 && t('memoLate')(late)].filter(Boolean).join(' · ');
}
// a passage to work on, in Hifz
export function goalRow(id, r) {
  const row = el('div', 'goal' + (r.by && r.by < day() ? ' late' : '')), acts = el('div', 'row'), text = el('div'), bar = el('progress');
  const button = (kind, name, act) => { const b = el('button', kind, name); b.type = 'button'; b.onclick = act; return b; };
  const x = shareOf(r), done = !x.left.length;
  row.classList.toggle('done', done);
  text.append(el('b', '', shortLabel(r)), el('small', '', shareText(r, x)));
  bar.max = x.today.length || 1; bar.value = x.today.length - x.left.length; bar.setAttribute('aria-hidden', 'true');
  // the whole frame opens the passage, except around the buttons
  row.onclick = e => { if (!e.target.closest('.row')) startPractice(id); };
  acts.append(button('primary go', t(done ? 'goAhead' : r.n || r.ok?.length || r.hes?.length ? 'goOn' : 'goStart'), () => startPractice(id)), button('know', t('knowBtn'), () => openKnow(id)), button('quiet', t('btnEdit'), () => openEdit(id)));
  row.append(text, bar, el('small', 'aim', aimText(r)), acts);
  return row;
}
export function refreshMemo() {
  if (!core) return;
  const all = records(), today = day();
  const due = todo();
  const later = all.filter(([, r]) => !r.by && r.due > today).sort((x, y) => x[1].due.localeCompare(y[1].due) || span(x[1])[0] - span(y[1])[0]);
  const known = knownVerses();
  $('stDone').textContent = known.size; $('stAll').textContent = all.length;
  $('stBar').value = known.size;
  $('memoSome').hidden = $('memoMore').hidden = !all.length;
  $('memoDue').replaceChildren(...(due.length ? due.map(([id, r]) => goalRow(id, r)) : [el('p', '', t('memoNothingDue'))]));
  $('memoLater').replaceChildren(...(later.length ? later.map(([id, r]) => laterRow(id, r)) : [el('p', '', t('memoLaterEmpty'))]));
  document.dispatchEvent(new Event('memochange'));
}
export function pageRange(s) { // verses of surah s printed on the current page
  const on = core.vp[s - 1].map((p, i) => p === page ? i + 1 : 0).filter(Boolean);
  return on.length ? [on[0], on[on.length - 1]] : null;
}

/* ---------- choosing a passage ---------- */
let dated = false; // has the user chosen the date?
let edited = null; // the passage being changed; null: a new one
let around = 1; // the page the choices start from
// known already, only its next review can be moved
const isReview = r => r.lvl > 0 && !r.by;
/** The passage being changed, as the form stands: what is known or hesitant is kept, verse by verse. */
function changed(to, by) {
  const r = hifz.items[edited], next = { ...r }, ok = carry(r, learned(r), to);
  for (const k of ['s', 'a', 'b', 'u', 'p', 'q', 'i']) delete next[k];
  return { ...next, ...to, by, ok, hes: carry(r, r.hes || [], to, true).filter(x => !ok.includes(x)), on: day(), had: carry(r, knownBefore(r), to) };
}
/** The verses that would no longer be known with this change. */
function lostWith(next) {
  const kept = knownVerses({ ...hifz.items, [edited]: undefined, [idOf(next)]: next });
  return [...knownVerses()].filter(i => !kept.has(i)).length;
}
function fill(s, a, b) {
  $('mS').value = s; $('mA').max = $('mB').max = surah(s)[3];
  $('mA').value = a; $('mB').value = b;
}
/** The 60 hizb or the 30 juz’, from the one of page p. */
export function fillUnits(sel, u, p) {
  const [s, a] = core.first[p - 1];
  sel.replaceChildren(...Array.from({ length: u === 'hizb' ? 60 : 30 }, (_, i) => {
    const [fs, fa] = startOf(u, i + 1);
    return Object.assign(el('option', '', `${i + 1} · ${surahName(fs)} ${fs}:${fa}`), { value: i + 1 });
  }));
  sel.value = u === 'hizb' ? hizbInfo(s, a).hizb : juzOf(s, a);
}
function showUnits(u) { fillUnits($('mI'), u, around); $('mIName').textContent = t(u + 'Word'); }
// the passage as the form stands
function chosen() {
  const u = $('mU').value;
  return u === 'verses' ? { s: +$('mS').value, a: +$('mA').value, b: +$('mB').value } : u === 'page' ? { u, p: +$('mP').value, q: +$('mQ').value } : { u, i: +$('mI').value };
}
function paintAdd() {
  const old = hifz.items[edited], review = Boolean(old && isReview(old)), u = review ? '' : $('mU').value;
  $('addForm').querySelectorAll('[data-for]').forEach(n => { n.hidden = !n.dataset.for.split(' ').includes(u); });
  if (review) { $('mSum').hidden = true; return; }
  const r = chosen(), pages = u !== 'verses' && exists(r) ? pagesOf(r) : [];
  if (!dated) $('mBy').value = exists(r) ? aWeek(r) : day(7);
  const by = $('mBy').value, next = old && exists(r) ? changed(r, by) : null, left = !next || partsLeft(next) > 0, lost = next ? lostWith(next) : 0;
  const pace = exists(r) && by >= day() && left && rhythm(r, by, next?.ok);
  $('mSum').hidden = !exists(r);
  $('mSum').textContent = [pages.length > 1 && t('readRange')(pages[0], pages.at(-1)), pages.length > 1 && t('readPages')(pages.length), next?.ok.length && doneText(next), pace].filter(Boolean).join(' · ') + (lost ? `. ${t('editLost')(lost)}` : '');
}
function showForm(id) {
  const r = hifz.items[id], review = Boolean(r && isReview(r));
  edited = r ? id : null;
  $('addTitle').textContent = review ? label(r) : t(r ? 'editTitle' : 'addTitle');
  $('mByName').textContent = t(review ? 'reviewOn' : 'goalBy');
  $('mSave').textContent = t(r ? 'saveClose' : 'goalSave');
  $('mDel').hidden = !r; $('mDel').textContent = t('btnRemove'); delete $('mDel').dataset.sure;
  $('mBy').min = day(); $('addMsg').textContent = '';
  paintAdd();
  $('addDlg').showModal();
}
/** The same form as for a new passage, filled with this one. */
export function openEdit(id) {
  const r = hifz.items[id], u = r.u || 'verses', pages = pagesOf(r), [s, a, b] = surahsOf(...span(r))[0];
  around = pages[0];
  fillSurahSelect($('mS'));
  fill(s, a, b);
  $('mP').value = pages[0]; $('mQ').value = pages.at(-1);
  $('mU').value = u;
  if (r.i) { showUnits(u); $('mI').value = r.i; }
  const date = isReview(r) ? r.due : r.by;
  dated = isReview(r) || date >= day(); // a date gone by: another one is offered
  $('mBy').value = date >= day() ? date : day();
  showForm(id);
}
export function openAdd() {
  around = page;
  const picked = selected && core.vp[selected.s - 1][selected.a - 1] === page ? selected : null;
  const s = picked ? picked.s : core.first[page - 1][0], [first, last] = pageRange(s), a = picked ? picked.a : first;
  fillSurahSelect($('mS'));
  fill(s, a, Math.min(last, a + 4));
  $('mP').value = $('mQ').value = page;
  $('mU').value = prefs.hifzBy;
  if (['hizb', 'juz'].includes(prefs.hifzBy)) showUnits(prefs.hifzBy);
  dated = false;
  showForm(null);
}
export function wireAdd() {
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = openAdd);
  $('mU').replaceChildren(...UNITS.map(u => { const o = el('option', '', t(u + 'Unit')); o.value = u; o.dataset.i18n = u + 'Unit'; return o; }));
  $('mU').onchange = () => {
    const u = $('mU').value;
    if (!edited) { prefs.hifzBy = u; save(); } // the next passage is chosen the same way
    if (['hizb', 'juz'].includes(u)) showUnits(u);
    $('addMsg').textContent = '';
    paintAdd();
  };
  $('mS').onchange = () => { const s = +$('mS').value; fill(s, 1, Math.min(5, surah(s)[3])); paintAdd(); };
  $('mP').onchange = () => { if (+$('mQ').value < +$('mP').value) $('mQ').value = $('mP').value; paintAdd(); };
  $('mA').oninput = $('mB').oninput = $('mP').oninput = $('mQ').oninput = $('mI').onchange = paintAdd;
  $('mBy').onchange = () => { dated = Boolean($('mBy').value); paintAdd(); };
  $('addForm').onsubmit = e => {
    e.preventDefault();
    const old = hifz.items[edited], review = Boolean(old && isReview(old)), r = review ? old : chosen(), by = $('mBy').value;
    if (!exists(r)) { $('addMsg').textContent = r.u ? t('memoInvalidPages') : t('memoInvalidRange')(surah(r.s)[3]); return; }
    if (!by || by < day()) { $('addMsg').textContent = t('goalDateErr'); return; }
    if (!old) follow(r, by);
    else if (review) {
      const next = { ...old, due: by };
      if (by > day()) for (const k of ['ok', 'hes', 'on', 'had']) delete next[k]; // that review starts afresh
      store(edited, next);
    } else {
      const id = idOf(r), next = changed(r, by);
      if (id !== edited && hifz.items[id]) { $('addMsg').textContent = t('editTaken'); return; }
      if (id !== edited) delete hifz.items[edited];
      store(id, next);
      if (!partsLeft(next)) acquire(id);
    }
    $('addDlg').close();
  };
  $('mDel').onclick = () => {
    if (!$('mDel').dataset.sure) { $('mDel').dataset.sure = '1'; $('mDel').textContent = t('btnConfirm'); return; }
    store(edited, null);
    $('addDlg').close();
  };
}
