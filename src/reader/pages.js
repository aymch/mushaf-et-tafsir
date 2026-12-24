// Which page is shown, in which layout.
import { core, getPage, getTajweed, juzOf, surahName } from '../data.js';
import { hizbInfo } from '../hizb.js';
import { t } from '../i18n.js';
import { $ } from '../dom.js';
import { practice } from '../memo/practice.js';
import { drawLeaf, paintBookmarks } from './leaf.js';
import { drawCards } from './study.js';
import { prefs, save } from '../state.js';
import { syncFullscreen } from '../native.js';
import { fail, leafWrap, stage } from '../ui/elements.js';

export let page = 1, token = 0;
export const setPage = p => { page = Math.min(604, Math.max(1, Math.round(p) || 1)); };
/* ---------- page change ---------- */
export function chrome() {
  const [s, a] = core.first[page - 1];
  const hz = hizbInfo(s, a);
  const qSym = ['', '¼ ', '½ ', '¾ '][hz.quarter];
  const here = core.surahs.map((_, i) => i + 1).filter(n => core.vp[n - 1].includes(page));
  $('navTitle').textContent = here.map(n => surahName(n)).join(' · ');
  $('navSub').textContent = `${t('pageWord')} ${page} · ${t('juzWord')} ${juzOf(s, a)} · ${qSym}${t('hizbWord')} ${hz.hizb} ▾`;
  $('slider').value = page; $('pageNum').value = page;
  $('next').disabled = page >= 604; $('prev').disabled = page <= 1;
  paintBookmarks();
}
async function tajweed() {
  try {
    const [tj] = await Promise.all([getTajweed(), document.fonts.load('30px "Amiri Quran"', 'بسم')]);
    return tj;
  } catch (e) { console.error(e); return null; } // the page is then shown without colours
}
export async function show(p, { top = true } = {}) {
  page = Math.min(604, Math.max(1, Math.round(p) || 1));
  prefs.page = page; save();
  document.dispatchEvent(new Event('page'));
  try { history.replaceState(null, '', '#page-' + page); } catch {}
  chrome();
  const mine = ++token;
  try {
    const d = await getPage(page);
    if (mine !== token) return;
    // coloured letters need another script than the page's own, which has one glyph per word
    const tj = !practice && prefs.showTajweed && stage.dataset.mode === 'page' ? await tajweed() : null;
    if (mine !== token) return;
    drawLeaf(d, tj);
    if (!practice) await drawCards(d, mine);
    if (mine !== token) return;
    if (top) [stage, leafWrap, $('study')].forEach(n => n.scrollTop = 0);
    if (practice) leafWrap.querySelector('.ln .g:not(.dim)')?.scrollIntoView({ block: 'start' });
    for (const q of [page + 1, page - 1]) if (q >= 1 && q <= 604) getPage(q).catch(() => {});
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
