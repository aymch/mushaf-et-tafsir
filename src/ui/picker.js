// Under the finger, a list of choices opens in a sheet of the app instead of the window of the phone.
// The <select> stays the only holder of the value: the keyboard, screen readers and the rest of the code use it as usual.
import { $, el } from '../dom.js';
import { t } from '../i18n.js';

const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’'‘ʿ-]/g, '').toLowerCase();

function choose(select) {
  const dlg = $('pickDlg'), body = $('pickBody'), search = $('pickSearch'), name = select.closest('label')?.querySelector('span')?.textContent || select.getAttribute('aria-label') || '';
  $('pickTitle').textContent = name;
  const rows = [], add = o => {
    if (!o.value || o.disabled) return;
    const b = el('button', 'pick', o.text); b.type = 'button'; b.dataset.value = o.value;
    if (o.selected) b.setAttribute('aria-current', 'true');
    b.onclick = () => { dlg.close(); if (select.value === o.value) return; select.value = o.value; select.dispatchEvent(new Event('change', { bubbles: true })); };
    rows.push(b);
  };
  for (const x of select.children) {
    if (x.tagName === 'OPTGROUP') { rows.push(el('h3', '', x.label)); [...x.children].forEach(add); } else add(x);
  }
  body.replaceChildren(...rows);
  search.hidden = rows.length <= 30; search.value = ''; search.placeholder = t('tabSearch');
  search.oninput = () => { const q = plain(search.value.trim()); rows.forEach(r => { r.hidden = q ? r.tagName === 'H3' || !plain(r.textContent).includes(q) : false; }); };
  dlg.showModal(); search.blur();
  body.scrollTop = 0;
  body.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
}

export function wirePicker() {
  const finger = matchMedia('(pointer: coarse)');
  // app.css lets the finger go through the <select>: the touch arrives on what holds it
  document.addEventListener('click', e => {
    if (!finger.matches || !(e.target instanceof Element)) return;
    const s = [...e.target.children].find(x => { const r = x.tagName === 'SELECT' && !x.disabled && x.getBoundingClientRect(); return r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
    if (s) { e.preventDefault(); choose(s); }
  });
}
