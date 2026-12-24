// Welcome language picker and main Home Hub screen.
import { core, getPage, getTr, getTrNotes, pageVerses, surahName, verseIndex } from '../data.js';
import { $, el } from '../dom.js';
import { applyLang, applyLangDefaults, currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { chrome, redraw, show, syncStudyMode } from '../reader/pages.js';
import { translation } from '../reader/study.js';
import { openTafsir } from '../reader/tafsir.js';
import { label, openMemo, refreshMemo, todo, versesLeft } from '../memo/dashboard.js';
import { hifz } from '../memo/store.js';
import { dayPrayers } from '../prayer/screen.js';
import { portion } from '../today/logic.js';
import { readNow } from '../today/screen.js';
import { reading } from '../today/store.js';
import { prefs } from '../state.js';
import { arabicBlock } from '../ui/elements.js';
import { verseOfDay } from './verses.js';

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
  $('dailyPage').textContent = `${t('pageWord')} ${r.at}`;
  $('dailyReadBar').max = p.pages.length; $('dailyReadBar').value = p.count;
  $('dailyReadLeft').textContent = p.done ? t('readDone') : t('readLeftShort')(p.pages.length - p.count);
  const left = list.reduce((n, [, x]) => n + versesLeft(x), 0), total = list.reduce((n, [, x]) => n + x.b - x.a + 1, 0);
  $('dailyPassage').textContent = list.length ? label(list[0][1]) : Object.keys(hifz.items).length ? t('resumeUpToDate') : t('resumeStart');
  $('dailyMemoBar').hidden = !list.length;
  $('dailyMemoBar').max = total || 1; $('dailyMemoBar').value = total - left;
  $('dailyMemoLeft').textContent = list.length ? t('versesLeftShort')(left) : t('dailyChoose');
  const pr = dayPrayers(), h = Math.floor(pr.minutes / 60), m = pr.minutes % 60;
  $('prayerPlace').textContent = `🕌 ${pr.place}`;
  $('prayerNext').textContent = `${pr.name} ${t('inTime')(h, m)}`;
  $('prayerDay').replaceChildren(...pr.list.map(x => {
    const cell = el('span', x.next ? 'next' : '');
    cell.append(el('small', '', x.name), el('b', '', x.time));
    return cell;
  }));
}

// verse of the day, only where the screen has room for the whole verse
function fitVerse() {
  const home = $('home'), box = $('homeVerse'), over = () => home.scrollHeight > home.clientHeight + 1;
  if (home.hidden || !$('verseBody').firstChild) return;
  box.hidden = false; box.classList.remove('tight');
  if (over()) box.classList.add('tight');
  if (over()) box.hidden = true;
}
let verseShown = '';
async function paintVerse() {
  if (!core || document.body.dataset.screen !== 'home') return;
  const [s, a] = verseOfDay(), ar = document.documentElement.lang === 'ar', key = [s, a, prefs.tr, prefs.lang].join();
  if (key === verseShown) return fitVerse();
  verseShown = key;
  try {
    const p = core.vp[s - 1][a - 1], info = core.tr.find(x => x.id === prefs.tr);
    const [d, tr, notes] = await Promise.all([getPage(p), ar ? null : getTr(), !ar && info.notes ? getTrNotes(info.id) : null]);
    if (key !== verseShown) return;
    const v = pageVerses(d).find(x => x.k === `${s}:${a}`);
    $('verseRef').textContent = `${surahName(s)} ${v.k}`;
    $('verseBody').replaceChildren(arabicBlock(v, p), ...(ar ? [] : [translation(tr[verseIndex(s, a)], info, notes?.[v.k] || null)]));
    fitVerse();
    document.fonts.ready.then(fitVerse); // the text may still grow when its font arrives
  } catch (e) { console.warn(e); verseShown = ''; $('homeVerse').hidden = true; }
}
async function openVerse() {
  const [s, a] = verseOfDay();
  await openReader(core.vp[s - 1][a - 1]);
  if (prefs.readCtx !== 'read') openTafsir(s, a);
}
function openReader(p = prefs.page) {
  showScreen('read');
  syncStudyMode();
  return show(p, { top: p !== prefs.page });
}

export function wireHome() {
  $('dailyOpen').onclick = $('dailyMemo').onclick = () => showScreen('today');
  $('dailyRead').onclick = readNow;
  $('homePrayer').onclick = () => showScreen('prayer');
  for (const name of ['screen', 'langchange', 'memochange', 'reading']) document.addEventListener(name, paintDaily);
  for (const name of ['screen', 'langchange']) document.addEventListener(name, paintVerse);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { paintDaily(); paintVerse(); } });
  setInterval(paintDaily, 30000);
  addEventListener('resize', fitVerse);
  $('homeVerse').onclick = e => { if (!e.target.closest('.note')) openVerse(); };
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
  $('hubListen').onclick = () => showScreen('listen');

  if (prefs.lang) applyLang(prefs.lang);
  else applyLang('fr');
}
