// Learning to pray: adult and kids guides. Only in the edition with the "Plus" screen.
import { el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { prefs, save } from '../state.js';
import { showScreen } from '../listen/screen.js';
import { day } from '../memo/dashboard.js';
import { DAILY_PRAYERS, KIDS_STEPS, SALAH_STEPS, WUDU_STEPS, poseSvg } from './guide.js';

export function renderGuide(host) {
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

export function renderKids(host) {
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
