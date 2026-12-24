// Keeps the place of the daily reading on the page where the reader stops.
import { page } from '../reader/pages.js';
import { practice } from '../memo/practice.js';
import { t } from '../i18n.js';
import { toast } from '../ui/elements.js';
import { moveTo, portion } from './logic.js';
import { reading, setReading } from './store.js';

let last = 0;
function turned() {
  const from = last;
  last = page;
  if (page === from || practice || document.body.dataset.screen !== 'read') return; // the same page is only drawn again
  const before = reading();
  if (!before.set) return;
  const after = moveTo(before, page, from);
  if (after === before) return;
  setReading({ at: after.at });
  if (portion(after).done && !portion(before).done) toast(t('readGoalToast'));
}
export const wireTracking = () => document.addEventListener('page', turned);
