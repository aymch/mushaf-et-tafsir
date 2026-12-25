import { core, juzOf, pageFont, surah } from '../data.js';
import { hizbInfo } from '../hizb.js';
import { t } from '../i18n.js';
import { el } from '../dom.js';
import { paintPlaying } from '../listen/screen.js';
import { paintMask, practice } from '../memo/practice.js';
import { paintSelection } from './tafsir.js';
import { prefs } from '../state.js';
import { tajweedLegend } from './study.js';
import { glyph, leafWrap, sname, stage, wordNodes } from '../ui/elements.js';

/* ---------- mushaf leaf ---------- */
export let current = null;
export function paintBookmarks() {
  const set = new Set(Array.isArray(prefs.verseMarks) ? prefs.verseMarks : []);
  document.querySelectorAll('main .bmk').forEach(n => n.classList.remove('bmk'));
  for (const k of set) document.querySelectorAll(`main [data-v="${k}"]`).forEach(n => n.classList.add('bmk'));
}

// tj: with the letters in tajweed colours (their font must be loaded)
export function drawLeaf(d, tj = false) {
  const leaf = el('div', 'leaf'), head = el('div', 'leaf-head'), box = el('div', 'lines');
  const [s, a] = core.first[d.n - 1];
  const hz = hizbInfo(s, a);
  const qSym = ['', '¼ ', '½ ', '¾ '][hz.quarter];
  head.append(el('span', '', `${s}. ${surah(s)[1]}`), el('span', '', `${t('juzWord')} ${juzOf(s, a)} · ${qSym}${t('hizbWord')} ${hz.hizb}`));
  for (const line of d.l) {
    const row = el('div', 'ln');
    if (line[0] === 'h') { row.classList.add('title'); row.append(sname(line[1])); }
    else if (line[0] === 'b') { row.classList.add('mid'); row.append(el('span', 'bsm', line[1])); }
    else line[1].forEach(([ws, wa, g, t, coloured]) => {
      const w = glyph('', ws + ':' + wa); w.style.fontFamily = pageFont(d.n);
      w.append(...wordNodes(g, t, d.n, tj && coloured));
      w.dataset.ar = String(t || '').replace(/[٠-٩\s]+/g, '');
      row.append(w);
    });
    box.append(row);
  }
  leaf.append(head, box, el('div', 'leaf-foot', d.n));
  leafWrap.replaceChildren(...(tj ? [tajweedLegend()] : []), leaf);
  current = d;
  fit();
  paintSelection();
  paintMask();
  paintPlaying();
  paintBookmarks();
}

const SPACE = .1;
const ctx = document.createElement('canvas').getContext('2d');
export function fit() {
  const view = practice ? 'page' : (prefs.showPh || prefs.showTr ? 'split' : 'page');
  if (!current) return;
  const box = leafWrap.querySelector('.lines');
  if (!box) return;
  const narrow = matchMedia('(max-width:899px)').matches;
  const opening = current.n <= 2; // the two framed opening pages have 8 centred lines
  // The letters have the same width with and without colours. SPACE: the least room between two words, for a letter size of 1.
  ctx.font = `100px ${pageFont(current.n)}`;
  const space = ctx.measureText(' ').width + SPACE * 100, spaces = text => text.split(' ').length - 1;
  const widths = current.l.map(l => (l[0] !== 't' ? 0 : l[1].reduce((n, w) => n + ctx.measureText(w[2].replaceAll(' ', '')).width + spaces(w[2]) * space, (l[1].length - 1) * SPACE * 100)));
  // the lines of a page have nearly the same width: the few longer ones are drawn a little smaller, not the whole page
  const full = widths.filter(Boolean).sort((a, b) => b - a), widest = opening ? full[0] : Math.min(full[0], full[full.length >> 1] * 1.03);
  const style = getComputedStyle(stage);
  const sideRoom = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const roomW = (view === 'split' && !narrow ? (sideRoom - 20) / 2 : Math.min(sideRoom, 820)) - 32;
  const roomH = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - 98 - (leafWrap.querySelector('.tj-legend')?.offsetHeight || 0);
  let size = (roomW / widest) * 100 * (opening ? .8 : .985);
  // on phones the page uses the full width and scrolls; on larger screens it fits the height
  if (!narrow) size = Math.min(size, roomH / (15 * 1.72));
  const zoom = Math.max(0.75, Math.min(1.75, (prefs.arSize || 30) / 30));
  size = Math.max(size * zoom, 12);
  const width = opening ? Math.min(roomW * zoom, size * 15.5) : Math.min(roomW * zoom, widest * size / 100 * 1.012);
  box.style.width = width + 'px';
  box.style.fontSize = size + 'px';
  [...box.children].forEach((row, i) => {
    const l = current.l[i];
    row.style.height = size * 1.72 + 'px';
    row.style.lineHeight = size * 1.72 + 'px';
    if (l[0] === 't') row.style.fontSize = Math.min(1, widest / widths[i]) + 'em';
    if (l[0] === 't') row.classList.toggle('mid', opening || widths[i] < widest * .82);
    if (l[0] === 'h') row.firstChild.style.fontSize = size * 2 + 'px';
  });
}
