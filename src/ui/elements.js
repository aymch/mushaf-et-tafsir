import { pageFont, surah, wordCut } from '../data.js';
import { $, el, icon } from '../dom.js';
import { t } from '../i18n.js';
import { colouredLetters } from '../reader/tajweed.js';

export const stage = $('stage'), leafWrap = $('leafWrap'), cards = $('cards');
export const RTL = new Set(['ur', 'fa', 'ar']);
export const glyph = (g, k) => { const n = el('span', 'g', g); n.dataset.v = k; return n; };
/** One word of page p: its letters (tj: the same in the coloured font), then the verse number if it follows. */
export function wordNodes(g, text, p, tj) {
  const cut = wordCut(g, text), out = [];
  if (cut) {
    const w = el('span', 'wd', tj ? '' : g.slice(0, cut));
    if (tj) { w.classList.add('tj'); w.style.fontFamily = 'qtj' + p; w.append(...colouredLetters(tj, p)); }
    out.push(w);
  }
  if (cut < g.length) out.push(el('span', 'mk', g.slice(cut)));
  return out;
}
export function arabicBlock(v, p, { numbered = true, tj = false } = {}) {
  const n = el('div', 'ar');
  n.style.fontFamily = pageFont(p);
  n.lang = 'ar';
  n.setAttribute('aria-label', `Texte arabe du verset ${v.k}`);
  if (!numbered) v.words.forEach(g => n.append(el('span', 'g', g)));
  else v.g.forEach((g, i) => { const w = el('span', 'g'); w.append(...wordNodes(g, v.t[i], p, tj && v.tj[i])); n.append(w); });
  return n;
}
/** Marks in a text already drawn what is between { } in `piece`, a few words of it copied as they are. */
export function highlight(box, piece) {
  const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), plain = piece.replace(/[{}]/g, '');
  while (texts.nextNode()) {
    let node = texts.currentNode, at = node.data.indexOf(plain);
    if (at < 0) continue;
    piece.split(/[{}]/).forEach((part, i) => {
      if (i % 2) { const from = node.splitText(at), mark = el('mark', '', part); node = from.splitText(part.length); from.replaceWith(mark); at = 0; } else at += part.length;
    });
    return;
  }
}
export const sname = s => { const n = el('span', 'sname', String(s).padStart(3, '0')); n.setAttribute('aria-label', 'Sourate ' + surah(s)[1]); return n; };
export function fail(host, retry, text = t('loadFailed')) {
  const box = el('div', 'msg', `${text} `);
  const b = el('button', '', t('retry')); b.onclick = retry; box.append(b);
  host.replaceChildren(box);
}
/** In front of something to do today (today/tasks.js): a circle that fills up, a tick once it is done, a + where nothing is chosen yet. */
export function tick({ done, add, part = 0 }) {
  const n = el('span', `tick${done ? ' ok' : add ? ' add' : ''}`);
  if (done) { n.setAttribute('role', 'img'); n.setAttribute('aria-label', t('taskDone')); n.append(icon('check')); }
  else { n.setAttribute('aria-hidden', 'true'); if (add) n.append(icon('plus')); else n.style.setProperty('--part', `${Math.round(part * 100)}%`); }
  return n;
}
let toastTimer = 0;
export function toast(msg, ms = 2200) {
  const n = $('toast');
  n.textContent = msg; n.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { n.hidden = true; }, ms);
}
