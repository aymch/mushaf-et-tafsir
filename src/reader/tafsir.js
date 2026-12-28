import { core, getPage, getTafsir, getTr, getTrNotes, pageVerses, surah, surahName, verseIndex } from '../data.js';
import { t } from '../i18n.js';
import { $, el } from '../dom.js';
import { page, show } from './pages.js';
import { isKept, isOnline, keepWhole, megabytes } from './online.js';
import { translation } from './study.js';
import { prefs } from '../state.js';
import { arabicBlock, fail, stage, toast } from '../ui/elements.js';

/* ---------- tafsir ---------- */
export let selected = null;
let tfToken = 0;
export function paintSelection() {
  document.querySelectorAll('main .sel').forEach(n => n.classList.remove('sel'));
  if (selected) document.querySelectorAll(`main [data-v="${selected.s}:${selected.a}"]`).forEach(n => n.classList.add('sel'));
}
export function richText(host, text) {
  const notes = [];
  let flat = '', i = 0;
  while (i < text.length) { // pull out [[editor notes]], which may contain brackets
    const start = text.indexOf('[[', i);
    if (start < 0) { flat += text.slice(i); break; }
    let depth = 0, j = start;
    for (; j < text.length; j++) { if (text[j] === '[') depth++; else if (text[j] === ']' && --depth === 0) break; }
    if (j >= text.length) { flat += text.slice(i); break; }
    flat += text.slice(i, start) + '\u0001' + notes.length + '\u0001';
    notes.push(text.slice(start + 2, j - 1).trim());
    i = j + 1;
  }
  const out = document.createDocumentFragment();
  for (const para of flat.split(/\n+/)) {
    if (!para.trim() || /^[\s*]+$/.test(para)) continue;
    const p = el('p');
    for (const part of para.split(/(\u0001\d+\u0001|﴿[^﴾\u0001]*﴾)/)) {
      if (!part) continue;
      const m = part.match(/^\u0001(\d+)\u0001$/);
      if (m) {
        const n = +m[1], b = el('button', 'fn', n + 1), note = el('span', 'note', notes[n]);
        note.hidden = true; b.setAttribute('aria-label', 'Note ' + (n + 1)); b.setAttribute('aria-expanded', 'false');
        b.onclick = () => { note.hidden = !note.hidden; b.setAttribute('aria-expanded', !note.hidden); };
        p.append(b, note);
      } else if (part[0] === '﴿') p.append(el('span', 'q', part));
      else p.append(part);
    }
    out.append(p);
  }
  host.replaceChildren(out);
}
/** The reader has just chosen this tafsir: a long one, not yet on the device, needs a connection. */
export async function tellOnline(id) {
  if (isOnline(id) && !await isKept(id, core.tf.find(x => x.id === id).starts) && prefs.tf === id) toast(t('tfOnline'), 5000);
}
// a long tafsir, read from the web: may be kept whole on the device
async function paintKeep({ id, starts }) {
  const b = $('tfKeep');
  if (b.dataset.busy === id) return;
  b.hidden = true;
  if (!isOnline(id) || await isKept(id, starts) || prefs.tf !== id || b.dataset.busy) return;
  b.hidden = b.disabled = false; b.textContent = t('tfKeep')(megabytes(id));
  const keep = async () => {
    b.disabled = true; b.dataset.busy = id; b.textContent = `${t('tjKeeping')} 0 %`;
    try { await keepWhole(id, starts, x => { b.textContent = `${t('tjKeeping')} ${Math.floor(x * 100)} %`; }); b.textContent = t('tfKept'); }
    catch (e) { console.warn(e); b.textContent = t('tjKeepFail'); b.disabled = false; }
    delete b.dataset.busy;
    if (prefs.tf !== id) paintKeep(core.tf.find(x => x.id === prefs.tf));
  };
  b.onclick = keep;
  // the rest of the tafsir comes by itself while the reader is on this verse; on mobile data, only if asked
  const net = navigator.connection;
  if (net?.type !== 'cellular' && !net?.saveData) keep();
}
export async function openTafsir(s, a) {
  selected = { s, a };
  const mine = ++tfToken;
  $('tafsir').hidden = false;
  paintSelection();
  const info = core.tf.find(t => t.id === prefs.tf);
  $('tfTitle').textContent = t('listenNowVerse')(surahName(s), a);
  $('tfSel').value = info.id;
  $('tfAbout').textContent = `${info.ar} · ${info.by}. ${info.desc}`;
  paintKeep(info);
  $('tfBody').replaceChildren(el('p', '', t('statusLoading')));
  $('tfBody').dir = 'ltr'; $('tfRange').hidden = true; $('tfVerse').replaceChildren();
  $('tfScroll').scrollTop = 0;
  $('tfPrev').disabled = s === 1 && a === 1;
  $('tfNext').disabled = s === 114 && a === surah(114)[3];
  try {
    const p = core.vp[s - 1][a - 1];
    const isAr = document.documentElement.lang === 'ar';
    const trInfo = core.tr.find(t => t.id === prefs.tr);
    const [d, tr, trNotes] = await Promise.all([
      getPage(p),
      isAr ? null : getTr(),
      !isAr && trInfo.notes ? getTrNotes(trInfo.id) : null,
    ]);
    if (mine !== tfToken) return;
    const v = pageVerses(d).find(x => x.s === s && x.a === a);
    $('tfVerse').replaceChildren(...(isAr ? [arabicBlock(v, p)] : [arabicBlock(v, p), translation(tr[verseIndex(s, a)], trInfo, trNotes?.[v.k] || null)]));
    const { hit, before } = await getTafsir(info.id, s, a);
    if (mine !== tfToken) return;
    const range = $('tfRange');
    $('tfBody').lang = info.lang; $('tfBody').dir = info.lang === 'ar' ? 'rtl' : 'ltr';
    if (hit) {
      if (hit[2] > hit[1]) { range.hidden = false; range.textContent = t('versesRange')(hit[1], hit[2]); }
      richText($('tfBody'), hit[3]);
    } else {
      $('tfBody').dir = document.documentElement.dir;
      const p1 = el('p', '', t('pathNoEntry')(a));
      $('tfBody').replaceChildren(p1);
      if (before) { const b = el('button', '', t('verseSingle')(before[1])); b.onclick = () => go(s, before[1]); $('tfBody').append(b); }
    }
  } catch (e) {
    console.error(e);
    if (mine === tfToken) { $('tfBody').dir = document.documentElement.dir; fail($('tfBody'), () => openTafsir(s, a), isOnline(info.id) ? t('tfOffline') : undefined); }
  }
}
export function closeTafsir() { tfToken++; $('tafsir').hidden = true; selected = null; paintSelection(); }
export async function go(s, a) { // move to a verse, turning the page when needed
  const p = core.vp[s - 1][a - 1];
  const open = !$('tafsir').hidden;
  selected = { s, a };
  if (p !== page) await show(p); else paintSelection();
  if (open) openTafsir(s, a);
  stage.querySelector(`.card[data-v="${s}:${a}"]`)?.scrollIntoView({ block: 'center' });
}
export function stepVerse(dir) {
  if (!selected) return;
  let { s, a } = selected;
  a += dir;
  if (a < 1) { if (s === 1) return; s--; a = surah(s)[3]; }
  else if (a > surah(s)[3]) { if (s === 114) return; s++; a = 1; }
  go(s, a);
}
