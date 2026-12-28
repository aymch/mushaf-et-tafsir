// Prayer screen: the reminders, and the adhan (none, its beginning or the whole of it, and which muezzin).
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { prefs, save } from '../state.js';
import { canAdhan, keepVoices, keeping } from './adhan.js';
import { MUEZZINS, muezzinOf, voiceFor } from './voices.js';

const FADE = 800; // ms, as in AdhanService.java
let sample = null; // the adhan being tried out: { audio, button, timer }

export function stopSample() {
  if (!sample) return;
  clearInterval(sample.timer); sample.audio.pause(); sample.audio.removeAttribute('src');
  sample.button.textContent = sample.label; sample = null;
}
function listen(button, label, v) {
  const again = sample?.button === button;
  stopSample();
  if (again) return;
  const audio = new Audio(v.url), mine = sample = { audio, button, label, timer: 0 }, end = prefs.adhan === 'short' ? v.short : 0;
  const failed = () => { if (sample === mine) { stopSample(); button.textContent = t('adListenErr'); } };
  audio.onended = () => { if (sample === mine) stopSample(); };
  audio.onerror = failed;
  button.textContent = t('bgStop');
  mine.timer = setInterval(() => {
    const left = end - audio.currentTime * 1000;
    if (!end || left > FADE) return;
    if (left <= 0) stopSample(); else audio.volume = left / FADE;
  }, 50);
  audio.play().catch(failed);
}

const field = (text, select) => { const label = el('label', 'wide'); label.append(el('span', '', text), select); return label; };
const press = (cls, text, onclick) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = () => onclick(b); return b; };

/** schedule(ask): sets the reminders again. tryOut(): an adhan in ten seconds, in real conditions. */
export function makeAdhanBox({ schedule, tryOut }) {
  const box = el('article', 'box pr-adhan'), form = el('div', 'newp');
  const paint = () => {
    stopSample();
    const toggle = el('label', 'chk wide'), check = el('input');
    check.type = 'checkbox'; check.checked = Boolean(prefs.prayerNotifs); check.disabled = !Capacitor.isNativePlatform();
    check.onchange = () => { prefs.prayerNotifs = check.checked; save(); schedule(true); paint(); };
    toggle.append(check, el('span', '', t('prNotifToggle')));
    form.replaceChildren(toggle);
    if (!Capacitor.isNativePlatform()) form.append(el('p', 'hint wide', t('remindNativeOnly')));
    if (canAdhan && prefs.prayerNotifs) form.append(...adhanFields());
  };
  const changed = () => { save(); schedule(); paint(); };
  function adhanFields() {
    const choice = el('div', 'wide'), seg = el('div', 'seg'), exact = el('div', 'wide pr-exact'), list = [choice]; exact.hidden = true;
    seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', t('adChannel'));
    for (const [id, text] of [['off', 'adOff'], ['short', 'adShort'], ['full', 'adFull']]) {
      const b = press('', t(text), () => { prefs.adhan = id; changed(); });
      b.setAttribute('aria-pressed', String(prefs.adhan === id)); seg.append(b);
    }
    choice.append(el('span', 'pr-label', t('adChannel')), seg);
    if (prefs.adhan === 'off') choice.append(el('p', 'hint', t('adOffText')));
    else {
      const lang = currentLang(), who = m => (lang === 'ar' ? m.ar : m.name), mine = muezzinOf(prefs.muezzin), dawn = voiceFor(mine, 'fajr'), select = el('select');
      select.append(...MUEZZINS.map(m => Object.assign(el('option', '', m.place ? `${who(m)} · ${m.place[lang] || m.place.fr}` : who(m)), { value: m.id })));
      select.value = mine.id;
      select.onchange = () => { prefs.muezzin = select.value; changed(); };
      const state = el('p', 'hint wide pr-kept'); state.setAttribute('role', 'status'); paintKept(state);
      if (prefs.adhan === 'short') choice.append(el('p', 'hint', t('adShortText')));
      list.push(field(t('adMuezzin'), select), press('', t('adListen'), b => listen(b, t('adListen'), voiceFor(mine))), press('', t('adListenFajr'), b => listen(b, t('adListenFajr'), dawn)),
        press('wide', t('adTry'), () => { stopSample(); tryOut(); }), state);
      if (!mine.fajr) list.push(el('p', 'hint wide', t('adFajrBy')(who(MUEZZINS.find(m => m.fajr === dawn)))));
      list.push(el('p', 'hint wide', t('adHow')));
    }
    list.push(exact);
    LocalNotifications.checkExactNotificationSetting().then(x => {
      if (x.exact_alarm === 'granted') return;
      exact.replaceChildren(el('p', 'hint', t('adExact')), press('primary', t('adExactGo'), async () => { await LocalNotifications.changeExactNotificationSetting().catch(e => console.warn(e)); schedule(); paint(); }));
      exact.hidden = false;
    }).catch(e => console.warn('exact alarms', e));
    return list;
  }
  box.append(el('h2', '', t('adTitle')), form);
  paint();
  return box;
}
function paintKept(p) {
  const { status, ratio } = keeping;
  p.replaceChildren(status === 'error' ? press('', t('adFail'), () => keepVoices()) : status === 'run' ? `${t('tjKeeping')} ${Math.floor(ratio * 100)} %` : status === 'done' ? t('adReady') : '');
}
document.addEventListener('adhan', () => document.querySelectorAll('.pr-kept').forEach(paintKept));
