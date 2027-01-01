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
    if (line[0] !== 't') { row.classList.add('alone'); box.lastChild?.classList.add('last'); } // the name of a surah, the basmala
    box.append(row);
  }
  box.lastChild.classList.add('last');
  leaf.append(head, box, el('div', 'leaf-foot', d.n));
  leafWrap.replaceChildren(...(tj ? [tajweedLegend()] : []), leaf);
  current = d;
  fit();
  paintSelection();
  paintMask();
  paintPlaying();
  paintBookmarks();
}

const SPACE = .06; // as in app.css: .ln and .wd
export const NORMAL = 30; // the size of the Arabic in the settings; larger, the page grows as much
const ctx = document.createElement('canvas').getContext('2d');
// Android enlarges or shrinks the text of the app with the text size of the phone, but not what the canvas measures:
// how much a letter really grows on the page. The page has its own size, fitted to the screen.
function textZoom(box) {
  const probe = el('span', 'probe', 'mushaf'); probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:100px sans-serif';
  box.append(probe);
  const w = probe.getBoundingClientRect().width; probe.remove();
  ctx.font = '100px sans-serif';
  return w / ctx.measureText('mushaf').width || 1;
}
// The name of the surah in the middle of its frame, whatever the empty room its font leaves around the letters:
// they are drawn once, and the ink looked for. For a size of 1: height, distance from the middle of the ink to the baseline.
const inks = new Map();
function ink(text) {
  if (inks.has(text)) return inks.get(text);
  const c = document.createElement('canvas'), W = c.width = 600, H = c.height = 400, x = c.getContext('2d', { willReadFrequently: true });
  x.font = '100px surahnames'; x.textAlign = 'center'; x.fillText(text, W / 2, H / 2);
  const m = x.measureText(text), px = x.getImageData(0, 0, W, H).data;
  let top = H, bottom = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 60) { const y = (i >> 2) / W | 0; if (y < top) top = y; bottom = y; }
  const found = bottom > top ? { tall: (bottom - top) / 100, middle: (H - top - bottom) / 200, base: (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 200 } : null;
  if (found) inks.set(text, found);
  return found;
}
function fitTitle(name, height, zoom) {
  const k = ink(name.textContent);
  if (!k) return;
  const size = height * .62 / k.tall;
  name.style.fontSize = size / zoom + 'px';
  name.style.transform = `translateY(${(k.middle - k.base) * size}px)`;
}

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
  const leaf = box.parentElement, edge = getComputedStyle(leaf), sides = parseFloat(edge.paddingLeft) + parseFloat(edge.paddingRight) + 4;
  const roomW = (view === 'split' && !narrow ? (sideRoom - 20) / 2 : Math.min(sideRoom, 820)) - sides;
  const around = leaf.offsetHeight - box.offsetHeight + 4; // head, foot and frame
  const legend = leafWrap.querySelector('.tj-legend')?.offsetHeight || 0; // 0 in full screen, where it is hidden
  const roomH = leafWrap.clientHeight - around - (legend && legend + 6);
  let size = (roomW / widest) * 100 * (opening ? .92 : .985);
  // on phones the page uses the full width, and its lines spread over the height; on larger screens it fits the height
  if (!narrow) size = Math.min(size, roomH / (15 * 1.72));
  size = Math.max(size, 12);
  // Larger letters (settings): the lines of the mushaf as long as they fit the width; then the words follow one another, and the page scrolls
  const usual = size, flow = (size *= Math.max(1, prefs.arSize / NORMAL)) > Math.max(usual, (roomW / widest) * 98.5) + .01;
  box.classList.toggle('flow', flow); box.classList.toggle('opening', opening);
  const width = flow ? roomW : opening ? Math.min(roomW, size * 17) : Math.min(roomW, widest * size / 100 * 1.012);
  // a little closer than usual when that is enough to show the whole page
  const share = narrow && view === 'page' ? Math.min(roomH / current.l.length, size * (opening ? 3.4 : 2.6)) : 0;
  const high = flow ? size * 1.9 : share >= size * 1.6 ? share : size * 1.72, zoom = textZoom(leaf);
  box.style.width = width + 'px';
  box.style.fontSize = size / zoom + 'px';
  [...box.children].forEach((row, i) => {
    const l = current.l[i], tall = flow && l[0] === 'h' ? usual * 2.3 : high;
    row.style.height = tall + 'px';
    row.style.lineHeight = tall + 'px';
    if (l[0] === 't') row.style.fontSize = flow ? '' : Math.min(1, widest / widths[i]) + 'em';
    if (l[0] === 'b') { ctx.font = '100px qpc1'; row.style.fontSize = Math.min(1, roomW * 96 / (ctx.measureText(l[1]).width * size)) + 'em'; }
    if (l[0] === 't') row.classList.toggle('mid', opening || widths[i] < widest * .82);
    if (l[0] === 'h') fitTitle(row.firstChild, Math.min(high, usual * 2.3), zoom);
  });
}
