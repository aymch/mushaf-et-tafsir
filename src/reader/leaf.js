import { core, juzOf, surah, wordCut } from '../data.js';
import { hizbInfo } from '../hizb.js';
import { t } from '../i18n.js';
import { el } from '../dom.js';
import { paintPlaying } from '../listen/screen.js';
import { paintMask, practice } from '../memo/practice.js';
import { paintSelection } from './tafsir.js';
import { prefs } from '../state.js';
import { tajweedLegend, tajweedWord, tajweedWords } from './study.js';
import { glyph, leafWrap, sname, stage } from '../ui/elements.js';

/* ---------- mushaf leaf ---------- */
export let current = null;
export function paintBookmarks() {
  const set = new Set(Array.isArray(prefs.verseMarks) ? prefs.verseMarks : []);
  document.querySelectorAll('main .bmk').forEach(n => n.classList.remove('bmk'));
  for (const k of set) document.querySelectorAll(`main [data-v="${k}"]`).forEach(n => n.classList.add('bmk'));
}

// tj: tajweed data, to draw the same words in a script whose letters can be coloured
export function drawLeaf(d, tj = null) {
  const coloured = tj && tajweedWords(d, tj), seen = new Map();
  const leaf = el('div', 'leaf'), head = el('div', 'leaf-head'), box = el('div', 'lines');
  const [s, a] = core.first[d.n - 1];
  const hz = hizbInfo(s, a);
  const qSym = ['', '¼ ', '½ ', '¾ '][hz.quarter];
  head.append(el('span', '', `${s}. ${surah(s)[1]}`), el('span', '', `${t('juzWord')} ${juzOf(s, a)} · ${qSym}${t('hizbWord')} ${hz.hizb}`));
  for (const line of d.l) {
    const row = el('div', 'ln');
    if (line[0] === 'h') { row.classList.add('title'); row.append(sname(line[1])); }
    else if (line[0] === 'b') { row.classList.add('mid'); row.append(el('span', 'bsm', line[1])); }
    else line[1].forEach(([ws, wa, g, t]) => {
      // keep the verse-number ornament apart from the word, so it stays visible when words are masked
      const w = glyph('', ws + ':' + wa); w.style.fontFamily = 'qpc' + d.n;
      const cut = wordCut(g, t), k = ws + ':' + wa, i = seen.get(k) || 0;
      seen.set(k, i + 1);
      if (cut) {
        const word = coloured?.get(k)?.[i];
        w.append(...(word ? tajweedWord(word, tj.rules, g.slice(0, cut), t) : [el('span', 'wd', g.slice(0, cut))]));
        w.dataset.ar = String(t || '').replace(/[٠-٩\s]+/g, '');
      }
      if (cut < g.length) w.append(el('span', 'mk', g.slice(cut)));
      row.append(w);
    });
    box.append(row);
  }
  leaf.append(head, box, el('div', 'leaf-foot', d.n));
  leafWrap.replaceChildren(...(tj ? [tajweedLegend()] : []), leaf);
  current = d;
  inks = tj ? inkWidths(box) : null;
  fit();
  paintSelection();
  paintMask();
  paintPlaying();
  paintBookmarks();
}

// width of each line of coloured words for a font size of 1 px, with the smallest space between words
let inks = null;
const GAP = .16;
function inkWidths(box) {
  box.style.fontSize = '100px';
  const out = [...box.children].map(row => {
    const words = row.querySelectorAll('.g');
    return words.length ? [...words].reduce((n, w) => n + w.getBoundingClientRect().width / 100, 0) + GAP * (words.length - 1) : 0;
  });
  return out;
}

const ctx = document.createElement('canvas').getContext('2d');
export function fit() {
  const view = practice ? 'page' : (prefs.showPh || prefs.showTr ? 'split' : 'page');
  if (!current) return;
  const box = leafWrap.querySelector('.lines');
  if (!box) return;
  const narrow = matchMedia('(max-width:899px)').matches;
  ctx.font = `100px qpc${current.n}`;
  const widths = inks ? inks.map(w => w * 100) : current.l.map(l => l[0] === 't' ? ctx.measureText(l[1].map(w => w[2]).join('')).width : 0);
  // coloured lines are uneven: the longest ones are drawn a little smaller, so that they do not shrink the whole page
  const widest = Math.max(...widths) * (inks ? .9 : 1);
  const style = getComputedStyle(stage);
  const sideRoom = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const roomW = (view === 'split' && !narrow ? (sideRoom - 20) / 2 : Math.min(sideRoom, 820)) - 32;
  const roomH = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - 98 - (leafWrap.querySelector('.tj-legend')?.offsetHeight || 0);
  const opening = current.n <= 2; // the two framed opening pages have 8 centred lines
  let size = (roomW / widest) * 100 * (opening ? .8 : .985);
  // on phones the page uses the full width and scrolls; on larger screens it fits the height
  if (!narrow) size = Math.min(size, roomH / (15 * 1.72));
  const zoom = Math.max(0.75, Math.min(1.75, (prefs.arSize || 30) / 30));
  size = Math.max(size * zoom, inks ? 10 : 12);
  const width = opening ? Math.min(roomW * zoom, size * 15.5) : Math.min(roomW * zoom, widest * size / 100 * 1.012);
  box.style.width = width + 'px';
  box.style.fontSize = size + 'px';
  [...box.children].forEach((row, i) => {
    const l = current.l[i];
    row.style.height = size * 1.72 + 'px';
    row.style.lineHeight = size * 1.72 + 'px';
    if (inks && l[0] === 't') row.style.fontSize = Math.min(1, widest / widths[i]) + 'em';
    if (l[0] === 't') row.classList.toggle('mid', opening || widths[i] < widest * .82);
    if (l[0] === 'h') row.firstChild.style.fontSize = size * 2 + 'px';
  });
}
