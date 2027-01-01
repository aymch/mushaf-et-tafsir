// Welcome language picker and main Home Hub screen.
import { core, getPage, getTr, getTrNotes, pageVerses, surahName, verseIndex } from '../data.js';
import { $, el, icon } from '../dom.js';
import { applyLang, applyLangDefaults, currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { chrome, drawn, redraw, show, syncStudyMode } from '../reader/pages.js';
import { translation } from '../reader/study.js';
import { memoShort, openAdd, refreshMemo } from '../memo/dashboard.js';
import { startPractice, stopPractice } from '../memo/practice.js';
import { dayPrayers, findPlace, isLocating, pickCity, placeTrouble, searchAgain, setPrayerTab } from '../prayer/screen.js';
import { KAHF, covers, isFriday, surahKey } from '../today/logic.js';
import { readNow } from '../today/screen.js';
import { freePages, reading, span, surahs, today } from '../today/store.js';
import { readSurah } from '../today/surahs.js';
import { readingTask, surahsTask } from '../today/tasks.js';
import { wireCalendar } from './calendar.js';
import { civilDate, hijriDate } from './date.js';
import { paintHero, wireHero } from './hero.js';
import { FRIDAY_HADITH } from './friday.js';
import { prefs } from '../state.js';
import { arabicBlock, tick } from '../ui/elements.js';
import { tafsirOf, think } from './think.js';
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

// one line for each passage, as in the programme: four lines in all at most, for the screen must stay on one page
const MEMO = ['dailyMemo', 'dailyMemo2', 'dailyMemo3'];
const passages = surah => memoShort(surah ? 2 : 3);
/** A line of the programme (today/tasks.js): what to do, where and how far; once it is done, only what matters for tomorrow. */
function paintLine(b, x) {
  b.hidden = !x;
  if (!x) return;
  const small = x.done ? x.soon : x.where, state = [x.what, small, x.count, x.done, x.part, prefs.lang].join('|');
  if (b.dataset.state === state) return; // painted every 30 seconds: left alone under the finger
  b.dataset.state = state;
  b.className = `todo${x.done ? ' done' : ''}`;
  const text = el('span', 'todo-text');
  text.append(el('b', '', x.what)); if (small) text.append(el('small', '', small));
  b.replaceChildren(tick(x), text);
  if (x.done) return;
  if (x.count) b.append(el('em', '', x.count));
  const go = el('i', '', '›'); go.setAttribute('aria-hidden', 'true'); b.append(go);
}
// the daily goals as they stand, and the next prayer
function paintDaily() {
  if (!core || document.body.dataset.screen !== 'home') return;
  const now = new Date(), days = [civilDate(now, currentLang()), hijriDate(now, currentLang())].filter(Boolean);
  if ($('homeDate').textContent !== days.join('')) $('homeDate').replaceChildren(...(days[1] ? [icon('date')] : []), ...days.map(d => el('span', '', d)));
  $('homeDate').disabled = !days[1]; // no calendar where the phone does not know the Hijri one
  const surah = surahsTask(), memo = passages(surah), lines = { dailyRead: readingTask(), dailySurah: surah, ...Object.fromEntries(MEMO.map((id, i) => [id, memo[i]])) };
  for (const id in lines) paintLine($(id), lines[id]);
  const pr = dayPrayers();
  paintHero(pr);
  queueMicrotask(fitCard); // once all of it is written
  $('prayerPlace').textContent = pr.place || '';
  $('prayerDay').hidden = !pr.place; $('homeCity').hidden = Boolean(pr.place);
  if (!pr.place) {
    $('prayerHead').replaceChildren(icon('mosque'), t('prTimesTitle'));
    const why = isLocating() ? 'prLocating' : { OFF: 'prGpsOffShort', DENIED: 'prGpsDeniedShort', TIMEOUT: 'prGpsLost' }[placeTrouble()];
    $('prayerNext').textContent = why ? t(why) : ''; $('cityFind').disabled = isLocating();
    return;
  }
  $('prayerHead').replaceChildren(); $('prayerNext').textContent = '';
  $('prayerDay').replaceChildren(...pr.list.map(x => {
    const cell = el('span', x.next ? 'next' : '');
    cell.append(el('small', '', x.name), el('b', '', x.time));
    return cell;
  }));
}

// The card of the moment, another one every hour: an invocation, a hadith or a verse in the full edition, a verse otherwise.
let moment = null; // given by src/more.js, absent from the "coran" edition
export const setMoment = f => { moment = f; };
let shown = null, painted = '';

// Always there and always whole, the Arabic with its translation: in smaller and smaller type until the home screen stays on one
// screen; on a very small one, it scrolls.
/** Everything on one screen, whatever the phone, its bars and the size of its text: measured, step by step, no more than needed.
First the spaces (snug), then the text of the card (tight), the top (slim), the text again (tiny), what can be spared (least), and on
the smallest phones all of it a little smaller. On a tall one, larger letters and more air, down to the bar at the bottom. */
const STEPS = ['snug', 'tight', 'slim', 'tiny', 'least'], SMALLEST = 0.7; // smaller than that (a phone on its side), the page scrolls
export function fitCard() {
  const home = $('home'), wrap = home.querySelector('.home-wrap'), fits = () => home.scrollHeight <= home.clientHeight + 1;
  $('homeVerse').hidden = !shown;
  if (home.hidden) return;
  wrap.removeAttribute('style'); home.style.zoom = '';
  home.classList.remove('large', ...STEPS);
  const tight = STEPS.some(name => { if (fits()) return true; home.classList.add(name); return false; }) || fits();
  if (!tight) {
    let zoom = 1;
    while (!fits() && zoom > SMALLEST) { zoom -= 0.02; home.style.zoom = zoom; }
    if (!fits()) home.style.zoom = '';
    return;
  }
  const roomy = !home.classList.contains(STEPS[0]);
  if (roomy) { home.classList.add('large'); if (!fits()) home.classList.remove('large'); }
  const parts = [...wrap.children].filter(x => x.offsetHeight), gap = parseFloat(getComputedStyle(wrap).rowGap);
  let free = home.getBoundingClientRect().bottom - parseFloat(getComputedStyle(home).paddingBottom) - parts.at(-1).getBoundingClientRect().bottom;
  const give = (name, now, most, times) => { const more = Math.floor(Math.min(most - now, free / times)); if (more > 0) { wrap.style.setProperty(name, `${now + more}px`); free -= more * times; } };
  give('--gap', gap, roomy ? 22 : 18, parts.length - 2); // the times sit on the sky: no space there
  if (!roomy) return;
  give('--sky', 0, 60, 1); give('--tile', 0, 5, 2 * home.querySelectorAll('.todo:not([hidden])').length); give('--air', 0, 16, 2); give('--gap', parseFloat(wrap.style.getPropertyValue('--gap')) || gap, 34, parts.length - 2);
}
function putCard(c) {
  shown = c;
  $('verseTitle').replaceChildren(icon(c.icon || 'book'), c.title); $('verseRef').textContent = c.ref; $('verseBody').replaceChildren(...c.nodes);
  $('homeVerse').classList.toggle('special', Boolean(c.special)); $('verseOpen').disabled = !c.open;
  fitCard();
}
async function verseNodes(s, a) {
  const ar = document.documentElement.lang === 'ar', p = core.vp[s - 1][a - 1], info = core.tr.find(x => x.id === prefs.tr);
  const [d, tr, notes] = await Promise.all([getPage(p), ar ? null : getTr(), !ar && info.notes ? getTrNotes(info.id) : null]);
  const v = pageVerses(d).find(x => x.k === `${s}:${a}`), nodes = [arabicBlock(v, p)];
  if (!ar) nodes.push(translation(tr[verseIndex(s, a)], info, notes?.[v.k] || null));
  return nodes;
}
/** The verse with its translation; a tap opens its tafsir. */
export async function verseCard([s, a], title = 'verseNow') {
  const ref = `${surahName(s)} ${s}:${a}`;
  return { title: t(title), ref: `${ref} · ${t('tafsir')} ›`, nodes: await verseNodes(s, a), open: () => think(ref, async () => (await Promise.all([verseNodes(s, a), tafsirOf(s, a)])).flat()) };
}
// On Friday, until Maghrib and until it is read: the hadith about surah Al-Kahf. The usual card then comes back.
function fridayCard(next) {
  if (!isFriday(today()) || next === 'isha' || (next === 'fajr' && new Date().getHours() >= 12) || surahs().some(g => g.s === KAHF && !g.a && g.done) || covers(freePages(), span({ s: KAHF }))) return null;
  const box = el('div', 'friday'), ar = el('p', 'dua-ar', FRIDAY_HADITH); ar.dir = 'rtl'; ar.lang = 'ar';
  box.append(ar, ...(currentLang() === 'ar' ? [] : [el('p', 'dua-tr', t('fridayText'))]), el('small', '', t('fridaySource')));
  return { special: true, title: t('fridayTitle'), ref: `${surahName(KAHF)} ›`, nodes: [box], open: () => readSurah(KAHF) };
}
/** The card of the moment, once drawn. */
export let cardReady = null;
function paintCard() {
  if (!core || document.body.dataset.screen !== 'home') return;
  const { key: next, entered } = dayPrayers(), now = new Date(), verse = verseNow(next, now), title = verseTitle(verse, next, now), kahf = fridayCard(next), m = moment?.(next, Boolean(kahf), entered), friday = !m || m.friday ? kahf : null;
  const key = [friday ? 'friday' : m ? m.key : verse + title, prefs.tr, prefs.lang].join();
  if (key === painted) return;
  painted = key;
  cardReady = drawCard(key, () => friday || (m ? m.draw() : verseCard(verse.split(':').map(Number), title)));
}
async function drawCard(key, draw) {
  try {
    const card = await draw();
    if (key !== painted) return;
    putCard(card);
    document.fonts.ready.then(fitCard); // the text may still grow when its font arrives
  } catch (e) { console.warn(e); painted = ''; shown = null; $('homeVerse').hidden = true; }
}
function openReader(p = prefs.page) {
  stopPractice(null); // from the bar, during a session
  showScreen('read');
  syncStudyMode();
  return show(p, { top: p !== drawn });
}

export function wireHome() {
  wireHero(() => { paintDaily(); paintCard(); });
  wireCalendar();
  // each line opens what it says; several at once, or done: the whole programme
  $('dailyOpen').onclick = () => showScreen('today');
  $('dailyRead').onclick = () => (reading().set ? readNow() : showScreen('today'));
  $('dailySurah').onclick = () => { const { g } = surahsTask() || {}; if (g) readSurah(surahKey(g)); else showScreen('today'); };
  MEMO.forEach((id, i) => {
    $(id).onclick = () => {
      const x = passages(surahsTask())[i];
      if (x.id && !x.done) return startPractice(x.id);
      showScreen('today');
      if (x.add) openAdd();
    };
  });
  for (const [id, tab] of [['homePrayer', 'times'], ['homeNext', 'times'], ['homeQibla', 'qibla'], ['homeMosques', 'mosques']]) $(id).onclick = () => { setPrayerTab(tab); showScreen('prayer'); };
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
  $('homeVerse').onclick = e => { if (!e.target.closest('.note, a')) shown?.open?.(); }; // its tafsir or explanation, the invocations, or Al-Kahf on Friday: always in the app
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
  // Always the page where the reader stopped, never a marked verse: those are in the list opened from the title (nav.js).
  $('hubRead').onclick = () => openReader();
  $('hubMemo').onclick = () => { refreshMemo(); showScreen('hifz'); };
  $('hubListen').onclick = () => showScreen('listen');

  if (prefs.lang) applyLang(prefs.lang);
  else applyLang('fr');
  if (document.body.dataset.screen === 'home') findPlace(); // the app opens here
}
