import { core, juzOf, surah, surahName } from '../data.js';
import { $, el } from '../dom.js';
import { startPractice } from './practice.js';
import { openQuiz } from '../quiz/view.js';
import { hizbInfo } from '../hizb.js';
import { currentLang, t } from '../i18n.js';
import { UNITS, byPage, exists, idOf, label, pagesOf, partName, partPage, partVerses, parts, size, span, startOf } from './passage.js';
import { prefs, save } from '../state.js';
import { hifz, store, valid } from './store.js';
import { tally } from '../parcours/log.js';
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
const status = r => !r.n ? t('memoStatusNew') : r.lvl === 0 ? t('memoStatusLearning') : r.lvl < 3 ? t('memoStatusConsolidate') : t('memoStatusSolid');
const records = () => Object.entries(hifz.items).filter(([, r]) => valid(r));

function laterRow(id, r) {
  const row = el('div', 'pass'), text = el('span');
  text.append(el('b', '', label(r)), el('small', '', `${status(r)} · ${t('memoPlannedPrefix')} ${niceDay(r.due)} · ${t('memoReps')(r.reps || 0)}`));
  const go = el('button', '', t('btnPractice')), test = el('button', '', t('btnTest')), del = el('button', '', t('btnRemove'));
  test.onclick = () => openQuiz(r);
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
export const todo = () => records().filter(([, r]) => r.by || r.due <= day()).sort((x, y) => (x[1].by || x[1].due).localeCompare(y[1].by || y[1].due) || span(x[1])[0] - span(y[1])[0]);
// Parts of a passage (verses or pages, see passage.js) already known: r.ok while it is being learned, all of them once it is acquired.
// r.hes: parts still hesitant.
const acquired = r => !r.by && r.lvl > 0 && r.due > day();
export const learned = r => (acquired(r) ? parts(r) : r.ok || []);
const partsLeft = r => parts(r).length - learned(r).length;
export const versesLeft = r => size(r) - learned(r).reduce((n, x) => n + partVerses(r, x).length, 0);
/** The page where the work goes on. */
export const nextPage = r => { const all = parts(r), done = learned(r); return partPage(r, all.find(x => !done.includes(x)) || all[0]); };
/** What is left in these passages: in pages if they all go page by page, in verses otherwise. */
export function leftText(list, short = false) {
  const pages = list.length > 0 && list.every(([, r]) => byPage(r)), n = list.reduce((sum, [, r]) => sum + (pages ? partsLeft(r) : versesLeft(r)), 0);
  return n ? t(pages ? (short ? 'readLeftShort' : 'pagesLeft') : short ? 'versesLeftShort' : 'versesLeft')(n) : '';
}
const daysTo = by => Math.round((Date.parse(by + 'T12:00:00Z') - Date.parse(day() + 'T12:00:00Z')) / 864e5);
// so many pages a day, today included, or one page every so many days
function rhythm(pages, by) {
  const days = daysTo(by) + 1;
  return pages >= days ? t('memoRhythm')(Math.ceil(pages / days), 1) : t('memoRhythm')(1, Math.floor(days / pages));
}

/** The verses known, each once whatever the passages, by their rank. */
function knownVerses() {
  const known = new Set();
  records().forEach(([, r]) => (r.lvl >= 1 ? parts(r) : learned(r)).forEach(x => partVerses(r, x).forEach(i => known.add(i))));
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
export function acquire(id) {
  const r = hifz.items[id], lvl = Math.min(STEPS.length, r.lvl + 1);
  const next = { ...r, lvl, due: day(STEPS[lvl - 1]), last: day(), n: (r.n || 0) + 1 };
  delete next.by; delete next.ok; delete next.hes;
  before.set(id, r);
  work(id, next, 1);
  document.dispatchEvent(new CustomEvent('acquired', { detail: { id, previous: r, next } }));
}
// The mark given to the verses or pages that are tapped: 'ok' (known, green) or 'hes' (hesitant, orange)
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
function markPart(id, a) {
  const r = hifz.items[id], sets = { ok: new Set(learned(r)), hes: new Set(r.hes) };
  const had = sets[mark].has(a);
  sets.ok.delete(a); sets.hes.delete(a);
  if (!had) sets[mark].add(a); // the same mark twice: back to white
  if (sets.ok.size === parts(r).length) return acquire(id);
  // a verse taken back from an acquired passage: the passage has to be learned again
  const base = acquired(r) ? before.get(id) || { ...r, lvl: 0, due: day() } : r;
  const list = set => [...set].sort((x, y) => x - y);
  work(id, { ...base, ok: list(sets.ok), hes: list(sets.hes) }, had ? 0 : 1);
}
export function verseChips(id) {
  const r = hifz.items[id], known = new Set(learned(r)), unsure = new Set(r.hes), box = el('div', 'chips');
  box.append(...parts(r).map(a => {
    const name = partName(r, a), b = el('button', '', name), state = known.has(a) ? 'ok' : unsure.has(a) ? 'hes' : ''; b.type = 'button';
    b.dataset.state = state;
    b.setAttribute('aria-label', `${byPage(r) ? `${t('pageWord')} ${name}` : t('verseSingle')(name)} : ${t(state === 'ok' ? 'markOk' : state ? 'markHes' : 'markNone')}`);
    b.dataset.page = partPage(r, a);
    b.onclick = () => markPart(id, a);
    return b;
  }));
  return box;
}
export function deadline(r) {
  if (!r.by) return t('memoDueTodayLabel');
  const n = daysTo(r.by);
  return `${t('memoFor')} ${niceDay(r.by)}${n > 1 ? ` · ${t('memoDaysLeft')(n)}` : n < 0 ? ` · ${t('memoLate')(-n)}` : ''}`;
}
// a passage to work on, the same in the daily screen and in the memorisation window
const scrolled = new Map(); // a long list of verses stays where it was when it is drawn again
export function goalRow(id, r) {
  const row = el('div', 'goal' + (r.by && r.by < day() ? ' late' : '')), acts = el('div', 'row');
  const total = parts(r).length, left = partsLeft(r), unsure = r.hes?.length || 0, pages = byPage(r);
  const open = el('button', 'open'), text = el('span'); open.type = 'button';
  text.append(el('b', '', label(r)), el('small', '', `${t(pages ? 'pagesDone' : 'versesDone')(total - left, total)}${unsure ? ` · ${t(pages ? 'pagesUnsure' : 'versesUnsure')(unsure)}` : ''} · ${deadline(r)}${pages && r.by >= day() ? ` · ${rhythm(left, r.by)}` : ''}`));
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
  const later = all.filter(([, r]) => !r.by && r.due > today).sort((x, y) => x[1].due.localeCompare(y[1].due) || span(x[1])[0] - span(y[1])[0]);
  const known = knownVerses();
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

/* ---------- choosing a passage ---------- */
let dated = false; // has the user chosen the date?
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
function showUnits(u) { fillUnits($('mI'), u, page); $('mIName').textContent = t(u + 'Word'); }
// the passage as the form stands
function chosen() {
  const u = $('mU').value;
  return u === 'verses' ? { s: +$('mS').value, a: +$('mA').value, b: +$('mB').value } : u === 'page' ? { u, p: +$('mP').value, q: +$('mQ').value } : { u, i: +$('mI').value };
}
function paintAdd() {
  const u = $('mU').value, r = chosen(), pages = u !== 'verses' && exists(r) ? pagesOf(r) : [];
  $('addForm').querySelectorAll('[data-for]').forEach(n => { n.hidden = !n.dataset.for.split(' ').includes(u); });
  if (!dated) $('mBy').value = day(Math.max(7, pages.length - 1)); // a page a day, a week at least
  const by = $('mBy').value;
  $('mSum').hidden = pages.length < 2 && u !== 'hizb' && u !== 'juz';
  $('mSum').textContent = pages.length ? [t('readRange')(pages[0], pages.at(-1)), t('readPages')(pages.length), by >= day() && rhythm(pages.length, by)].filter(Boolean).join(' · ') : '';
}
function openAdd() {
  const picked = selected && core.vp[selected.s - 1][selected.a - 1] === page ? selected : null;
  const s = picked ? picked.s : core.first[page - 1][0], [first, last] = pageRange(s), a = picked ? picked.a : first;
  fillSurahSelect($('mS'));
  fill(s, a, Math.min(last, a + 4));
  $('mP').value = $('mQ').value = page;
  $('mU').value = prefs.hifzBy;
  if (['hizb', 'juz'].includes(prefs.hifzBy)) showUnits(prefs.hifzBy);
  dated = false; $('mBy').min = day();
  $('addMsg').textContent = '';
  paintAdd();
  $('addDlg').showModal();
}
export function wireAdd() {
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = openAdd);
  $('mU').replaceChildren(...UNITS.map(u => { const o = el('option', '', t(u + 'Unit')); o.value = u; o.dataset.i18n = u + 'Unit'; return o; }));
  $('mU').onchange = () => {
    prefs.hifzBy = $('mU').value; save(); // the next passage is chosen the same way
    if (['hizb', 'juz'].includes(prefs.hifzBy)) showUnits(prefs.hifzBy);
    $('addMsg').textContent = '';
    paintAdd();
  };
  $('mS').onchange = () => { const s = +$('mS').value; fill(s, 1, Math.min(5, surah(s)[3])); };
  $('mP').onchange = () => { if (+$('mQ').value < +$('mP').value) $('mQ').value = $('mP').value; paintAdd(); };
  $('mP').oninput = $('mQ').oninput = $('mI').onchange = paintAdd;
  $('mBy').onchange = () => { dated = Boolean($('mBy').value); paintAdd(); };
  $('addForm').onsubmit = e => {
    e.preventDefault();
    const r = chosen(), by = $('mBy').value;
    if (!exists(r)) { $('addMsg').textContent = r.u ? t('memoInvalidPages') : t('memoInvalidRange')(surah(r.s)[3]); return; }
    if (!by || by < day()) { $('addMsg').textContent = t('goalDateErr'); return; }
    const id = idOf(r);
    store(id, { ...r, lvl: 0, last: '', n: 0, reps: 0, ...hifz.items[id], due: day(), by });
    $('addDlg').close();
  };
}
