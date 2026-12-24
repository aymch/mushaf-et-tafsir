// Native device integration: Android back button, status-bar full-screen reading, and wake lock.
// Uses only official Capacitor plugins (no custom @JavascriptInterface bridge).
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { StatusBar } from '@capacitor/status-bar';
import { $ } from './dom.js';
import { t } from './i18n.js';
import { showScreen } from './listen/screen.js';
import { practice, stopPractice } from './memo/practice.js';
import { closeTafsir } from './reader/tafsir.js';
import { prefs } from './state.js';
import { toast } from './ui/elements.js';

let wakeLock = null;
let lastFs = null;

async function requestWake() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch { /* unsupported or denied by battery saver */ }
}

export function syncFullscreen() {
  const readingPage = document.body.dataset.screen === 'read' && prefs.readCtx === 'read' && !practice;
  const fs = readingPage || document.body.classList.contains('chrome-hidden');
  document.body.classList.toggle('immersive', fs);
  if (!fs) document.body.classList.remove('chrome-hidden');
  if (fs === lastFs) return;
  lastFs = fs;
  if (Capacitor.isNativePlatform()) {
    StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
    (fs ? StatusBar.hide() : StatusBar.show()).catch(() => {});
  }
}

export function toggleChrome() {
  if (document.body.dataset.screen !== 'read' || practice) return;
  document.body.classList.toggle('chrome-hidden');
  syncFullscreen();
  requestAnimationFrame(() => dispatchEvent(new Event('resize')));
}

export function wireNative() {
  requestWake();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      requestWake();
      lastFs = null;
      syncFullscreen();
    }
  });
  document.addEventListener('screen', syncFullscreen);

  // no button over the page: a tap on it brings the menus back
  $('fsBtn').onclick = () => { toggleChrome(); toast(t('fullscreenHint')); };

  if (!Capacitor.isNativePlatform()) return;

  App.addListener('backButton', () => {
    const openDlg = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (openDlg) {
      openDlg.close();
      if (openDlg.id === 'memoDlg' && !practice) showScreen('home');
      return;
    }
    if (practice) { stopPractice(); return; }
    if (document.body.classList.contains('chrome-hidden')) return toggleChrome();
    if (!$('tafsir').hidden) return closeTafsir();
    const scr = document.body.dataset.screen;
    if (['wudu', 'ghusl', 'learn', 'cases', 'fasting', 'janaza', 'omra', 'dua', 'mood', 'names', 'nawawi', 'prophets'].includes(scr)) return showScreen('more');
    if (['read', 'today', 'listen', 'prayer', 'more'].includes(scr)) return showScreen('home');
    App.exitApp();
  });
}
