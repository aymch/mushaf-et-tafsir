// Which page is shown, in which layout.
import { core, getPage, juzOf, surah } from '../data.js';
import { $ } from '../dom.js';
import { practice } from '../memo/practice.js';
import { drawLeaf } from './leaf.js';
import { drawCards } from './study.js';
import { t } from '../i18n.js';
import { prefs, save } from '../state.js';
import { syncFullscreen } from '../native.js';
import { cards, fail, leafWrap, stage } from '../ui/elements.js';

export let page = 1, token = 0;
export const setPage = p => { page = Math.min(604, Math.max(1, Math.round(p) || 1)); };
/* ---------- page change ---------- */
export function chrome() {
  const [s, a] = core.first[page - 1];
  const here = core.surahs.map((_, i) => i + 1).filter(n => core.vp[n - 1].includes(page));
  $('navTitle').textContent = here.map(n => surah(n)[1]).join(' · ');
  $('navSub').textContent = `Page ${page} · Juz’ ${juzOf(s, a)} ▾`;
  $('slider').value = page; $('pageNum').value = page;
  $('next').disabled = page >= 604; $('prev').disabled = page <= 1;
  const marked = prefs.marks.includes(page);
  $('markBtn').setAttribute('aria-pressed', marked);
  $('markBtn').textContent = t('mark');
}
export async function show(p, { top = true } = {}) {
  page = Math.min(604, Math.max(1, Math.round(p) || 1));
  prefs.page = page; save();
  try { history.replaceState(null, '', '#page-' + page); } catch {}
  chrome();
  const mine = ++token;
  try {
    const d = await getPage(page);
    if (mine !== token) return;
    drawLeaf(d);
    if (!practice) await drawCards(d, mine);
    if (mine !== token) return;
    if (top) [stage, leafWrap, $('study')].forEach(n => n.scrollTop = 0);
    if (practice) leafWrap.querySelector('.ln .g:not(.dim)')?.scrollIntoView({ block: 'start' });
    for (const q of [page + 1, page - 1]) if (q >= 1 && q <= 604) getPage(q).catch(() => {});
  } catch (e) {
    console.error(e);
    if (mine === token) fail(!practice && prefs.mode === 'verses' ? cards : leafWrap, () => show(page));
  }
}
export const redraw = () => show(page, { top: false });

export function setMode(mode) {
  prefs.mode = mode; save();
  stage.dataset.mode = mode;
  document.querySelectorAll('[data-mode]').forEach(b => { if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', b.dataset.mode === mode); });
  $('arWrap').hidden = mode !== 'verses';
  syncFullscreen();
  redraw();
}
