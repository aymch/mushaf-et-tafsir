import { core, surah, surahName } from '../data.js';
import { $, el } from '../dom.js';
import { startPractice } from './practice.js';
import { openQuiz } from '../quiz/view.js';
import { currentLang, t } from '../i18n.js';
import { hifz, store, valid } from './store.js';
import { page } from '../reader/pages.js';
import { selected } from '../reader/tafsir.js';

/* ---------- memorisation: schedule and dashboard ---------- */
export const STEPS = [1, 3, 7, 14, 30, 60];
export const day = (offset = 0) => { const n = new Date(); n.setDate(n.getDate() + offset); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
export const niceDay = iso => {
  if (iso === day()) return t('todayWord');
  if (iso === day(1)) return t('tomorrowWord');
  const loc = currentLang() === 'ar' ? 'ar' : currentLang() === 'en' ? 'en-GB' : 'fr-BE';
  return t('dateOnPrefix') + new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long' }).format(new Date(iso + 'T12:00:00'));
};
export const label = r => `${surahName(r.s)} ${r.s}:${r.a}${r.b > r.a ? '–' + r.b : ''}`;
const status = r => !r.n ? t('memoStatusNew') : r.lvl === 0 ? t('memoStatusLearning') : r.lvl < 3 ? t('memoStatusConsolidate') : t('memoStatusSolid');
const records = () => Object.entries(hifz.items).filter(([, r]) => valid(r));

function laterRow(id, r) {
  const row = el('div', 'pass'), text = el('span');
  text.append(el('b', '', label(r)), el('small', '', `${status(r)} · ${t('memoPlannedPrefix')} ${niceDay(r.due)} · ${t('memoReps')(r.reps || 0)}`));
  const go = el('button', '', t('btnPractice')), test = el('button', '', t('btnTest')), del = el('button', '', t('btnRemove'));
  test.onclick = () => openQuiz(r.s, r.a, r.b);
  go.onclick = () => startPractice(id);
  del.onclick = () => { if (del.dataset.sure) return store(id, null); del.dataset.sure = '1'; del.textContent = t('btnConfirm'); };
  row.append(text, test, go, del);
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
export const todo = () => records().filter(([, r]) => r.by || r.due <= day()).sort((x, y) => (x[1].by || x[1].due).localeCompare(y[1].by || y[1].due) || x[1].s - y[1].s || x[1].a - y[1].a);
// Verses of a passage already known: r.ok while it is being learned, all of them once it is acquired.
// r.hes: verses still hesitant.
const acquired = r => !r.by && r.lvl > 0 && r.due > day();
const verses = r => Array.from({ length: r.b - r.a + 1 }, (_, i) => r.a + i);
export const learned = r => (acquired(r) ? verses(r) : r.ok || []);
export const versesLeft = r => r.b - r.a + 1 - learned(r).length;
export const nextVerse = r => verses(r).find(a => !learned(r).includes(a)) || r.a;

const before = new Map(); // passage -> its state before "Acquis", to undo it
// "Acquis": the deadline is met, the next review moves further away
export function acquire(id) {
  const r = hifz.items[id], lvl = Math.min(STEPS.length, r.lvl + 1);
  const next = { ...r, lvl, due: day(STEPS[lvl - 1]), last: day(), n: (r.n || 0) + 1 };
  delete next.by; delete next.ok; delete next.hes;
  before.set(id, r);
  store(id, next);
  document.dispatchEvent(new CustomEvent('acquired', { detail: { id, previous: r, next } }));
}
// The mark given to the verses that are tapped: 'ok' (known, green) or 'hes' (hesitant, orange)
let mark = 'ok';
export function markButtons() {
  const box = el('div', 'marks');
  box.setAttribute('role', 'group');
  box.append(...['ok', 'hes'].map(m => {
    const b = el('button', '', t(m === 'ok' ? 'markOk' : 'markHes')); b.type = 'button'; b.dataset.mark = m;
    b.setAttribute('aria-pressed', m === mark);
    b.onclick = () => { mark = m; document.querySelectorAll('[data-mark]').forEach(n => n.setAttribute('aria-pressed', n.dataset.mark === mark)); };
    return b;
  }));
  return box;
}
function markVerse(id, a) {
  const r = hifz.items[id], sets = { ok: new Set(learned(r)), hes: new Set(r.hes) };
  const had = sets[mark].has(a);
  sets.ok.delete(a); sets.hes.delete(a);
  if (!had) sets[mark].add(a); // the same mark twice: back to white
  if (sets.ok.size === r.b - r.a + 1) return acquire(id);
  // a verse taken back from an acquired passage: the passage has to be learned again
  const base = acquired(r) ? before.get(id) || { ...r, lvl: 0, due: day() } : r;
  const list = set => [...set].sort((x, y) => x - y);
  store(id, { ...base, ok: list(sets.ok), hes: list(sets.hes) });
}
export function verseChips(id) {
  const r = hifz.items[id], known = new Set(learned(r)), unsure = new Set(r.hes), box = el('div', 'chips');
  box.append(...verses(r).map(a => {
    const b = el('button', '', a), state = known.has(a) ? 'ok' : unsure.has(a) ? 'hes' : ''; b.type = 'button';
    b.dataset.state = state;
    b.setAttribute('aria-label', `${t('verseSingle')(a)} : ${t(state === 'ok' ? 'markOk' : state ? 'markHes' : 'markNone')}`);
    b.onclick = () => markVerse(id, a);
    return b;
  }));
  return box;
}
export function deadline(r) {
  if (!r.by) return t('memoDueTodayLabel');
  const n = Math.round((Date.parse(r.by + 'T12:00:00Z') - Date.parse(day() + 'T12:00:00Z')) / 864e5);
  return `${t('memoFor')} ${niceDay(r.by)}${n > 1 ? ` · ${t('memoDaysLeft')(n)}` : n < 0 ? ` · ${t('memoLate')(-n)}` : ''}`;
}
// a passage to work on, the same in the daily screen and in the memorisation window
const scrolled = new Map(); // a long list of verses stays where it was when it is drawn again
export function goalRow(id, r) {
  const row = el('div', 'goal' + (r.by && r.by < day() ? ' late' : '')), acts = el('div', 'row');
  const total = r.b - r.a + 1, unsure = r.hes?.length || 0;
  const open = el('button', 'open'), text = el('span'); open.type = 'button';
  text.append(el('b', '', label(r)), el('small', '', `${t('versesDone')(total - versesLeft(r), total)}${unsure ? ` · ${t('versesUnsure')(unsure)}` : ''} · ${deadline(r)}`));
  open.append(text, el('i', '', '›'));
  // the whole frame opens the passage, except around the buttons
  row.onclick = e => { if (e.target.closest('.open') || !e.target.closest('button, .chips, .marks, .row')) startPractice(id); };
  const chips = verseChips(id);
  chips.onscroll = () => scrolled.set(id, chips.scrollTop);
  if (scrolled.get(id)) requestAnimationFrame(() => { chips.scrollTop = scrolled.get(id); });
  const ok = el('button', 'quiet', t('allKnown')), del = el('button', 'quiet', t('btnRemove'));
  ok.onclick = () => acquire(id);
  del.onclick = () => { if (del.dataset.sure) return store(id, null); del.dataset.sure = '1'; del.textContent = t('btnConfirm'); };
  acts.append(ok, del);
  row.append(open, markButtons(), chips, acts);
  return row;
}
export function refreshMemo() {
  if (!core) return;
  const all = records(), today = day();
  const due = todo();
  const later = all.filter(([, r]) => !r.by && r.due > today).sort((x, y) => x[1].due.localeCompare(y[1].due) || x[1].s - y[1].s);
  const known = new Set();
  all.forEach(([, r]) => (r.lvl >= 1 ? verses(r) : learned(r)).forEach(a => known.add(r.s * 1000 + a)));
  $('memoBtn').textContent = due.length ? `${t('tabMemo')} (${due.length})` : t('tabMemo');
  $('stDone').textContent = known.size; $('stAll').textContent = all.length;
  $('stBar').value = known.size;
  $('memoSome').hidden = $('memoMore').hidden = !all.length; $('memoEmpty').hidden = !!all.length;
  $('memoDue').replaceChildren(...(due.length ? due.map(([id, r]) => goalRow(id, r)) : [el('p', '', t('memoNothingDue'))]));
  $('memoLater').replaceChildren(...(later.length ? later.map(([id, r]) => laterRow(id, r)) : [el('p', '', t('memoLaterEmpty'))]));
  document.dispatchEvent(new Event('memochange'));
}
export function pageRange(s) { // verses of surah s printed on the current page
  const on = core.vp[s - 1].map((p, i) => p === page ? i + 1 : 0).filter(Boolean);
  return on.length ? [on[0], on[on.length - 1]] : null;
}
export function openMemo() {
  refreshMemo();
  $('memoDlg').showModal();
  $('memoDlg').querySelector('.dbody').scrollTop = 0;
}

/* ---------- choosing verses ---------- */
function fill(s, a, b) {
  $('mS').value = s; $('mA').max = $('mB').max = surah(s)[3];
  $('mA').value = a; $('mB').value = b;
}
function openAdd() {
  const picked = selected && core.vp[selected.s - 1][selected.a - 1] === page ? selected : null;
  const s = picked ? picked.s : core.first[page - 1][0], [first, last] = pageRange(s), a = picked ? picked.a : first;
  fillSurahSelect($('mS'));
  fill(s, a, Math.min(last, a + 4));
  $('mBy').value = day(7); $('mBy').min = day();
  $('addMsg').textContent = '';
  $('addDlg').showModal();
}
export function wireAdd() {
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = openAdd);
  $('mS').onchange = () => { const s = +$('mS').value; fill(s, 1, Math.min(5, surah(s)[3])); };
  $('addForm').onsubmit = e => {
    e.preventDefault();
    const s = +$('mS').value, a = +$('mA').value, b = +$('mB').value, by = $('mBy').value, max = surah(s)[3];
    if (!(Number.isInteger(a) && Number.isInteger(b) && a >= 1 && a <= b && b <= max)) { $('addMsg').textContent = t('memoInvalidRange')(max); return; }
    if (!by || by < day()) { $('addMsg').textContent = t('goalDateErr'); return; }
    const id = `${s}-${a}-${b}`;
    store(id, { s, a, b, lvl: 0, last: '', n: 0, reps: 0, ...hifz.items[id], due: day(), by });
    $('addDlg').close();
  };
}
