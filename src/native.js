// Native device integration: Android back button and gentle screen wake lock.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { $ } from './dom.js';
import { showScreen } from './listen/screen.js';
import { practice, stopPractice } from './memo/practice.js';
import { closeTafsir } from './reader/tafsir.js';

let wakeLock = null;

async function requestWake() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch { /* unsupported or denied by battery saver */ }
}

export function wireNative() {
  // Keep the screen awake gently while reading, listening, or memorising.
  requestWake();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') requestWake(); });

  if (!Capacitor.isNativePlatform()) return;

  App.addListener('backButton', () => {
    const openDlg = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (openDlg) return openDlg.close();
    if (!$('tafsir').hidden) return closeTafsir();
    if (practice) return stopPractice();
    if (document.body.dataset.screen !== 'read') return showScreen('read');
    App.exitApp();
  });
}
