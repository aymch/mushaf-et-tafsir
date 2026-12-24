import { surah } from '../data.js';
import { $, el } from '../dom.js';

export const stage = $('stage'), leafWrap = $('leafWrap'), cards = $('cards');
export const RTL = new Set(['ur', 'fa', 'ar']);
export const glyph = (g, k) => { const n = el('span', 'g', g); n.dataset.v = k; return n; };
export function arabicBlock(v, p, { numbered = true } = {}) {
  const n = el('div', 'ar');
  n.style.fontFamily = 'qpc' + p;
  n.lang = 'ar';
  n.setAttribute('aria-label', `Texte arabe du verset ${v.k}`);
  (numbered ? v.g : v.words).forEach(g => n.append(el('span', 'g', g)));
  return n;
}
export const sname = s => { const n = el('span', 'sname', String(s).padStart(3, '0')); n.setAttribute('aria-label', 'Sourate ' + surah(s)[1]); return n; };
export function fail(host, retry) {
  const box = el('div', 'msg', 'Le chargement a échoué. Vérifiez la connexion puis réessayez. ');
  const b = el('button', '', 'Réessayer'); b.onclick = retry; box.append(b);
  host.replaceChildren(box);
}
let toastTimer = 0;
export function toast(msg) {
  const n = $('toast');
  n.textContent = msg; n.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { n.hidden = true; }, 2200);
}
