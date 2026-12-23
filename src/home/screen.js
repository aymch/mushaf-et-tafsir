// Welcome language picker and main Home Hub screen.
import { core } from '../data.js';
import { $ } from '../dom.js';
import { applyLang, applyLangDefaults, currentLang } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { chrome, redraw, show, syncStudyMode } from '../reader/pages.js';
import { openMemo, refreshMemo } from '../memo/dashboard.js';
import { prefs, save } from '../state.js';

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

export function wireHome() {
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
  // Pure Mushaf reading: resume at the latest bookmarked verse if any
  $('hubRead').onclick = () => {
    prefs.readCtx = 'read';
    save();
    showScreen('read');
    syncStudyMode();
    const last = Array.isArray(prefs.verseMarks) ? prefs.verseMarks.at(-1) : '';
    if (last) {
      const [s, a] = last.split(':').map(Number);
      const p = core.vp[s - 1]?.[a - 1];
      if (p) return show(p);
    }
    redraw();
  };
  // Reading with Tafsir: tapping any verse opens tafsir; phonetic/translation toggle freely on real page
  $('hubTafsir').onclick = () => {
    prefs.readCtx = 'tafsir';
    save();
    showScreen('read');
    syncStudyMode();
    redraw();
  };
  $('hubMemo').onclick = () => {
    showScreen('read');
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
