// Which page is shown, in which layout.
import { core, getPage, juzOf, surahName } from '../data.js';
import { hizbInfo } from '../hizb.js';
import { t } from '../i18n.js';
import { $ } from '../dom.js';
import { practice } from '../memo/practice.js';
import { drawLeaf, paintBookmarks } from './leaf.js';
import { drawCards } from './study.js';
import { tajweedFont } from './tajweed.js';
import { prefs, save } from '../state.js';
import { syncFullscreen } from '../native.js';
import { fail, leafWrap, stage } from '../ui/elements.js';

export let page = 1, token = 0;
export let drawn = 0; // the page on the screen of the reader, or on its way there
export const setPage = p => { page = Math.min(604, Math.max(1, Math.round(p) || 1)); };
/* ---------- page change ---------- */
// The next page comes from the left, as in an Arabic book.
function slide(node, way) {
  if (!way || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  node.animate([{ opacity: 0.15, transform: `translateX(${-48 * way}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.7,.2,1)' });
}
/** Under the slider: where it leads. */
export function slideTo() {
  const p = +$('slider').value;
  $('slideTo').textContent = `${t('pageWord')} ${p} · ${surahName(core.first[p - 1][0])}`;
}
/** The surahs of a page. */
export const surahsOn = n => core.surahs.map((_, i) => i + 1).filter(s => core.vp[s - 1].includes(n)).map(s => surahName(s)).join(' · ');
export function chrome() {
  const [s, a] = core.first[page - 1];
  const hz = hizbInfo(s, a);
  const qSym = ['', '¼ ', '½ ', '¾ '][hz.quarter];
  $('navTitle').textContent = surahsOn(page);
  $('navSub').textContent = `${t('pageWord')} ${page} · ${t('juzWord')} ${juzOf(s, a)} · ${qSym}${t('hizbWord')} ${hz.hizb} ▾`;
  $('slider').value = page; slideTo();
  $('next').disabled = page >= 604; $('prev').disabled = page <= 1;
  paintBookmarks();
}
// a session: down to the first word of the passage, unless all of it is in sight from the top (the name of its surah was cut for nothing)
function toPassage() {
  const words = leafWrap.querySelectorAll('.ln .g:not(.dim)'), bottom = n => n.getBoundingClientRect().bottom;
  if (!words.length) return;
  leafWrap.scrollTop = 0;
  if (bottom(words[words.length - 1]) > Math.min(bottom(leafWrap), bottom(stage))) words[0].scrollIntoView({ block: 'start' });
}
export async function show(p, { top = true } = {}) {
  const was = drawn;
  page = Math.min(604, Math.max(1, Math.round(p) || 1));
  drawn = page;
  // the daily reading keeps its own place (track.js): the page saved is the one read freely
  const free = document.dispatchEvent(new Event('page', { cancelable: true }));
  if (practice?.free) { prefs.revise = page; save(); } else if (free && !practice) { prefs.page = page; save(); }
  try { history.replaceState(null, '', '#page-' + page); } catch {}
  chrome();
  const mine = ++token, way = top && !practice && Math.abs(page - was) === 1 ? page - was : 0;
  try {
    const d = await getPage(page);
    if (mine !== token) return;
    const tj = !practice && prefs.showTajweed && stage.dataset.mode === 'page' && await tajweedFont(page);
    if (mine !== token) return;
    drawLeaf(d, tj); slide(leafWrap.querySelector('.leaf'), way);
    if (!practice) await drawCards(d, mine);
    if (mine !== token) return;
    slide($('cards'), way);
    if (top) [stage, leafWrap, $('study')].forEach(n => n.scrollTop = 0);
    if (practice) toPassage();
    for (const q of [page + 1, page - 1]) if (q >= 1 && q <= 604) { getPage(q).catch(() => {}); if (tj) tajweedFont(q, true); }
  } catch (e) {
    console.error(e);
    if (mine === token) fail(leafWrap, () => show(page));
  }
}
export const redraw = () => show(page, { top: false });

export function syncStudyMode() {
  const isAr = document.documentElement.lang === 'ar';
  if (isAr) {
    prefs.showPh = false;
    prefs.showTr = false;
  }
  const hasStudy = !practice && (prefs.showPh || prefs.showTr);
  const mode = hasStudy ? 'verses' : 'page';
  prefs.mode = mode; save();
  stage.dataset.mode = mode;
  stage.dataset.ctx = prefs.readCtx || 'tafsir';
  $('showTafsir').checked = prefs.readCtx !== 'read';
  stage.dataset.hasStudy = hasStudy ? 'true' : 'false';
  syncFullscreen();
  requestAnimationFrame(() => dispatchEvent(new Event('resize')));
}

export function setMode(mode) {
  if (mode === 'page') {
    prefs.showPh = false;
    prefs.showTr = false;
    if ($('showPh')) $('showPh').checked = false;
    if ($('showTr')) $('showTr').checked = false;
  }
  syncStudyMode();
  redraw();
}
