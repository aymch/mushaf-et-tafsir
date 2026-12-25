// A practice explained step by step: numbered cards with text, verse, invocations and sources.
import { el } from '../dom.js';
import { duaCard } from '../dua/screen.js';
import { currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { verses } from './verse.js';

// the notice at the top, with a link to the guide the steps come from
export function guideNote(note, label, href) {
  const p = el('p', 'hint p-disclaimer', `${t(note)} `), link = el('a', '', t(label));
  link.href = href; link.target = '_blank'; link.rel = 'noopener'; p.append(link);
  return p;
}
/** The pages about the schools, under a card. */
export function viewLinks({ views }) {
  if (!views) return [];
  const code = currentLang(), p = el('p', 'hint om-src om-views', `${t('schoolViews')} `);
  views.forEach(([name, url], i) => {
    const a = el('a', '', name[code]); a.href = url(code); a.target = '_blank'; a.rel = 'noopener';
    p.append(...(i ? [' · '] : []), a);
  });
  return [p];
}
// `extra(step)`: something more to put at the end of a card; `failed`: a verse could not be loaded
export function stepCards(steps, { extra = () => null, failed = () => {} } = {}) {
  const code = currentLang();
  const list = x => { const ul = el('ul', 'fq-list'); ul.append(...x[code].map(s => el('li', '', s))); return ul; };
  let n = 0;
  return steps.map(step => {
    const card = el('article', 'pr-step om-step fq-body'), head = el('h2');
    if (code === 'ar') card.dir = 'rtl';
    if (!step.plain) head.append(el('span', 'lib-num', ++n));
    head.append(el('span', '', step.title[code]));
    card.append(head, list(step.text));
    if (step.verse) {
      const v = el('div', 'om-verse'); card.append(v);
      verses(...step.verse).then(nodes => v.append(...nodes, ...(step.verseSrc ? [el('p', 'hint', step.verseSrc[code])] : [])))
        .catch(e => { console.warn(e); failed(); v.append(el('p', 'hint', t('loadFailed'))); });
    }
    if (step.after) card.append(list(step.after));
    for (const d of step.duas || []) card.append(...(d.when ? [el('p', '', d.when[code])] : []), duaCard(d));
    if (step.more) { const b = el('button', '', t(step.more.label)); b.type = 'button'; b.onclick = () => showScreen(step.more.screen); card.append(b); }
    if (step.src) card.append(el('p', 'hint om-src', step.src[code]));
    card.append(...viewLinks(step));
    const x = extra(step);
    if (x) card.append(x);
    return card;
  });
}
