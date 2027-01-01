// Practice on the mushaf page: words of the passage are masked then uncovered.
import { getPage, verseIndex, wordCut } from '../data.js';
import { $, el } from '../dom.js';
import { t } from '../i18n.js';
import { stop, toggleParts } from '../listen/player.js';
import { showScreen } from '../listen/screen.js';
import { showBar, wireBar } from './bar.js';
import { dayText, doneShort, nextPage, offerNext, openKnow, openPage, refreshMemo, wireAdd, wireKnow } from './dashboard.js';
import { closeEar, dropEar, follow, isListening, openEar, warmEar } from './ear/ear.js';
import { byPage, label, pagesOf, partVerses, span, surahsOf } from './passage.js';
import { hifz } from './store.js';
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
  if (r) begin(r, id, nextPage(r));
}
export const startFree = () => begin(WHOLE, null, prefs.revise || prefs.page);
// The same session for both: the same buttons at the same place, every word visible to begin with.
function begin(r, id, first) {
  const free = !id;
  closeTafsir();
  stop(); // a recitation under way would turn the pages
  document.body.classList.remove('chrome-hidden');
  showBar();
  const pages = pagesOf(r);
  practice = {
    id,
    free,
    pages,
    level: 0,
    over: {},
    vStatus: {},
    vHeard: {},
    from: practice ? practice.from : document.body.dataset.screen, // gone on with the next verses: back to where it all began
  };
  document.body.classList.add('practising');
  $('memoBar').hidden = false;
  showScreen('read');
  stage.dataset.mode = 'memo';
  show(first);
  if (prefs.recites) setTimeout(() => { if (practice) warmEar(); }, 600); // once the page is there
}
// goes back to where the session was started
export function stopPractice(toScreen = ['home', 'today'].includes(practice?.from) ? practice.from : 'hifz') {
  if (!practice) return;
  setPage(prefs.page); // the reader is still where it was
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
  return practice.level === 2 || (practice.level === 1 && !w.first); // 1: all but the first word of each verse
}
function inspectPracticedWord(w) {
  if (practice.vStatus[w.id] !== 'mis') return false;
  const heard = practice.vHeard[w.id], expected = `${t('memoExpectedLabel')} « ${w.ar} »`;
  showBar();
  showHint([heard ? `${t('memoHeardLabel')} « ${heard} » · ${expected}` : expected], true);
  return true;
}

// back to what the choice hides, or all of them if it hides none; they are going to be said again
function cover(words) {
  for (const w of words) for (const kept of [practice.over, practice.vStatus, practice.vHeard]) delete kept[w.id];
  if (!words.some(isHidden)) words.forEach(w => { practice.over[w.id] = true; });
  if (isListening()) followFrom(words[0].i);
}
const uncover = words => words.forEach(w => { practice.over[w.id] = false; });
/** A touch on the page, x from the left: on a word, uncovers or covers it; on the number of a verse, the whole verse. */
export function touchPracticed(n, x) {
  const words = passageWords(), box = n.querySelector('.wd')?.getBoundingClientRect(), w = words.find(k => k.n === n);
  const touched = !box || x < box.left - 1 ? words.filter(k => k.v === n.dataset.v) : w ? [w] : [];
  if (!touched.length || (touched[0] === w && inspectPracticedWord(w))) return;
  if (touched.some(isHidden)) uncover(touched); else cover(touched);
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
  const what = practice.free || (r.u === 'page' && r.p === r.q) ? surahsOn(current.n) : label(r), at = `${t('pageWord')} ${current.n}`;
  $('memoTitle').textContent = what;
  $('memoSub').textContent = `${at} · ${practice.free ? t('revise') : doneShort(r)}`;
  const now = practice.free ? '' : dayText(r); // the verses or the page of the day, as on the line that opened it
  $('memoDay').textContent = now; $('memoDay').hidden = !now;
  $('memoPick').setAttribute('aria-label', `${[what, now, at].filter(Boolean).join(', ')}. ${t(practice.free ? 'revisePick' : 'passagePick')}`);
  $('memoNextPage').disabled = idx >= practice.pages.length - 1;
  $('memoPrevPage').disabled = idx <= 0;
  const again = !left && practice.level > 0; // everything is uncovered: the same button covers it all again
  $('memoWord').lastElementChild.textContent = t(again ? 'actAgain' : 'actNextWord');
  $('memoWord').disabled = !left && !again;
  document.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.level === practice.level));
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
let last = 0; // when the last word of the page was uncovered: a touch too many just after must not cover them all
export function reveal() {
  if (!practice || !current) return;
  const [next, ...others] = passageWords().filter(isHidden);
  if (!next) return Date.now() - last > 700 && practice.level > 0 ? coverAll() : null;
  uncover([next]);
  if (!others.length) last = Date.now();
  paintMask();
  next.n.scrollIntoView({ block: 'nearest' });
}
function coverAll() {
  resetVoiceProgress();
  paintMask();
}
// covers again the last word uncovered on this page
export function hideLast() {
  if (!practice || !current) return;
  const w = passageWords().findLast(x => practice.over[x.id] === false);
  if (!w) return;
  cover([w]);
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
  wireKnow();
  wireBar();
  $('reviseGo').onclick = startFree;
  $('memoPick').onclick = () => { if (practice.free) $('navBtn').click(); else $('hubMemo').click(); }; // the index, or the list of the passages
  document.addEventListener('langchange', () => { refreshMemo(); syncVoiceButton(); if (practice) paintMask(); });
  $('memoNextPage').onclick = () => turnPractice(1);
  $('memoPrevPage').onclick = () => turnPractice(-1);
  $('memoWord').onclick = reveal;
  $('memoKnow').onclick = () => { closeEar(); if (practice.free) openPage(page); else openKnow(practice.id); };
  document.querySelectorAll('[data-level]').forEach(b => b.onclick = () => {
    practice.level = +b.dataset.level;
    coverAll();
  });
  document.addEventListener('memochange', () => { if (practice && !practice.free) paintMask(); });
  // once the window where it was said has closed; in a free revision, the next page is under the arrow
  document.addEventListener('acquired', e => { if (practice?.free) toast(t('passageKnown')); else setTimeout(() => offerNext(e.detail)); });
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
