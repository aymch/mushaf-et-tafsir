import { core, getPh, getTajweed, getTr, getTrNotes, pageVerses, surah, verseIndex, wordCut } from '../data.js';
import { t } from '../i18n.js';
import { el } from '../dom.js';
import { paintPlaying } from '../listen/screen.js';
import { paintBookmarks } from './leaf.js';
import { token } from './pages.js';
import { paintSelection } from './tafsir.js';
import { prefs } from '../state.js';
import { LEGEND, signs, verseWords } from './tajweed.js';
import { RTL, arabicBlock, cards, sname } from '../ui/elements.js';

// the coloured words of a page, by verse; a verse whose two texts differ is left out and keeps its usual letters
export function tajweedWords(d, tj) {
  const out = new Map();
  for (const v of pageVerses(d)) {
    const words = verseWords(tj.v[verseIndex(v.s, v.a)], v.t, v.a === 1 && v.s !== 1 && v.s !== 9);
    if (words) out.set(v.k, words);
  }
  return out;
}
// one word: coloured letters, with the signs around it (pause marks, ۞, ۩) drawn as on the page
export function tajweedWord(word, rules, glyphs, raw) {
  const n = el('span', 'wd tj'), [before, after] = signs(raw); n.lang = 'ar';
  for (const [text, r] of word) n.append(r < 0 ? text : el('span', 'tj-' + rules[r], text));
  const out = [n];
  if (before) out.unshift(el('span', 'sg', glyphs.slice(0, before)));
  if (after) out.push(el('span', raw.includes('۩') ? 'sg' : 'sg pause', glyphs.slice(-after)));
  return out;
}
function tajweedBlock(v, words, rules, p) {
  const n = el('p', 'ar tj-ar'); n.dir = 'rtl'; n.lang = 'ar';
  n.style.fontFamily = 'qpc' + p;
  v.g.forEach((g, i) => {
    const cut = wordCut(g, v.t[i]), w = el('span', 'g'), own = g.slice(0, cut);
    if (cut) w.append(...(words[i] ? tajweedWord(words[i], rules, own, v.t[i]) : [own]));
    if (cut < g.length) w.append(g.slice(cut));
    n.append(w, ' ');
  });
  return n;
}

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
  box.append(row, info);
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
    prefs.showTajweed ? getTajweed() : null,
  ]);
  if (mine !== token) return;
  const out = document.createDocumentFragment();
  const coloured = tj && tajweedWords(d, tj);
  if (tj) out.append(tajweedLegend());
  for (const v of pageVerses(d)) {
    if (v.a === 1) {
      const c = el('div', 'chapter');
      c.append(sname(v.s), el('small', '', `${surah(v.s)[1]} — ${surah(v.s)[2]} · ${surah(v.s)[3]} · ${surah(v.s)[4] ? t('meccan') : t('medinan')}`));
      if (v.s !== 1 && v.s !== 9) { const b = basmalaFor(d, v.s); if (b) c.append(el('span', 'bsm', b)); }
      out.append(c);
    }
    const card = el('article', 'card'); card.dataset.v = v.k;
    const head = el('div', 'card-head'), listen = el('button', '', t('listen')), btn = el('button', '', t('tafsir'));
    listen.dataset.listen = v.k;
    listen.setAttribute('aria-label', 'Écouter à partir du verset ' + v.k);
    btn.setAttribute('aria-label', 'Tafsir du verset ' + v.k);
    head.append(el('span', 'ref', `${surah(v.s)[1]} ${v.k}`), listen, btn);
    card.append(head);
    const i = verseIndex(v.s, v.a);
    card.append(coloured?.has(v.k) ? tajweedBlock(v, coloured.get(v.k), tj.rules, d.n) : arabicBlock(v, d.n));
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
