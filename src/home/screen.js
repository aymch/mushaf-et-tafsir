// Welcome language picker and main Home Hub screen.
import { core, surahName } from '../data.js';
import { $ } from '../dom.js';
import { applyLang, applyLangDefaults, currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { chrome, redraw, show, syncStudyMode } from '../reader/pages.js';
import { dueCount, openMemo, refreshMemo } from '../memo/dashboard.js';
import { hifz } from '../memo/store.js';
import { nextPrayer } from '../prayer/screen.js';
import { prefs } from '../state.js';

function syncReadCheckboxes() {
  for (const k of ['showPh', 'showTr', 'showTajweed']) {
    const inp = $(k);
    if (inp) inp.checked = Boolean(prefs[k]);
  }
  if ($('trSel')) $('trSel').value = prefs.tr;
  if ($('tfSel')) $('tfSel').value = prefs.tf;
  if ($('appLangSel')) $('appLangSel').value = currentLang();
}

function chooseLang(code) {
  applyLangDefaults(code);
  syncReadCheckboxes();
  chrome();
  refreshMemo();
  syncStudyMode();
  redraw();
  showScreen('home');
}

// top of the home screen: last page, reviews of the day, next prayer
function paintResume() {
  if (!core || document.body.dataset.screen !== 'home') return;
  $('resumePage').textContent = `${surahName(core.first[prefs.page - 1][0])} · ${t('pageWord')} ${prefs.page}`;
  const due = dueCount();
  $('resumeDue').textContent = due ? t('resumeDue')(due) : Object.keys(hifz.items).length ? t('resumeUpToDate') : t('resumeStart');
  const next = nextPrayer();
  $('resumeCity').textContent = next.place;
  $('resumeNext').textContent = `${next.name} ${next.time}`;
}
function openReader(p = prefs.page) {
  showScreen('read');
  syncStudyMode();
  return show(p, { top: p !== prefs.page });
}

export function wireHome() {
  $('resumeRead').onclick = () => openReader();
  $('resumeMemo').onclick = () => openMemo();
  $('resumePrayer').onclick = () => showScreen('prayer');
  for (const name of ['screen', 'langchange', 'memochange']) document.addEventListener(name, paintResume);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paintResume(); });
  setInterval(paintResume, 30000);
  document.querySelectorAll('[data-pick-lang]').forEach(b => {
    b.onclick = () => chooseLang(b.dataset.pickLang);
  });
  if ($('homeLangBtn')) $('homeLangBtn').onclick = () => showScreen('lang');
  if ($('appLangSel')) {
    $('appLangSel').value = currentLang();
    $('appLangSel').onchange = e => {
      applyLangDefaults(e.target.value);
      syncReadCheckboxes();
      chrome();
      refreshMemo();
      syncStudyMode();
      redraw();
    };
  }
  // Reading opens at the latest bookmarked verse if any. Tafsir is switched on or off under the page.
  $('hubRead').onclick = () => {
    const [s, a] = (prefs.verseMarks?.at(-1) || '').split(':').map(Number);
    openReader(core.vp[s - 1]?.[a - 1]);
  };
  $('hubMemo').onclick = () => {
    openMemo();
  };
  $('hubProphets').onclick = () => showScreen('prophets');
  $('hubListen').onclick = () => showScreen('listen');
  $('hubFiqh').onclick = () => showScreen('fiqh');
  $('hubDua').onclick = () => showScreen('dua');
  $('hubToday').onclick = () => showScreen('today');
  if ($('hubPrayer')) $('hubPrayer').onclick = () => showScreen('prayer');
  if ($('hubMood')) $('hubMood').onclick = () => showScreen('mood');

  if (prefs.lang) applyLang(prefs.lang);
  else applyLang('fr');
}
