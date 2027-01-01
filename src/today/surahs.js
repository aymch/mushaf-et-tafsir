// Surahs, in full or some of their verses, beside the daily reading and without moving it: once, every Friday or every day.
import { showScreen } from '../listen/screen.js';
import { show, syncStudyMode } from '../reader/pages.js';
import { surahKey } from './logic.js';
import { addSurah, span, surahs } from './store.js';
import { follow } from './track.js';

/** Opens a surah where it was left; it is followed page after page. k: see surahKey; a number for a whole surah. */
export function readSurah(k) {
  const find = () => surahs().find(x => surahKey(x) === k);
  if (!find()) addSurah(k, 'once');
  const g = find();
  showScreen('read');
  syncStudyMode();
  follow(k); // before the page opens: it must not move the daily reading
  show(g.done ? span(g)[0] : g.at);
}
