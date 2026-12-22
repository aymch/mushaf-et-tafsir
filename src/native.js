// Native device integration: Android back button, immersive full-screen reading, and wake lock.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { StatusBar } from '@capacitor/status-bar';
import { $ } from './dom.js';
import { showScreen } from './listen/screen.js';
import { practice, stopPractice } from './memo/practice.js';
import { closeTafsir } from './reader/tafsir.js';
import { prefs } from './state.js';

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
  const readingPage = document.body.dataset.screen === 'read' && prefs.mode === 'page' && !practice;
  const fs = readingPage || document.body.classList.contains('chrome-hidden');
  document.body.classList.toggle('immersive', fs);
  if (!fs) document.body.classList.remove('chrome-hidden');
  if (fs === lastFs) return;
  lastFs = fs;
  if (window.MushafNative?.setFullscreen) {
    try { window.MushafNative.setFullscreen(fs); } catch { /* ignore */ }
  }
  if (Capacitor.isNativePlatform()) {
    StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
    (fs ? StatusBar.hide() : StatusBar.show()).catch(() => {});
  }
}

export function toggleChrome() {
  if (document.body.dataset.screen !== 'read') return;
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

  const fsBtn = $('fsBtn'), showBtn = $('showChromeBtn');
  if (fsBtn) fsBtn.onclick = toggleChrome;
  if (showBtn) showBtn.onclick = toggleChrome;

  if (!Capacitor.isNativePlatform()) return;

  App.addListener('backButton', () => {
    const openDlg = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (openDlg) return openDlg.close();
    if (document.body.classList.contains('chrome-hidden')) return toggleChrome();
    if (!$('tafsir').hidden) return closeTafsir();
    if (practice) return stopPractice();
    const scr = document.body.dataset.screen;
    if (scr === 'read' || scr === 'today' || scr === 'prophets' || scr === 'listen') return showScreen('home');
    App.exitApp();
  });
}
