// Verses quoted in the library, always whole and taken from the Quran data of the app.
import { core, getPage, getTr, getTrNotes, pageVerses, surahName, verseIndex } from '../data.js';
import { el } from '../dom.js';
import { currentLang } from '../i18n.js';
import { translation } from '../reader/study.js';
import { prefs } from '../state.js';
import { arabicBlock } from '../ui/elements.js';

export async function verses(s, a, b = a) {
  const ar = currentLang() === 'ar', info = core.tr.find(x => x.id === prefs.tr);
  const [tr, notes] = await Promise.all([ar ? null : getTr(), !ar && info.notes ? getTrNotes(info.id) : null]);
  const out = [];
  for (let n = a; n <= b; n++) {
    const p = core.vp[s - 1][n - 1], k = `${s}:${n}`;
    out.push(arabicBlock(pageVerses(await getPage(p)).find(x => x.k === k), p));
    if (!ar) out.push(translation(tr[verseIndex(s, n)], info, notes?.[k] || null));
  }
  return [...out, el('p', 'hint', `${surahName(s)} ${s}:${a}${b > a ? `–${b}` : ''}${ar ? '' : ` · ${info.by}`}`)];
}
