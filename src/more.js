// The sections that are not about the Quran itself, in the library ("Bibliothèque").
// The "coran" edition (npm run build:coran) is built without this module nor the texts it brings.
import { $ } from './dom.js';
import { moment, wireDua } from './dua/screen.js';
import { setMoment } from './home/screen.js';
import { wireGuides } from './library/guides.js';
import { wireHadiths } from './library/hadiths.js';
import { wireNames } from './library/namescreen.js';
import { wireTasbih } from './library/tasbih.js';
import { showScreen } from './listen/screen.js';
import { wireMood } from './mood/screen.js';
import { wireOmra } from './omra/screen.js';
import { wireLearn } from './prayer/learn.js';
import { wireProphets } from './prophets/screen.js';
import { wireWords } from './words/screen.js';

export function wireMore() {
  wireProphets(); wireOmra(); wireDua(); wireMood(); wireLearn(); wireHadiths(); wireNames(); wireGuides(); wireTasbih(); wireWords();
  setMoment(moment);
  $('hubMore').onclick = () => showScreen('more');
  $('goTasbih').onclick = () => showScreen('tasbih'); $('goNames').onclick = () => showScreen('names'); // on the home screen, as goAdhkar (dua/screen.js)
  document.querySelectorAll('[data-more]').forEach(b => { b.onclick = () => showScreen(b.dataset.more); });
}
