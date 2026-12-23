// Arabic voice recognition (ar-SA) to uncover masked words during Hifdh practice.
// Auto-restarts on natural OS silence timeouts until the user taps Stop.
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
let listening = false;
let webRec = null;
let handles = [];
let restartTimer = 0;
let rapidErrors = 0;
let lastStartAt = 0;
let activeCallbacks = null;

export const isListening = () => wantListening || listening;

function emitState(on) {
  listening = on;
  const cb = activeCallbacks?.onState;
  if (!on && !wantListening) activeCallbacks = null;
  try { cb?.(on); } catch {}
}

function withTimeout(promise, ms = 1200) {
  return Promise.race([
    promise.catch(() => {}),
    new Promise(resolve => setTimeout(resolve, ms)),
  ]);
}

async function clearNativeListeners() {
  const old = handles;
  handles = [];
  for (const h of old) {
    try { await withTimeout(h.remove(), 500); } catch {}
  }
  try { await withTimeout(SpeechRecognition.removeAllListeners(), 500); } catch {}
}

function scheduleRestart() {
  if (!wantListening || !activeCallbacks) return;
  clearTimeout(restartTimer);
  const elapsed = Date.now() - lastStartAt;
  if (elapsed < 1500) {
    rapidErrors++;
    if (rapidErrors >= 4) {
      const errCb = activeCallbacks?.onError;
      wantListening = false;
      emitState(false);
      errCb?.('error');
      return;
    }
  } else {
    rapidErrors = 0;
  }
  restartTimer = setTimeout(() => {
    if (!wantListening || !activeCallbacks) return;
    beginSession(activeCallbacks, true);
  }, 300);
}

async function beginSession({ onWords, onError }, isRestart = false) {
  if (!wantListening) return;
  lastStartAt = Date.now();

  if (Capacitor.isNativePlatform()) {
    try {
      if (!isRestart) {
        const avail = await SpeechRecognition.available();
        if (!avail?.available) { wantListening = false; emitState(false); return onError?.('unavailable'); }
        const perm = await SpeechRecognition.requestPermissions();
        if (perm?.speechRecognition !== 'granted') { wantListening = false; emitState(false); return onError?.('denied'); }
      }
      if (!wantListening) return;
      await clearNativeListeners();
      emitState(true);

      const hPartial = await SpeechRecognition.addListener('partialResults', data => {
        if (!wantListening) return;
        const list = Array.isArray(data?.matches) ? data.matches : [];
        for (const phrase of list) {
          const words = String(phrase || '').split(/\s+/).filter(Boolean);
          if (words.length) onWords(words);
        }
      });

      const hState = await SpeechRecognition.addListener('listeningState', ev => {
        if (ev?.status === 'stopped') {
          if (wantListening) scheduleRestart();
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
    } catch {
      if (wantListening) scheduleRestart();
      else { emitState(false); await clearNativeListeners(); onError?.('error'); }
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
      if (!wantListening) return;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        for (let k = 0; k < res.length; k++) {
          const words = String(res[k]?.transcript || '').split(/\s+/).filter(Boolean);
          if (words.length) onWords(words);
        }
      }
    };
    rec.onerror = e => {
      if (!wantListening) return;
      const fatal = e?.error === 'not-allowed' || e?.error === 'service-not-allowed';
      webRec = null;
      if (fatal) {
        wantListening = false;
        emitState(false);
        onError?.('denied');
      } else {
        scheduleRestart();
      }
    };
    rec.onend = () => {
      webRec = null;
      if (wantListening) scheduleRestart();
      else emitState(false);
    };
    emitState(true);
    rec.start();
  } catch {
    webRec = null;
    if (wantListening) scheduleRestart();
    else { emitState(false); onError?.('error'); }
  }
}

export async function stopVoice() {
  clearTimeout(restartTimer);
  restartTimer = 0;
  wantListening = false;
  rapidErrors = 0;
  const wasNative = Capacitor.isNativePlatform();
  const prevWeb = webRec;
  webRec = null;
  emitState(false);

  if (wasNative) {
    await withTimeout(SpeechRecognition.stop(), 1200);
    await clearNativeListeners();
  } else if (prevWeb) {
    try { prevWeb.onend = null; prevWeb.onerror = null; prevWeb.stop(); } catch {}
  }
}

export async function startVoice({ onWords, onState, onError }) {
  if (wantListening || listening) {
    await stopVoice();
    onState?.(false);
    return;
  }
  wantListening = true;
  rapidErrors = 0;
  activeCallbacks = { onWords, onState, onError };
  await beginSession(activeCallbacks, false);
}
