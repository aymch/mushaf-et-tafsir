// The "Écouter" section, the small player and the highlighting of the recited verse.
import { $, el } from '../dom.js';
import { core, surah, surahName, getPage, getTr, getTrNotes, pageVerses, verseIndex } from '../data.js';
import { t } from '../i18n.js';
import { prefs, save } from '../state.js';
import { arabicBlock, stage } from '../ui/elements.js';
import { page, show } from '../reader/pages.js';
import { translation } from '../reader/study.js';
import { selected, closeTafsir } from '../reader/tafsir.js';
import { fillSurahSelect, pageRange } from '../memo/dashboard.js';
import { practice, stopPractice } from '../memo/practice.js';
import { wireBackground } from './background.js';
import { canDownload, download, downloadedOf, downloadState, loadDownloads, onDownloads, removeDownload } from './downloads.js';
import { RECITERS } from './reciters.js';
import { player, onPlayer, reciter, playRange, toggle, canSkip, skip, stop, reload, setSpeed, settingsChanged, byVerse } from './player.js';

const key = () => player.status === 'idle' ? '' : `${player.s}:${player.a}`;
const reading = () => document.body.dataset.screen === 'read' && !document.querySelector('dialog[open]');

const LIBRARY = ['wudu', 'ghusl', 'learn', 'cases', 'fasting', 'janaza', 'omra', 'dua', 'tasbih', 'mood', 'names', 'words', 'nawawi', 'prophets'];
let shortcut = ''; // the screen of the library opened from the home screen: back leads there again
let beadsFrom = 'more'; // the tasbih, from the adhkar said after the prayer
let readFrom = 'home'; // the reader goes back to the screen it was opened from
const above = name => (name === 'home' || name === 'lang' ? null : name === 'read' ? readFrom : name === 'parcours' ? 'today' : name === 'duas' ? 'dua' : name === 'moods' ? 'mood' : name === 'tasbih' ? beadsFrom : LIBRARY.includes(name) ? 'more' : 'home');
/** Where the back arrow, or the back button of the phone, leads; null: out of the app. */
export const up = (name = document.body.dataset.screen) => (name === shortcut ? 'home' : above(name));
/** The back arrow of the reader, and the back button of the phone. False: nowhere to go back to. */
export function back() {
  if (!document.dispatchEvent(new Event('back', { cancelable: true }))) return true; // to the other reading, on the same screen (track.js)
  const to = up();
  if (to) showScreen(to);
  return Boolean(to);
}
/** The section a screen belongs to, lit in the bar: the last one before the home screen. */
const section = name => { const p = above(name); return !p || p === 'home' ? name : section(p); };
const TABS = { hifz: 'hubMemo', listen: 'hubListen', more: 'hubMore' };
const depth = name => { const p = above(name); return p ? depth(p) + 1 : 0; };
function paintTopbar() {
  const name = document.body.dataset.screen, back = up(name) || 'home';
  $('topTitle').textContent = $(name)?.querySelector('h1')?.textContent || '';
  $('backBtn').dataset.screen = $('homeBtn').dataset.screen = back;
  const lit = name === 'read' ? $(practice ? 'hubMemo' : 'hubRead') : $(TABS[section(name)]) || document.querySelector('#tabs [data-screen=home]');
  for (const b of $('tabs').children) { if (b === lit) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
}

export function showScreen(name) {
  const was = document.body.dataset.screen, before = was ? depth(was) : 0;
  if (name === 'read' && was && was !== 'read' && was !== 'lang') readFrom = was;
  if (was === 'home' && name !== 'home' && section(name) === 'more' && name !== 'more') shortcut = name;
  else if (name === 'home' || name === 'more') shortcut = '';
  if (name === 'tasbih') beadsFrom = was === 'duas' ? 'duas' : 'more';
  document.body.dataset.move = !was || was === name ? '' : depth(name) < before ? 'back' : 'in';
  document.body.dataset.screen = name;
  $('langScreen').hidden = name !== 'lang';
  // the "coran" edition does not have them all
  for (const id of ['home', 'hifz', 'listen', 'today', 'parcours', 'prayer', 'more', 'wudu', 'ghusl', 'learn', 'cases', 'fasting', 'janaza', 'omra', 'dua', 'duas', 'tasbih', 'mood', 'moods', 'names', 'words', 'nawawi', 'prophets']) if ($(id)) $(id).hidden = name !== id;
  if (name !== 'read') { stopPractice(null); closeTafsir(); }
  if (name === 'listen' && player.status === 'idle') defaultRange();
  if (document.body.dataset.move === 'in' && $(name)) $(name).scrollTop = 0; // back: where it was left
  paintTopbar();
  document.dispatchEvent(new CustomEvent('screen', { detail: name }));
}

export function paintPlaying() {
  const k = key();
  stage.querySelectorAll('.playing').forEach(n => n.classList.remove('playing'));
  if (k) stage.querySelectorAll(`[data-v="${k}"]`).forEach(n => n.classList.add('playing'));
}

function fill(s, a, b) {
  $('lS').value = s; $('lA').max = $('lB').max = surah(s)[3];
  $('lA').value = a; $('lB').value = b;
  drawDownloads();
}
function defaultRange() {
  const s = core.first[page - 1][0];
  fill(s, 1, surah(s)[3]);
}

// follow the recitation: bring the recited verse onto the screen
let seen = '';
async function follow() {
  const k = key();
  if (!prefs.follow || !reading() || !$('tafsir').hidden) return;
  const p = core.vp[player.s - 1][player.a - 1];
  if (practice && !practice.pages.includes(p)) return;
  if (p !== page) await show(p);
  if (k !== key()) return;
  paintPlaying();
  stage.querySelector(`.card[data-v="${k}"]`)?.scrollIntoView({ block: 'nearest' });
  stage.querySelector(`.ln .g[data-v="${k}"]`)?.scrollIntoView({ block: 'nearest' });
}

let drawn = '';
async function drawNow() {
  const k = key();
  $('now').hidden = !k;
  if (!k) { drawn = ''; return; }
  $('nowTitle').textContent = byVerse() ? t('listenNowVerse')(surahName(player.s), player.a) : `${surahName(player.s)} · ${t('fullSurahTag')}`;
  if (drawn === k + prefs.tr + prefs.lang) return;
  drawn = k + prefs.tr + prefs.lang;
  const { s, a } = player, p = core.vp[s - 1][a - 1];
  try {
    const isAr = document.documentElement.lang === 'ar';
    const trInfo = core.tr.find(x => x.id === prefs.tr);
    const [d, tr, trNotes] = await Promise.all([
      getPage(p),
      isAr ? null : getTr(),
      !isAr && trInfo.notes ? getTrNotes(trInfo.id) : null,
    ]);
    if (drawn !== k + prefs.tr + prefs.lang) return;
    const v = pageVerses(d).find(x => x.s === s && x.a === a);
    $('nowVerse').replaceChildren(...(isAr ? [arabicBlock(v, p)] : [arabicBlock(v, p), translation(tr[verseIndex(s, a)], trInfo, trNotes?.[v.k] || null)]));
  } catch (e) { console.warn(e); drawn = ''; }
}

function drawReciters() {
  const ar = document.documentElement.lang === 'ar';
  // chosen while listening or in the settings: the same choice, kept (prefs.reciter)
  for (const id of ['lR', 'setReciter']) $(id).replaceChildren(...RECITERS.map(r => {
    const { count } = downloadedOf(r);
    const o = el('option', '', (ar ? r.ar : r.name) + (count ? ` · ↓ ${count}` : ''));
    o.value = r.id;
    return o;
  }));
  $('lR').value = $('setReciter').value = reciter().id;
}

/* ---------- downloads ---------- */
const size = bytes => `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} ${t('megabytes')}`;
// one surah of the chosen reciter: its state and what can be done with it
function downloadRow(s) {
  const row = el('div', 'dl'), text = el('span'), state = el('small'), bar = el('progress'), go = el('button'), del = el('button', 'quiet');
  go.type = del.type = 'button'; bar.max = 1;
  bar.setAttribute('aria-label', t('dlButton'));
  text.append(el('b', '', `${s}. ${surahName(s)}`), state, bar);
  row.append(text, go, del);
  go.onclick = () => download(reciter(), s);
  del.onclick = () => {
    if (!del.dataset.sure && downloadState(reciter(), s).status === 'done') { del.dataset.sure = '1'; del.textContent = t('btnConfirm'); return; }
    removeDownload(reciter(), s);
  };
  row.paint = () => {
    const r = reciter(), { status, bytes, ratio } = downloadState(r, s), busy = status === 'run' || status === 'wait';
    state.textContent = {
      none: t('dlNone'), wait: t('dlWait'), run: `${Math.floor(ratio * 100)} % · ${size(bytes)}`,
      partial: t('dlPartial'), error: t('dlError'), done: `✓ ${t('dlDone')} · ${size(bytes)}`,
    }[status];
    bar.hidden = !busy; bar.value = ratio;
    go.hidden = busy || status === 'done';
    go.textContent = status === 'none' ? t('dlButton') : t('dlResume');
    del.hidden = status === 'none';
    if (status !== 'done') delete del.dataset.sure;
    if (!del.dataset.sure) del.textContent = busy ? t('dlCancel') : t('btnRemove');
  };
  row.paint();
  return row;
}
let rows = [], counted = '';
function drawDownloads() { // after a change of reciter, surah or language
  $('dlBox').hidden = !canDownload;
  if (!canDownload) return;
  rows = [downloadRow(+$('lS').value)];
  $('dlNow').replaceWith(rows[0]); rows[0].id = 'dlNow';
  if ($('dlAll').open) {
    const all = Array.from({ length: 114 }, (_, i) => downloadRow(i + 1));
    $('dlList').replaceChildren(...all);
    rows.push(...all);
  } else $('dlList').replaceChildren();
  paintDownloads();
}
function paintDownloads() {
  rows.forEach(row => row.paint());
  const { count, bytes } = downloadedOf(reciter());
  $('dlSum').textContent = t('dlAll')(count, size(bytes));
  const now = RECITERS.map(r => downloadedOf(r).count).join();
  if (now !== counted) { counted = now; drawReciters(); }
}

function render() {
  const idle = player.status === 'idle', busy = ['loading', 'playing', 'gap'].includes(player.status);
  $('mini').hidden = idle;
  const memo = practice && player.status !== 'idle';
  $('memoListen').lastElementChild.textContent = memo && busy ? t('listenPauseLabel') : t('listen');
  drawNow();
  if (idle) { seen = ''; paintPlaying(); return; }
  const r = reciter();
  const parts = [r.name];
  if (!byVerse()) parts.push(t('fullSurahTag'));
  else if (+prefs.verseRepeat > 1) parts.push(t('listenVerseRound')(player.verseRound, prefs.verseRepeat));
  if (+prefs.rangeRepeat !== 1) parts.push(t('listenRangeRound')(player.rangeRound, +prefs.rangeRepeat || '∞'));
  $('miniTitle').textContent = byVerse() ? `${surahName(player.s)} ${player.s}:${player.a}` : surahName(player.s);
  $('miniSub').textContent = {
    loading: t('statusLoading'), error: t('statusOffline'), paused: t('statusPaused') + ' · ' + parts.join(' · '),
    gap: t('statusGap') + ' · ' + parts.join(' · '), playing: parts.join(' · '),
  }[player.status];
  $('miniPlay').dataset.playing = busy;
  $('miniPlay').setAttribute('aria-label', busy ? t('listenPauseLabel') : t('listenPlayLabel'));
  $('miniPrev').disabled = !canSkip(-1);
  $('miniNext').disabled = !canSkip(1);
  paintPlaying();
  if (seen !== key()) { seen = key(); follow(); }
}

export function wireListen() {
  fillSurahSelect($('lS'));
  defaultRange();
  $('lS').onchange = () => { const s = +$('lS').value; fill(s, 1, surah(s)[3]); };
  $('lPage').onclick = () => {
    let s = +$('lS').value, range = pageRange(s);
    if (!range) { s = core.first[page - 1][0]; range = pageRange(s); }
    fill(s, ...range);
  };
  $('listenForm').onsubmit = e => {
    e.preventDefault();
    const s = +$('lS').value, a = +$('lA').value, b = +$('lB').value;
    const ok = Number.isInteger(a) && Number.isInteger(b) && a >= 1 && a <= b && b <= surah(s)[3];
    $('listenMsg').hidden = ok;
    if (!ok) { $('listenMsg').textContent = t('memoInvalidRange')(surah(s)[3]); return; }
    playRange(s, a, b, true);
    $('listen').scrollTo({ top: 0, behavior: 'smooth' });
  };
  for (const select of document.querySelectorAll('[data-pref]')) {
    const k = select.dataset.pref;
    select.value = prefs[k];
    select.onchange = () => { prefs[k] = +select.value; save(); if (k === 'speed') setSpeed(); else settingsChanged(); render(); };
  }
  $('lChain').checked = prefs.chain;
  $('lChain').onchange = e => { prefs.chain = e.target.checked; save(); settingsChanged(); render(); };
  $('lFollow').checked = prefs.follow;
  $('lFollow').onchange = e => { prefs.follow = e.target.checked; save(); };

  reload(); // reads the timings of the chosen reciter
  drawReciters();
  $('lR').onchange = $('setReciter').onchange = e => { prefs.reciter = $('lR').value = $('setReciter').value = e.target.value; save(); drawDownloads(); reload(); };
  $('dlAll').ontoggle = drawDownloads;
  onDownloads(paintDownloads);
  loadDownloads().catch(e => console.warn('downloads', e));
  document.addEventListener('langchange', () => { const s = $('lS').value; fillSurahSelect($('lS')); $('lS').value = s; drawReciters(); drawDownloads(); render(); });

  document.addEventListener('langchange', paintTopbar);
  document.querySelectorAll('button[data-screen]').forEach(b => b.onclick = () => showScreen(b.dataset.screen));
  $('homeBtn').onclick = back;
  const toVerse = async () => {
    const { s, a } = player;
    showScreen('read');
    const p = core.vp[s - 1][a - 1];
    if (practice && !practice.pages.includes(p)) stopPractice(null);
    if (p !== page) await show(p);
    paintPlaying();
    stage.querySelector(`.card[data-v="${s}:${a}"]`)?.scrollIntoView({ block: 'center' });
  };
  $('miniInfo').onclick = toVerse;
  $('nowPage').onclick = toVerse;
  $('miniPlay').onclick = toggle;
  $('miniPrev').onclick = () => skip(-1);
  $('miniNext').onclick = () => skip(1);
  $('miniStop').onclick = stop;
  $('tfListen').onclick = () => { if (selected) playRange(selected.s, selected.a, surah(selected.s)[3], true); };
  wireBackground();
  onPlayer(render);
  showScreen(prefs.lang ? 'home' : 'lang');
}
