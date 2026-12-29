// Prayer screen: local astronomical prayer times (adhan), Qibla compass, mosques nearby.
import { Coordinates, Qibla } from 'adhan';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { $, el, icon } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { prefs, save } from '../state.js';
import { CITIES, METHODS, distanceKm, methodNear } from './cities.js';
import { toast } from '../ui/elements.js';
import { locate, openPlaceSettings, townNear } from './place.js';
import { findTowns, loadTowns } from './towns.js';
import { choose } from '../ui/picker.js';
import { findMosques, formatDist } from './mosques.js';
import { PRAYERS, matchMosque, timesOf } from './method.js';
import { planReminders } from './plan.js';
import { canAdhan, fileOf, keepVoices, setAdhans } from './adhan.js';
import { makeAdhanBox, stopSample } from './adhanbox.js';
import { muezzinOf, voiceFor } from './voices.js';

let mosqueRadius = 5;
let mosqueCache = { key: '', items: null };

let activeTab = 'times';
export const setPrayerTab = id => { activeTab = id; }; // before the screen is opened
let tickTimer = 0;
let compassActive = false;
let hasAbsolute = false;
let heading = null;
let smoothHeading = 0;
let wasAligned = false;

// null until the user has given a city or a position: no times are shown for a place nobody chose
export function activeCoords() {
  if (prefs.prayerGps && typeof prefs.prayerGps.lat === 'number') {
    const { lat, lng, town } = prefs.prayerGps, own = CITIES.find(c => c.id === town?.id);
    return { lat, lng, label: town ? `${own ? own[currentLang()] || own.fr : town.name} (${town.cc})` : t('prGpsLabel'), cc: town?.cc, isGps: true };
  }
  const city = CITIES.find(c => c.id === prefs.prayerCity), own = prefs.prayerTown;
  if (!city && own.name) return { lat: own.lat, lng: own.lng, label: `${own.name} (${own.cc})`, cc: own.cc, isGps: false };
  if (!city) return null;
  const code = currentLang();
  return { lat: city.lat, lng: city.lng, label: `${city[code] || city.fr} (${city.cc})`, cc: city.cc, isGps: false };
}

function fmtTime(dt) {
  return new Intl.DateTimeFormat(currentLang() === 'ar' ? 'ar' : 'fr-FR', { hour: '2-digit', minute: '2-digit' }).format(dt);
}

function fmtCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map(x => String(x).padStart(2, '0')).join(':');
}

function computeSchedule(now = new Date()) {
  const loc = activeCoords();
  const coords = new Coordinates(loc.lat, loc.lng);
  const today = timesOf(loc.lat, loc.lng, now, prefs);
  const tomDate = new Date(now); tomDate.setDate(tomDate.getDate() + 1);
  const tomorrow = timesOf(loc.lat, loc.lng, tomDate, prefs);

  const list = [
    { key: 'fajr', time: today.fajr },
    { key: 'sunrise', time: today.sunrise },
    { key: 'dhuhr', time: today.dhuhr },
    { key: 'asr', time: today.asr },
    { key: 'maghrib', time: today.maghrib },
    { key: 'isha', time: today.isha },
  ];
  let next = list.find(x => x.key !== 'sunrise' && x.time > now);
  if (!next) next = { key: 'fajr', time: tomorrow.fajr };
  return { loc, coords, list, next, qiblaDeg: Qibla(coords), dist: distanceKm(loc.lat, loc.lng) };
}

// The times change every day: each reminder is set for its own date, over the coming days, and the list is
// renewed each time the app is opened. iOS keeps 64 notifications at most.
const REMIND_DAYS = Capacitor.getPlatform() === 'ios' ? 12 : 30;
const REMIND_IDS = [201, 202, 203, 204, 205, ...Array.from({ length: 150 }, (_, i) => 1000 + i)]; // the first five: before 30 days were planned
let remindQueue = Promise.resolve(), remindedOn = '';

// ask: the user has just ticked the box, permissions may be requested; otherwise nothing is shown
function schedulePrayerNotifs(ask = false, test = false) {
  if (!Capacitor.isNativePlatform()) return;
  remindQueue = remindQueue.then(() => setPrayerNotifs(ask, test)).catch(e => console.warn('prayer notif failed', e));
}
async function setPrayerNotifs(ask, test) {
  remindedOn = new Date().toDateString();
  await LocalNotifications.cancel({ notifications: REMIND_IDS.map(id => ({ id })) });
  const adhans = await setReminders(ask, test);
  if (!canAdhan) return;
  await setAdhans(adhans || []);
  if (adhans || prefs.adhan === 'off') keepVoices(); // until the file is there, the phone shows the notification alone
}
// returns the adhans to hand over to the phone, when a muezzin was chosen and the phone lets them ring at the exact time
async function setReminders(ask, test) {
  if (!prefs.prayerNotifs || !activeCoords()) return;
  const perm = await (ask ? LocalNotifications.requestPermissions() : LocalNotifications.checkPermissions());
  if (perm.display !== 'granted') {
    if (!ask) return;
    prefs.prayerNotifs = false; save(); toast(t('remindPermErr'));
    if (document.body.dataset.screen === 'prayer') renderPrayer();
    return;
  }
  // without this check, Android would open its "Alarms & reminders" settings each time the app starts
  const allowed = Capacitor.getPlatform() !== 'android' || (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted', exact = ask || allowed;
  const plan = planReminders(new Date(), REMIND_DAYS, date => computeSchedule(date).list), code = currentLang();
  const body = i => t(i === plan.length - 1 ? 'prNotifLast' : 'prNotifBody');
  if (canAdhan && allowed && prefs.adhan !== 'off') {
    const names = { stop: t('bgStop'), channel: t('adChannel'), reminders: t('adReminders') };
    const adhan = (key, at, title, text) => { const v = voiceFor(muezzinOf(prefs.muezzin), key); return { at, title, body: text, file: fileOf(v), end: prefs.adhan === 'short' ? v.short : 0, ...names }; };
    return [...test ? [adhan('dhuhr', Date.now() + 10000, t('adTest'), t('adTestBody'))] : [],
      ...plan.map(({ key, time }, i) => adhan(key, time.getTime(), `${PRAYER_NAMES[key][code]} · ${fmtTime(time)}`, body(i)))];
  }
  await LocalNotifications.schedule({
    notifications: plan.map(({ key, time }, i) => ({
      id: 1000 + i, title: `${PRAYER_NAMES[key][code]} · ${fmtTime(time)}`,
      body: body(i),
      isExactNotification: exact, schedule: { at: time, allowWhileIdle: true },
    })),
  });
}

async function setPosition({ lat, lng }) {
  const town = await townNear(lat, lng).catch(e => { console.warn(e); return null; });
  prefs.prayerGps = { lat, lng, town }; prefs.prayerTown = {}; prefs.prayerAsked = false;
  if (!prefs.prayerMethodCustom) prefs.prayerMethod = methodNear(lat, lng, town?.cc);
  mosqueCache = { key: '', items: null };
  save(); schedulePrayerNotifs();
  if (document.body.dataset.screen === 'prayer') renderPrayer();
  document.dispatchEvent(new Event('place'));
}
// Without a place, the phone is asked by itself, once: after a refusal the user chooses a city, or taps the button.
// A position already given is followed: once per opening in the app, where the web view cannot tell whether the phone
// still allows it; in a browser, only if it does.
let looking = false, followed = false, trouble = '', fixing = false; // trouble: why the last search found nothing; fixing: the user went to the settings of the phone
export const isLocating = () => looking;
/** 'DENIED', 'OFF', 'TIMEOUT', or nothing. */
export const placeTrouble = () => trouble;
export async function findPlace() {
  if (looking) return;
  const gps = prefs.prayerGps;
  if (gps) {
    if (gps.town === undefined) await setPosition(gps); // saved before the towns had names
    if (Capacitor.isNativePlatform()) {
      if (followed || prefs.prayerAsked) return;
      followed = true;
    } else if ((await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null))?.state !== 'granted') return;
    const now = await locate().catch(e => { if (e.code === 'DENIED') { prefs.prayerAsked = true; save(); } return null; }); // refused since
    if (now && prefs.prayerGps && distanceKm(now.lat, now.lng, gps.lat, gps.lng) >= 5) await setPosition(now);
    return;
  }
  if (activeCoords() || prefs.prayerAsked) return;
  await search(() => !activeCoords()); // a city may have been chosen meanwhile
}
async function search(wanted = () => true) {
  if (looking) return;
  looking = true; trouble = '';
  tellPlace();
  try {
    const now = await locate();
    if (wanted()) await setPosition(now);
  } catch (e) {
    console.warn('place', e);
    trouble = ['DENIED', 'OFF'].includes(e.code) ? e.code : 'TIMEOUT';
    if (trouble === 'DENIED') { prefs.prayerAsked = true; save(); }
  } finally { looking = false; tellPlace(); }
}
function tellPlace() {
  document.querySelectorAll('.pr-gps').forEach(paintGpsButton);
  document.dispatchEvent(new Event('place'));
}

const withPin = (tag, cls, text) => { const n = el(tag, cls, text); n.prepend(icon('pin')); return n; };
function makeGpsButton(cls = '') {
  const b = el('button', `pr-gps ${cls}`); b.type = 'button';
  paintGpsButton(b);
  return b;
}
// The button says what went wrong, and leads to where it can be put right.
function paintGpsButton(b) {
  const active = !trouble && Boolean(prefs.prayerGps && typeof prefs.prayerGps.lat === 'number');
  const fixable = Capacitor.getPlatform() === 'android' && ['DENIED', 'OFF'].includes(trouble);
  b.textContent = looking ? t('prLocating') : active ? `✓ ${t('prUseGps')}` : t({ OFF: 'prGpsOff', DENIED: fixable ? 'prGpsDenied' : 'prGpsErr', TIMEOUT: 'prGpsRetry' }[trouble] || 'prUseGps');
  if (!looking && !active) b.prepend(icon('pin'));
  b.disabled = looking;
  b.setAttribute('aria-pressed', String(active));
  b.onclick = searchAgain;
}
/** Asks the phone again; where it refused, opens the settings that can allow it. */
export function searchAgain() {
  if (Capacitor.getPlatform() === 'android' && ['DENIED', 'OFF'].includes(trouble)) fixing = openPlaceSettings(trouble); else search();
}

const PRAYER_NAMES = {
  fajr: { fr: 'Fajr', en: 'Fajr', ar: 'الفجر' },
  sunrise: { fr: 'Shuruq', en: 'Sunrise', ar: 'الشروق' },
  dhuhr: { fr: 'Dhuhr', en: 'Dhuhr', ar: 'الظهر' },
  asr: { fr: '‘Asr', en: '‘Asr', ar: 'العصر' },
  maghrib: { fr: 'Maghrib', en: 'Maghrib', ar: 'المغرب' },
  isha: { fr: '‘Isha', en: '‘Isha', ar: 'العشاء' },
};

// for the home screen: the prayers of the day, the next one and its time;
// without a place, only a rough moment of the day, to choose the invocation
export function dayPrayers() {
  const now = new Date();
  if (!activeCoords()) {
    const h = now.getHours();
    return { key: h < 5 || h >= 21 ? 'fajr' : h < 13 ? 'dhuhr' : h < 16 ? 'asr' : h < 19 ? 'maghrib' : 'isha', place: null };
  }
  const { loc, list, next } = computeSchedule(now), name = key => PRAYER_NAMES[key][currentLang()] || PRAYER_NAMES[key].fr;
  return {
    key: next.key, entered: list.filter(x => x.time <= now).at(-1), place: loc.label, name: name(next.key), at: next.time,
    sun: Object.fromEntries(list.filter(x => ['fajr', 'sunrise', 'maghrib'].includes(x.key)).map(x => [x.key, x.time])),
    list: list.filter(x => x.key !== 'sunrise').map(x => ({ name: name(x.key), time: fmtTime(x.time), next: x.key === next.key })),
  };
}

// a city of the list ({ id }), or a town found by its name
function setCity({ id, cc, name, lat, lng }) {
  const city = CITIES.find(c => c.id === id);
  prefs.prayerCity = city ? id : '';
  prefs.prayerTown = city ? {} : { cc, name, lat, lng };
  prefs.prayerGps = null;
  if (!prefs.prayerMethodCustom) prefs.prayerMethod = city ? city.method : methodNear(lat, lng, cc);
  save(); schedulePrayerNotifs();
  if (document.body.dataset.screen === 'prayer') renderPrayer();
  document.dispatchEvent(new Event('place'));
}
/** The list of the cities, where a name can also be written, without going to the screen of the prayers. */
export function pickCity() {
  const select = makeCitySelect();
  select.setAttribute('aria-label', t('prCity'));
  choose(select, matchMedia('(pointer: fine)').matches); // under the finger, the keyboard would hide the list
}
function makeCitySelect() {
  const code = currentLang(), citySel = el('select');
  const known = CITIES.some(c => c.id === prefs.prayerCity), own = !known && prefs.prayerTown.name;
  if (own) citySel.append(Object.assign(el('option', '', `${prefs.prayerTown.name} (${prefs.prayerTown.cc})`), { value: 'town' }));
  else if (!known) citySel.append(Object.assign(el('option', '', t('prPickCity')), { value: '', disabled: true }));
  citySel.append(Object.assign(el('option', '', t('prOtherCity')), { value: 'other' })); // opens the list where a name can be written
  CITIES.forEach(c => citySel.append(Object.assign(el('option', '', `${c[code] || c.fr} (${c.cc})`), { value: c.id })));
  const now = own ? 'town' : prefs.prayerCity;
  citySel.value = now;
  citySel.onchange = () => {
    if (citySel.value === 'other') { citySel.value = now; choose(citySel, true); } else if (citySel.value !== 'town') setCity({ id: citySel.value });
  };
  // what is written is looked for among all the towns kept in the app
  citySel.lookUp = {
    hint: t('prWriteCity'), none: t('prNoCity'),
    find: async (text, countries = new Intl.DisplayNames([code], { type: 'region' })) => findTowns(text, await loadTowns()).map(town => {
      const c = CITIES.find(x => x.id === town.id);
      return { text: `${c ? c[code] || c.fr : town.name} (${town.cc})`, more: [town.region, countries.of(town.cc)].filter(Boolean).join(' · '), pick: () => setCity(town) };
    }),
  };
  return citySel;
}

// first visit: where are you?
function renderAsk(host) {
  const box = el('article', 'box'), form = el('div', 'newp'), cityLabel = el('label', 'wide', t('prCity'));
  cityLabel.append(makeCitySelect());
  form.append(cityLabel, makeGpsButton('wide'));
  box.append(el('h2', '', t('prAskTitle')), el('p', 'hint', t('prAskText')), form);
  host.replaceChildren(box);
}

// The times of the user's mosque, copied by hand once: the calculation is then set on them.
function makeMosque(loc, list) {
  const code = currentLang(), box = el('details', 'box pr-mosque'), form = el('form', 'newp');
  const set = Object.entries(prefs.prayerAdjust).map(([k, m]) => `${PRAYER_NAMES[k][code]} ${m > 0 ? '+' : '−'}${Math.abs(m)} ${code === 'ar' ? 'د' : 'min'}`);
  const tuned = set.length > 0 || prefs.prayerMethod === 'Custom';
  box.append(el('summary', '', t('prTune')), el('p', 'hint', t('prTuneText')));
  if (tuned) box.append(el('p', 'pr-tuned', [t('prTuned'), ...set].join(' · ')));
  const fields = PRAYERS.map(k => {
    const label = el('label', '', PRAYER_NAMES[k][code]), input = el('input'), at = list.find(x => x.key === k).time;
    input.type = 'time'; input.required = true; input.name = k;
    input.value = [at.getHours(), at.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
    label.append(input); form.append(label);
    return input;
  });
  const apply = el('button', 'primary wide', t('prTuneApply'));
  form.append(apply);
  const done = message => { save(); schedulePrayerNotifs(); renderPrayer(); document.dispatchEvent(new Event('place')); toast(message); };
  form.onsubmit = e => {
    e.preventDefault();
    const found = matchMosque(loc.lat, loc.lng, new Date(), Object.fromEntries(fields.map(f => [f.name, f.value])), prefs);
    if (found.wrong) { toast(t('prTuneWrong')(PRAYER_NAMES[found.wrong][code])); return; }
    Object.assign(prefs, found, { prayerMethodCustom: true });
    done(t('prTuneDone'));
  };
  if (tuned) {
    const reset = el('button', 'wide', t('prTuneReset')); reset.type = 'button';
    reset.onclick = () => {
      Object.assign(prefs, { prayerAdjust: {}, prayerAngles: [], prayerMethodCustom: false, prayerMethod: methodNear(loc.lat, loc.lng, loc.cc) });
      done(t('prTuneOff'));
    };
    form.append(reset);
  }
  box.append(form, el('p', 'hint', t('prTuneSeason')));
  return box;
}

function renderTimes(host) {
  const code = currentLang();
  const { loc, list, next } = computeSchedule(new Date());

  const hero = el('article', 'pr-hero');
  const cd = el('b', 'pr-count', fmtCountdown(next.time - Date.now()));
  hero.append(
    el('small', '', `${t('prNext')} · ${PRAYER_NAMES[next.key][code] || PRAYER_NAMES[next.key].fr} (${fmtTime(next.time)})`),
    cd,
    withPin('span', 'pr-loc', loc.label)
  );

  const grid = el('div', 'pr-grid');
  list.forEach(item => {
    const isNext = item.key === next.key;
    const card = el('div', 'pr-row' + (isNext ? ' next' : '') + (item.key === 'sunrise' ? ' muted' : ''));
    card.append(el('span', '', PRAYER_NAMES[item.key][code] || PRAYER_NAMES[item.key].fr), el('b', '', fmtTime(item.time)));
    grid.append(card);
  });

  const controls = el('article', 'box');
  controls.append(el('h2', '', t('prSettings')));

  const form = el('div', 'newp');
  const cityLabel = el('label', 'wide', t('prCity'));
  cityLabel.append(makeCitySelect());

  const gpsBtn = makeGpsButton('wide');

  const mLabel = el('label', 'wide', t('prMethod'));
  const mSel = el('select');
  METHODS.forEach(m => { const o = el('option', '', m[code] || m.fr); o.value = m.id; mSel.append(o); });
  if (prefs.prayerMethod === 'Custom') mSel.append(Object.assign(el('option', '', t('prMyMosque')(...prefs.prayerAngles)), { value: 'Custom' }));
  mSel.value = prefs.prayerMethod || 'BEL';
  mSel.onchange = () => { prefs.prayerMethod = mSel.value; prefs.prayerMethodCustom = true; prefs.prayerAngles = []; prefs.prayerAdjust = {}; save(); schedulePrayerNotifs(); renderPrayer(); };
  mLabel.append(mSel);

  const madLabel = el('label', 'wide', t('prAsr'));
  const madSel = el('select');
  madSel.append(
    Object.assign(el('option', '', t('prAsrStd')), { value: 'shafi' }),
    Object.assign(el('option', '', t('prAsrHanafi')), { value: 'hanafi' })
  );
  madSel.value = prefs.prayerMadhab || 'shafi';
  madSel.onchange = () => { prefs.prayerMadhab = madSel.value; delete prefs.prayerAdjust.asr; save(); schedulePrayerNotifs(); renderPrayer(); };
  madLabel.append(madSel);

  form.append(cityLabel, gpsBtn, mLabel, madLabel);
  controls.append(form);

  const adhan = makeAdhanBox({ schedule: schedulePrayerNotifs, tryOut: () => { schedulePrayerNotifs(false, true); toast(t('adTryDone')); } });
  host.replaceChildren(hero, makeGpsButton('wide pr-gps-top'), grid, adhan, makeMosque(loc, list), controls);

  clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    if (document.body.dataset.screen !== 'prayer' || activeTab !== 'times') return;
    const ms = next.time - Date.now();
    if (ms <= 0) { renderPrayer(); return; }
    cd.textContent = fmtCountdown(ms);
  }, 1000);
}

function shortestDelta(from, to) {
  return ((to - from + 540) % 360) - 180;
}

function updateCompassDom(qiblaDeg) {
  const dial = document.querySelector('#qiblaDial');
  const ring = document.querySelector('#qiblaBox');
  const readout = document.querySelector('#qiblaHeading');
  const status = document.querySelector('#qiblaAligned');
  if (dial && heading !== null) {
    dial.style.transform = `rotate(${-smoothHeading}deg)`;
  }
  const diff = heading !== null ? Math.abs(shortestDelta(heading, qiblaDeg)) : 180;
  const aligned = heading !== null && diff <= 5;
  if (ring) ring.classList.toggle('aligned', aligned);
  if (readout) {
    readout.textContent = heading !== null ? `${t('prHeadingWord')} : ${Math.round(heading)}°` : '';
  }
  if (status) {
    status.hidden = !aligned;
  }
  if (aligned && !wasAligned) navigator.vibrate?.(40);
  wasAligned = aligned;
}

function handleOrientation(e, isAbs = false) {
  if (isAbs) hasAbsolute = true;
  else if (hasAbsolute) return;
  let h = null;
  if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
  else if (typeof e.alpha === 'number') h = (360 - e.alpha) % 360;
  if (h !== null && Number.isFinite(h)) {
    const prev = heading;
    heading = ((h % 360) + 360) % 360;
    if (prev === null) smoothHeading = heading;
    else smoothHeading += shortestDelta(smoothHeading, heading);
    updateCompassDom(computeSchedule(new Date()).qiblaDeg);
  }
}

const onAbsOrientation = e => handleOrientation(e, true);
const onRelOrientation = e => handleOrientation(e, false);

function stopCompass() {
  if (!compassActive) return;
  compassActive = false;
  hasAbsolute = false;
  wasAligned = false;
  window.removeEventListener('deviceorientationabsolute', onAbsOrientation);
  window.removeEventListener('deviceorientation', onRelOrientation);
}

function startCompass(btn) {
  const attach = () => {
    if (compassActive) return;
    compassActive = true;
    hasAbsolute = false;
    window.addEventListener('deviceorientationabsolute', onAbsOrientation);
    window.addEventListener('deviceorientation', onRelOrientation);
    if (btn) btn.textContent = t('prCompassOn');
  };
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    DeviceOrientationEvent.requestPermission().then(res => {
      if (res === 'granted') attach();
    }).catch(() => {});
  } else {
    attach();
  }
}

function buildCompassSvg(deg, code) {
  const cards = code === 'ar'
    ? { n: 'ش', e: 'ق', s: 'ج', w: 'غ' }
    : { n: 'N', e: 'E', s: 'S', w: 'W' };
  let ticks = '';
  for (let i = 0; i < 360; i += 5) {
    const major = i % 30 === 0;
    const med = i % 10 === 0;
    const y1 = major ? 22 : med ? 26 : 30;
    const stroke = major ? '#a8842f' : med ? '#566760' : '#9eb0a7';
    const sw = major ? 2.4 : med ? 1.5 : 1;
    ticks += `<line x1="140" y1="${y1}" x2="140" y2="36" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" transform="rotate(${i} 140 140)"/>`;
  }
  return `
  <div class="pr-compass-v2">
    <svg class="pr-compass-frame" viewBox="0 0 280 280" aria-hidden="true">
      <defs>
        <linearGradient id="qbGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ebd088"/>
          <stop offset="50%" stop-color="#b88f3b"/>
          <stop offset="100%" stop-color="#ebd088"/>
        </linearGradient>
        <radialGradient id="qbFace" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stop-color="var(--leaf)"/>
          <stop offset="100%" stop-color="var(--surface)"/>
        </radialGradient>
      </defs>
      <circle cx="140" cy="140" r="132" fill="url(#qbFace)" stroke="url(#qbGold)" stroke-width="5"/>
      <circle class="pr-align-ring" cx="140" cy="140" r="125" fill="none" stroke="var(--rule)" stroke-width="2"/>
      <!-- Fixed top marker indicating top of the phone -->
      <polygon points="140,2 133,16 147,16" fill="var(--green)"/>
    </svg>
    <svg id="qiblaDial" class="pr-dial-v2" viewBox="0 0 280 280" style="transform:rotate(${heading !== null ? -smoothHeading : 0}deg)" aria-hidden="true">
      <!-- Subtle 8-lobed geometric Islamic rosette watermark -->
      <g opacity="0.1" fill="none" stroke="var(--green)" stroke-width="1.4">
        <rect x="92" y="92" width="96" height="96" rx="4"/>
        <rect x="92" y="92" width="96" height="96" rx="4" transform="rotate(45 140 140)"/>
        <circle cx="140" cy="140" r="56"/>
      </g>
      ${ticks}
      <text x="140" y="54" text-anchor="middle" class="pr-card-lbl north">${cards.n}</text>
      <text x="228" y="145" text-anchor="middle" class="pr-card-lbl">${cards.e}</text>
      <text x="140" y="236" text-anchor="middle" class="pr-card-lbl">${cards.s}</text>
      <text x="52" y="145" text-anchor="middle" class="pr-card-lbl">${cards.w}</text>
      <!-- Exact Qibla needle + vector Kaaba icon -->
      <g transform="rotate(${deg} 140 140)">
        <line x1="140" y1="140" x2="140" y2="188" stroke="#9eb0a7" stroke-width="3" stroke-linecap="round"/>
        <polygon points="140,62 129,140 151,140" fill="var(--green)"/>
        <polygon points="140,62 140,140 151,140" fill="#a8842f" opacity="0.72"/>
        <!-- Minimal vector Kaaba -->
        <rect x="128" y="34" width="24" height="24" rx="3" fill="#1b1f1d" stroke="#ebd088" stroke-width="1.6"/>
        <rect x="128" y="40" width="24" height="4.5" fill="#d9b252"/>
        <circle cx="140" cy="140" r="8.5" fill="#ebd088" stroke="#15211b" stroke-width="2"/>
      </g>
    </svg>
  </div>`;
}

function renderQibla(host) {
  clearInterval(tickTimer);
  const code = currentLang();
  const { loc, qiblaDeg, dist } = computeSchedule(new Date());
  const deg = Math.round(qiblaDeg);
  const wrap = el('article', 'box pr-qibla-box');
  wrap.id = 'qiblaBox';
  wrap.append(withPin('p', 'hint', `${loc.label} · ${dist.toLocaleString()} km → Makkah`));

  const compass = el('div');
  compass.innerHTML = buildCompassSvg(deg, code);

  const alignedBadge = el('p', 'pr-aligned-pill', t('prQiblaAligned'));
  alignedBadge.id = 'qiblaAligned';
  alignedBadge.hidden = true;

  const stats = el('div', 'pr-qb-stats');
  const targetAngle = el('b', 'pr-angle', `${t('prQiblaWord')} : ${deg}°`);
  const headingAngle = el('small', 'pr-heading', heading !== null ? `${t('prHeadingWord')} : ${Math.round(heading)}°` : '');
  headingAngle.id = 'qiblaHeading';
  stats.append(targetAngle, headingAngle);

  const btn = el('button', 'primary', compassActive ? t('prCompassOn') : t('prCompassBtn'));
  btn.type = 'button';
  btn.onclick = () => startCompass(btn);

  wrap.append(compass, alignedBadge, stats, el('p', 'hint', t('prQiblaHint')), btn, makeGpsButton('wide'));
  host.replaceChildren(wrap);
  updateCompassDom(qiblaDeg);
}

function renderMosques(host, force = false) {
  clearInterval(tickTimer);
  stopCompass();
  const loc = activeCoords();
  const cacheKey = `${loc.lat.toFixed(3)},${loc.lng.toFixed(3)}:${mosqueRadius}`;
  const frag = document.createDocumentFragment();

  const top = el('article', 'box');
  const locLine = withPin('p', 'hint', loc.label);
  const row = el('div', 'row wrap-row');
  const seg = el('div', 'seg');
  [5, 10, 20].forEach(r => {
    const b = el('button', '', `${r} km`);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(mosqueRadius === r));
    b.onclick = () => { mosqueRadius = r; renderMosques(host, true); };
    seg.append(b);
  });
  const refreshBtn = el('button', 'primary', t('prMosquesSearch'));
  refreshBtn.type = 'button';
  refreshBtn.onclick = () => renderMosques(host, true);
  row.append(seg, refreshBtn);
  top.append(locLine, row, makeGpsButton('wide'));
  frag.append(top);

  const state = el('p', 'hint'), listWrap = el('div', 'pr-mosque-list');
  state.setAttribute('role', 'status');
  frag.append(state, listWrap, missingMosque(loc), el('p', 'hint pr-osm-credit', t('prOsmCredit')));
  host.replaceChildren(frag);

  const paint = (items, how) => {
    if (!listWrap.isConnected) return; // another tab, or another search
    if (how === 'done') mosqueCache = { key: cacheKey, items };
    state.textContent = how === 'wait' ? t('statusLoading') : how === 'offline' ? t(items.length ? 'prMosquesPart' : 'prMosquesErr') : items.length ? t('prMosquesFound')(items.length, mosqueRadius) : t('prMosquesEmpty')(mosqueRadius);
    listWrap.replaceChildren(...items.slice(0, 60).map(m => {
      const card = el('article', 'box pr-mosque-card'), head = el('div', 'row');
      head.append(el('b', '', m.name || t('prMosqueUnnamed')), el('span', 'pr-dist-badge', formatDist(m.km)));
      card.append(head);
      if (m.address) card.append(el('p', 'hint', m.address));
      card.append(outLink(t('prMosqueRoute'), `https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`));
      return card;
    }));
  };
  if (!force && mosqueCache.key === cacheKey && mosqueCache.items) paint(mosqueCache.items, 'done');
  else findMosques(loc.lat, loc.lng, mosqueRadius, paint);
}
function outLink(text, href) {
  const a = el('a', 'pr-route-btn', text);
  a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
  return a;
}
// no source has them all: look elsewhere, or add it for everyone
function missingMosque(loc) {
  const box = el('article', 'box pr-missing'), row = el('div', 'row wrap-row');
  row.append(outLink(t('prMissingMaps'), `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${t('prMissingQuery')} ${loc.label}`)}`),
    outLink(t('prMissingAdd'), `https://www.openstreetmap.org/note/new#map=15/${loc.lat.toFixed(3)}/${loc.lng.toFixed(3)}`));
  box.append(el('b', '', t('prMissing')), el('p', 'hint', t('prMissingText')), row);
  return box;
}

// tabs of another module: { id, label, render }

function renderPrayer() {
  const host = $('prayerContent'), tabs = $('prayerTabs');
  if (!host || !tabs) return;
  stopSample();
  const list = [
    { id: 'times', label: t('prTabTimes') },
    { id: 'qibla', label: t('prTabQibla') },
    { id: 'mosques', label: t('prTabMosques') },
  ];
  tabs.replaceChildren(...list.map(x => {
    const b = el('button', '', x.label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(x.id === activeTab));
    b.onclick = () => { activeTab = x.id; renderPrayer(); };
    return b;
  }));

  if (!activeCoords()) renderAsk(host);
  else if (activeTab === 'times') renderTimes(host);
  else if (activeTab === 'qibla') renderQibla(host);
  else renderMosques(host);
}

export function wirePrayer() {
  document.addEventListener('screen', e => {
    if (e.detail === 'prayer') renderPrayer();
    else { clearInterval(tickTimer); stopCompass(); stopSample(); }
  });
  // also sent when the app starts: the reminders of the coming days are renewed
  document.addEventListener('langchange', () => schedulePrayerNotifs());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && fixing) { fixing = false; search(); } }); // back from the settings of the phone
  document.addEventListener('visibilitychange', () => { if (!document.hidden && remindedOn !== new Date().toDateString()) schedulePrayerNotifs(); });
  document.addEventListener('langchange', () => {
    if (document.body.dataset.screen === 'prayer') renderPrayer();
  });
}
