// Basic Arabic voice recognition (ar-SA) to uncover masked words during Hifdh practice.
// Note: standard device speech recognition is a study aid, not a full tajweed AI engine.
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
  // Tolerate optional silent alef or minor recognition variation on longer words.
  const sa = a.replace(/^ال/, ''), sb = b.replace(/^ال/, '');
  if (sa.length >= 3 && sa === sb) return true;
  if (b.length >= 4 && a.replace(/ا/g, '') === b.replace(/ا/g, '')) return true;
  return false;
}

let listening = false;
let webRec = null;
let listenerHandle = null;

export const isListening = () => listening;

export async function stopVoice() {
  listening = false;
  if (listenerHandle) {
    try { await listenerHandle.remove(); } catch {}
    listenerHandle = null;
  }
  if (Capacitor.isNativePlatform()) {
    try { await SpeechRecognition.stop(); } catch {}
  } else if (webRec) {
    try { webRec.stop(); } catch {}
    webRec = null;
  }
}

export async function startVoice({ onWords, onState, onError }) {
  if (listening) { await stopVoice(); onState(false); return; }
  if (Capacitor.isNativePlatform()) {
    try {
      const avail = await SpeechRecognition.available();
      if (!avail?.available) return onError('unavailable');
      const perm = await SpeechRecognition.requestPermissions();
      if (perm?.speechRecognition !== 'granted') return onError('denied');
      listening = true;
      onState(true);
      listenerHandle = await SpeechRecognition.addListener('partialResults', data => {
        const list = Array.isArray(data?.matches) ? data.matches : [];
        if (list[0]) onWords(list[0].split(/\s+/).filter(Boolean));
      });
      await SpeechRecognition.start({
        language: 'ar-SA',
        maxResults: 1,
        partialResults: true,
        popup: false,
      });
    } catch {
      listening = false;
      onState(false);
      onError('error');
    }
    return;
  }

  const WebSR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!WebSR) return onError('unavailable');
  try {
    webRec = new WebSR();
    webRec.lang = 'ar-SA';
    webRec.continuous = true;
    webRec.interimResults = true;
    webRec.onresult = e => {
      const chunks = [];
      for (let i = e.resultIndex; i < e.results.length; i++) {
        chunks.push(e.results[i][0].transcript);
      }
      const words = chunks.join(' ').split(/\s+/).filter(Boolean);
      if (words.length) onWords(words);
    };
    webRec.onerror = () => { listening = false; onState(false); onError('error'); };
    webRec.onend = () => { listening = false; webRec = null; onState(false); };
    listening = true;
    onState(true);
    webRec.start();
  } catch {
    listening = false;
    onState(false);
    onError('error');
  }
}
