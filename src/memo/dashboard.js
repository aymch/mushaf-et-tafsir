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

function passageRow(id, r, due) {
  const row = el('div', 'pass' + (due ? ' due' : '')), text = el('span');
  text.append(el('b', '', label(r)), el('small', '', `${status(r)} · ${due ? t('memoDueTodayLabel') : `${t('memoPlannedPrefix')} ${niceDay(r.due)}`} · ${t('memoReps')(r.reps || 0)}`));
  const go1 = el('button', due ? 'primary' : '', due ? t('btnReview') : t('btnPractice'));
  const del = el('button', '', t('btnRemove'));
  const test = el('button', '', t('btnTest'));
  test.onclick = () => openQuiz(r.s, r.a, r.b);
  go1.onclick = () => startPractice(id);
  del.onclick = () => { if (del.dataset.sure) return store(id, null); del.dataset.sure = '1'; del.textContent = t('btnConfirm'); };
  row.append(text, test, go1);
  if (due) {
    const ok = el('button', '', t('rateGood'));
    ok.onclick = () => acquire(id);
    row.append(ok);
  }
  row.append(del);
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
export const dueCount = () => todo().length;
// "Acquis": the deadline is met, the next review moves further away
export function acquire(id) {
  const r = { ...hifz.items[id] }, lvl = Math.min(STEPS.length, r.lvl + 1);
  const next = { ...r, lvl, due: day(STEPS[lvl - 1]), last: day(), n: (r.n || 0) + 1 };
  delete next.by;
  store(id, next);
  return next;
}
export function refreshMemo() {
  if (!core) return;
  const all = records(), today = day();
  const due = todo();
  const later = all.filter(([, r]) => !r.by && r.due > today).sort((x, y) => x[1].due.localeCompare(y[1].due) || x[1].s - y[1].s);
  const known = new Set();
  all.forEach(([, r]) => { if (r.lvl >= 1) for (let a = r.a; a <= r.b; a++) known.add(r.s * 1000 + a); });
  $('memoBtn').textContent = due.length ? `${t('tabMemo')} (${due.length})` : t('tabMemo');
  $('stDone').textContent = known.size; $('stDue').textContent = due.length; $('stAll').textContent = all.length;
  $('stBar').value = known.size;
  $('memoDue').replaceChildren(...(due.length ? due.map(([id, r]) => passageRow(id, r, true)) : [el('p', '', all.length ? t('memoNothingDue') : t('memoNoneTracked'))]));
  $('memoLater').replaceChildren(...(later.length ? later.map(([id, r]) => passageRow(id, r, false)) : [el('p', '', t('memoLaterEmpty'))]));
  document.dispatchEvent(new Event('memochange'));
}
export function pageRange(s) { // verses of surah s printed on the current page
  const on = core.vp[s - 1].map((p, i) => p === page ? i + 1 : 0).filter(Boolean);
  return on.length ? [on[0], on[on.length - 1]] : null;
}
export function fillForm(s, a, b) {
  $('mS').value = s; $('mA').max = $('mB').max = surah(s)[3];
  $('mA').value = a; $('mB').value = b;
}
export function openMemo() {
  fillSurahSelect($('mS'));
  const picked = selected && core.vp[selected.s - 1][selected.a - 1] === page ? selected : null;
  const s = picked ? picked.s : core.first[page - 1][0];
  const [first, last] = pageRange(s);
  const a = picked ? picked.a : first;
  fillForm(s, a, Math.min(last, a + 4));
  $('memoNote').hidden = true;
  refreshMemo();
  $('memoDlg').showModal();
  $('memoDlg').querySelector('.dbody').scrollTop = 0;
}
