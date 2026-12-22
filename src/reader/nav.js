import { core, getTr, juzOf, surah } from '../data.js';
import { $, el } from '../dom.js';
import { show } from './pages.js';
import { go } from './tafsir.js';
import { prefs } from '../state.js';

/* ---------- navigation dialog ---------- */
const fold = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-zء-ي]/g, '');
let tab = 'surahs', filter = '';
function item(num, title, sub, side, onClick) {
  const b = el('button', 'item'), mid = el('span');
  mid.append(el('b', '', title), el('small', '', sub));
  b.append(el('i', '', num), mid, el('em', '', side));
  b.type = 'button'; b.onclick = () => { $('navDlg').close(); onClick(); };
  return b;
}
function drawNav() {
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
  const host = $('navList');
  if (tab === 'surahs') {
    const q = fold(filter);
    const list = el('div', 'list');
    core.surahs.forEach((x, i) => {
      if (q && !fold(x[1] + ' ' + x[2]).includes(q) && !fold(x[0]).includes(q)) return;
      list.append(item(i + 1, x[1], `${x[2]} · ${x[3]} versets · page ${core.vp[i][0]}`, x[0], () => go(i + 1, 1)));
    });
    host.replaceChildren(list.children.length ? list : el('p', '', 'Aucune sourate ne correspond. Essayez une autre orthographe ou son numéro.'));
  } else if (tab === 'juz') {
    const g = el('div', 'grid');
    core.juz.forEach(([s, a], i) => { const b = el('button', '', i + 1); b.title = `Commence en ${s}:${a}`; b.onclick = () => { $('navDlg').close(); go(s, a); }; g.append(b); });
    host.replaceChildren(g);
  } else if (tab === 'search') {
    search(host);
  } else {
    const vMarks = Array.isArray(prefs.verseMarks) ? prefs.verseMarks : [];
    const pMarks = Array.isArray(prefs.marks) ? prefs.marks : [];
    if (!vMarks.length && !pMarks.length) return host.replaceChildren(el('p', '', 'Aucun verset marqué. Maintenez un appui long sur un verset pour le marquer et y revenir facilement.'));
    const list = el('div', 'list');
    [...vMarks].reverse().forEach(k => {
      const [s, a] = k.split(':').map(Number);
      const p = core.vp[s - 1]?.[a - 1];
      if (!p) return;
      list.append(item(k, surah(s)[1], `Page ${p} · Juz’ ${juzOf(s, a)}`, surah(s)[0], () => go(s, a)));
    });
    [...pMarks].sort((a, b) => a - b).forEach(p => {
      const [s, a] = core.first[p - 1];
      list.append(item(p, surah(s)[1], `à partir du verset ${a} · Juz’ ${juzOf(s, a)}`, surah(s)[0], () => show(p)));
    });
    host.replaceChildren(list);
  }
}
// words of any language, without accents or punctuation
const plain = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
let searching = 0;
async function search(host) {
  const mine = ++searching, q = plain(filter), say = t => host.replaceChildren(el('p', '', t));
  if (q.length < 3) return say(`Tapez au moins 3 lettres. La recherche porte sur la traduction choisie : ${core.tr.find(t => t.id === prefs.tr).by}.`);
  try {
    const tr = await getTr();
    if (mine !== searching || tab !== 'search') return;
    const found = [];
    let i = 0;
    core.surahs.forEach((x, k) => { for (let a = 1; a <= x[3]; a++, i++) if (plain(tr[i]).includes(q)) found.push([k + 1, a, tr[i]]); });
    if (!found.length) return say('Aucun verset ne contient cette expression dans cette traduction.');
    const list = el('div', 'list found');
    list.append(el('p', '', `${found.length} verset${found.length > 1 ? 's' : ''}${found.length > 100 ? ', les 100 premiers sont affichés' : ''}.`),
      ...found.slice(0, 100).map(([s, a, text]) => item(`${s}:${a}`, surah(s)[1], text, '', () => go(s, a))));
    host.replaceChildren(list);
  } catch (e) { console.warn(e); say('La recherche n’a pas pu charger la traduction.'); }
}
function submitGo(e) {
  e.preventDefault();
  const q = $('go').value.trim(), msg = $('goMsg');
  const say = t => { msg.hidden = false; msg.textContent = t; };
  msg.hidden = true;
  if (tab === 'search' && !/^\d/.test(q)) { filter = q; return drawNav(); }
  let m;
  if ((m = q.match(/^(\d{1,3})\s*[:.\s]\s*(\d{1,3})$/))) {
    const s = +m[1], a = +m[2];
    if (s < 1 || s > 114) return say('Les sourates vont de 1 à 114.');
    if (a < 1 || a > surah(s)[3]) return say(`La sourate ${surah(s)[1]} a ${surah(s)[3]} versets.`);
    $('navDlg').close(); go(s, a);
  } else if (/^\d+$/.test(q)) {
    if (+q < 1 || +q > 604) return say('Les pages vont de 1 à 604.');
    $('navDlg').close(); show(+q);
  } else {
    tab = 'surahs'; filter = q; drawNav();
    $('navList').querySelector('.item')?.focus();
  }
}

export function wireNav() {
  $('navBtn').onclick = () => { filter = ''; $('go').value = ''; $('goMsg').hidden = true; drawNav(); $('navDlg').showModal(); };
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; filter = tab === 'search' ? $('go').value : ''; drawNav(); });
  $('goForm').onsubmit = submitGo;
  let wait = 0;
  $('go').oninput = e => {
    const v = e.target.value;
    clearTimeout(wait);
    if (tab === 'search') { wait = setTimeout(() => { filter = v; drawNav(); }, 250); }
    else if (!/^\s*\d/.test(v)) { tab = 'surahs'; filter = v; drawNav(); }
  };
}
