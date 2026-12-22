// "Prophètes" screen: animated chronological timeline of the 25 prophets named in the Quran,
// linking directly to real verses, audio playback, and tafsir (never inventing sacred text).
import { $, el } from '../dom.js';
import { core, getPage, getTr, getTrNotes, pageVerses, surah, verseIndex } from '../data.js';
import { prefs } from '../state.js';
import { arabicBlock } from '../ui/elements.js';
import { translation } from '../reader/study.js';
import { go, openTafsir } from '../reader/tafsir.js';
import { onPlayer, player, toggleRange } from '../listen/player.js';
import { showScreen } from '../listen/screen.js';
import { PROPHETS } from './data.js';

let filter = 'all', query = '', currentIndex = -1;

const fold = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function visible() {
  const q = fold(query.trim());
  return PROPHETS.filter(p => {
    if (filter === 'featured' && !p.featured) return false;
    if (filter === 'ulul' && !p.ululAzm) return false;
    if (!q) return true;
    return fold(p.name + ' ' + p.subtitle + ' ' + p.ar).includes(q);
  });
}

function starSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('geo-star');
  for (const rot of [0, 45]) {
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', '14'); rect.setAttribute('y', '14');
    rect.setAttribute('width', '36'); rect.setAttribute('height', '36');
    rect.setAttribute('rx', '2');
    if (rot) rect.setAttribute('transform', `rotate(${rot} 32 32)`);
    svg.append(rect);
  }
  const c = document.createElementNS(ns, 'circle');
  c.setAttribute('cx', '32'); c.setAttribute('cy', '32'); c.setAttribute('r', '7');
  svg.append(c);
  return svg;
}

function renderTimeline() {
  const host = $('prophetList');
  const list = visible();
  document.querySelectorAll('#prophets [data-pf]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pf === filter));
  if (!list.length) {
    host.replaceChildren(el('p', 'hint', 'Aucun prophète ne correspond à cette recherche.'));
    return;
  }
  const frag = document.createDocumentFragment();
  list.forEach((p, idx) => {
    const b = el('button', 'p-node' + (p.ululAzm ? ' ulul' : '') + (p.featured ? ' feat' : ''));
    b.type = 'button';
    b.style.setProperty('--i', Math.min(idx, 12));
    const num = el('span', 'p-dot', String(PROPHETS.indexOf(p) + 1));
    const body = el('span', 'p-body');
    const title = el('span', 'p-title');
    title.append(el('b', '', p.name));
    if (p.ululAzm) title.append(el('span', 'p-badge', 'Ulul ‘Azm'));
    body.append(title, el('small', '', p.subtitle));
    const side = el('span', 'p-side');
    const ar = el('em', '', p.ar); ar.dir = 'rtl'; ar.lang = 'ar';
    side.append(ar, el('small', '', `${p.passages.length} passages`));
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
    b.textContent = active && ['loading', 'playing', 'gap'].includes(player.status) ? 'Pause' : 'Écouter';
  });
}

async function togglePreview(card, btn, s, a, to) {
  const existing = card.querySelector('.p-preview');
  if (existing) {
    const show = existing.hidden;
    existing.hidden = !show;
    btn.setAttribute('aria-expanded', String(show));
    btn.textContent = show ? 'Masquer' : 'Aperçu';
    return;
  }
  btn.disabled = true;
  btn.textContent = '…';
  try {
    const box = el('div', 'p-preview');
    const info = core.tr.find(t => t.id === prefs.tr);
    const [tr, trNotes] = await Promise.all([getTr(), info.notes ? getTrNotes(info.id) : null]);
    const end = Math.min(to, a + 2); // preview up to 3 verses to stay fast and readable
    for (let vNum = a; vNum <= end; vNum++) {
      const pg = core.vp[s - 1][vNum - 1];
      const d = await getPage(pg);
      const v = pageVerses(d).find(x => x.s === s && x.a === vNum);
      if (!v) continue;
      box.append(arabicBlock(v, pg), translation(tr[verseIndex(s, vNum)], info, trNotes?.[v.k] || null));
    }
    if (to > end) {
      box.append(el('p', 'hint', `Suite du passage (${to - end} verset${to - end > 1 ? 's' : ''}) : utilisez « Lire » ou « Écouter ».`));
    }
    card.append(box);
    btn.setAttribute('aria-expanded', 'true');
    btn.textContent = 'Masquer';
  } catch (e) {
    console.warn(e);
    btn.textContent = 'Aperçu';
  } finally {
    btn.disabled = false;
  }
}

function openProphet(index) {
  currentIndex = index;
  const p = PROPHETS[index];
  const dlg = $('prophetDlg');
  $('prophetTitle').textContent = p.name;
  $('prophetHero').replaceChildren(
    starSvg(),
    (() => {
      const box = el('div', 'p-hero-text');
      const ar = el('div', 'p-hero-ar', p.ar); ar.dir = 'rtl'; ar.lang = 'ar';
      box.append(ar, el('p', '', p.subtitle));
      if (p.ululAzm) box.append(el('span', 'p-badge', 'Messager de ferme résolution (Ulul ‘Azm)'));
      return box;
    })(),
  );
  const body = $('prophetBody');
  const cards = p.passages.map(([s, a, to, title], idx) => {
    const card = el('article', 'p-step');
    card.style.setProperty('--i', idx);
    const head = el('div', 'p-step-head'), infoBox = el('div');
    infoBox.append(el('b', '', title), el('small', '', rangeLabel(s, a, to)));
    head.append(el('span', 'p-step-num', String(idx + 1)), infoBox);
    const acts = el('div', 'p-acts');
    const previewBtn = el('button', '', 'Aperçu');
    previewBtn.type = 'button'; previewBtn.setAttribute('aria-expanded', 'false');
    previewBtn.onclick = () => togglePreview(card, previewBtn, s, a, to);
    const readBtn = el('button', 'primary', 'Lire');
    readBtn.type = 'button';
    readBtn.onclick = async () => { dlg.close(); showScreen('read'); await go(s, a); };
    const listenBtn = el('button', '', 'Écouter');
    listenBtn.type = 'button'; listenBtn.dataset.prange = `${s}:${a}:${to}`;
    listenBtn.onclick = () => toggleRange(s, a, to);
    const tafsirBtn = el('button', '', 'Tafsir');
    tafsirBtn.type = 'button';
    tafsirBtn.onclick = async () => { dlg.close(); showScreen('read'); await go(s, a); openTafsir(s, a); };
    acts.append(previewBtn, readBtn, listenBtn, tafsirBtn);
    card.append(head, acts);
    return card;
  });
  body.replaceChildren(
    el('p', 'hint', 'Chaque étape ouvre directement les versets authentiques du Coran (arabe, phonétique, traduction, tafsir et audio).'),
    ...cards,
  );
  body.scrollTop = 0;
  $('prophetPrev').disabled = index === 0;
  $('prophetNext').disabled = index === PROPHETS.length - 1;
  syncListenButtons();
  if (!dlg.open) dlg.showModal();
}

export function wireProphets() {
  document.querySelectorAll('#prophets [data-pf]').forEach(b => {
    b.onclick = () => { filter = b.dataset.pf; renderTimeline(); };
  });
  $('prophetSearch').oninput = e => { query = e.target.value; renderTimeline(); };
  $('prophetPrev').onclick = () => { if (currentIndex > 0) openProphet(currentIndex - 1); };
  $('prophetNext').onclick = () => { if (currentIndex < PROPHETS.length - 1) openProphet(currentIndex + 1); };
  onPlayer(syncListenButtons);
  document.addEventListener('screen', e => { if (e.detail === 'prophets') renderTimeline(); });
  renderTimeline();
}
