// Welcome language picker and main Home Hub screen.
import { core, getPage, getTr, getTrNotes, pageVerses, surahName, verseIndex } from '../data.js';
import { $, el, icon } from '../dom.js';
import { applyLang, applyLangDefaults, currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { chrome, drawn, redraw, show, syncStudyMode } from '../reader/pages.js';
import { translation } from '../reader/study.js';
import { leftText, openMemo, refreshMemo, todo, versesLeft } from '../memo/dashboard.js';
import { size, twoLines } from '../memo/passage.js';
import { hifz } from '../memo/store.js';
import { dayPrayers, findPlace, isLocating, pickCity, placeTrouble, searchAgain, setPrayerTab } from '../prayer/screen.js';
import { isFriday, portion } from '../today/logic.js';
import { readNow } from '../today/screen.js';
import { reading, surahs, today, unitName } from '../today/store.js';
import { KAHF, readSurah, surahsLine } from '../today/surahs.js';
import { civilDate, hijriDate } from './date.js';
import { FRIDAY_HADITH } from './friday.js';
import { prefs } from '../state.js';
import { arabicBlock } from '../ui/elements.js';
import { verseNow, verseTitle } from './verses.js';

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

// the daily goals as they stand, and the next prayer
function paintDaily() {
  if (!core || document.body.dataset.screen !== 'home') return;
  const now = new Date(), days = [civilDate(now, currentLang()), hijriDate(now, currentLang())].filter(Boolean);
  if ($('homeDate').textContent !== days.join('')) $('homeDate').replaceChildren(...days.map(d => el('span', '', d)));
  const r = reading(), p = portion(r), list = todo();
  $('dailyPage').textContent = !r.set ? t('resumeStart') : r.u ? unitName(r, true) : `${t('pageWord')} ${r.at}`;
  $('dailyPlace').textContent = r.set ? surahName(core.first[r.at - 1][0]) : '';
  $('dailyReadBar').hidden = !r.set;
  $('dailyReadBar').max = p.pages.length; $('dailyReadBar').value = p.count;
  $('dailyReadLeft').textContent = !r.set ? t('readChoose') : p.done ? t('readDone') : t('readLeftShort')(p.pages.length - p.count);
  const surah = surahsLine();
  $('dailySurah').hidden = !surah;
  if (surah) { $('dailySurahName').textContent = surah.name; $('dailySurahLeft').textContent = surah.state; }
  const left = list.reduce((n, [, x]) => n + versesLeft(x), 0), total = list.reduce((n, [, x]) => n + size(x), 0);
  const [passage, verses] = list.length ? twoLines(list[0][1]) : [];
  $('dailyVerses').textContent = verses || '';
  $('dailyPassage').textContent = passage || (Object.keys(hifz.items).length ? t('resumeUpToDate') : t('resumeStart'));
  $('dailyMemoBar').hidden = !list.length;
  $('dailyMemoBar').max = total || 1; $('dailyMemoBar').value = total - left;
  $('dailyMemoLeft').textContent = list.length ? leftText(list, true) : t('dailyChoose');
  const pr = dayPrayers();
  $('prayerDay').hidden = !pr.place; $('homeCity').hidden = Boolean(pr.place);
  if (!pr.place) {
    $('prayerPlace').replaceChildren(icon('mosque'), t('prTimesTitle'));
    const why = isLocating() ? 'prLocating' : { OFF: 'prGpsOffShort', DENIED: 'prGpsDeniedShort', TIMEOUT: 'prGpsLost' }[placeTrouble()];
    $('prayerNext').textContent = why ? t(why) : ''; $('cityFind').disabled = isLocating();
    return;
  }
  const h = Math.floor(pr.minutes / 60), m = pr.minutes % 60;
  $('prayerPlace').replaceChildren(icon('mosque'), pr.place);
  $('prayerNext').textContent = `${pr.name} ${t('inTime')(h, m)}`;
  $('prayerDay').replaceChildren(...pr.list.map(x => {
    const cell = el('span', x.next ? 'next' : '');
    cell.append(el('small', '', x.name), el('b', '', x.time));
    return cell;
  }));
}

// The card of the moment, another one every hour: an invocation, a hadith or a verse in the full edition, a verse otherwise.
let moment = null; // given by src/more.js, absent from the "coran" edition
export const setMoment = f => { moment = f; };
let cards = [], shown = null, painted = '';

// Always there and always whole. `cards` are the versions of one text, the fullest first (the Arabic with its translation), each in
// smaller and smaller type: the first one that keeps the home screen on one screen; failing that the last, and the screen scrolls.
export function fitCard() {
  const home = $('home'), box = $('homeVerse'), over = () => home.scrollHeight > home.clientHeight + 1;
  box.hidden = !cards.length;
  if (home.hidden || !cards.length) return;
  for (const c of cards) {
    if (c !== shown) {
      $('verseTitle').replaceChildren(icon(c.icon || 'book'), c.title); $('verseRef').textContent = c.ref; $('verseBody').replaceChildren(...c.nodes);
      box.classList.toggle('special', Boolean(c.special)); $('verseOpen').disabled = !c.open;
      shown = c;
    }
    for (const size of [0, 1, 2]) { box.classList.toggle('tight', size > 0); box.classList.toggle('tiny', size > 1); if (!over()) return; }
  }
}
/** The verse with its translation, then the translation alone, for a screen too small for both. */
export async function verseCards([s, a], title = 'verseNow') {
  const ar = document.documentElement.lang === 'ar', p = core.vp[s - 1][a - 1], info = core.tr.find(x => x.id === prefs.tr);
  const [d, tr, notes] = await Promise.all([getPage(p), ar ? null : getTr(), !ar && info.notes ? getTrNotes(info.id) : null]);
  const v = pageVerses(d).find(x => x.k === `${s}:${a}`);
  const meaning = () => translation(tr[verseIndex(s, a)], info, notes?.[v.k] || null);
  return (ar ? [[arabicBlock(v, p)]] : [[arabicBlock(v, p), meaning()], [meaning()]]).map(nodes => ({
    title: t(title), ref: `${surahName(s)} ${v.k}`, nodes,
  }));
}
// On Friday, until Maghrib and until it is read: the hadith about surah Al-Kahf. The usual card then comes back.
// Two versions, for small screens: with the Arabic, or the translation alone.
function fridayCards(next) {
  if (!isFriday(today()) || next === 'isha' || (next === 'fajr' && new Date().getHours() >= 12) || surahs().some(g => g.s === KAHF && !g.a && g.done)) return null;
  const card = (...parts) => {
    const box = el('div', 'friday');
    box.append(...parts, el('small', '', t('fridaySource')));
    return { special: true, title: t('fridayTitle'), ref: `${surahName(KAHF)} ›`, nodes: [box], open: () => readSurah(KAHF) };
  };
  const ar = el('p', 'dua-ar', FRIDAY_HADITH); ar.dir = 'rtl'; ar.lang = 'ar';
  if (currentLang() === 'ar') return [card(ar)];
  return [card(ar, el('p', 'dua-tr', t('fridayText'))), card(el('p', 'dua-tr', t('fridayText')))];
}
/** The card of the moment, once drawn. */
export let cardReady = null;
function paintCard() {
  if (!core || document.body.dataset.screen !== 'home') return;
  const { key: next, entered } = dayPrayers(), now = new Date(), verse = verseNow(next, now), title = verseTitle(verse, next, now), kahf = fridayCards(next), m = moment?.(next, Boolean(kahf), entered), friday = !m || m.friday ? kahf : null;
  const key = [friday ? 'friday' : m ? m.key : verse + title, prefs.tr, prefs.lang].join();
  if (key === painted) return;
  painted = key;
  cardReady = drawCard(key, () => friday || (m ? m.draw() : verseCards(verse.split(':').map(Number), title)));
}
async function drawCard(key, draw) {
  try {
    const list = await draw();
    if (key !== painted) return;
    cards = list;
    fitCard();
    document.fonts.ready.then(fitCard); // the text may still grow when its font arrives
  } catch (e) { console.warn(e); painted = ''; cards = []; $('homeVerse').hidden = true; }
}
function openReader(p = prefs.page) {
  showScreen('read');
  syncStudyMode();
  return show(p, { top: p !== drawn });
}

export function wireHome() {
  $('dailyOpen').onclick = $('dailyMemo').onclick = () => showScreen('today');
  $('dailyRead').onclick = () => (reading().set ? readNow() : showScreen('today'));
  $('dailySurah').onclick = () => { surahsLine()?.open(); };
  for (const [id, tab] of [['homePrayer', 'times'], ['homeQibla', 'qibla'], ['homeMosques', 'mosques']]) $(id).onclick = () => { setPrayerTab(tab); showScreen('prayer'); };
  $('cityPick').onclick = pickCity; $('cityFind').onclick = searchAgain; // in the place of the times, until a town is known
  // the phone is asked where it is on the home screen, where the prayer times are
  document.addEventListener('screen', () => { if (document.body.dataset.screen === 'home') findPlace(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.dataset.screen === 'home') findPlace(); });
  for (const name of ['place', 'sky']) document.addEventListener(name, paintCard);
  for (const name of ['screen', 'langchange', 'memochange', 'reading', 'place']) document.addEventListener(name, paintDaily);
  for (const name of ['screen', 'langchange']) document.addEventListener(name, () => { fitCard(); paintCard(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { paintDaily(); paintCard(); } });
  setInterval(() => { paintDaily(); paintCard(); }, 30000);
  addEventListener('resize', fitCard);
  document.fonts.addEventListener('loadingdone', fitCard); // a font that arrives late changes the heights
  $('homeVerse').onclick = e => { if (!e.target.closest('.note, a')) shown?.open?.(); }; // only what has its page in the app: an invocation, Al-Kahf on Friday
  document.querySelectorAll('[data-pick-lang]').forEach(b => {
    b.onclick = () => chooseLang(b.dataset.pickLang);
  });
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
  if (document.body.dataset.screen === 'home') findPlace(); // the app opens here
}
