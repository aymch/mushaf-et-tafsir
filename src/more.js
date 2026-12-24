// The sections that are not about the Quran itself, in the library ("Bibliothèque").
// The "coran" edition (npm run build:coran) is built without this module nor the texts it brings.
import { $, el } from './dom.js';
import { duaCards, wireDua } from './dua/screen.js';
import { wireFiqh } from './fiqh/screen.js';
import { setMoment } from './home/screen.js';
import { showScreen } from './listen/screen.js';
import { wireMood } from './mood/screen.js';
import { renderGuide, renderKids } from './prayer/learn.js';
import { addPrayerTabs, setPrayerTab } from './prayer/screen.js';
import { wireProphets } from './prophets/screen.js';

export function wireMore() {
  addPrayerTabs([{ id: 'guide', label: 'prTabGuide', render: renderGuide }, { id: 'kids', label: 'prTabKids', render: renderKids }]);
  wireProphets(); wireFiqh(); wireDua(); wireMood();
  setMoment(duaCards);
  $('hubMore').onclick = () => showScreen('more');
  document.querySelectorAll('[data-more]').forEach(b => b.onclick = () => {
    if (b.dataset.more !== 'learn') return showScreen(b.dataset.more);
    setPrayerTab('guide'); showScreen('prayer');
  });
  for (const id of ['prophets', 'fiqh', 'dua', 'mood']) {
    const back = el('button', 'back'), text = el('span', '', 'Bibliothèque');
    back.type = 'button'; text.dataset.i18n = 'moreBtn';
    back.append('‹ ', text);
    back.onclick = () => showScreen('more');
    $(id).querySelector('.wrap').prepend(back);
  }
}
