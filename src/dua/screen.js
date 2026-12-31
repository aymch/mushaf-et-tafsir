// Dou'a (Invocations) screen organized by daily theme, in FR / EN / AR.
import { $, buzz, el, icon } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { verses } from '../library/verse.js';
import { DUA_THEMES } from './data.js';
import { threeDays, whiteDays } from '../home/date.js';
import { setWeather } from '../home/hero.js';
import { verseCard } from '../home/screen.js';
import { think } from '../home/think.js';
import { lookUp, skyNow } from '../home/weather.js';
import { activeCoords } from '../prayer/screen.js';
import { prefs, save } from '../state.js';
import { adhkarNow, momentItem } from './moment.js';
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
  if (item.note) card.append(el('p', 'hint', item.note[code] || item.note.fr));
  if (item.verses) {
    const box = el('div'); card.append(box, ...(item.count ? [repeat(item.count)] : []), foot);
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
  const beads = el('button', 'dua-beads'); beads.type = 'button'; beads.append(icon('beads'), el('span', '', t('tasbihOpen'))); beads.onclick = () => showScreen('tasbih');
  $('duaContent').replaceChildren(el('p', 'hint p-disclaimer', t('duaNote')), ...(theme.id === 'after' ? [beads] : []), ...theme.items.map(duaCard));
}

// for the home screen: the invocations of the moment, each with what to draw
const HADITHS = { ar: () => import('../library/data/moment.ar.json'), fr: () => import('../library/data/moment.fr.json'), en: () => import('../library/data/moment.en.json') };
const arabicText = text => { const p = el('p', 'dua-ar', text); p.dir = 'rtl'; p.lang = 'ar'; return p; };
const said = text => { const p = el('p', 'tr', text); p.lang = currentLang(); return p; };
const list = items => { const ul = el('ul', 'fq-list'); ul.append(...items.map(x => el('li', '', x))); return ul; };
async function hadithCard(id, white) {
  const code = currentLang(), [ar, own] = (await Promise.all([HADITHS.ar(), HADITHS[code]()])).map((m, i) => m.default.find(h => h.id === id) || OWN[id][i ? code : 'ar']);
  // a tap opens the whole hadith and its explanation, where the source has published one in this language
  const whole = () => [arabicText(ar.text), ...(code === 'ar' ? [] : [said(own.text)]), el('p', 'hint', [own.by, own.grade].filter(Boolean).join(' · ')), el('h3', '', t('hadithAbout')), el('p', 'lib-text', own.about),
    ...(own.hints.length ? [el('h3', '', t('hadithHints')), list(own.hints)] : []), el('p', 'hint', `HadeethEnc.com · ${id}`)];
  return { ...(own.about ? { ref: `${t('hadithAbout')} ›`, open: () => think(t('hadithThink'), whole) } : { ref: '' }), nodes: [arabicText(ar.title), ...(code === 'ar' ? [] : [said(own.title)]), ...(white ? [el('b', 'days', t('whiteDates')(threeDays(new Date(white), code)))] : []), el('small', 'by', own.by)] };
}
// a tap opens the invocation, with its phonetics
function homeDua([theme, n]) {
  const code = currentLang(), item = DUA_THEMES.find(x => x.id === theme).items[n];
  const [book] = (item.src[code] || item.src.fr).split(' · '); // the others, and the translator, are named on the screen it opens
  return { ref: `${book} ›`, nodes: [arabicText(item.ar), ...(code === 'ar' ? [] : [said(item[code] || item.fr)])], open: () => openTheme(theme) };
}
// at the top of the home screen: the sky, and the temperature beside the town. A tap leads to the setting, where the source of the weather is named.
function paintSky(sky) {
  const b = $('homeSky');
  setWeather(sky?.drawing || '');
  b.hidden = !sky;
  if (sky) {
    const temp = el('b', '', `${new Intl.NumberFormat(currentLang(), { useGrouping: false }).format(sky.temp)}°`);
    temp.dir = 'ltr';
    b.replaceChildren(icon(sky.drawing), temp);
    b.setAttribute('aria-label', `${t('skyNames')[sky.drawing]}, ${temp.textContent}`);
  }
}
// the button under the daily goals: the adhkar of the moment, whole and with their counters
function paintAdhkar(theme) {
  $('goAdhkar').replaceChildren(icon({ after: 'hands' }[theme] || DRAWINGS[theme]), el('span', '', t('adhkarNow')[theme]));
  $('goAdhkar').onclick = () => openTheme(theme);
}
/** For the home screen: what suits the moment and the weather, drawn when it is shown. */
export function moment(next, friday, entered, now = new Date()) {
  paintAdhkar(adhkarNow(next, now));
  if (prefs.weather) lookUp(activeCoords());
  const sky = prefs.weather ? skyNow(now) : null, m = momentItem({ next, now, sky, friday, white: whiteDays(now), entered });
  paintSky(sky);
  return {
    key: JSON.stringify(m), friday: m.friday,
    draw: async () => ({ ...(m.dua ? homeDua(m.dua) : m.hadith ? await hadithCard(m.hadith, m.white) : await verseCard(m.verse.split(':').map(Number))), title: t(m.title), icon: m.icon, special: m.special }),
  };
}

export function wireDua() {
  document.addEventListener('langchange', () => { renderDua(); renderTheme(); });
  renderDua();
  $('homeSky').onclick = () => { $('setDlg').showModal(); $('weatherOn').scrollIntoView({ block: 'center' }); };
  $('weatherOn').checked = prefs.weather;
  $('weatherOn').onchange = e => { prefs.weather = e.target.checked; save(); document.dispatchEvent(new Event('sky')); };
}
