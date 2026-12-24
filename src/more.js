// The sections that are not about the Quran itself, in the library ("Bibliothèque").
// The "coran" edition (npm run build:coran) is built without this module nor the texts it brings.
import { $ } from './dom.js';
import { duaCards, wireDua } from './dua/screen.js';
import { setMoment } from './home/screen.js';
import { wireGuides } from './library/guides.js';
import { wireHadiths } from './library/hadiths.js';
import { wireNames } from './library/namescreen.js';
import { showScreen } from './listen/screen.js';
import { wireMood } from './mood/screen.js';
import { wireOmra } from './omra/screen.js';
import { wireLearn } from './prayer/learn.js';
import { wireProphets } from './prophets/screen.js';

const LIBRARY = ['wudu', 'ghusl', 'learn', 'cases', 'fasting', 'janaza', 'omra', 'dua', 'mood', 'names', 'nawawi', 'prophets'];
export function wireMore() {
  wireProphets(); wireOmra(); wireDua(); wireMood(); wireLearn(); wireHadiths(); wireNames(); wireGuides();
  setMoment(duaCards);
  $('hubMore').onclick = () => showScreen('more');
  document.querySelectorAll('[data-more]').forEach(b => { b.onclick = () => showScreen(b.dataset.more); });
  document.addEventListener('screen', e => { $('toLibrary').hidden = !LIBRARY.includes(e.detail); });
}
