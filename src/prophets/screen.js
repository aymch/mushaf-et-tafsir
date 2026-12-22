// "Histoire des prophètes" screen: animated chronological timeline of the 25 prophets
// named in the Quran, with trilingual (FR/EN/AR) Quran-grounded multi-page stories for the
// 10 major prophets and direct links to authentic verses, audio playback, and tafsir.
import { $, el } from '../dom.js';
import { core, getPage, getTr, getTrNotes, pageVerses, surah, verseIndex } from '../data.js';
import { currentLang, t } from '../i18n.js';
import { prefs } from '../state.js';
import { arabicBlock } from '../ui/elements.js';
import { translation } from '../reader/study.js';
import { go, openTafsir } from '../reader/tafsir.js';
import { onPlayer, player, toggleRange } from '../listen/player.js';
import { showScreen } from '../listen/screen.js';
import { PROPHETS } from './data.js';
import { STORIES } from './stories.js';

let filter = 'all', query = '', currentIndex = -1, activeTab = 'story', storyPage = 0;

const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function visible() {
  const q = fold(query.trim());
  return PROPHETS.filter(p => {
    if (filter === 'featured' && !p.featured) return false;
    if (filter === 'ulul' && !p.ululAzm) return false;
    if (!q) return true;
    return fold(p.name + ' ' + p.subtitle + ' ' + p.ar).includes(q);
  });
}

// Andalusian pointed arch + open mushaf emblem (NO star, zero human depiction).
function archEmblem() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('geo-arch');
  const make = (tag, attrs) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  svg.append(
    make('path', { d: 'M14 52 L14 31 C14 19 23 11 32 6 C41 11 50 19 50 31 L50 52', class: 'arch-line' }),
    make('path', { d: 'M32 6 C30.5 8 30.5 9.5 32 10.8 C33.5 9.5 33.5 8 32 6 Z', class: 'arch-drop' }),
    make('path', { d: 'M32 34 C27 30.5 20 30 15 32 L15 44 C20 42 27 42.5 32 46 C37 42.5 44 42 49 44 L49 32 C44 30 37 30.5 32 34 Z', class: 'arch-book' }),
    make('path', { d: 'M32 34 L32 46', class: 'arch-spine' }),
  );
  return svg;
}

function renderTimeline() {
  const host = $('prophetList');
  const list = visible();
  document.querySelectorAll('#prophets [data-pf]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pf === filter));
  if (!list.length) {
    host.replaceChildren(el('p', 'hint', t('pNoMatch')));
    return;
  }
  const frag = document.createDocumentFragment();
  list.forEach((p, idx) => {
    const hasStory = Boolean(STORIES[p.id]);
    const b = el('button', 'p-node' + (p.ululAzm ? ' ulul' : '') + (hasStory ? ' feat' : ''));
    b.type = 'button';
    b.style.setProperty('--i', Math.min(idx, 12));
    const num = el('span', 'p-dot', String(PROPHETS.indexOf(p) + 1));
    const body = el('span', 'p-body');
    const title = el('span', 'p-title');
    title.append(el('b', '', currentLang() === 'ar' ? p.ar : p.name));
    if (p.ululAzm) title.append(el('span', 'p-badge', t('ululBadge')));
    body.append(title, el('small', '', currentLang() === 'ar' ? p.name : p.subtitle));
    const side = el('span', 'p-side');
    const ar = el('em', '', p.ar); ar.dir = 'rtl'; ar.lang = 'ar';
    side.append(ar, el('small', '', t('pPassagesCount')(p.passages.length)));
    b.append(num, body, side);
    b.onclick = () => openProphet(PROPHETS.indexOf(p));
    frag.append(b);
  });
  host.replaceChildren(frag);
}

function rangeLabel(s, a, b) {
  return `${surah(s)[1]} ${s}:${a}${b > a ? '–' + b : ''}`;
}

function syncListenButtons() {
  document.querySelectorAll('#prophetBody [data-prange]').forEach(b => {
    const [s, a, to] = b.dataset.prange.split(':').map(Number);
    const active = player.status !== 'idle' && player.s === s && player.from === a && player.to === to;
    b.textContent = active && ['loading', 'playing', 'gap'].includes(player.status) ? t('pPause') : t('listen');
  });
}

async function togglePreview(card, btn, s, a, to) {
  const existing = card.querySelector('.p-preview');
  if (existing) {
    const show = existing.hidden;
    existing.hidden = !show;
    btn.setAttribute('aria-expanded', String(show));
    btn.textContent = show ? t('pHide') : t('pPreview');
    return;
  }
  btn.disabled = true;
  btn.textContent = '…';
  try {
    const box = el('div', 'p-preview');
    const isAr = currentLang() === 'ar';
    const info = core.tr.find(x => x.id === prefs.tr);
    const [tr, trNotes] = await Promise.all([
      isAr ? null : getTr(),
      !isAr && info.notes ? getTrNotes(info.id) : null,
    ]);
    const end = Math.min(to, a + 2);
    for (let vNum = a; vNum <= end; vNum++) {
      const pg = core.vp[s - 1][vNum - 1];
      const d = await getPage(pg);
      const v = pageVerses(d).find(x => x.s === s && x.a === vNum);
      if (!v) continue;
      box.append(...(isAr ? [arabicBlock(v, pg)] : [arabicBlock(v, pg), translation(tr[verseIndex(s, vNum)], info, trNotes?.[v.k] || null)]));
    }
    card.append(box);
    btn.setAttribute('aria-expanded', 'true');
    btn.textContent = t('pHide');
  } catch (e) {
    console.warn(e);
    btn.textContent = t('pPreview');
  } finally {
    btn.disabled = false;
  }
}

function renderStory(p, body) {
  const chapters = STORIES[p.id];
  if (!chapters) {
    body.replaceChildren(el('p', 'hint', t('pNoStory')));
    return;
  }
  const code = currentLang();
  const idx = Math.max(0, Math.min(storyPage, chapters.length - 1));
  const ch = chapters[idx];
  const content = ch[code] || ch.fr;
  const dlg = $('prophetDlg');

  const card = el('article', 'p-story-card');
  card.dir = code === 'ar' ? 'rtl' : 'ltr';
  card.lang = code;
  const meta = el('p', 'p-story-meta', t('pPages')(idx + 1, chapters.length));
  const h3 = el('h3', '', content.t);
  const para = el('p', 'p-story-text', content.p);

  const refsTitle = el('small', 'p-refs-label', t('pRefsLabel'));
  const refsRow = el('div', 'p-refs');
  for (const [s, a, b] of ch.refs) {
    const rb = el('button', 'p-ref-pill', rangeLabel(s, a, b));
    rb.type = 'button';
    rb.onclick = async () => { dlg.close(); showScreen('read'); await go(s, a); };
    const lb = el('button', 'p-ref-pill listen', '▶');
    lb.type = 'button'; lb.dataset.prange = `${s}:${a}:${b}`;
    lb.setAttribute('aria-label', `${t('listen')} ${rangeLabel(s, a, b)}`);
    lb.onclick = () => toggleRange(s, a, b);
    refsRow.append(rb, lb);
  }
  card.append(meta, h3, para, refsTitle, refsRow);

  // Chapter pager (page 1 / 2 / 3 / 4)
  const pager = el('div', 'p-story-pager');
  const prevCh = el('button', '', `‹ ${t('pPrev')}`);
  prevCh.type = 'button'; prevCh.disabled = idx === 0;
  prevCh.onclick = () => { storyPage = idx - 1; renderStory(p, body); };
  const dots = el('div', 'p-story-dots');
  chapters.forEach((_, k) => {
    const d = el('button', 'p-story-dot' + (k === idx ? ' on' : ''), String(k + 1));
    d.type = 'button'; d.onclick = () => { storyPage = k; renderStory(p, body); };
    dots.append(d);
  });
  const nextCh = el('button', '', `${t('pNext')} ›`);
  nextCh.type = 'button'; nextCh.disabled = idx === chapters.length - 1;
  nextCh.onclick = () => { storyPage = idx + 1; renderStory(p, body); };
  pager.append(prevCh, dots, nextCh);

  // Quick tafsir shortcut for first cited verse of this chapter
  const [fs, fa] = ch.refs[0];
  const tafsirBtn = el('button', 'primary p-story-tf', `${t('tafsir')} · ${surah(fs)[1]} ${fs}:${fa}`);
  tafsirBtn.type = 'button';
  tafsirBtn.onclick = async () => { dlg.close(); showScreen('read'); await go(fs, fa); openTafsir(fs, fa); };

  body.replaceChildren(
    el('p', 'hint p-disclaimer', t('pStoryNote')),
    card,
    pager,
    tafsirBtn,
  );
  body.scrollTop = 0;
  syncListenButtons();
}

function renderPassages(p, body) {
  const dlg = $('prophetDlg');
  const cards = p.passages.map(([s, a, to, title], idx) => {
    const card = el('article', 'p-step');
    card.style.setProperty('--i', idx);
    const head = el('div', 'p-step-head'), infoBox = el('div');
    infoBox.append(el('b', '', title), el('small', '', rangeLabel(s, a, to)));
    head.append(el('span', 'p-step-num', String(idx + 1)), infoBox);
    const acts = el('div', 'p-acts');
    const previewBtn = el('button', '', t('pPreview'));
    previewBtn.type = 'button'; previewBtn.setAttribute('aria-expanded', 'false');
    previewBtn.onclick = () => togglePreview(card, previewBtn, s, a, to);
    const readBtn = el('button', 'primary', t('pRead'));
    readBtn.type = 'button';
    readBtn.onclick = async () => { dlg.close(); showScreen('read'); await go(s, a); };
    const listenBtn = el('button', '', t('listen'));
    listenBtn.type = 'button'; listenBtn.dataset.prange = `${s}:${a}:${to}`;
    listenBtn.onclick = () => toggleRange(s, a, to);
    const tafsirBtn = el('button', '', t('tafsir'));
    tafsirBtn.type = 'button';
    tafsirBtn.onclick = async () => { dlg.close(); showScreen('read'); await go(s, a); openTafsir(s, a); };
    acts.append(previewBtn, readBtn, listenBtn, tafsirBtn);
    card.append(head, acts);
    return card;
  });
  body.replaceChildren(el('p', 'hint', t('pPassagesNote')), ...cards);
  body.scrollTop = 0;
  syncListenButtons();
}

function renderDialogContent(p) {
  const hasStory = Boolean(STORIES[p.id]);
  const tabBar = $('prophetTabs');
  if (tabBar) {
    tabBar.hidden = !hasStory;
    tabBar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.ptab === activeTab));
  }
  const body = $('prophetBody');
  if (hasStory && activeTab === 'story') renderStory(p, body);
  else renderPassages(p, body);
}

function openProphet(index) {
  currentIndex = index;
  const p = PROPHETS[index];
  activeTab = STORIES[p.id] ? 'story' : 'passages';
  storyPage = 0;
  const dlg = $('prophetDlg');
  $('prophetTitle').textContent = currentLang() === 'ar' ? p.ar : p.name;
  $('prophetHero').replaceChildren(
    archEmblem(),
    (() => {
      const box = el('div', 'p-hero-text');
      const ar = el('div', 'p-hero-ar', p.ar); ar.dir = 'rtl'; ar.lang = 'ar';
      box.append(ar, el('p', '', currentLang() === 'ar' ? p.name : p.subtitle));
      if (p.ululAzm) box.append(el('span', 'p-badge', t('ululLong')));
      return box;
    })(),
  );
  renderDialogContent(p);
  $('prophetPrev').disabled = index === 0;
  $('prophetNext').disabled = index === PROPHETS.length - 1;
  if (!dlg.open) dlg.showModal();
}

export function wireProphets() {
  document.querySelectorAll('#prophets [data-pf]').forEach(b => {
    b.onclick = () => { filter = b.dataset.pf; renderTimeline(); };
  });
  document.querySelectorAll('#prophetTabs [data-ptab]').forEach(b => {
    b.onclick = () => { activeTab = b.dataset.ptab; if (currentIndex >= 0) renderDialogContent(PROPHETS[currentIndex]); };
  });
  $('prophetSearch').oninput = e => { query = e.target.value; renderTimeline(); };
  $('prophetPrev').onclick = () => { if (currentIndex > 0) openProphet(currentIndex - 1); };
  $('prophetNext').onclick = () => { if (currentIndex < PROPHETS.length - 1) openProphet(currentIndex + 1); };
  onPlayer(syncListenButtons);
  document.addEventListener('screen', e => { if (e.detail === 'prophets') renderTimeline(); });
  document.addEventListener('langchange', () => {
    renderTimeline();
    if ($('prophetDlg').open && currentIndex >= 0) openProphet(currentIndex);
  });
  renderTimeline();
}
