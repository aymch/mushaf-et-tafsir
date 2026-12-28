// Dou'a (Invocations) screen organized by daily theme, in FR / EN / AR.
import { $, buzz, el, icon } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { verses } from '../library/verse.js';
import { DUA_THEMES } from './data.js';
import { threeDays, whiteDays } from '../home/date.js';
import { fitCard, verseCards } from '../home/screen.js';
import { lookUp, skyNow } from '../home/weather.js';
import { activeCoords } from '../prayer/screen.js';
import { prefs, save } from '../state.js';
import { momentItem, wakingUp } from './moment.js';
import { OWN } from './salat.js';

// counts the repetitions; nothing is saved
function repeat(max) {
  const b = el('button', 'dua-count', `0 / ${max}`); let n = 0;
  b.type = 'button'; b.dir = 'ltr';
  b.onclick = () => { buzz(); n = n === max ? 0 : n + 1; b.textContent = `${n === max ? '✓ ' : ''}${n} / ${max}`; b.classList.toggle('done', n === max); };
  return b;
}
// `item.verses` come from the Quran data, any other text from the item itself
export function duaCard(item) {
  const code = currentLang(), isAr = code === 'ar', card = el('article', 'dua-card'), foot = el('div', 'dua-foot');
  foot.append(el('small', 'dua-src', item.src[code] || item.src.fr));
  if (item.verses) {
    const box = el('div'); card.append(box, foot);
    Promise.all(item.verses.map(v => verses(...v))).then(all => box.append(...all.flat())).catch(e => { console.warn(e); box.replaceChildren(el('p', 'hint', t('loadFailed'))); });
    return card;
  }
  const ar = el('p', 'dua-ar', item.ar); ar.dir = 'rtl'; ar.lang = 'ar';
  card.append(ar);
  if (!isAr) {
    const ph = el('p', 'ph', item.ph); ph.lang = 'ar-Latn';
    const tr = el('p', 'dua-tr', item[code] || item.fr); tr.lang = code;
    card.append(ph, tr);
  }
  const copy = el('button', 'dua-copy', t('copyBtn'));
  copy.type = 'button';
  copy.onclick = () => {
    const text = isAr ? item.ar : `${item.ar}\n${item.ph}\n${item[code] || item.fr}`;
    navigator.clipboard?.writeText(text).then(() => {
      copy.textContent = t('copiedBtn');
      setTimeout(() => { copy.textContent = t('copyBtn'); }, 1600);
    }).catch(() => {});
  };
  foot.append(copy);
  if (item.count) card.append(repeat(item.count));
  card.append(foot);
  return card;
}

// the drawing of each theme (index.html)
const DRAWINGS = { morning: 'sunrise', evening: 'moon', sleep: 'bed', after: 'beads', home: 'door', mosque: 'mosque', meal: 'bowl', travel: 'case', weather: 'rain', distress: 'hands' };
let activeTheme = DUA_THEMES[0].id;

function openTheme(id) {
  activeTheme = id;
  renderTheme();
  showScreen('duas');
}
function renderDua() {
  const code = currentLang();
  $('duaThemes').replaceChildren(...DUA_THEMES.map(th => {
    const b = el('button', 'dua-tile'), pic = el('span', 'hub-ico');
    b.type = 'button'; b.dataset.dua = th.id;
    pic.append(icon(DRAWINGS[th.id])); b.append(pic, el('b', '', th[code] || th.fr));
    b.onclick = () => openTheme(th.id);
    return b;
  }));
}
function renderTheme() {
  const code = currentLang(), theme = DUA_THEMES.find(x => x.id === activeTheme);
  $('duasTitle').textContent = theme[code] || theme.fr;
  $('duaContent').replaceChildren(el('p', 'hint p-disclaimer', t('duaNote')), ...theme.items.map(duaCard));
}

// for the home screen: the invocations of the moment, each with what to draw
const HADITHS = { ar: () => import('../library/data/moment.ar.json'), fr: () => import('../library/data/moment.fr.json'), en: () => import('../library/data/moment.en.json') };
const arabicText = text => { const p = el('p', 'dua-ar', text); p.dir = 'rtl'; p.lang = 'ar'; return p; };
const said = text => { const p = el('p', 'tr', text); p.lang = currentLang(); return p; };
// a hadith comes in two versions, for small screens: with the Arabic, or the translation alone
async function hadithCards(id, white) {
  const code = currentLang(), [ar, own] = (await Promise.all([HADITHS.ar(), HADITHS[code]()])).map((m, i) => m.default.find(h => h.id === id) || OWN[id][i ? code : 'ar']);
  // its source, HadeethEnc.com, is named in the settings, with the other sources
  const card = (...nodes) => ({ ref: '', nodes: [...nodes, ...(white ? [el('b', 'days', t('whiteDates')(threeDays(new Date(white), code)))] : []), el('small', 'by', own.by)] });
  return code === 'ar' ? [card(arabicText(ar.title))] : [card(arabicText(ar.title), said(own.title)), card(said(own.title))];
}
// an invocation too long for the card keeps its translation, as verses and hadiths do: a tap opens the Arabic and the phonetics
function duaCards([theme, n]) {
  const code = currentLang(), item = DUA_THEMES.find(x => x.id === theme).items[n];
  const [book] = (item.src[code] || item.src.fr).split(' · '); // the others, and the translator, are named on the screen it opens
  const ar = arabicText(item.ar), card = (...nodes) => ({ ref: `${book} ›`, nodes, open: () => openTheme(theme) });
  return code === 'ar' ? [card(ar)] : [card(ar, said(item[code] || item.fr)), card(said(item[code] || item.fr))];
}
// beside the date: the sky and the temperature. A tap leads to the setting, where the source of the weather is named.
function paintSky(sky) {
  const b = $('homeSky'), was = b.hidden;
  b.hidden = !sky;
  if (sky) {
    const temp = el('b', '', `${new Intl.NumberFormat(currentLang(), { useGrouping: false }).format(sky.temp)}°`);
    temp.dir = 'ltr';
    b.replaceChildren(icon(sky.drawing), temp);
    b.setAttribute('aria-label', `${t('skyNames')[sky.drawing]}, ${temp.textContent}`);
  }
  if (b.hidden !== was) fitCard(); // the date may take one more line
}
/** For the home screen: what suits the moment and the weather, drawn when it is shown. */
export function moment(next, friday, entered, now = new Date()) {
  if (wakingUp(now, prefs.woke)) { prefs.woke = +now; save(); }
  if (prefs.weather) lookUp(activeCoords());
  const sky = prefs.weather ? skyNow(now) : null, m = momentItem({ next, now, woke: prefs.woke, sky, friday, white: whiteDays(now), entered });
  paintSky(sky);
  return {
    key: JSON.stringify(m), friday: m.friday,
    draw: async () => (m.dua ? duaCards(m.dua) : m.hadith ? await hadithCards(m.hadith, m.white) : await verseCards(m.verse.split(':').map(Number)))
      .map(c => ({ ...c, title: t(m.title), icon: m.icon, special: m.special })),
  };
}

export function wireDua() {
  document.addEventListener('langchange', () => { renderDua(); renderTheme(); });
  renderDua();
  $('homeSky').onclick = () => { $('setDlg').showModal(); $('weatherOn').scrollIntoView({ block: 'center' }); };
  $('weatherOn').checked = prefs.weather;
  $('weatherOn').onchange = e => { prefs.weather = e.target.checked; save(); document.dispatchEvent(new Event('sky')); };
}
