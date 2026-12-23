// Arabic voice recognition (ar-SA) to track Hifdh recitation silently in the background.
// Never opens Google's popup dialog on Android (uses popup: false with auto-restart).
// Note: if your Android ROM blocks silent background SpeechRecognizer, use "Voix Coran" (100% local in-app).
import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

// Strip diacritics, Quranic annotation marks, tatweel, and unify common Arabic letter variants.
export function normalizeAr(s) {
  return String(s || '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function wordsMatch(spoken, target) {
  const a = normalizeAr(spoken), b = normalizeAr(target);
  if (!a || !b) return false;
  if (a === b) return true;
  // Tolerate optional silent alef, definite article, or leading conjunction (و/ف) on longer words.
  const stripPrefix = w => w.replace(/^[وف]?(ال)?/, '');
  const sa = stripPrefix(a), sb = stripPrefix(b);
  if (sa.length >= 3 && sa === sb) return true;
  if (b.length >= 4 && a.replace(/ا/g, '') === b.replace(/ا/g, '')) return true;
  return false;
}

let wantListening = false;
let sessionGen = 0;
let webRec = null;
let handles = [];
let restartTimer = 0;
let errorStreak = 0;
let activeCallbacks = null;
let restarting = false;

export const isListening = () => wantListening;

function emitState(on) {
  const cb = activeCallbacks?.onState;
  if (!on && !wantListening) activeCallbacks = null;
  try { cb?.(on); } catch {}
}

function withTimeout(promise, ms = 1000) {
  return Promise.race([
    promise.catch(() => {}),
    new Promise(resolve => setTimeout(resolve, ms)),
  ]);
}

async function clearNativeListeners() {
  const old = handles;
  handles = [];
  for (const h of old) {
    try { await withTimeout(h.remove(), 400); } catch {}
  }
  try { await withTimeout(SpeechRecognition.removeAllListeners(), 400); } catch {}
}

function scheduleRestart(gen, delayMs = 450, isError = false, detail = '') {
  if (!wantListening || gen !== sessionGen || !activeCallbacks || restarting) return;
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
  restarting = true;
  clearTimeout(restartTimer);
  restartTimer = setTimeout(() => {
    restarting = false;
    if (!wantListening || gen !== sessionGen || !activeCallbacks) return;
    beginSession(activeCallbacks, true);
  }, delayMs);
}

async function beginSession({ onWords, onError }, isRestart = false) {
  const gen = ++sessionGen;
  if (!wantListening) return;

  if (Capacitor.isNativePlatform()) {
    try {
      if (!isRestart) {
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
      }
      if (!wantListening || gen !== sessionGen) return;
      emitState(true);
      await clearNativeListeners();
      if (!wantListening || gen !== sessionGen) return;

      const hPartial = await SpeechRecognition.addListener('partialResults', data => {
        if (!wantListening || gen !== sessionGen) return;
        errorStreak = 0;
        const list = Array.isArray(data?.matches) ? data.matches : [];
        const candidates = list.map(p => String(p || '').split(/\s+/).filter(Boolean)).filter(a => a.length);
        if (candidates.length) onWords(candidates[0], false, candidates);
      });

      const hState = await SpeechRecognition.addListener('listeningState', ev => {
        if (gen !== sessionGen) return;
        if (ev?.status === 'stopped') {
          if (wantListening) scheduleRestart(gen, 450, false);
          else { emitState(false); clearNativeListeners(); }
        }
      });
      handles.push(hPartial, hState);

      await SpeechRecognition.start({
        language: 'ar-SA',
        maxResults: 5,
        partialResults: true,
        popup: false,
      });
    } catch (e) {
      const msg = String(e?.message || e || '');
      if (wantListening && gen === sessionGen) scheduleRestart(gen, 700, true, msg);
      else if (gen === sessionGen) { emitState(false); await clearNativeListeners(); onError?.('error', msg); }
    }
    return;
  }

  const WebSR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!WebSR) { wantListening = false; emitState(false); return onError?.('unavailable'); }
  try {
    const rec = new WebSR();
    webRec = rec;
    rec.lang = 'ar-SA';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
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
        if (candidates.length) onWords(candidates[0], isFinal, candidates);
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
        scheduleRestart(gen, 350, false);
      } else {
        scheduleRestart(gen, 650, true, e?.error);
      }
    };
    rec.onend = () => {
      if (webRec === rec) webRec = null;
      if (wantListening && gen === sessionGen) scheduleRestart(gen, 350, false);
      else if (gen === sessionGen) emitState(false);
    };
    emitState(true);
    rec.start();
  } catch (e) {
    webRec = null;
    if (wantListening && gen === sessionGen) scheduleRestart(gen, 650, true, e?.message);
    else if (gen === sessionGen) { emitState(false); onError?.('error', e?.message); }
  }
}

export async function stopVoice() {
  sessionGen++;
  clearTimeout(restartTimer);
  restartTimer = 0;
  restarting = false;
  wantListening = false;
  errorStreak = 0;
  const wasNative = Capacitor.isNativePlatform();
  const prevWeb = webRec;
  webRec = null;
  emitState(false);

  if (wasNative) {
    await withTimeout(SpeechRecognition.stop(), 1000);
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
  restarting = false;
  activeCallbacks = { onWords, onState, onError };
  await beginSession(activeCallbacks, false);
}
