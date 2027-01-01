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
import { kmBetween } from './merge.js';
import { AWAY, blur } from './blur.js';
import { PRAYERS, timesOf } from './method.js';
import { planReminders } from './plan.js';
import { renderQibla } from './qibla.js';
import { stopCompass } from './compass.js';
import { canAdhan, fileOf, keepVoices, setAdhans } from './adhan.js';
import { makeAdhanBox, stopSample } from './adhanbox.js';
import { muezzinOf, voiceFor } from './voices.js';

let mosqueRadius = 5;
let mosqueCache = { key: '', items: null };
// Where the phone is now, for the distances: { lat, lng, accuracy }. The place of the prayers (prefs.prayerGps) only follows from 5 km on.
let here = null, askedAt = 0; // askedAt: the last answer of the phone, found or not
const exact = p => p?.accuracy <= 100;

let activeTab = 'times';
export const setPrayerTab = id => { activeTab = id; }; // before the screen is opened
let tickTimer = 0;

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

  const list = [
    { key: 'fajr', time: today.fajr },
    { key: 'sunrise', time: today.sunrise },
    { key: 'dhuhr', time: today.dhuhr },
    { key: 'asr', time: today.asr },
    { key: 'maghrib', time: today.maghrib },
    { key: 'isha', time: today.isha },
  ];
  let next = list.find(x => x.key !== 'sunrise' && x.time > now);
  // the days are those of the phone: in a town far to the east, tomorrow's Fajr may be over before midnight here
  for (let d = 1; !next; d++) {
    const date = new Date(now); date.setDate(date.getDate() + d);
    const day = timesOf(loc.lat, loc.lng, date, prefs), key = PRAYERS.find(k => day[k] > now);
    if (key) next = { key, time: day[key] };
  }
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
  prefs.prayerGps = { ...blur({ lat, lng }, AWAY), town }; prefs.prayerTown = {}; prefs.prayerAsked = false;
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
  mSel.value = prefs.prayerMethod || 'BEL';
  mSel.onchange = () => { prefs.prayerMethod = mSel.value; prefs.prayerMethodCustom = true; save(); schedulePrayerNotifs(); renderPrayer(); };
  mLabel.append(mSel);

  const madLabel = el('label', 'wide', t('prAsr'));
  const madSel = el('select');
  madSel.append(
    Object.assign(el('option', '', t('prAsrStd')), { value: 'shafi' }),
    Object.assign(el('option', '', t('prAsrHanafi')), { value: 'hanafi' })
  );
  madSel.value = prefs.prayerMadhab || 'shafi';
  madSel.onchange = () => { prefs.prayerMadhab = madSel.value; save(); schedulePrayerNotifs(); renderPrayer(); };
  madLabel.append(madSel);

  form.append(cityLabel, gpsBtn, mLabel, madLabel);
  controls.append(form);

  const adhan = makeAdhanBox({ schedule: schedulePrayerNotifs, tryOut: () => { schedulePrayerNotifs(false, true); toast(t('adTryDone')); } });
  host.replaceChildren(hero, makeGpsButton('wide pr-gps-top'), grid, adhan, controls);

  clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    if (document.body.dataset.screen !== 'prayer' || activeTab !== 'times') return;
    const ms = next.time - Date.now();
    if (ms <= 0) { renderPrayer(); return; }
    cd.textContent = fmtCountdown(ms);
  }, 1000);
}

function renderMosques(host, force = false) {
  clearInterval(tickTimer);
  stopCompass();
  const town = activeCoords(), loc = town.isGps && here ? { ...town, lat: here.lat, lng: here.lng } : town, sharp = !town.isGps || exact(here);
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
  frag.append(state, el('p', 'hint pr-from', t(town.isGps ? sharp ? 'prFromHere' : 'prFromNear' : 'prFromTown')(town.label)), listWrap, missingMosque(loc), el('p', 'hint pr-osm-credit', t('prOsmCredit')));
  host.replaceChildren(frag);

  const paint = (items, how) => {
    if (!listWrap.isConnected) return; // another tab, or another search
    if (how === 'done') mosqueCache = { key: cacheKey, items };
    state.textContent = how === 'wait' ? t('statusLoading') : how === 'offline' ? t(items.length ? 'prMosquesPart' : 'prMosquesErr') : items.length ? t('prMosquesFound')(items.length, mosqueRadius) : t('prMosquesEmpty')(mosqueRadius);
    listWrap.replaceChildren(...items.slice(0, 60).map(m => {
      const card = el('article', 'box pr-mosque-card'), head = el('div', 'row');
      head.append(el('b', '', m.name || t('prMosqueUnnamed')), el('span', 'pr-dist-badge', formatDist(m.km, sharp)));
      card.append(head);
      if (m.address) card.append(el('p', 'hint', m.address));
      card.append(outLink(t('prMosqueRoute'), `https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`));
      return card;
    }));
  };
  if (!force && mosqueCache.key === cacheKey && mosqueCache.items) paint(mosqueCache.items, 'done');
  else findMosques(loc.lat, loc.lng, mosqueRadius, paint);
  if (town.isGps) whereNow(town, host, force);
}
// The place saved may be a few kilometres and a few days old: the phone is asked again, and the list redrawn if that changes anything.
async function whereNow(town, host, force) {
  if (!force && Date.now() - askedAt < 60000) return;
  const from = here ?? town, now = await locate(1, true).catch(e => { console.warn('place', e); return null; });
  askedAt = Date.now();
  if (!now) return;
  here = now;
  if (distanceKm(now.lat, now.lng, town.lat, town.lng) >= 5) { await setPosition(now); return; }
  if (host.isConnected && document.body.dataset.screen === 'prayer' && activeTab === 'mosques' && (from === town || exact(from) !== exact(now) || kmBetween(now.lat, now.lng, from.lat, from.lng) > .05)) renderMosques(host);
}
function outLink(text, href) {
  const a = el('a', 'pr-route-btn', text);
  a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
  return a;
}
// no source has them all: look elsewhere, or add it for everyone
function missingMosque(loc) {
  const box = el('article', 'box pr-missing'), row = el('div', 'row wrap-row'), spot = blur(loc, AWAY);
  row.append(outLink(t('prMissingMaps'), `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${t('prMissingQuery')} ${loc.label}`)}`),
    outLink(t('prMissingAdd'), `https://www.openstreetmap.org/note/new#map=14/${spot.lat.toFixed(3)}/${spot.lng.toFixed(3)}`));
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

  if (activeTab !== 'qibla') stopCompass();
  if (!activeCoords()) renderAsk(host);
  else if (activeTab === 'times') renderTimes(host);
  else if (activeTab === 'qibla') {
    clearInterval(tickTimer);
    const { loc, qiblaDeg, dist } = computeSchedule();
    renderQibla(host, { loc, qibla: qiblaDeg, where: withPin('p', 'hint', `${loc.label} · ${dist.toLocaleString()} km → Makkah`), gps: makeGpsButton('wide') });
  }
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
