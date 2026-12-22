import { core, getPh, getTajweed, getTr, getTrNotes, pageVerses, surah, verseIndex } from '../data.js';
import { t } from '../i18n.js';
import { el } from '../dom.js';
import { paintPlaying } from '../listen/screen.js';
import { paintBookmarks } from './leaf.js';
import { token } from './pages.js';
import { paintSelection } from './tafsir.js';
import { prefs } from '../state.js';
import { RTL, arabicBlock, cards, sname } from '../ui/elements.js';

function tajweedBlock(entry, rules) {
  const [text, spans] = entry;
  const p = el('p', 'ar tj-ar'); p.dir = 'rtl'; p.lang = 'ar';
  const chars = Array.from(text);
  const sorted = [...spans].sort((x, y) => x[0] - y[0] || y[1] - x[1]);
  let pos = 0;
  for (const [st, en, ri] of sorted) {
    if (st < pos || en > chars.length) continue;
    if (st > pos) p.append(chars.slice(pos, st).join(''));
    const sp = el('span', 'tj-' + rules[ri], chars.slice(st, en).join(''));
    p.append(sp);
    pos = en;
  }
  if (pos < chars.length) p.append(chars.slice(pos).join(''));
  return p;
}

function tajweedLegend() {
  const box = el('div', 'tj-legend');
  const items = [
    ['ghunnah', 'tjGhunnah'],
    ['ikhfa', 'tjIkhfa'],
    ['qalqalah', 'tjQalqalah'],
    ['madd_2', 'tjMadd'],
    ['madd_muttasil', 'tjMaddLong'],
    ['hamzat_wasl', 'tjSilent'],
  ];
  items.forEach(([cls, key]) => {
    const s = el('span', 'tj-chip');
    s.append(el('i', 'tj-dot tj-' + cls), t(key));
    box.append(s);
  });
  return box;
}

/* ---------- study column ---------- */
export async function drawCards(d, mine) {
  const isAr = document.documentElement.lang === 'ar';
  const showPh = !isAr && prefs.showPh;
  const showTr = !isAr && prefs.showTr;
  if (!showPh && !showTr && !prefs.showTajweed) { cards.replaceChildren(); return; }
  const info = core.tr.find(x => x.id === prefs.tr);
  const [tr, trNotes, ph, tj] = await Promise.all([
    showTr ? getTr() : null,
    showTr && info.notes ? getTrNotes(info.id) : null,
    showPh ? getPh() : null,
    prefs.showTajweed ? getTajweed() : null,
  ]);
  if (mine !== token) return;
  const out = document.createDocumentFragment();
  if (prefs.showTajweed) out.append(tajweedLegend());
  for (const v of pageVerses(d)) {
    if (v.a === 1) {
      const c = el('div', 'chapter');
      c.append(sname(v.s), el('small', '', `${surah(v.s)[1]} — ${surah(v.s)[2]} · ${surah(v.s)[3]} versets · ${surah(v.s)[4] ? 'mecquoise' : 'médinoise'}`));
      if (!prefs.showTajweed && v.s !== 1 && v.s !== 9) { const b = basmalaFor(d, v.s); if (b) c.append(el('span', 'bsm', b)); }
      out.append(c);
    }
    const card = el('article', 'card'); card.dataset.v = v.k;
    const head = el('div', 'card-head'), listen = el('button', '', 'Écouter'), btn = el('button', '', 'Tafsir');
    listen.dataset.listen = v.k;
    listen.setAttribute('aria-label', 'Écouter à partir du verset ' + v.k);
    btn.setAttribute('aria-label', 'Tafsir du verset ' + v.k);
    head.append(el('span', 'ref', `${surah(v.s)[1]} ${v.k}`), listen, btn);
    card.append(head);
    const i = verseIndex(v.s, v.a);
    card.append(prefs.showTajweed && tj ? tajweedBlock(tj.v[i], tj.rules) : arabicBlock(v, d.n));
    if (showPh) { const p = el('p', 'ph', ph[i]); p.lang = 'ar-Latn'; card.append(p); }
    if (showTr) card.append(translation(tr[i], info, trNotes?.[v.k] || null));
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
