import { core, getPh, getTr, getTrNotes, pageVerses, surah, verseIndex } from '../data.js';
import { t } from '../i18n.js';
import { el, icon } from '../dom.js';
import { paintPlaying } from '../listen/screen.js';
import { paintBookmarks } from './leaf.js';
import { token } from './pages.js';
import { paintSelection } from './tafsir.js';
import { prefs } from '../state.js';
import { LEGEND, keepAll, keptPages, tajweedFont } from './tajweed.js';
import { RTL, arabicBlock, cards, sname } from '../ui/elements.js';

export function tajweedLegend() {
  const box = el('div', 'tj-legend'), row = el('div', 'tj-chips'), info = el('p', 'tj-info');
  info.hidden = true;
  info.setAttribute('role', 'status');
  for (const [cls, name, text] of LEGEND) {
    const b = el('button', 'tj-chip'); b.type = 'button';
    b.setAttribute('aria-expanded', 'false');
    b.append(el('i', 'tj-dot tj-' + cls), t(name));
    b.onclick = () => {
      const open = b.getAttribute('aria-expanded') !== 'true';
      row.querySelectorAll('button').forEach(x => x.setAttribute('aria-expanded', String(open && x === b)));
      info.textContent = open ? t(text) : ''; info.hidden = !open;
    };
    row.append(b);
  }
  const keep = el('button', 'tj-keep', t('tjKeep')); keep.type = 'button'; keep.hidden = true;
  keptPages().then(n => { keep.hidden = n >= 604; });
  keep.onclick = async () => {
    keep.disabled = true;
    try { await keepAll((n, all) => { keep.textContent = `${t('tjKeeping')} ${n} / ${all}`; }); keep.textContent = t('tjKept'); }
    catch (e) { console.warn(e); keep.textContent = t('tjKeepFail'); keep.disabled = false; }
  };
  box.append(row, info, keep);
  box.onclick = e => e.stopPropagation(); // a tap here does not hide the menus
  return box;
}

/* ---------- study column ---------- */
export async function drawCards(d, mine) {
  const isAr = document.documentElement.lang === 'ar';
  const showPh = !isAr && prefs.showPh;
  const showTr = !isAr && prefs.showTr;
  if (!showPh && !showTr) { cards.replaceChildren(); return; }
  const info = core.tr.find(x => x.id === prefs.tr);
  const [tr, trNotes, ph, tj] = await Promise.all([
    showTr ? getTr() : null,
    showTr && info.notes ? getTrNotes(info.id) : null,
    showPh ? getPh() : null,
    prefs.showTajweed ? tajweedFont(d.n) : false,
  ]);
  if (mine !== token) return;
  const out = document.createDocumentFragment();
  if (tj) out.append(tajweedLegend());
  for (const v of pageVerses(d)) {
    if (v.a === 1) {
      const c = el('div', 'chapter');
      c.append(sname(v.s), el('small', '', `${surah(v.s)[1]} — ${surah(v.s)[2]} · ${surah(v.s)[3]} · ${surah(v.s)[4] ? t('meccan') : t('medinan')}`));
      if (v.s !== 1 && v.s !== 9) { const b = basmalaFor(d, v.s); if (b) c.append(el('span', 'bsm', b)); }
      out.append(c);
    }
    const card = el('article', 'card'); card.dataset.v = v.k;
    // beside the verse: its number, which opens the tafsir, and the recitation from there
    const side = el('div', 'card-side'), num = el('button', 'vnum'), listen = el('button', 'vplay'), body = el('div', 'card-body');
    num.type = listen.type = 'button';
    num.append(icon('verse'), el('span', '', v.a)); num.dataset.tafsir = v.k;
    num.setAttribute('aria-label', `${t('tafsir')} ${v.k}`);
    listen.append(icon('headphones')); listen.dataset.listen = v.k;
    listen.setAttribute('aria-label', `${t('listen')} ${v.k}`);
    side.append(num, listen);
    const i = verseIndex(v.s, v.a);
    body.append(arabicBlock(v, d.n, { tj }));
    if (showPh) { const p = el('p', 'ph', ph[i]); p.lang = 'ar-Latn'; body.append(p); }
    if (showTr) body.append(translation(tr[i], info, trNotes?.[v.k] || null));
    card.append(side, body);
    out.append(card);
  }
  cards.replaceChildren(out);
  paintSelection();
  paintPlaying();
  paintBookmarks();
}
function basmalaFor(d, s) {
  for (let i = 0; i < d.l.length; i++) if (d.l[i][0] === 'h' && d.l[i][1] === s && d.l[i + 1] && d.l[i + 1][0] === 'b') return d.l[i + 1][1];
  return d.l.find(l => l[0] === 'b')?.[1];
}
export function translation(text, info, notes = null) {
  const p = el('p', 'tr'); p.lang = info.lang; p.dir = RTL.has(info.lang) ? 'rtl' : 'ltr';
  if (!notes) { p.textContent = text; return p; }
  for (const part of text.split(/(\[\d+\])/)) {
    const m = part.match(/^\[(\d+)\]$/);
    if (m && notes[m[1]]) {
      const n = m[1], b = el('button', 'fn', n), note = el('span', 'note', notes[n]);
      b.type = 'button'; note.hidden = true;
      b.setAttribute('aria-label', 'Note ' + n); b.setAttribute('aria-expanded', 'false');
      b.onclick = e => { e.stopPropagation(); note.hidden = !note.hidden; b.setAttribute('aria-expanded', !note.hidden); };
      p.append(b, note);
    } else if (part) p.append(part);
  }
  return p;
}
