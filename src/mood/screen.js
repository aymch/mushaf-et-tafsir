// "Comment je me sens aujourd'hui ?" — one drawing for each feeling, then a screen combining an authentic live-loaded Quran verse
// (with one-tap listen & tafsir), an authentic hadith, and a prophetic du'a in FR / EN / AR.
import { core, getPage, getPh, getTr, getTrNotes, pageVerses, surahName, verseIndex } from '../data.js';
import { $, el, icon } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { playRange } from '../listen/player.js';
import { showScreen } from '../listen/screen.js';
import { translation } from '../reader/study.js';
import { syncStudyMode } from '../reader/pages.js';
import { go, openTafsir } from '../reader/tafsir.js';
import { prefs } from '../state.js';
import { arabicBlock } from '../ui/elements.js';
import { MOODS } from './data.js';

// the drawing of each feeling (index.html)
const DRAWINGS = { anxious: 'wind', sad: 'rain', grateful: 'flower', angry: 'flame', lost: 'compass', tired: 'bed', lonely: 'alone', hopeful: 'sprout' };
let activeMood = MOODS[0].id;
let loadToken = 0;

function renderTiles() {
  const code = currentLang();
  $('moodTiles').replaceChildren(...MOODS.map(m => {
    const b = el('button', 'dua-tile'), pic = el('span', 'hub-ico');
    b.type = 'button'; b.dataset.mood = m.id;
    pic.append(icon(DRAWINGS[m.id])); b.append(pic, el('b', '', m.label[code] || m.label.fr));
    b.onclick = () => { activeMood = m.id; $('moodsTitle').textContent = m.label[code] || m.label.fr; showScreen('moods'); };
    return b;
  }));
}
async function renderMood() {
  const host = $('moodContent');
  const code = currentLang();
  const isAr = code === 'ar';
  const mood = MOODS.find(m => m.id === activeMood) || MOODS[0];
  const mine = ++loadToken;

  $('moodsTitle').textContent = mood.label[code] || mood.label.fr;

  const frag = document.createDocumentFragment();

  // 1. Live authentic Quran verse card (loaded directly from public/data, never hardcoded)
  const vCard = el('article', 'box mood-card');
  const vEnd = mood.verse.b || mood.verse.a;
  const refTxt = `${surahName(mood.verse.s)} ${mood.verse.s}:${mood.verse.a}${vEnd > mood.verse.a ? '–' + vEnd : ''}`;
  vCard.append(el('small', 'mood-kicker', `${t('moodVerseTag')} · ${refTxt}`));
  const vBody = el('div', 'mood-verse-body');
  vBody.append(el('p', 'hint', t('statusLoading')));
  const acts = el('div', 'row wrap-row mood-acts');
  const listenBtn = el('button', 'primary', t('listen'));
  listenBtn.prepend(icon('headphones'));
  listenBtn.type = 'button';
  listenBtn.onclick = () => playRange(mood.verse.s, mood.verse.a, vEnd);
  const tfBtn = el('button', '', t('tafsir'));
  tfBtn.prepend(icon('book'));
  tfBtn.type = 'button';
  tfBtn.onclick = async () => {
    syncStudyMode();
    showScreen('read');
    await go(mood.verse.s, mood.verse.a);
    openTafsir(mood.verse.s, mood.verse.a);
  };
  acts.append(listenBtn, tfBtn);
  vCard.append(vBody, acts);
  frag.append(vCard);

  // 2. Authentic hadith card
  const hCard = el('article', 'box mood-card');
  hCard.append(
    el('small', 'mood-kicker', t('moodHadithTag')),
    el('p', 'mood-text', mood.hadith[code] || mood.hadith.fr),
    el('small', 'dua-src', mood.hadith.src[code] || mood.hadith.src.fr)
  );
  if (isAr) hCard.dir = 'rtl';
  frag.append(hCard);

  // 3. Prophetic du'a card
  const dCard = el('article', 'box mood-card dua-card');
  dCard.append(el('small', 'mood-kicker', t('moodDuaTag')));
  const dAr = el('p', 'dua-ar', mood.dua.ar); dAr.dir = 'rtl'; dAr.lang = 'ar';
  dCard.append(dAr);
  if (!isAr) {
    const dPh = el('p', 'ph', mood.dua.ph); dPh.lang = 'ar-Latn';
    const dTr = el('p', 'dua-tr', mood.dua[code] || mood.dua.fr); dTr.lang = code;
    dCard.append(dPh, dTr);
  }
  const foot = el('div', 'dua-foot');
  foot.append(el('small', 'dua-src', mood.dua.src[code] || mood.dua.src.fr));
  const copy = el('button', 'dua-copy', t('copyBtn'));
  copy.type = 'button';
  copy.onclick = () => {
    const txt = isAr ? mood.dua.ar : `${mood.dua.ar}\n${mood.dua.ph}\n${mood.dua[code] || mood.dua.fr}`;
    navigator.clipboard?.writeText(txt).then(() => {
      copy.textContent = t('copiedBtn');
      setTimeout(() => { copy.textContent = t('copyBtn'); }, 1600);
    }).catch(() => {});
  };
  foot.append(copy);
  dCard.append(foot);
  frag.append(dCard);

  frag.append(el('p', 'hint p-disclaimer', t('moodNote')));
  host.replaceChildren(frag);

  // Hydrate the authentic verse(s) asynchronously from public/data
  try {
    const trInfo = core.tr.find(x => x.id === prefs.tr);
    const [tr, ph, trNotes] = await Promise.all([
      isAr ? null : getTr(),
      isAr ? null : getPh(),
      !isAr && trInfo.notes ? getTrNotes(trInfo.id) : null,
    ]);
    const nodes = [];
    for (let a = mood.verse.a; a <= vEnd; a++) {
      const p = core.vp[mood.verse.s - 1]?.[a - 1];
      if (!p) continue;
      const d = await getPage(p);
      if (mine !== loadToken) return;
      const v = pageVerses(d).find(x => x.s === mood.verse.s && x.a === a);
      if (!v) continue;
      nodes.push(arabicBlock(v, p));
      if (!isAr) {
        const idx = verseIndex(mood.verse.s, a);
        nodes.push(el('p', 'ph', ph[idx]), translation(tr[idx], trInfo, trNotes?.[v.k] || null));
      }
    }
    if (mine === loadToken) vBody.replaceChildren(...nodes);
  } catch (e) {
    console.warn(e);
    if (mine === loadToken) vBody.replaceChildren(el('p', 'hint', t('pathLoadErr')));
  }
}

export function wireMood() {
  document.addEventListener('screen', e => { if (e.detail === 'moods') renderMood(); });
  document.addEventListener('langchange', () => { renderTiles(); if (document.body.dataset.screen === 'moods') renderMood(); });
  renderTiles();
}
