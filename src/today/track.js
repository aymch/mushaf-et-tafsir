// Notices the pages read in the reader: each page counts once it has been on screen long enough.
import { page } from '../reader/pages.js';
import { practice } from '../memo/practice.js';
import { t } from '../i18n.js';
import { toast } from '../ui/elements.js';
import { SECONDS_BEFORE_NEXT, SECONDS_TO_READ, portion, readPage } from './logic.js';
import { reading, setReading } from './store.js';

const seconds = new Map();
function markRead(p) {
  seconds.delete(p);
  const before = reading(), after = readPage(before, p);
  if (after === before) return;
  setReading({ read: after.read });
  const { pages, count, done } = portion(after);
  if (pages.includes(p)) toast(done ? t('readGoalToast') : t('readLeft')(pages.length - count));
}
const reads = () => !document.hidden && !practice && document.body.dataset.screen === 'read' && !document.querySelector('dialog[open]');
function tick() {
  if (!reads()) return;
  const n = (seconds.get(page) || 0) + 1;
  seconds.set(page, n);
  if (n >= SECONDS_TO_READ) markRead(page);
}
let last = 0;
function turned() {
  if (reads() && page === last + 1 && seconds.get(last) >= SECONDS_BEFORE_NEXT) markRead(last);
  last = page;
}
export function wireTracking() {
  setInterval(tick, 1000);
  document.addEventListener('page', turned);
}
