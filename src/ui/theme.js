// Light, dark, or as the phone. The colours are in app.css, under html[data-theme].
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { prefs, save } from '../state.js';

export const THEMES = ['auto', 'light', 'dark'];
const system = matchMedia('(prefers-color-scheme: dark)');

export function applyTheme() {
  const dark = prefs.theme === 'dark' || (prefs.theme !== 'light' && system.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelectorAll('[data-pick-theme]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pickTheme === prefs.theme)));
  // the clock and the buttons of the phone stay readable over the app
  if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
}
export function wireTheme() {
  document.querySelectorAll('[data-pick-theme]').forEach(b => { b.onclick = () => { prefs.theme = b.dataset.pickTheme; save(); applyTheme(); }; });
  system.addEventListener('change', applyTheme);
}
