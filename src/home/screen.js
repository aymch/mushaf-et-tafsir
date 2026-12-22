// Welcome language picker and main Home Hub screen.
import { $ } from '../dom.js';
import { applyLang, applyLangDefaults, currentLang } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { chrome, redraw, setMode } from '../reader/pages.js';
import { openMemo, refreshMemo } from '../memo/dashboard.js';
import { prefs } from '../state.js';

function syncReadCheckboxes() {
  for (const k of ['showAr', 'showPh', 'showTr']) {
    const inp = $(k);
    if (inp) inp.checked = prefs[k];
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
      redraw();
    };
  }
  // 4 primary cards
  $('hubRead').onclick = () => {
    showScreen('read');
    setMode('page');
  };
  $('hubTafsir').onclick = () => {
    showScreen('read');
    setMode(innerWidth >= 900 ? 'split' : 'verses');
  };
  $('hubMemo').onclick = () => {
    showScreen('read');
    openMemo();
  };
  $('hubProphets').onclick = () => showScreen('prophets');
  // 2 secondary cards
  $('hubListen').onclick = () => showScreen('listen');
  $('hubToday').onclick = () => showScreen('today');

  if (prefs.lang) applyLang(prefs.lang);
  else applyLang('fr');
}
