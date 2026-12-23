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

let activeTab = 'times';
let tickTimer = 0;
let compassActive = false;
let heading = null;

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

function fmtHijri(dt) {
  const loc = currentLang() === 'ar' ? 'ar-SA-u-ca-islamic-umalqura' : currentLang() === 'en' ? 'en-GB-u-ca-islamic-umalqura' : 'fr-FR-u-ca-islamic-umalqura';
  const fb = currentLang() === 'ar' ? 'ar-u-ca-islamic' : currentLang() === 'en' ? 'en-u-ca-islamic' : 'fr-u-ca-islamic';
  const fmt = l => {
    const parts = new Intl.DateTimeFormat(l, { day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(dt);
    const get = type => parts.find(p => p.type === type)?.value || '';
    return `${get('day')} ${get('month')} ${get('year')}`.trim();
  };
  try { return fmt(loc); } catch { return fmt(fb); }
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

function renderTimes(host) {
  const code = currentLang();
  const { loc, list, next } = computeSchedule(new Date());
  const pLabels = {
    fajr: { fr: 'Fajr', en: 'Fajr', ar: 'الفجر' },
    sunrise: { fr: 'Shuruq', en: 'Sunrise', ar: 'الشروق' },
    dhuhr: { fr: 'Dhuhr', en: 'Dhuhr', ar: 'الظهر' },
    asr: { fr: '‘Asr', en: '‘Asr', ar: 'العصر' },
    maghrib: { fr: 'Maghrib', en: 'Maghrib', ar: 'المغرب' },
    isha: { fr: '‘Isha', en: '‘Isha', ar: 'العشاء' },
  };

  const hero = el('article', 'pr-hero');
  const cd = el('b', 'pr-count', fmtCountdown(next.time - Date.now()));
  hero.append(
    el('small', 'pr-hijri', fmtHijri(new Date())),
    el('small', '', `${t('prNext')} · ${pLabels[next.key][code] || pLabels[next.key].fr} (${fmtTime(next.time)})`),
    cd,
    el('span', 'pr-loc', `📍 ${loc.label}`)
  );

  const grid = el('div', 'pr-grid');
  list.forEach(item => {
    const isNext = item.key === next.key;
    const card = el('div', 'pr-row' + (isNext ? ' next' : '') + (item.key === 'sunrise' ? ' muted' : ''));
    card.append(el('span', '', pLabels[item.key][code] || pLabels[item.key].fr), el('b', '', fmtTime(item.time)));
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

  const gpsBtn = el('button', 'wide', t('prUseGps'));
  gpsBtn.type = 'button';
  gpsBtn.onclick = () => {
    if (!navigator.geolocation) return;
    gpsBtn.textContent = t('statusLoading');
    navigator.geolocation.getCurrentPosition(pos => {
      prefs.prayerGps = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      save(); schedulePrayerNotifs(); renderPrayer();
    }, () => {
      gpsBtn.textContent = t('prGpsErr');
    }, { timeout: 8000 });
  };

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

  host.replaceChildren(hero, grid, controls);

  clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    if (document.body.dataset.screen !== 'prayer' || activeTab !== 'times') return;
    const ms = next.time - Date.now();
    if (ms <= 0) { renderPrayer(); return; }
    cd.textContent = fmtCountdown(ms);
  }, 1000);
}

function handleOrientation(e) {
  let h = null;
  if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
  else if (typeof e.alpha === 'number') h = (360 - e.alpha) % 360;
  if (h !== null && Number.isFinite(h)) {
    heading = h;
    const dial = document.querySelector('#qiblaDial');
    const arrow = document.querySelector('#qiblaArrow');
    const info = computeSchedule(new Date());
    if (dial) dial.style.transform = `rotate(${-heading}deg)`;
    if (arrow) arrow.style.transform = `rotate(${info.qiblaDeg}deg)`;
  }
}

function stopCompass() {
  if (!compassActive) return;
  compassActive = false;
  window.removeEventListener('deviceorientationabsolute', handleOrientation);
  window.removeEventListener('deviceorientation', handleOrientation);
}

function startCompass(btn) {
  const attach = () => {
    if (compassActive) return;
    compassActive = true;
    window.addEventListener('deviceorientationabsolute', handleOrientation);
    window.addEventListener('deviceorientation', handleOrientation);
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

function renderQibla(host) {
  clearInterval(tickTimer);
  const { loc, qiblaDeg, dist } = computeSchedule(new Date());
  const deg = Math.round(qiblaDeg);
  const wrap = el('article', 'box pr-qibla-box');
  wrap.append(el('p', 'hint', `📍 ${loc.label} · ${dist.toLocaleString()} km → Makkah`));

  const compass = el('div', 'pr-compass');
  compass.innerHTML = `
    <div id="qiblaDial" class="pr-dial" style="transform:rotate(${heading !== null ? -heading : 0}deg)">
      <span class="pr-n">N</span>
      <span class="pr-e">E</span>
      <span class="pr-s">S</span>
      <span class="pr-w">W</span>
      <div id="qiblaArrow" class="pr-arrow" style="transform:rotate(${deg}deg)">
        <span class="pr-kaaba" aria-hidden="true">🕋</span>
        <i class="pr-needle"></i>
      </div>
    </div>`;

  const angle = el('p', 'pr-angle', `${deg}°`);
  const btn = el('button', 'primary', compassActive ? t('prCompassOn') : t('prCompassBtn'));
  btn.type = 'button';
  btn.onclick = () => startCompass(btn);

  wrap.append(compass, angle, el('p', 'hint', t('prQiblaHint')), btn);
  host.replaceChildren(wrap);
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

function renderPrayer() {
  const host = $('prayerContent'), tabs = $('prayerTabs');
  if (!host || !tabs) return;
  const list = [
    { id: 'times', label: t('prTabTimes') },
    { id: 'qibla', label: t('prTabQibla') },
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
