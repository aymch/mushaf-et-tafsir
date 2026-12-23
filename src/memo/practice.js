// Practice on the mushaf page: words of the passage are masked then uncovered.
import { markActive } from '../today/store.js';
import { core, getTr, surah, verseIndex } from '../data.js';
import { $, } from '../dom.js';
import { t } from '../i18n.js';
import { toggleRange } from '../listen/player.js';
import { showScreen } from '../listen/screen.js';
import { STEPS, day, fillForm, fillSurahSelect, label, niceDay, openMemo, pageRange, refreshMemo } from './dashboard.js';
import { hifz, store } from './store.js';
import { isListening, startVoice, stopVoice, wordsMatch } from './voice.js';
import { isWhisperLoaded, isWhisperRecording, preloadWhisper, runWhisperTurn, stopWhisperRecording } from './whisper.js';
import { current, fit } from '../reader/leaf.js';
import { page, setMode, show } from '../reader/pages.js';
import { closeTafsir } from '../reader/tafsir.js';
import { prefs } from '../state.js';
import { RTL, leafWrap, stage } from '../ui/elements.js';

export let practice = null;
let useQuranAi = false;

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
  if (!r) return;
  $('memoDlg').close(); closeTafsir();
  const pages = [...new Set(core.vp[r.s - 1].slice(r.a - 1, r.b))];
  practice = { id, pages, level: r.lvl >= 3 ? 3 : r.lvl >= 1 ? 2 : 0, seed: 1, over: {}, vStatus: {}, vHeard: {}, vCursor: 0, reps: 0, sense: false };
  document.body.classList.add('practising');
  $('memoBar').hidden = false;
  stage.dataset.mode = 'memo';
  show(pages[0]);
}
export function stopPractice() {
  if (!practice) return;
  if (isListening()) stopVoice();
  if (isWhisperRecording()) stopWhisperRecording();
  syncVoiceButtons();
  practice = null;
  document.body.classList.remove('practising');
  $('memoBar').hidden = true;
  setMode(prefs.mode);
}
// the words of the passage on the displayed page, in reading order
export function passageWords() {
  const r = hifz.items[practice.id], out = [], seen = new Set();
  leafWrap.querySelectorAll('.ln .g').forEach(n => {
    const [s, a] = n.dataset.v.split(':').map(Number);
    const inside = r && s === r.s && a >= r.a && a <= r.b;
    n.classList.toggle('dim', !inside);
    if (!inside || !n.querySelector('.wd')) return;
    const i = out.length;
    out.push({ n, a, id: current.n + ':' + i, i, first: !seen.has(a) });
    seen.add(a);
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
  hint.hidden = false;
  hint.dir = document.documentElement.dir;
  hint.removeAttribute('lang');
  hint.textContent = heard
    ? `🟠 ${t('memoHeardLabel')} « ${heard} » · ${t('memoExpectedLabel')} « ${expected} »`
    : `🟠 ${t('memoExpectedLabel')} « ${expected} »`;
  return true;
}

export function paintMask() {
  if (!practice || !current) return;
  const r = hifz.items[practice.id];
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
  $('memoTitle').textContent = label(r);
  $('memoSub').textContent = `${t('pageWord')} ${current.n}${practice.pages.length > 1 ? ` (${idx + 1}/${practice.pages.length})` : ''} · ${t('memoMasked')(left)} · ${t('memoReps')(practice.reps)}`;
  $('memoNextPage').hidden = $('memoPrevPage').hidden = practice.pages.length < 2;
  $('memoNextPage').disabled = idx >= practice.pages.length - 1;
  $('memoPrevPage').disabled = idx <= 0;
  $('memoWord').textContent = !left && idx < practice.pages.length - 1 ? t('memoNextPage') : t('actNextWord');
  $('memoWord').disabled = !left && idx >= practice.pages.length - 1;
  $('memoVerse').disabled = !left;
  document.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.level === practice.level));
  paintSense(words);
}
async function paintSense(words) {
  const box = $('memoHint'), r = hifz.items[practice.id];
  $('memoSense').setAttribute('aria-pressed', practice.sense);
  if (!practice.sense) { box.hidden = true; return; }
  const w = words.find(isHidden) || words[0];
  if (!w) return;
  const tr = await getTr();
  if (!practice || !practice.sense) return;
  const info = core.tr.find(t => t.id === prefs.tr);
  box.lang = info.lang; box.dir = RTL.has(info.lang) ? 'rtl' : 'ltr';
  box.textContent = `${w.a}. ${tr[verseIndex(r.s, w.a)]}`;
  box.hidden = false;
}
export function turnPractice(d) {
  const next = practice.pages[practice.pages.indexOf(page) + d];
  if (next) show(next);
}
export function reveal(wholeVerse) {
  if (!practice || !current) return;
  const hidden = passageWords().filter(isHidden);
  if (!hidden.length) return wholeVerse ? null : turnPractice(1);
  const chosen = wholeVerse ? hidden.filter(w => w.a === hidden[0].a) : [hidden[0]];
  chosen.forEach(w => { practice.over[w.id] = false; });
  paintMask();
  chosen[chosen.length - 1].n.scrollIntoView({ block: 'nearest' });
}
function rate(kind) {
  const r = hifz.items[practice.id];
  if (!r) return stopPractice();
  const lvl = kind === 'good' ? Math.min(STEPS.length, r.lvl + 1) : kind === 'again' ? 0 : r.lvl;
  const wait = kind === 'good' ? STEPS[lvl - 1] : kind === 'hard' ? 1 : 0;
  const next = { ...r, lvl, due: day(wait), last: day(), n: (r.n || 0) + 1 };
  const id = practice.id;
  stopPractice();
  store(id, next);
  markActive();
  openMemo(t('memoNextReview')(label(next), niceDay(next.due)));
}
export function wireMemo() {
  fillSurahSelect($('mS'));
  document.addEventListener('langchange', () => { fillSurahSelect($('mS')); refreshMemo(); syncVoiceButtons(); if (practice) paintMask(); });
  $('memoBtn').onclick = () => openMemo();
  if ($('memoMenu')) $('memoMenu').onclick = () => { stopPractice(); showScreen('home'); };
  if ($('memoDlgMenu')) $('memoDlgMenu').onclick = () => { $('memoDlg').close(); showScreen('home'); };
  $('mS').onchange = () => { const s = +$('mS').value; fillForm(s, 1, Math.min(5, surah(s)[3])); };
  $('mPage').onclick = () => {
    let s = +$('mS').value, range = pageRange(s);
    if (!range) { s = core.first[page - 1][0]; range = pageRange(s); }
    fillForm(s, ...range);
  };
  $('memoForm').onsubmit = e => {
    e.preventDefault();
    const s = +$('mS').value, a = +$('mA').value, b = +$('mB').value;
    if (!(Number.isInteger(a) && Number.isInteger(b) && a >= 1 && a <= b && b <= surah(s)[3])) {
      $('memoNote').hidden = false;
      $('memoNote').textContent = t('memoInvalidRange')(surah(s)[3]);
      $('memoNote').scrollIntoView({ block: 'nearest' });
      return;
    }
    const id = `${s}-${a}-${b}`;
    if (!hifz.items[id]) store(id, { s, a, b, lvl: 0, due: day(), last: '', n: 0, reps: 0 });
    startPractice(id);
  };
  $('memoNextPage').onclick = () => turnPractice(1);
  $('memoPrevPage').onclick = () => turnPractice(-1);
  $('memoWord').onclick = () => reveal(false);
  $('memoVerse').onclick = () => reveal(true);
  $('memoAgain').onclick = () => { practice.over = {}; practice.vStatus = {}; practice.vHeard = {}; practice.vCursor = 0; practice.seed++; paintMask(); };
  $('memoSense').onclick = () => { practice.sense = !practice.sense; paintMask(); fit(); };
  $('memoRep').onclick = () => {
    const r = hifz.items[practice.id];
    if (!r) return stopPractice();
    practice.reps++; practice.over = {}; practice.vStatus = {}; practice.vHeard = {}; practice.vCursor = 0; practice.seed++;
    store(practice.id, { ...r, reps: (r.reps || 0) + 1 });
    paintMask();
  };
  document.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { practice.level = +b.dataset.level; practice.over = {}; practice.vStatus = {}; practice.vHeard = {}; practice.vCursor = 0; paintMask(); });
  document.querySelectorAll('[data-rate]').forEach(b => b.onclick = () => rate(b.dataset.rate));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshMemo(); });
  refreshMemo();
  $('memoListen').onclick = () => {
    const r = hifz.items[practice.id];
    if (r) toggleRange(r.s, r.a, r.b);
  };
  // Reset voice cursor when switching pages inside a multi-page passage.
  let lastPage = null;
  const checkFromWords = (primary, isFinal = false, candidates = null) => {
    if (!practice || !current) return false;
    if (lastPage !== current.n) { lastPage = current.n; practice.vCursor = 0; }
    const words = passageWords();
    if (!words.length) return false;
    if (!practice.vStatus) practice.vStatus = {};
    if (!practice.vHeard) practice.vHeard = {};

    let cursor = Math.min(practice.vCursor || 0, words.length);
    if (cursor >= words.length) {
      if (isListening()) stopVoice();
      return true;
    }

    const pool = Array.isArray(candidates) && candidates.length ? candidates : [primary];
    const spokenList = pool[0] || [];
    let changed = false;
    let matchedAny = false;
    let lastNode = null;
    let unmatched = [];

    // Try matching words sequentially from the current expected position (works in Visible AND masked modes).
    for (let si = 0; si < spokenList.length && cursor < words.length; si++) {
      const altWords = pool.map(c => c[si]).filter(Boolean);
      const win = words.slice(cursor, cursor + 4);
      const hitIdx = win.findIndex(w => altWords.some(sp => wordsMatch(sp, w.n.dataset.ar)));
      if (hitIdx >= 0) {
        // Words before the match: ORANGE (mispronounced) if user spoke something unmatched, RED if skipped completely.
        for (let k = 0; k < hitIdx; k++) {
          const missed = win[k];
          if (practice.vStatus[missed.id] !== 'ok') {
            if (unmatched.length > 0) {
              practice.vStatus[missed.id] = 'mis';
              practice.vHeard[missed.id] = unmatched.shift();
            } else {
              practice.vStatus[missed.id] = 'err';
              delete practice.vHeard[missed.id];
            }
            practice.over[missed.id] = false;
            changed = true;
          }
        }
        unmatched = [];
        const target = win[hitIdx];
        practice.vStatus[target.id] = 'ok';
        delete practice.vHeard[target.id];
        practice.over[target.id] = false;
        lastNode = target.n;
        cursor += hitIdx + 1;
        changed = true;
        matchedAny = true;
      } else if (spokenList[si]) {
        unmatched.push(spokenList[si]);
      }
    }

    // On a final utterance / Whisper turn where nothing matched, uncover the expected word in ORANGE with what was heard.
    if (isFinal && !matchedAny && spokenList.length && cursor < words.length) {
      const expected = words[cursor];
      if (practice.vStatus[expected.id] !== 'ok') {
        practice.vStatus[expected.id] = 'mis';
        practice.vHeard[expected.id] = spokenList.slice(0, 3).join(' ');
        practice.over[expected.id] = false;
        lastNode = expected.n;
        cursor++;
        changed = true;
      }
    }

    practice.vCursor = cursor;
    if (changed) {
      paintMask();
      lastNode?.scrollIntoView({ block: 'nearest' });
    }
    return cursor >= words.length;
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
            } else if (status === 'thinking') {
              vb.setAttribute('aria-pressed', 'true');
              vb.textContent = '…';
              showHint(t('memoWhisperThink'));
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
          onWords: words => checkFromWords(words, true),
        });
        return;
      }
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
        onWords: checkFromWords,
      });
    };
  }

  if (wb) {
    syncVoiceButtons();
    wb.onclick = async () => {
      if (!practice) return;
      if (isWhisperLoaded()) {
        useQuranAi = !useQuranAi;
        syncVoiceButtons();
        showHint(useQuranAi ? t('memoWhisperReady') : t('memoWhisperOffHint'));
        return;
      }
      wb.disabled = true;
      wb.textContent = '⬇ 0 %';
      showHint(`${t('memoWhisperLoading')} 0 %`);
      try {
        await preloadWhisper(pct => {
          wb.textContent = `⬇ ${pct} %`;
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
