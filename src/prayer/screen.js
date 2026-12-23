// Prayer screen: local astronomical prayer times (adhan), Qibla compass, Adult & Kids guides.
import { CalculationMethod, CalculationParameters, Coordinates, Madhab, PrayerTimes, Qibla } from 'adhan';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { prefs, save } from '../state.js';
import { showScreen } from '../listen/screen.js';
import { day } from '../memo/dashboard.js';
import { CITIES, METHODS, distanceKm } from './cities.js';
import { DAILY_PRAYERS, KIDS_STEPS, SALAH_STEPS, WUDU_STEPS, poseSvg } from './guide.js';
import { findMosques, formatDist } from './mosques.js';

let mosqueRadius = 5;
let mosqueCache = { key: '', items: null };

let activeTab = 'times';
let tickTimer = 0;
let compassActive = false;
let hasAbsolute = false;
let heading = null;
let smoothHeading = 0;
let wasAligned = false;

function buildParams(methodId, asrMadhhab) {
  let params;
  if (methodId === 'UOIF') params = new CalculationParameters('Other', 12, 12);
  else if (methodId === 'BEL') params = new CalculationParameters('Other', 15, 15);
  else if (methodId === 'MWL') params = CalculationMethod.MuslimWorldLeague();
  else if (methodId === 'Egyptian') params = CalculationMethod.Egyptian();
  else if (methodId === 'UmmAlQura') params = CalculationMethod.UmmAlQura();
  else if (methodId === 'NorthAmerica') params = CalculationMethod.NorthAmerica();
  else if (methodId === 'Turkey') params = CalculationMethod.Turkey();
  else params = CalculationMethod.MuslimWorldLeague();
  params.madhab = asrMadhhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  return params;
}

function activeCoords() {
  if (prefs.prayerGps && typeof prefs.prayerGps.lat === 'number') {
    return { lat: prefs.prayerGps.lat, lng: prefs.prayerGps.lng, label: t('prGpsLabel'), isGps: true };
  }
  const city = CITIES.find(c => c.id === prefs.prayerCity) || CITIES[0];
  const code = currentLang();
  return { lat: city.lat, lng: city.lng, label: `${city[code] || city.fr} (${city.cc})`, isGps: false };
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
  const params = buildParams(prefs.prayerMethod || 'BEL', prefs.prayerMadhab || 'shafi');
  const today = new PrayerTimes(coords, now, params);
  const tomDate = new Date(now); tomDate.setDate(tomDate.getDate() + 1);
  const tomorrow = new PrayerTimes(coords, tomDate, params);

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

async function schedulePrayerNotifs() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({ notifications: [201, 202, 203, 204, 205].map(id => ({ id })) });
    if (!prefs.prayerNotifs) return;
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return;
    const { list } = computeSchedule(new Date());
    const code = currentLang();
    const names = Object.fromEntries(DAILY_PRAYERS.map(p => [p.key, p[code] || p.fr]));
    const notifs = DAILY_PRAYERS.map((p, i) => {
      const item = list.find(x => x.key === p.key);
      if (!item) return null;
      return {
        id: 201 + i,
        title: `${names[p.key]} · ${fmtTime(item.time)}`,
        body: t('prNotifBody'),
        schedule: { on: { hour: item.time.getHours(), minute: item.time.getMinutes() }, repeats: true, allowWhileIdle: true },
      };
    }).filter(Boolean);
    if (notifs.length) await LocalNotifications.schedule({ notifications: notifs });
  } catch (e) { console.warn('prayer notif failed', e); }
}

function makeGpsButton(cls = '') {
  const active = Boolean(prefs.prayerGps && typeof prefs.prayerGps.lat === 'number');
  const b = el('button', cls, active ? `✓ ${t('prUseGps')}` : t('prUseGps'));
  b.type = 'button';
  b.setAttribute('aria-pressed', String(active));
  b.onclick = () => {
    if (!navigator.geolocation) { b.textContent = t('prGpsErr'); return; }
    b.textContent = t('statusLoading');
    navigator.geolocation.getCurrentPosition(pos => {
      prefs.prayerGps = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      mosqueCache = { key: '', items: null };
      save(); schedulePrayerNotifs(); renderPrayer();
    }, () => {
      b.textContent = t('prGpsErr');
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  };
  return b;
}

const PRAYER_NAMES = {
  fajr: { fr: 'Fajr', en: 'Fajr', ar: 'الفجر' },
  sunrise: { fr: 'Shuruq', en: 'Sunrise', ar: 'الشروق' },
  dhuhr: { fr: 'Dhuhr', en: 'Dhuhr', ar: 'الظهر' },
  asr: { fr: '‘Asr', en: '‘Asr', ar: 'العصر' },
  maghrib: { fr: 'Maghrib', en: 'Maghrib', ar: 'المغرب' },
  isha: { fr: '‘Isha', en: '‘Isha', ar: 'العشاء' },
};

// for the home screen
export function nextPrayer() {
  const { loc, next } = computeSchedule();
  return { name: PRAYER_NAMES[next.key][currentLang()] || PRAYER_NAMES[next.key].fr, time: fmtTime(next.time), place: loc.label };
}

function renderTimes(host) {
  const code = currentLang();
  const { loc, list, next } = computeSchedule(new Date());

  const hero = el('article', 'pr-hero');
  const cd = el('b', 'pr-count', fmtCountdown(next.time - Date.now()));
  hero.append(
    el('small', '', `${t('prNext')} · ${PRAYER_NAMES[next.key][code] || PRAYER_NAMES[next.key].fr} (${fmtTime(next.time)})`),
    cd,
    el('span', 'pr-loc', `📍 ${loc.label}`)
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
  const citySel = el('select');
  CITIES.forEach(c => {
    const o = el('option', '', `${c[code] || c.fr} (${c.cc})`);
    o.value = c.id;
    citySel.append(o);
  });
  citySel.value = prefs.prayerCity || 'brussels';
  citySel.onchange = () => {
    const chosen = CITIES.find(c => c.id === citySel.value);
    prefs.prayerCity = citySel.value;
    prefs.prayerGps = null;
    if (chosen && !prefs.prayerMethodCustom) prefs.prayerMethod = chosen.method;
    save(); schedulePrayerNotifs(); renderPrayer();
  };
  cityLabel.append(citySel);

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

  const nWrap = el('label', 'chk wide');
  const nChk = el('input'); nChk.type = 'checkbox';
  nChk.checked = Boolean(prefs.prayerNotifs);
  nChk.disabled = !Capacitor.isNativePlatform();
  nChk.onchange = () => { prefs.prayerNotifs = nChk.checked; save(); schedulePrayerNotifs(); };
  nWrap.append(nChk, el('span', '', t('prNotifToggle')));

  form.append(cityLabel, gpsBtn, mLabel, madLabel, nWrap);
  controls.append(form);
  if (!Capacitor.isNativePlatform()) controls.append(el('p', 'hint', t('remindNativeOnly')));

  host.replaceChildren(hero, makeGpsButton('wide pr-gps-top'), grid, controls);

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
  wrap.append(el('p', 'hint', `📍 ${loc.label} · ${dist.toLocaleString()} km → Makkah`));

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

function renderGuide(host) {
  clearInterval(tickTimer);
  stopCompass();
  const code = currentLang();
  const isAr = code === 'ar';
  const frag = document.createDocumentFragment();
  frag.append(el('p', 'hint p-disclaimer', t('prGuideNote')));

  // Daily rakat summary table
  const tbl = el('article', 'box');
  tbl.append(el('h2', '', t('prRakatTitle')));
  const rGrid = el('div', 'pr-rakat-grid');
  DAILY_PRAYERS.forEach(p => {
    const c = el('div', 'pr-rakat-chip');
    c.append(el('b', '', p[code] || p.fr), el('small', '', `${p.rakat} ${t('prRakatWord')}`));
    rGrid.append(c);
  });
  tbl.append(rGrid);
  frag.append(tbl);

  // Wudu steps
  const wudu = el('article', 'box');
  wudu.append(el('h2', '', t('prWuduTitle')));
  const ol = el('ol', 'fq-list');
  WUDU_STEPS.forEach(st => ol.append(el('li', '', st[code] || st.fr)));
  wudu.append(ol);
  frag.append(wudu);

  // Salah steps
  SALAH_STEPS.forEach(st => {
    const card = el('article', 'pr-step');
    const head = el('div', 'pr-step-head');
    const iconWrap = el('div', 'pr-pose-wrap');
    iconWrap.innerHTML = poseSvg(st.pose);
    const meta = el('div');
    meta.append(el('b', '', st.title[code] || st.title.fr), el('p', 'hint', st.desc[code] || st.desc.fr));
    head.append(iconWrap, meta);
    const ar = el('p', 'dua-ar', st.ar); ar.dir = 'rtl'; ar.lang = 'ar';
    card.append(head, ar);
    if (!isAr) {
      const ph = el('p', 'ph', st.ph);
      const tr = el('p', 'dua-tr', st.tr[code] || st.tr.fr);
      card.append(ph, tr);
    }
    frag.append(card);
  });

  const fiqhBtn = el('button', 'primary wide', t('prSeeFiqh'));
  fiqhBtn.type = 'button';
  fiqhBtn.onclick = () => showScreen('fiqh');
  frag.append(fiqhBtn);
  host.replaceChildren(frag);
}

function renderKids(host) {
  clearInterval(tickTimer);
  stopCompass();
  const code = currentLang();
  const isAr = code === 'ar';
  const todayKey = day();
  if (!prefs.kidPrayers || prefs.kidPrayers.day !== todayKey) {
    prefs.kidPrayers = { day: todayKey, done: {} };
    save();
  }

  const frag = document.createDocumentFragment();
  const tracker = el('article', 'box pr-kids-box');
  tracker.append(el('h2', '', t('prKidsTrackTitle')));
  const doneCount = Object.values(prefs.kidPrayers.done).filter(Boolean).length;
  const sub = el('p', 'hint', t('prKidsCount')(doneCount));
  const row = el('div', 'pr-kid-row');
  DAILY_PRAYERS.forEach(p => {
    const on = Boolean(prefs.kidPrayers.done[p.key]);
    const b = el('button', 'pr-kid-pill' + (on ? ' on' : ''));
    b.type = 'button';
    b.setAttribute('aria-pressed', String(on));
    b.textContent = `${on ? '✓ ' : ''}${p[code] || p.fr}`;
    b.onclick = () => {
      prefs.kidPrayers.done[p.key] = !on;
      save();
      renderKids(host);
    };
    row.append(b);
  });
  tracker.append(sub, row);
  frag.append(tracker);

  KIDS_STEPS.forEach((st, i) => {
    const card = el('article', 'pr-step pr-kid-card');
    const head = el('div', 'pr-step-head');
    const iconWrap = el('div', 'pr-pose-wrap kid');
    iconWrap.innerHTML = poseSvg(st.pose);
    const meta = el('div');
    meta.append(el('b', '', `${i + 1}. ${st.title[code] || st.title.fr}`), el('p', 'hint', st.tip[code] || st.tip.fr));
    head.append(iconWrap, meta);
    const ar = el('p', 'dua-ar', st.say); ar.dir = 'rtl'; ar.lang = 'ar';
    card.append(head, ar);
    if (!isAr) card.append(el('p', 'ph', st.ph));
    frag.append(card);
  });

  host.replaceChildren(frag);
}

function renderMosques(host, force = false) {
  clearInterval(tickTimer);
  stopCompass();
  const loc = activeCoords();
  const cacheKey = `${loc.lat.toFixed(3)},${loc.lng.toFixed(3)}:${mosqueRadius}`;
  const frag = document.createDocumentFragment();

  const top = el('article', 'box');
  const locLine = el('p', 'hint', `📍 ${loc.label}`);
  const row = el('div', 'row wrap-row');
  const seg = el('div', 'seg');
  [5, 10].forEach(r => {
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

  const listWrap = el('div', 'pr-mosque-list');
  frag.append(listWrap);
  frag.append(el('p', 'hint pr-osm-credit', t('prOsmCredit')));
  host.replaceChildren(frag);

  const paintList = items => {
    if (!items.length) {
      listWrap.replaceChildren(el('p', 'hint', t('prMosquesEmpty')(mosqueRadius)));
      return;
    }
    const nodes = items.map(m => {
      const card = el('article', 'box pr-mosque-card');
      const head = el('div', 'row');
      const title = el('b', '', m.name || t('prMosqueUnnamed'));
      const dist = el('span', 'pr-dist-badge', formatDist(m.km));
      head.append(title, dist);
      card.append(head);
      if (m.address) card.append(el('p', 'hint', m.address));
      const go = el('a', 'pr-route-btn', t('prMosqueRoute'));
      go.href = m.mapsUrl;
      go.target = '_blank';
      go.rel = 'noopener noreferrer';
      card.append(go);
      return card;
    });
    listWrap.replaceChildren(...nodes);
  };

  if (!force && mosqueCache.key === cacheKey && mosqueCache.items) {
    paintList(mosqueCache.items);
    return;
  }

  listWrap.replaceChildren(el('p', 'hint', t('statusLoading')));
  findMosques(loc.lat, loc.lng, mosqueRadius)
    .then(items => {
      mosqueCache = { key: cacheKey, items };
      if (activeTab === 'mosques' && document.body.dataset.screen === 'prayer') paintList(items);
    })
    .catch(() => {
      if (activeTab === 'mosques' && document.body.dataset.screen === 'prayer') {
        listWrap.replaceChildren(el('p', 'hint', t('prMosquesErr')));
      }
    });
}

function renderPrayer() {
  const host = $('prayerContent'), tabs = $('prayerTabs');
  if (!host || !tabs) return;
  const list = [
    { id: 'times', label: t('prTabTimes') },
    { id: 'qibla', label: t('prTabQibla') },
    { id: 'mosques', label: t('prTabMosques') },
    { id: 'guide', label: t('prTabGuide') },
    { id: 'kids', label: t('prTabKids') },
  ];
  tabs.replaceChildren(...list.map(x => {
    const b = el('button', '', x.label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(x.id === activeTab));
    b.onclick = () => { activeTab = x.id; renderPrayer(); };
    return b;
  }));

  if (activeTab === 'times') renderTimes(host);
  else if (activeTab === 'qibla') renderQibla(host);
  else if (activeTab === 'mosques') renderMosques(host);
  else if (activeTab === 'guide') renderGuide(host);
  else renderKids(host);
}

export function wirePrayer() {
  document.addEventListener('screen', e => {
    if (e.detail === 'prayer') renderPrayer();
    else { clearInterval(tickTimer); stopCompass(); }
  });
  document.addEventListener('langchange', () => {
    if (document.body.dataset.screen === 'prayer') renderPrayer();
  });
}
