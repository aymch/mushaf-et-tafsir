// What a tap on the card of the home screen opens, to reflect on it without leaving the screen: the verse with its tafsir, or the
// whole hadith with its explanation (src/dua/screen.js). Texts as published, nothing added.
import { core, getTafsir } from '../data.js';
import { $, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { showScreen } from '../listen/screen.js';
import { go, openTafsir, richText } from '../reader/tafsir.js';
import { prefs } from '../state.js';
import { fail } from '../ui/elements.js';

let shown = 0;
/** `draw` gives what to show under the title. */
export async function think(title, draw) {
  const mine = ++shown, body = $('thinkBody'), dlg = $('thinkDlg');
  $('thinkTitle').textContent = title;
  body.replaceChildren(el('p', 'hint', t('statusLoading')));
  if (!dlg.open) dlg.showModal();
  body.scrollTop = 0;
  try {
    const nodes = await draw();
    if (mine === shown) body.replaceChildren(...nodes);
  } catch (e) { console.warn(e); if (mine === shown) fail(body, () => think(title, draw)); }
}

// always on the device, for when the chosen tafsir says nothing of this verse, or is a long one read online
const SHORT = { fr: 'mukhtasar-fr', en: 'mukhtasar-en', ar: 'muyassar' };
/** The tafsir chosen by the reader, then a way to the verse in the mushaf. */
export async function tafsirOf(s, a) {
  let info, hit;
  for (const id of new Set([prefs.tf, SHORT[currentLang()]])) {
    info = core.tf.find(x => x.id === id);
    try { ({ hit } = await getTafsir(id, s, a)); } catch (e) { console.warn(e); if (id === SHORT[currentLang()]) throw e; }
    if (hit) break;
  }
  const text = el('div', 'lib-tafsir'), read = el('button', 'primary', t('thinkRead'));
  text.lang = info.lang; text.dir = info.lang === 'ar' ? 'rtl' : 'ltr';
  if (hit) richText(text, hit[3]); else { text.append(el('p', '', t('pathNoEntry')(a))); text.dir = document.documentElement.dir; }
  read.type = 'button';
  read.onclick = async () => { $('thinkDlg').close(); showScreen('read'); await go(s, a); openTafsir(s, a); };
  return [el('h3', '', t('tafsir')), ...(hit?.[2] > hit?.[1] ? [el('p', 'hint', t('versesRange')(hit[1], hit[2]))] : []), text, el('p', 'hint', info.lang === 'ar' ? `${info.ar} · ${info.by}` : info.by), read];
}
