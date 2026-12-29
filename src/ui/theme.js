// Light, dark, or as the phone. The colours are in app.css, under html[data-theme].
import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { prefs, save } from '../state.js';

export const THEMES = ['auto', 'light', 'dark'];
const system = matchMedia('(prefers-color-scheme: dark)');

export function applyTheme() {
  const dark = prefs.theme === 'dark' || (prefs.theme !== 'light' && system.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelectorAll('[data-pick-theme]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pickTheme === prefs.theme)));
  paintBars();
}
// the clock and the buttons of the phone stay readable over the app; on the home screen the clock is over the sky, always dark
function paintBars() {
  if (!Capacitor.isNativePlatform()) return;
  const dark = document.documentElement.dataset.theme === 'dark', style = on => (on ? SystemBarsStyle.Dark : SystemBarsStyle.Light);
  SystemBars.setStyle({ bar: SystemBarType.StatusBar, style: style(dark || document.body.dataset.screen === 'home') }).catch(() => {});
  SystemBars.setStyle({ bar: SystemBarType.NavigationBar, style: style(dark) }).catch(() => {});
}
export function wireTheme() {
  document.querySelectorAll('[data-pick-theme]').forEach(b => { b.onclick = () => { prefs.theme = b.dataset.pickTheme; save(); applyTheme(); }; });
  system.addEventListener('change', applyTheme);
  document.addEventListener('screen', paintBars);
}
