// Practice on the mushaf page: words of the passage are masked then uncovered.
import { core, surahName, verseIndex } from '../data.js';
import { $ } from '../dom.js';
import { tally } from '../parcours/log.js';
import { t } from '../i18n.js';
import { stop, toggleParts } from '../listen/player.js';
import { showScreen } from '../listen/screen.js';
import { alignUtterance } from './align.js';
import { showBar, wireBar } from './bar.js';
import { markButtons, nextPage, refreshMemo, verseChips, wireAdd } from './dashboard.js';
import { byPage, label, pagesOf, partVerses, span, surahsOf } from './passage.js';
import { hifz, store } from './store.js';
import { isListening, startVoice, stopVoice } from './voice.js';
import { isWhisperLoaded, isWhisperRecording, preloadWhisper, runWhisperTurn, stopWhisperRecording } from './whisper.js';
import { current } from '../reader/leaf.js';
import { page, setMode, setPage, show } from '../reader/pages.js';
import { closeTafsir } from '../reader/tafsir.js';
import { prefs } from '../state.js';
import { leafWrap, stage, toast } from '../ui/elements.js';

export let practice = null;
// "Révision libre": any page of the mushaf, without a passage chosen beforehand; nothing is counted nor kept but the page (prefs.revise)
const WHOLE = { u: 'page', p: 1, q: 604 };
const record = () => (practice.free ? WHOLE : hifz.items[practice.id]);
let useQuranAi = false;

function makeUtt() {
  return {
    id: null,
    startCursor: 0,
    baseStatus: {},
    baseHeard: {},
    baseOver: {},
    lastLen: 0,
    skipUtt: null,
    skipLen: 0,
  };
}

function resetVoiceProgress() {
  if (!practice) return;
  const prevId = practice.utt?.id || null;
  const prevLen = practice.utt?.lastLen || 0;
  practice.over = {};
  practice.vStatus = {};
  practice.vHeard = {};
  practice.vCursor = 0;
  practice.utt = { ...makeUtt(), skipUtt: prevId, skipLen: prevLen };
}

function advanceCursorPastManualReveals(words) {
  if (!practice || !words?.length) return;
  let moved = false;
  while (practice.vCursor < words.length && practice.over[words[practice.vCursor].id] === false) {
    practice.vCursor++;
    moved = true;
  }
  if (moved) restartVoiceAt(practice.vCursor);
}

// the voice is compared from this word on, forgetting what was said before
function restartVoiceAt(cursor) {
  const prevId = practice.utt?.id || null;
  const prevLen = practice.utt?.lastLen || 0;
  practice.vCursor = cursor;
  practice.utt = {
    ...makeUtt(),
    startCursor: cursor,
    baseStatus: { ...practice.vStatus },
    baseHeard: { ...practice.vHeard },
    baseOver: { ...practice.over },
    skipUtt: prevId,
    skipLen: prevLen,
  };
}

function syncVoiceButtons() {
  const vb = $('memoVoice');
  if (vb && !isListening() && !isWhisperRecording()) {
    vb.setAttribute('aria-pressed', 'false');
    vb.textContent = t('memoVoiceBtn');
  }
  const wb = $('memoWhisper');
  if (wb) {
    const ready = isWhisperLoaded();
    wb.setAttribute('aria-pressed', String(ready && useQuranAi));
    wb.textContent = ready ? t('memoWhisperBtn') : t('memoWhisperDlBtn');
  }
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
    vCursor: 0,
    utt: makeUtt(),
    reps: 0,
    from: document.body.dataset.screen,
  };
  document.body.classList.add('practising');
  $('memoBar').hidden = false;
  showScreen('read');
  stage.dataset.mode = 'memo';
  $('memoVerses').replaceChildren();
  $('memoMarks').replaceChildren(...(free ? [] : [markButtons()]));
  $('memoMarks').parentElement.hidden = $('memoRep').hidden = free; $('memoPick').hidden = !free;
  show(first);
}
// goes back to where the session was started
export function stopPractice(toScreen = practice?.from === 'today' ? 'today' : 'home') {
  if (!practice) return;
  if (isListening()) stopVoice();
  if (isWhisperRecording()) stopWhisperRecording();
  syncVoiceButtons();
  if (practice.free) setPage(prefs.page); // the reader is still where it was
  practice = null;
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
  if (!practice || !w || practice.vStatus?.[w.id] !== 'mis') return false;
  const heard = practice.vHeard?.[w.id] || '';
  const expected = w.n.dataset.ar || '';
  const hint = $('memoHint');
  if (!hint) return false;
  showBar();
  hint.hidden = false;
  hint.dir = document.documentElement.dir;
  hint.removeAttribute('lang');
  hint.textContent = heard
    ? `🟠 ${t('memoHeardLabel')} « ${heard} » · ${t('memoExpectedLabel')} « ${expected} »`
    : `🟠 ${t('memoExpectedLabel')} « ${expected} »`;
  return true;
}

export function togglePracticedWord(w) {
  if (!practice || !w) return;
  const nextHidden = !isHidden(w);
  practice.over[w.id] = nextHidden;
  if (!nextHidden) advanceCursorPastManualReveals(passageWords());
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
    const st = practice.vStatus?.[w.id];
    w.n.classList.toggle('hid', h);
    w.n.classList.toggle('v-ok', !h && st === 'ok');
    w.n.classList.toggle('v-mis', !h && st === 'mis');
    w.n.classList.toggle('v-err', !h && st === 'err');
    w.n.setAttribute('aria-label', h ? t('memoWordHidden') : st === 'mis' ? t('memoWordMis') : st === 'err' ? t('memoWordSkip') : t('memoWordVisible'));
  });
  const left = words.filter(isHidden).length, idx = practice.pages.indexOf(current.n);
  $('memoTitle').textContent = practice.free ? t('revise') : label(r);
  $('memoSub').textContent = practice.free ? `${t('pageWord')} ${current.n} · ${surahName(core.first[current.n - 1][0])} · ${t('memoMasked')(left)}` : `${t('pageWord')} ${current.n}${practice.pages.length > 1 ? ` (${idx + 1}/${practice.pages.length})` : ''} · ${t('memoMasked')(left)} · ${t('memoReps')(practice.reps)}`;
  $('memoNextPage').hidden = $('memoPrevPage').hidden = practice.pages.length < 2;
  $('memoNextPage').disabled = idx >= practice.pages.length - 1;
  $('memoPrevPage').disabled = idx <= 0;
  $('memoWord').textContent = !left && idx < practice.pages.length - 1 ? t('memoNextPage') : t('actNextWord');
  $('memoWord').disabled = !left && idx >= practice.pages.length - 1;
  $('memoVerse').disabled = !left;
  document.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.level === practice.level));
  $('memoBack').disabled = !lastShown(words);
  paintKnown();
  clearHint();
}
// a message about a misread word stays until the next one; the others go away when the microphone is off
function clearHint() {
  const box = $('memoHint');
  if (!isListening() && !isWhisperRecording() && !box.textContent.startsWith('🟠')) box.hidden = true;
}
export function turnPractice(d) {
  const next = practice.pages[practice.pages.indexOf(page) + d];
  if (next) show(next);
}
export function reveal(wholeVerse) {
  if (!practice || !current) return;
  const allWords = passageWords();
  const hidden = allWords.filter(isHidden);
  if (!hidden.length) return wholeVerse ? null : turnPractice(1);
  const chosen = wholeVerse ? hidden.filter(w => w.v === hidden[0].v) : [hidden[0]];
  chosen.forEach(w => { practice.over[w.id] = false; });
  advanceCursorPastManualReveals(allWords);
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
  if (practice.vCursor > w.i) restartVoiceAt(w.i);
  paintMask();
  w.n.scrollIntoView({ block: 'nearest' });
}
export function wireMemo() {
  wireAdd();
  wireBar();
  $('reviseGo').onclick = startFree;
  $('memoPick').onclick = () => $('navBtn').click(); // the index: page, surah, juz’
  document.addEventListener('langchange', () => { refreshMemo(); syncVoiceButtons(); if (practice) paintMask(); });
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
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshMemo(); else if (isListening()) stopVoice(); });
  refreshMemo();
  $('memoListen').onclick = async () => {
    const r = record();
    if (!r) return;
    // the microphone would hear the reciter, and the phone is silent while it listens
    if (isWhisperRecording()) stopWhisperRecording();
    if (isListening()) await stopVoice();
    syncVoiceButtons();
    if (!practice) return;
    const all = byPage(r) ? partVerses(r, page) : span(r); // page by page: the one on the screen
    toggleParts(surahsOf(all[0], all.at(-1)));
  };

  let lastPage = null;
  let fallbackUttSeq = 0;
  const checkFromWords = (primary, isFinal = false, candidates = null, uttId = null, source = 'live', job = null) => {
    // while the next page loads, results would be compared with the old one and turn the page twice
    if (!practice || !current || current.n !== page) return false;
    if (lastPage !== current.n) {
      lastPage = current.n;
      practice.vCursor = 0;
      // the phrase under way began on the previous page: its first words do not belong here
      practice.utt = { ...makeUtt(), skipUtt: practice.utt?.id || null, skipLen: practice.utt?.lastLen || 0 };
    }
    const words = passageWords();
    if (!words.length) return false;
    if (!practice.utt) practice.utt = makeUtt();

    const effectiveId = uttId || `${source}:${++fallbackUttSeq}`;
    let pool = Array.isArray(candidates) && candidates.length ? candidates : [primary || []];
    const curPrimaryLen = (pool[0] || []).length;

    // Slice off words already spoken before a manual reset/reveal within an ongoing continuous utterance
    if (practice.utt.skipUtt === effectiveId && practice.utt.skipLen > 0) {
      const cut = practice.utt.skipLen;
      pool = pool.map(arr => (Array.isArray(arr) ? arr.slice(cut) : [])).filter(a => a.length > 0);
      if (!pool.length) return false;
    }

    if (practice.utt.id !== effectiveId) {
      practice.utt = {
        id: effectiveId,
        startCursor: Math.min(practice.vCursor || 0, words.length),
        baseStatus: { ...(practice.vStatus || {}) },
        baseHeard: { ...(practice.vHeard || {}) },
        baseOver: { ...(practice.over || {}) },
        afterUnclear: practice.utt.unclear,
        lastLen: curPrimaryLen,
        skipUtt: practice.utt.skipUtt === effectiveId ? effectiveId : null,
        skipLen: practice.utt.skipUtt === effectiveId ? practice.utt.skipLen : 0,
      };
    } else {
      practice.utt.lastLen = curPrimaryLen;
    }

    if (practice.utt.startCursor >= words.length) {
      if (isListening()) stopVoice();
      if (isWhisperRecording()) stopWhisperRecording();
      syncVoiceButtons();
      return true;
    }

    const res = alignUtterance({
      words,
      startCursor: practice.utt.startCursor,
      baseStatus: practice.utt.baseStatus,
      baseHeard: practice.utt.baseHeard,
      baseOver: practice.utt.baseOver,
      candidates: pool,
      isFinal,
      source,
      ...(job && { known: practice.vStatus, judge: job.closed, continued: job.continued || practice.utt.afterUnclear }),
    });

    practice.utt.unclear = res.unclear;
    // a longer take of the same phrase may be heard less well: never cover again what was recited
    if (source === 'whisper' && res.cursor < practice.vCursor) return false;

    const changed =
      res.cursor !== practice.vCursor ||
      Object.keys(res.vStatus).length !== Object.keys(practice.vStatus || {}).length ||
      words.some(w => res.vStatus[w.id] !== practice.vStatus?.[w.id] || res.over[w.id] !== practice.over?.[w.id]);

    practice.vCursor = res.cursor;
    practice.vStatus = res.vStatus;
    practice.vHeard = res.vHeard;
    practice.over = res.over;

    if (changed) {
      paintMask();
      if (res.lastIndex >= 0 && words[res.lastIndex]) {
        words[res.lastIndex].n.scrollIntoView({ block: 'nearest' });
      }
    }

    if (res.cursor >= words.length) {
      // Auto-advance on multi-page memorisation passages, or stop mic cleanly at end of passage
      const pageIdx = practice.pages.indexOf(current.n);
      if (pageIdx >= 0 && pageIdx < practice.pages.length - 1) {
        turnPractice(1);
      } else {
        if (isListening()) stopVoice();
        if (isWhisperRecording()) stopWhisperRecording();
        syncVoiceButtons();
      }
      return true;
    }
    return false;
  };

  const vb = $('memoVoice');
  const wb = $('memoWhisper');
  const showHint = (msg, isAr = false) => {
    const hint = $('memoHint');
    hint.hidden = false;
    hint.dir = isAr ? 'rtl' : document.documentElement.dir;
    if (isAr) hint.lang = 'ar'; else hint.removeAttribute('lang');
    hint.textContent = msg;
  };

  if (vb) {
    vb.onclick = () => {
      if (!practice) return;
      if (useQuranAi && isWhisperLoaded()) {
        runWhisperTurn({
          onStatus: (status, info) => {
            if (status === 'recording') {
              vb.setAttribute('aria-pressed', 'true');
              vb.textContent = t('memoVoiceStop');
              showHint(t('memoWhisperRec'));
            } else if (status === 'loading') {
              vb.setAttribute('aria-pressed', 'true');
              vb.textContent = `↓ ${info || 0} %`;
              showHint(`${t('memoWhisperLoading')} ${info || 0} %`);
            } else {
              vb.setAttribute('aria-pressed', 'false');
              vb.textContent = t('memoVoiceBtn');
              if (info) showHint(info, true);
            }
          },
          onError: (kind, detail) => {
            vb.setAttribute('aria-pressed', 'false');
            vb.textContent = t('memoVoiceBtn');
            const base = kind === 'denied' ? t('memoVoiceDenied')
              : kind === 'model' ? t('memoWhisperModelErr')
                : kind === 'unavailable' ? t('memoVoiceNA')
                  : t('memoVoiceErr');
            showHint(detail ? `${base} (${detail})` : base);
          },
          onWords: (words, uttId, job) => checkFromWords(words, job.final, [words], uttId, 'whisper', job),
        });
        return;
      }
      if (!isListening()) stop(); // the reciter
      startVoice({
        onState: on => {
          vb.setAttribute('aria-pressed', String(on));
          vb.textContent = on ? t('memoVoiceStop') : t('memoVoiceBtn');
          if (on) showHint(t('memoVoiceLegend'));
        },
        onError: (kind, detail) => {
          const base = kind === 'denied' ? t('memoVoiceDenied') : kind === 'unavailable' ? t('memoVoiceNA') : t('memoVoiceErr');
          showHint(detail ? `${base} (${detail})` : base);
        },
        onWords: (primary, isFinal, candidates, uttId) => checkFromWords(primary, isFinal, candidates, uttId, 'live'),
      });
    };
  }

  if (wb) {
    syncVoiceButtons();
    wb.onclick = async () => {
      if (!practice) return;
      // Stop any active mic stream before switching voice engines
      if (isListening()) await stopVoice();
      if (isWhisperRecording()) stopWhisperRecording();
      syncVoiceButtons();

      if (isWhisperLoaded()) {
        useQuranAi = !useQuranAi;
        syncVoiceButtons();
        showHint(useQuranAi ? t('memoWhisperReady') : t('memoWhisperOffHint'));
        return;
      }
      wb.disabled = true;
      wb.textContent = '↓ 0 %';
      showHint(`${t('memoWhisperLoading')} 0 %`);
      try {
        await preloadWhisper(pct => {
          wb.textContent = `↓ ${pct} %`;
          showHint(`${t('memoWhisperLoading')} ${pct} %`);
        });
        useQuranAi = true;
        showHint(t('memoWhisperReady'));
      } catch {
        showHint(t('memoWhisperModelErr'));
      } finally {
        wb.disabled = false;
        syncVoiceButtons();
      }
    };
  }
}
