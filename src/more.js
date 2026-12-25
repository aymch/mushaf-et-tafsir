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
import shelf from './library/shelf.svg';

export function wireMore() {
  wireProphets(); wireOmra(); wireDua(); wireMood(); wireLearn(); wireHadiths(); wireNames(); wireGuides();
  setMoment(duaCards);
  $('hubMore').onclick = () => showScreen('more');
  $('hubShelf').style.backgroundImage = `url("${shelf}")`;
  document.querySelectorAll('[data-more]').forEach(b => { b.onclick = () => showScreen(b.dataset.more); });
}
