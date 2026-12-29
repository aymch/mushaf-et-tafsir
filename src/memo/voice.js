// Arabic voice recognition (ar-SA) to track Hifdh recitation silently in the background.
// Never opens Google's popup dialog on Android (uses popup: false with persistent listeners,
// onEndOfSpeech -> onResults synchronization, and an isListening() watchdog so pauses never kill the mic).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { normalizeAr, skeletonAr, wordSimilarity, wordsMatch } from './align.js';

export { normalizeAr, skeletonAr, wordSimilarity, wordsMatch };

// Android plays a beep each time the recognition starts, that is after every pause: no sound while it listens (HushPlugin.java)
const Hush = registerPlugin('Hush');
const hush = on => (Capacitor.getPlatform() === 'android' ? withTimeout(Hush.set({ on }), 500) : null);

let wantListening = false;
let sessionGen = 0;
let nativeUtt = 0;
let webRec = null;
let nativeHandles = [];
let watchdogTimer = 0;
let finalWaitTimer = 0;
let restartTimer = 0;
let awaitingFinal = false;
let startingNative = false;
let lastNativeStartAt = 0;
let lastPartialWords = [];
let errorStreak = 0;
let activeCallbacks = null;

export const isListening = () => wantListening;

function emitState(on) {
  const cb = activeCallbacks?.onState;
  if (!on && !wantListening) activeCallbacks = null;
  try { cb?.(on); } catch {}
}

function withTimeout(promise, ms = 1000) {
  return Promise.race([
    promise.catch(() => null),
    new Promise(resolve => setTimeout(() => resolve(null), ms)),
  ]);
}

async function clearNativeListeners() {
  const old = nativeHandles;
  nativeHandles = [];
  for (const h of old) {
    try { await withTimeout(h.remove(), 350); } catch {}
  }
  try { await withTimeout(SpeechRecognition.removeAllListeners(), 350); } catch {}
}

function scheduleNativeStart(gen, delayMs = 120) {
  if (!wantListening || gen !== sessionGen) return;
  clearTimeout(restartTimer);
  restartTimer = setTimeout(() => {
    restartTimer = 0;
    if (!wantListening || gen !== sessionGen) return;
    launchNativeStart(gen);
  }, delayMs);
}

async function launchNativeStart(gen) {
  if (!wantListening || gen !== sessionGen || startingNative) return;
  startingNative = true;
  awaitingFinal = false;
  lastNativeStartAt = Date.now();
  try {
    await SpeechRecognition.start({
      language: 'ar-SA',
      maxResults: 5,
      partialResults: true,
      popup: false,
    });
    lastNativeStartAt = Date.now();
  } catch (e) {
    const msg = String(e?.message || e || '');
    if (!wantListening || gen !== sessionGen) return;
    errorStreak++;
    if (errorStreak >= 6) {
      const errCb = activeCallbacks?.onError;
      await stopVoice();
      errCb?.('error', msg);
      return;
    }
    scheduleNativeStart(gen, 550);
  } finally {
    startingNative = false;
  }
}

async function beginNativeSession(gen) {
  const { onError } = activeCallbacks || {};
  const avail = await SpeechRecognition.available().catch(() => null);
  if (avail && avail.available === false) {
    wantListening = false;
    emitState(false);
    return onError?.('unavailable', 'Utilisez Voix Coran (intégré)');
  }
  const perm = await SpeechRecognition.checkPermissions().catch(() => null);
  if (perm?.speechRecognition !== 'granted') {
    const req = await SpeechRecognition.requestPermissions().catch(e => ({ error: e?.message }));
    if (req?.speechRecognition !== 'granted') {
      wantListening = false;
      emitState(false);
      return onError?.('denied', req?.error || 'Permission micro refusée');
    }
  }
  if (!wantListening || gen !== sessionGen) return;

  await clearNativeListeners();
  if (!wantListening || gen !== sessionGen) return;

  nativeUtt++;
  lastPartialWords = [];
  awaitingFinal = false;

  const hPartial = await SpeechRecognition.addListener('partialResults', data => {
    if (!wantListening || gen !== sessionGen) return;
    errorStreak = 0;
    const list = Array.isArray(data?.matches) ? data.matches : [];
    const candidates = list
      .map(p => String(p || '').split(/\s+/).filter(Boolean))
      .filter(a => a.length > 0);
    if (!candidates.length) return;

    const cur = candidates[0];
    // Detect if Android DICTATION_MODE reset its buffer for a brand-new phrase without stopping
    if (!awaitingFinal && lastPartialWords.length >= 3 && cur.length === 1 && !wordsMatch(cur[0], lastPartialWords[0])) {
      nativeUtt++;
    }
    lastPartialWords = cur;

    // When onEndOfSpeech (listeningState: 'stopped') already fired, this event is Android's final onResults()
    const isFinal = awaitingFinal;
    const uttId = `n:${gen}:${nativeUtt}`;
    activeCallbacks?.onWords?.(candidates[0], isFinal, candidates, uttId);

    if (isFinal) {
      awaitingFinal = false;
      clearTimeout(finalWaitTimer);
      finalWaitTimer = 0;
      lastPartialWords = [];
      nativeUtt++;
      scheduleNativeStart(gen, 110);
    }
  });

  const hState = await SpeechRecognition.addListener('listeningState', ev => {
    if (!wantListening || gen !== sessionGen) return;
    if (ev?.status === 'started') {
      awaitingFinal = false;
      clearTimeout(finalWaitTimer);
      finalWaitTimer = 0;
    } else if (ev?.status === 'stopped') {
      // Android fires onEndOfSpeech BEFORE onResults; wait briefly so we never destroy onResults in flight!
      awaitingFinal = true;
      clearTimeout(finalWaitTimer);
      finalWaitTimer = setTimeout(() => {
        finalWaitTimer = 0;
        if (!wantListening || gen !== sessionGen) return;
        awaitingFinal = false;
        lastPartialWords = [];
        nativeUtt++;
        scheduleNativeStart(gen, 60);
      }, 900);
    }
  });
  nativeHandles.push(hPartial, hState);

  // Watchdog: SpeechRecognition.java's onError sets listening=false WITHOUT emitting listeningState:'stopped'.
  clearInterval(watchdogTimer);
  watchdogTimer = setInterval(async () => {
    if (!wantListening || gen !== sessionGen || startingNative || awaitingFinal || restartTimer) return;
    if (Date.now() - lastNativeStartAt < 1100) return;
    const st = await withTimeout(SpeechRecognition.isListening(), 450);
    if (!wantListening || gen !== sessionGen || startingNative || awaitingFinal || restartTimer) return;
    if (st && st.listening === false) {
      lastPartialWords = [];
      nativeUtt++;
      scheduleNativeStart(gen, 70);
    }
  }, 950);

  emitState(true);
  await hush(true);
  await launchNativeStart(gen);
}

function scheduleWebRestart(gen, delayMs = 280, isError = false, detail = '') {
  if (!wantListening || gen !== sessionGen || !activeCallbacks) return;
  if (isError) {
    errorStreak++;
    if (errorStreak >= 5) {
      const errCb = activeCallbacks?.onError;
      wantListening = false;
      emitState(false);
      errCb?.('error', detail);
      return;
    }
  }
  clearTimeout(restartTimer);
  restartTimer = setTimeout(() => {
    restartTimer = 0;
    if (!wantListening || gen !== sessionGen || !activeCallbacks) return;
    beginWebSession(++sessionGen);
  }, delayMs);
}

function beginWebSession(gen) {
  const { onWords, onError } = activeCallbacks || {};
  const WebSR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!WebSR) {
    wantListening = false;
    emitState(false);
    return onError?.('unavailable');
  }
  try {
    const rec = new WebSR();
    webRec = rec;
    rec.lang = 'ar-SA';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 4;
    rec.onresult = e => {
      if (!wantListening || gen !== sessionGen) return;
      errorStreak = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const isFinal = Boolean(res.isFinal);
        const candidates = [];
        for (let k = 0; k < res.length; k++) {
          const words = String(res[k]?.transcript || '').split(/\s+/).filter(Boolean);
          if (words.length) candidates.push(words);
        }
        if (candidates.length) onWords?.(candidates[0], isFinal, candidates, `w:${gen}:${i}`);
      }
    };
    rec.onerror = e => {
      if (!wantListening || gen !== sessionGen) return;
      const fatal = e?.error === 'not-allowed' || e?.error === 'service-not-allowed';
      webRec = null;
      if (fatal) {
        wantListening = false;
        emitState(false);
        onError?.('denied', e?.error);
      } else if (e?.error === 'no-speech' || e?.error === 'aborted') {
        scheduleWebRestart(gen, 220, false);
      } else {
        scheduleWebRestart(gen, 500, true, e?.error);
      }
    };
    rec.onend = () => {
      if (webRec === rec) webRec = null;
      if (wantListening && gen === sessionGen) scheduleWebRestart(gen, 180, false);
      else if (gen === sessionGen) emitState(false);
    };
    emitState(true);
    rec.start();
  } catch (e) {
    webRec = null;
    if (wantListening && gen === sessionGen) scheduleWebRestart(gen, 500, true, e?.message);
    else if (gen === sessionGen) { emitState(false); onError?.('error', e?.message); }
  }
}

export async function stopVoice() {
  sessionGen++;
  clearInterval(watchdogTimer);
  watchdogTimer = 0;
  clearTimeout(finalWaitTimer);
  finalWaitTimer = 0;
  clearTimeout(restartTimer);
  restartTimer = 0;
  awaitingFinal = false;
  startingNative = false;
  wantListening = false;
  errorStreak = 0;
  lastPartialWords = [];
  const wasNative = Capacitor.isNativePlatform();
  const prevWeb = webRec;
  webRec = null;
  emitState(false);

  if (wasNative) {
    await withTimeout(SpeechRecognition.stop(), 800); // long enough for its last beep
    if (!wantListening) await hush(false);
    await clearNativeListeners();
  } else if (prevWeb) {
    try { prevWeb.onend = null; prevWeb.onerror = null; prevWeb.stop(); } catch {}
  }
}

export async function startVoice({ onWords, onState, onError }) {
  if (wantListening) {
    await stopVoice();
    onState?.(false);
    return;
  }
  wantListening = true;
  errorStreak = 0;
  activeCallbacks = { onWords, onState, onError };
  const gen = ++sessionGen;
  if (Capacitor.isNativePlatform()) {
    await beginNativeSession(gen);
  } else {
    beginWebSession(gen);
  }
}
