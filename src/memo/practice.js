// Practice on the mushaf page: words of the passage are masked then uncovered.
import { getPage, verseIndex, wordCut } from '../data.js';
import { $, el } from '../dom.js';
import { tally } from '../parcours/log.js';
import { t } from '../i18n.js';
import { stop, toggleParts } from '../listen/player.js';
import { showScreen } from '../listen/screen.js';
import { showBar, wireBar } from './bar.js';
import { markButtons, nextPage, refreshMemo, verseChips, wireAdd } from './dashboard.js';
import { closeEar, dropEar, follow, isListening, openEar, warmEar } from './ear/ear.js';
import { byPage, label, pagesOf, partVerses, span, surahsOf } from './passage.js';
import { hifz, store } from './store.js';
import { current } from '../reader/leaf.js';
import { page, setMode, setPage, show, surahsOn } from '../reader/pages.js';
import { closeTafsir } from '../reader/tafsir.js';
import { prefs, save } from '../state.js';
import { leafWrap, stage, toast } from '../ui/elements.js';

export let practice = null;
// "Révision libre": any page of the mushaf, without a passage chosen beforehand; nothing is counted nor kept but the page (prefs.revise)
const WHOLE = { u: 'page', p: 1, q: 604 };
const record = () => (practice.free ? WHOLE : hifz.items[practice.id]);

// what was recited is forgotten; the microphone, if it is open, listens from the top of the page
function resetVoiceProgress() {
  practice.over = {};
  practice.vStatus = {};
  practice.vHeard = {};
  keepHint = false;
  if (isListening()) followFrom(0);
}
function syncVoiceButton() {
  const b = $('memoVoice'), on = isListening();
  b.setAttribute('aria-pressed', String(on));
  b.textContent = t(on ? 'memoVoiceStop' : 'memoVoiceBtn');
}
export function startPractice(id) {
  const r = hifz.items[id];
  if (r) begin(r, id, r.lvl >= 3 ? 3 : r.lvl >= 1 ? 2 : 0, nextPage(r));
}
export const startFree = () => begin(WHOLE, null, 2, prefs.revise || prefs.page);
function begin(r, id, level, first) {
  const free = !id;
  $('memoDlg').close(); closeTafsir();
  stop(); // a recitation under way would turn the pages
  document.body.classList.remove('chrome-hidden');
  showBar();
  const pages = pagesOf(r);
  practice = {
    id,
    free,
    pages,
    level,
    seed: 1,
    over: {},
    vStatus: {},
    vHeard: {},
    reps: 0,
    from: document.body.dataset.screen,
  };
  document.body.classList.add('practising');
  $('memoBar').hidden = false;
  showScreen('read');
  stage.dataset.mode = 'memo';
  $('memoVerses').replaceChildren();
  $('memoMarks').replaceChildren(...(free ? [] : [markButtons()]));
  $('memoMarks').parentElement.hidden = $('memoRep').hidden = $('memoTitle').parentElement.hidden = free; $('memoPick').hidden = !free;
  show(first);
  if (prefs.recites) setTimeout(() => { if (practice) warmEar(); }, 600); // once the page is there
}
// goes back to where the session was started
export function stopPractice(toScreen = practice?.from === 'today' ? 'today' : 'home') {
  if (!practice) return;
  if (practice.free) setPage(prefs.page); // the reader is still where it was
  practice = null;
  closeEar();
  showBar();
  document.body.classList.remove('practising');
  $('memoBar').hidden = true;
  setMode(prefs.mode);
  if (toScreen) showScreen(toScreen);
}
// the words of the passage on the displayed page, in reading order
export function passageWords() {
  const r = record(), out = [], seen = new Set(), [from, to] = r ? span(r) : [];
  leafWrap.querySelectorAll('.ln .g').forEach(n => {
    const v = n.dataset.v, at = verseIndex(...v.split(':').map(Number)), inside = at >= from && at <= to;
    n.classList.toggle('dim', !inside);
    if (!inside || !n.querySelector('.wd')) return;
    const i = out.length;
    out.push({ n, v, id: current.n + ':' + i, i, ar: n.dataset.ar || '', first: !seen.has(v) });
    seen.add(v);
  });
  return out;
}
export function isHidden(w) {
  if (w.id in practice.over) return practice.over[w.id];
  if (practice.level === 1) return ((Math.imul(w.i + practice.seed * 31 + current.n, 2654435761) >>> 0) >>> 16) % 100 < 45;
  if (practice.level === 2) return !w.first;
  return practice.level === 3;
}
export function inspectPracticedWord(w) {
  if (practice.vStatus[w.id] !== 'mis') return false;
  const heard = practice.vHeard[w.id], expected = `${t('memoExpectedLabel')} « ${w.ar} »`;
  showBar();
  showHint([heard ? `${t('memoHeardLabel')} « ${heard} » · ${expected}` : expected], true);
  return true;
}

export function togglePracticedWord(w) {
  if (!practice || !w) return;
  practice.over[w.id] = !isHidden(w);
  paintMask();
}

export function paintMask() {
  if (!practice || !current) return;
  const r = record();
  if (!r) return stopPractice(); // removed on another device
  if (!practice.pages.includes(current.n)) return;
  const words = passageWords();
  words.forEach(w => {
    const h = isHidden(w);
    const st = practice.vStatus[w.id];
    w.n.classList.toggle('hid', h);
    w.n.classList.toggle('v-ok', !h && st === 'ok');
    w.n.classList.toggle('v-near', !h && st === 'near');
    w.n.classList.toggle('v-mis', !h && st === 'mis');
    w.n.classList.toggle('v-err', !h && st === 'err');
    w.n.setAttribute('aria-label', t(h ? 'memoWordHidden' : st === 'mis' ? 'memoWordMis' : st === 'err' ? 'memoWordSkip' : 'memoWordVisible'));
  });
  const left = words.filter(isHidden).length, idx = practice.pages.indexOf(current.n);
  if (practice.free) {
    const surahs = surahsOn(current.n), at = `${t('pageWord').toLowerCase()} ${current.n}`;
    $('memoSurahs').textContent = surahs; $('memoPage').textContent = ` · ${at}`;
    $('memoFree').textContent = `${t('revise')} · ${t('memoMasked')(left)}`;
    $('memoPick').setAttribute('aria-label', `${surahs}, ${at}. ${t('revisePick')}`);
  } else $('memoTitle').textContent = label(r);
  $('memoSub').textContent = practice.free ? '' : `${t('pageWord')} ${current.n}${practice.pages.length > 1 ? ` (${idx + 1}/${practice.pages.length})` : ''} · ${t('memoMasked')(left)} · ${t('memoReps')(practice.reps)}`;
  $('memoNextPage').hidden = $('memoPrevPage').hidden = practice.pages.length < 2;
  $('memoNextPage').disabled = idx >= practice.pages.length - 1;
  $('memoPrevPage').disabled = idx <= 0;
  $('memoWord').textContent = !left && idx < practice.pages.length - 1 ? t('memoNextPage') : t('actNextWord');
  $('memoWord').disabled = !left && idx >= practice.pages.length - 1;
  $('memoVerse').disabled = !left;
  document.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.level === practice.level));
  $('memoBack').disabled = !lastShown(words);
  paintKnown();
  if (!isListening() && !keepHint) $('memoHint').hidden = true;
}
// What the session has to say, under the choice of the level. While the microphone is open: the meaning of the colours.
let keepHint = false; // it stays once the microphone is closed: what was heard instead of a word, or the end of a recitation
function showHint(parts, keep = false) {
  keepHint = keep;
  $('memoHint').replaceChildren(...parts);
  $('memoHint').hidden = false;
}
const mark = (kind, text) => el('span', 'mark v-' + kind, text); // coloured as the words of the page

export function turnPractice(d) {
  const next = practice.pages[practice.pages.indexOf(page) + d];
  if (next) show(next);
}
export function reveal(wholeVerse) {
  if (!practice || !current) return;
  const hidden = passageWords().filter(isHidden);
  if (!hidden.length) return wholeVerse ? null : turnPractice(1);
  const chosen = wholeVerse ? hidden.filter(w => w.v === hidden[0].v) : [hidden[0]];
  chosen.forEach(w => { practice.over[w.id] = false; });
  paintMask();
  chosen[chosen.length - 1].n.scrollIntoView({ block: 'nearest' });
}
// the verses or pages of the passage, to mark the ones that are known
function paintKnown() {
  if (practice.free) return;
  const chips = verseChips(practice.id), old = $('memoVerses').firstChild, left = old?.scrollLeft || 0;
  $('memoVerses').replaceChildren(chips);
  if (byPage(hifz.items[practice.id])) chips.querySelector(`[data-page="${page}"]`)?.setAttribute('aria-current', 'page');
  if (old) chips.scrollLeft = left;
  else (chips.querySelector('[aria-current]') || chips.querySelector('button:not([data-state=ok])'))?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
// covers again the last word uncovered on this page
const lastShown = words => words.findLast(w => practice.over[w.id] === false);
export function hideLast() {
  if (!practice || !current) return;
  const words = passageWords(), w = lastShown(words);
  if (!w) return;
  delete practice.over[w.id];
  if (!isHidden(w)) practice.over[w.id] = true;
  delete practice.vStatus[w.id];
  delete practice.vHeard[w.id];
  if (isListening()) followFrom(w.i); // it is going to be said again
  paintMask();
  w.n.scrollIntoView({ block: 'nearest' });
}
/* ---------- "Réciter": the words uncover as they are said (ear/) ---------- */
// the words of the passage on page p, numbered as in passageWords(), without the page being drawn
async function wordsOn(p) {
  const [from, to] = span(record()), seen = new Set(), out = [];
  for (const [kind, words] of (await getPage(p)).l) {
    if (kind !== 't') continue;
    for (const [s, a, glyphs, text] of words) {
      const v = `${s}:${a}`, at = verseIndex(s, a);
      if (at < from || at > to || !wordCut(glyphs, text)) continue;
      out.push({ id: `${p}:${out.length}`, ar: text.replace(/[٠-٩\s]+/g, ''), first: !seen.has(v), opens: !seen.has(v) && a === 1 && s !== 1 && s !== 9 }); // opens: the basmala may be said before
      seen.add(v);
    }
  }
  return out;
}
// a recitation goes over the page: the pages around this one are followed too
async function around(p) {
  const i = practice.pages.indexOf(p);
  return (await Promise.all(practice.pages.slice(Math.max(0, i - 1), i + 2).map(wordsOn))).flat();
}
const pageOf = id => +id.split(':')[0];
let turned = 0; // the page the voice has just turned to
async function followFrom(i, goOn = false) {
  const p = page, words = await around(p);
  if (practice && page === p) follow(words, Math.max(0, words.findIndex(w => pageOf(w.id) === p)) + i, goOn);
}
let ending = 0;
function heard({ said, at }) {
  if (!practice) return;
  for (const { id, verdict, heard: letters } of said) {
    if (!verdict) { for (const kept of [practice.vStatus, practice.vHeard, practice.over]) delete kept[id]; continue; } // it was not that one, after all
    // uncovered by hand, then not said: that is no mistake
    if (verdict === 'err' && practice.over[id] === false && !practice.vStatus[id]) continue;
    practice.vStatus[id] = verdict;
    practice.vHeard[id] = letters;
    practice.over[id] = false;
  }
  const words = current.n === page ? passageWords() : [];
  if (said.length) {
    paintMask();
    words.findLast(w => said.some(x => x.verdict && x.id === w.id))?.n.scrollIntoView({ block: 'nearest' });
  }
  clearTimeout(ending);
  if (!isListening()) return;
  const done = words.length && !['mis', undefined].includes(practice.vStatus[words.at(-1).id]); // wrong: it may be said again
  if (at && pageOf(at) > page) {
    // three words of the next page: the end of this one was jumped over
    if (done || Object.keys(practice.vStatus).filter(id => pageOf(id) === pageOf(at)).length >= 3) { turned = pageOf(at); show(turned); }
  } else if (done && !at) ending = setTimeout(closeEar, 2500); // the end of the passage; the last word is still listened to
}
// the end of a recitation: how many words were right, and the others
function recap() {
  if (!practice) return;
  const all = Object.values(practice.vStatus), count = kind => all.filter(x => x === kind).length;
  const parts = [['ok', 'memoCountOk'], ['near', 'memoCountNear'], ['mis', 'memoCountMis'], ['err', 'memoCountErr']].filter(([kind]) => count(kind)).flatMap(([kind, key]) => [mark(kind, t(key)(count(kind))), ' ']);
  showHint(parts.length ? parts : [t('memoNothingHeard')], true);
}
const FAILURES = { denied: 'memoVoiceDenied', unavailable: 'memoVoiceNA', failed: 'memoVoiceErr' };
async function recite() {
  if (isListening()) return closeEar();
  stop(); // the reciter
  const p = page, here = await wordsOn(p);
  // from the first word that is neither recited nor uncovered; a passage recited to its end starts again
  let from = here.findLastIndex(w => practice.vStatus[w.id]) + 1;
  while (from < here.length && practice.over[here[from].id] === false) from++;
  if (from === here.length && p === practice.pages.at(-1)) { resetVoiceProgress(); paintMask(); from = 0; }
  const words = await around(p);
  if (!practice || page !== p) return;
  openEar(words, words.findIndex(w => pageOf(w.id) === p) + from, {
    state(now) {
      syncVoiceButton();
      if (now === 'closed') return clearTimeout(ending);
      if (!prefs.recites) { prefs.recites = true; save(); }
      showHint([t(now === 'loading' ? 'memoVoiceWait' : 'memoVoiceGo'), ' ', mark('ok', t('memoOk')), ' ', mark('near', t('memoNear')), ' ', mark('mis', t('memoMis')), ' ', mark('err', t('memoErr'))]);
    },
    read: heard,
    end: recap,
    error: kind => { if (practice) showHint([t(FAILURES[kind])], true); },
  });
}
export function wireMemo() {
  wireAdd();
  wireBar();
  $('reviseGo').onclick = startFree;
  $('memoPick').onclick = () => $('navBtn').click(); // the index: page, surah, juz’
  document.addEventListener('langchange', () => { refreshMemo(); syncVoiceButton(); if (practice) paintMask(); });
  if ($('memoMenu')) $('memoMenu').onclick = () => { if (practice) stopPractice(); else showScreen('home'); };
  $('memoNextPage').onclick = () => turnPractice(1);
  $('memoPrevPage').onclick = () => turnPractice(-1);
  $('memoWord').onclick = () => reveal(false);
  $('memoVerse').onclick = () => reveal(true);
  $('memoAgain').onclick = () => { resetVoiceProgress(); practice.seed++; paintMask(); };
  $('memoBack').onclick = hideLast;
  $('memoRep').onclick = () => {
    const r = hifz.items[practice.id];
    if (!r) return stopPractice();
    practice.reps++;
    resetVoiceProgress();
    practice.seed++;
    store(practice.id, { ...r, reps: (r.reps || 0) + 1 });
    tally({ h: 1 });
    paintMask();
  };
  document.querySelectorAll('[data-level]').forEach(b => b.onclick = () => {
    practice.level = +b.dataset.level;
    resetVoiceProgress();
    paintMask();
  });
  document.addEventListener('memochange', () => { if (practice && hifz.items[practice.id]) paintKnown(); });
  document.addEventListener('acquired', () => { if (practice) toast(t('passageKnown')); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshMemo(); else if (isListening()) closeEar(); else dropEar(); });
  $('memoVoice').onclick = recite;
  document.addEventListener('page', () => { if (practice && isListening()) followFrom(0, page === turned); turned = 0; });
  refreshMemo();
  $('memoListen').onclick = () => {
    const r = record();
    if (!r) return;
    closeEar(); // the microphone would hear the reciter
    const all = byPage(r) ? partVerses(r, page) : span(r); // page by page: the one on the screen
    toggleParts(surahsOf(all[0], all.at(-1)));
  };
}
