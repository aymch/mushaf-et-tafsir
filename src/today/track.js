// Keeps the place of the daily reading, and of the surahs read in full, on the page where the reader stops.
import { page } from '../reader/pages.js';
import { practice } from '../memo/practice.js';
import { t } from '../i18n.js';
import { toast } from '../ui/elements.js';
import { moveSurah, moveTo, portion, surahKey } from './logic.js';
import { reading, setReading, setSurah, span, surahLabel, surahs } from './store.js';

let last = 0;
// what was opened from its own button: a surah (surahKey), or the daily reading. Only that one moves then.
let only = null;
export const follow = what => { only = what; };

function turned() {
  const from = last;
  last = page;
  if (page === from || practice || document.body.dataset.screen !== 'read') return; // the same page is only drawn again
  if (only !== 'daily') for (const g of surahs()) {
    const k = surahKey(g);
    if (only && only !== k) continue;
    const after = moveSurah(g, page, from, span(g), only === k);
    if (after === g) continue;
    setSurah(k, after);
    if (after.done) toast(t('surahToast')(surahLabel(g)));
    if (!only) continue;
    if (after.done) only = null;
    return; // the page that ends it is not one of the daily reading
  }
  if (only && only !== 'daily') return;
  const before = reading();
  if (!before.set) return;
  const after = moveTo(before, page, from);
  if (after === before) return;
  setReading({ at: after.at });
  if (portion(after).done && !portion(before).done) toast(t('readGoalToast'));
}
export function wireTracking() {
  document.addEventListener('page', turned);
  document.addEventListener('screen', e => { if (e.detail !== 'read') only = null; });
}
