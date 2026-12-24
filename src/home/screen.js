// Welcome language picker and main Home Hub screen.
import { core } from '../data.js';
import { $ } from '../dom.js';
import { applyLang, applyLangDefaults, currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { chrome, redraw, show, syncStudyMode } from '../reader/pages.js';
import { label, openMemo, refreshMemo, todo, versesLeft } from '../memo/dashboard.js';
import { hifz } from '../memo/store.js';
import { nextPrayer } from '../prayer/screen.js';
import { nextPage, portion } from '../today/logic.js';
import { readNow } from '../today/screen.js';
import { reading } from '../today/store.js';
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

// top of the home screen: the daily goals as they stand, and the next prayer
function paintDaily() {
  if (!core || document.body.dataset.screen !== 'home') return;
  const r = reading(), p = portion(r), list = todo();
  $('dailyPage').textContent = `${t('pageWord')} ${nextPage(r)}`;
  $('dailyReadBar').max = p.pages.length; $('dailyReadBar').value = p.count;
  $('dailyReadLeft').textContent = p.done ? t('readDone') : t('readLeftShort')(p.pages.length - p.count);
  const left = list.reduce((n, [, x]) => n + versesLeft(x), 0), total = list.reduce((n, [, x]) => n + x.b - x.a + 1, 0);
  $('dailyPassage').textContent = list.length ? label(list[0][1]) : Object.keys(hifz.items).length ? t('resumeUpToDate') : t('resumeStart');
  $('dailyMemoBar').hidden = !list.length;
  $('dailyMemoBar').max = total || 1; $('dailyMemoBar').value = total - left;
  $('dailyMemoLeft').textContent = list.length ? t('versesLeftShort')(left) : t('dailyChoose');
  const next = nextPrayer();
  $('resumeCity').textContent = `${t('prNext')} · ${next.place}`;
  $('resumeNext').textContent = `${next.name} ${next.time}`;
}
function openReader(p = prefs.page) {
  showScreen('read');
  syncStudyMode();
  return show(p, { top: p !== prefs.page });
}

export function wireHome() {
  $('dailyOpen').onclick = $('dailyMemo').onclick = () => showScreen('today');
  $('dailyRead').onclick = readNow;
  $('resumePrayer').onclick = () => showScreen('prayer');
  for (const name of ['screen', 'langchange', 'memochange', 'reading']) document.addEventListener(name, paintDaily);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paintDaily(); });
  setInterval(paintDaily, 30000);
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
  if ($('hubPrayer')) $('hubPrayer').onclick = () => showScreen('prayer');
  if ($('hubMood')) $('hubMood').onclick = () => showScreen('mood');

  if (prefs.lang) applyLang(prefs.lang);
  else applyLang('fr');
}
