// Under the finger, a list of choices opens in a sheet of the app instead of the window of the phone.
// The <select> stays the only holder of the value: the keyboard, screen readers and the rest of the code use it as usual.
import { $, el } from '../dom.js';
import { t } from '../i18n.js';

const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’'‘ʿ-]/g, '').toLowerCase();

// select.lookUp, for more choices than the list: { hint, none, find: text -> [{ text, more, pick }] }
/** Opens the choices of a <select> in a sheet; write: ready to write in its search. */
export function choose(select, write = false) {
  const dlg = $('pickDlg'), body = $('pickBody'), search = $('pickSearch'), name = select.closest('label')?.querySelector('span')?.textContent || select.getAttribute('aria-label') || '';
  $('pickTitle').textContent = name;
  const { lookUp } = select, rows = [], row = (text, run) => { const b = el('button', 'pick', text); b.type = 'button'; b.onclick = () => { dlg.close(); run(); }; return b; };
  const add = o => {
    if (!o.value || o.disabled || (lookUp && o.value === 'other')) return; // here, the search is that choice
    const b = row(o.text, () => { if (select.value === o.value) return; select.value = o.value; select.dispatchEvent(new Event('change', { bubbles: true })); });
    b.dataset.value = o.value;
    if (o.selected) b.setAttribute('aria-current', 'true');
    rows.push(b);
  };
  for (const x of select.children) {
    if (x.tagName === 'OPTGROUP') { rows.push(el('h3', '', x.label)); [...x.children].forEach(add); } else add(x);
  }
  body.replaceChildren(...rows); body.classList.toggle('latin', select.id === 'tsWhat'); // phonetics
  search.hidden = !lookUp && rows.length <= 30; search.value = ''; search.placeholder = lookUp?.hint || t('tabSearch');
  search.oninput = async () => {
    const text = search.value.trim(), q = plain(text);
    if (lookUp) {
      const found = text.length > 1 ? await lookUp.find(text) : null;
      if (search.value.trim() !== text) return; // written further meanwhile
      body.replaceChildren(...(!found ? rows : found.length ? found.map(x => { const b = row(x.text, x.pick); if (x.more) b.append(el('small', '', x.more)); return b; }) : [el('p', 'hint', lookUp.none)]));
      body.scrollTop = 0;
      return;
    }
    rows.forEach(r => { r.hidden = q ? r.tagName === 'H3' || !plain(r.textContent).includes(q) : false; });
  };
  dlg.showModal();
  if (write) search.focus(); else search.blur();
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
