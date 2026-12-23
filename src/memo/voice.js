// Arabic voice recognition (ar-SA) to track Hifdh recitation.
// On Android, uses the native recognizer popup (popup: true) because Samsung/Android 11+
// silently fails or suppresses errors with popup:false in @capacitor-community/speech-recognition.
// On Web, uses continuous streaming SpeechRecognition with auto-restart.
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

function scheduleRestart(gen, delayMs = 350, isError = false, detail = '') {
  if (!wantListening || gen !== sessionGen || !activeCallbacks || restarting) return;
  if (isError) {
    errorStreak++;
    if (errorStreak >= 4) {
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
    beginWebSession(activeCallbacks);
  }, delayMs);
}

async function runNativePopup({ onWords, onError }) {
  const gen = ++sessionGen;
  try {
    const avail = await SpeechRecognition.available().catch(() => null);
    if (avail && avail.available === false) {
      wantListening = false;
      emitState(false);
      return onError?.('unavailable', 'Service vocal Google/Android introuvable');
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
    emitState(true);

    const res = await SpeechRecognition.start({
      language: 'ar-SA',
      maxResults: 5,
      partialResults: false,
      popup: true,
      prompt: 'اقرأ الآية…',
    });

    const list = Array.isArray(res?.matches) ? res.matches : [];
    const candidates = list.map(p => String(p || '').split(/\s+/).filter(Boolean)).filter(a => a.length);
    wantListening = false;
    emitState(false);
    if (candidates.length) {
      onWords(candidates[0], true, candidates);
    }
  } catch (e) {
    const msg = String(e?.message || e || '');
    wantListening = false;
    emitState(false);
    // Result code "0" (RESULT_CANCELED) simply means the user dismissed the popup.
    if (msg === '0') return;
    if (/permission/i.test(msg)) return onError?.('denied', msg);
    if (/available|not found|no activity/i.test(msg)) return onError?.('unavailable', msg);
    onError?.('error', msg);
  }
}

function beginWebSession({ onWords, onError }) {
  const gen = ++sessionGen;
  if (!wantListening) return;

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

async function runIosNative({ onWords, onError }) {
  const gen = ++sessionGen;
  try {
    const avail = await SpeechRecognition.available().catch(() => null);
    if (avail && avail.available === false) {
      wantListening = false;
      emitState(false);
      return onError?.('unavailable');
    }
    const perm = await SpeechRecognition.checkPermissions().catch(() => null);
    if (perm?.speechRecognition !== 'granted') {
      const req = await SpeechRecognition.requestPermissions().catch(e => ({ error: e?.message }));
      if (req?.speechRecognition !== 'granted') {
        wantListening = false;
        emitState(false);
        return onError?.('denied', req?.error);
      }
    }
    if (!wantListening || gen !== sessionGen) return;
    emitState(true);
    await SpeechRecognition.removeAllListeners().catch(() => {});
    await SpeechRecognition.addListener('partialResults', data => {
      if (!wantListening || gen !== sessionGen) return;
      const list = Array.isArray(data?.matches) ? data.matches : [];
      const candidates = list.map(p => String(p || '').split(/\s+/).filter(Boolean)).filter(a => a.length);
      if (candidates.length) onWords(candidates[0], false, candidates);
    });
    await SpeechRecognition.start({
      language: 'ar-SA',
      maxResults: 5,
      partialResults: true,
      popup: false,
    });
  } catch (e) {
    wantListening = false;
    emitState(false);
    onError?.('error', String(e?.message || e || ''));
  }
}

export async function stopVoice() {
  sessionGen++;
  clearTimeout(restartTimer);
  restartTimer = 0;
  restarting = false;
  wantListening = false;
  errorStreak = 0;
  const prevWeb = webRec;
  webRec = null;
  emitState(false);

  if (Capacitor.getPlatform() === 'ios') {
    try { await SpeechRecognition.stop(); } catch {}
    try { await SpeechRecognition.removeAllListeners(); } catch {}
  } else if (prevWeb) {
    try { prevWeb.onend = null; prevWeb.onerror = null; prevWeb.stop(); } catch {}
  }
}

export async function startVoice({ onWords, onState, onError }) {
  const plat = Capacitor.getPlatform();
  if (wantListening && plat !== 'android') {
    await stopVoice();
    onState?.(false);
    return;
  }
  wantListening = true;
  errorStreak = 0;
  restarting = false;
  activeCallbacks = { onWords, onState, onError };
  if (plat === 'android') {
    await runNativePopup(activeCallbacks);
  } else if (plat === 'ios') {
    await runIosNative(activeCallbacks);
  } else {
    beginWebSession(activeCallbacks);
  }
}
