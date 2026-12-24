// The sections that are not about the Quran itself, in the library ("Bibliothèque").
// The "coran" edition (npm run build:coran) is built without this module nor the texts it brings.
import { $, el } from './dom.js';
import { duaCards, wireDua } from './dua/screen.js';
import { wireFiqh } from './fiqh/screen.js';
import { setMoment } from './home/screen.js';
import { wireHadiths } from './library/hadiths.js';
import { wireNames } from './library/namescreen.js';
import { showScreen } from './listen/screen.js';
import { wireMood } from './mood/screen.js';
import { wireLearn } from './prayer/learn.js';
import { wireProphets } from './prophets/screen.js';

const LIBRARY = ['learn', 'fiqh', 'dua', 'mood', 'names', 'nawawi', 'prophets'];
export function wireMore() {
  wireProphets(); wireFiqh(); wireDua(); wireMood(); wireLearn(); wireHadiths(); wireNames();
  setMoment(duaCards);
  $('hubMore').onclick = () => showScreen('more');
  document.querySelectorAll('[data-more]').forEach(b => { b.onclick = () => showScreen(b.dataset.more); });
  for (const id of LIBRARY) {
    const back = el('button', 'back'), text = el('span', '', 'Bibliothèque');
    back.type = 'button'; text.dataset.i18n = 'moreBtn';
    back.append('‹ ', text);
    back.onclick = () => showScreen('more');
    $(id).querySelector('.wrap').prepend(back);
  }
}
