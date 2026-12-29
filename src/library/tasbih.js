// Tasbih: a counter under the thumb. The words to repeat each with their source; the count is kept from one day to the next.
import { $, buzz, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { prefs, save } from '../state.js';

const ENC = 'HadeethEnc.com';
export const TASBIH = [
  { id: 'subhan', ar: 'سُبْحَانَ اللَّهِ', ph: 'Subhanallah', fr: 'Gloire à Allah.', en: 'Glory be to Allah.', src: { fr: 'Sahih Muslim 597', ar: 'صحيح مسلم 597' } },
  { id: 'hamd', ar: 'الْحَمْدُ لِلَّهِ', ph: 'Al-hamdu lillah', fr: 'Louange à Allah.', en: 'Praise be to Allah.', src: { fr: 'Sahih Muslim 597', ar: 'صحيح مسلم 597' } },
  { id: 'akbar', ar: 'اللَّهُ أَكْبَرُ', ph: 'Allahu akbar', fr: 'Allah est le plus Grand.', en: 'Allah is the Greatest.', src: { fr: 'Sahih Muslim 597', ar: 'صحيح مسلم 597' } },
  { id: 'tahlil', ar: 'لَا إِلَهَ إِلَّا اللَّهُ', ph: 'La ilaha illallah', fr: 'Nulle divinité [digne d’adoration] excepté Allah.', en: 'There is no god but Allah.', src: { fr: `Ibn Hibban · Al-Hakim · ${ENC} 5477`, ar: `ابن حبان · الحاكم · ${ENC} 5477` } },
  { id: 'bihamdih', ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', ph: 'Subhanallahi wa bihamdih', fr: 'Gloire et pureté à Allah et par Sa louange.', en: 'Glory be to Allah, and praise be to Him.', src: { fr: 'Sahih al-Bukhari 6405 · Sahih Muslim 2691', ar: 'صحيح البخاري 6405 · صحيح مسلم 2691' } },
  { id: 'istighfar', ar: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ', ph: 'Astaghfirullaha wa atubu ilayh', fr: 'Je demande pardon à Allah et je me repens à Lui.', en: 'I ask Allah for forgiveness and I repent to Him.', src: { fr: 'Sahih al-Bukhari 6307', ar: 'صحيح البخاري 6307' } },
  { id: 'hawqala', ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', ph: 'La hawla wa la quwwata illa billah', fr: 'Il n’y a de force et de puissance qu’en Allah.', en: 'There is no power or might except with Allah.', src: { fr: `Ibn Hibban · Al-Hakim · ${ENC} 5477`, ar: `ابن حبان · الحاكم · ${ENC} 5477` } },
  { id: 'salat', ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ', ph: 'Allahumma salli ‘ala Muhammad wa ‘ala ali Muhammad', fr: 'Ô Allah, prie sur Muhammad et sur la famille de Muhammad.', en: 'O Allah, send prayers upon Muhammad and upon the family of Muhammad.', src: { fr: 'An-Nasa’i 1292', ar: 'سنن النسائي 1292' } },
];
const GOALS = [33, 100, 0], BEADS = 33;
const goal = () => prefs.tasbih.goal;

// thirty-three beads around the count, lit one after the other; for a hundred, one in three
function beads() {
  const NS = 'http://www.w3.org/2000/svg';
  $('tsTap').querySelector('svg').replaceChildren(...Array.from({ length: BEADS }, (_, i) => {
    const c = document.createElementNS(NS, 'circle'), a = (i / BEADS) * 2 * Math.PI - Math.PI / 2;
    for (const [k, v] of [['cx', 120 + 108 * Math.cos(a)], ['cy', 120 + 108 * Math.sin(a)], ['r', 8]]) c.setAttribute(k, v.toFixed(1));
    return c;
  }));
}
function paint() {
  const { n } = prefs.tasbih, g = goal(), in_ = g ? (n && n % g === 0 ? g : n % g) : n;
  $('tsCount').textContent = in_;
  $('tsOf').textContent = g ? t('tasbihOf')(g, Math.ceil(n / g) - 1 > 0 ? Math.ceil(n / g) - 1 : 0) : n ? '' : t('tasbihTouch');
  const lit = g === 100 ? Math.floor(in_ * BEADS / 100) : in_ && (in_ - 1) % BEADS + 1;
  $('tsTap').querySelectorAll('circle').forEach((c, i) => c.classList.toggle('on', i < lit));
  $('tsTap').classList.toggle('done', Boolean(g) && in_ === g);
}
function render() {
  const code = currentLang(), ar = code === 'ar', now = TASBIH.find(x => x.id === prefs.tasbih.what) || TASBIH[0];
  $('tsWhat').replaceChildren(...TASBIH.map(x => Object.assign(el('option', '', ar ? x.ar : x.ph), { value: x.id })));
  $('tsWhat').value = now.id;
  const text = el('p', 'dua-ar', now.ar); text.dir = 'rtl'; text.lang = 'ar';
  $('tsText').replaceChildren(text, ...(ar ? [] : [el('p', 'dua-tr', now[code])]), el('small', 'dua-src', now.src[code] || now.src.fr));
  $('tsGoal').replaceChildren(...GOALS.map(g => {
    const b = el('button', '', g || t('tasbihFree')); b.type = 'button';
    b.setAttribute('aria-pressed', String(g === goal()));
    b.onclick = () => set({ goal: g, n: 0 });
    return b;
  }));
  paint();
}
function set(change) { Object.assign(prefs.tasbih, change); save(); render(); }

export function wireTasbih() {
  beads();
  $('tsWhat').onchange = e => set({ what: e.target.value, n: 0 });
  $('tsReset').onclick = () => set({ n: 0 });
  $('tsTap').onclick = () => {
    prefs.tasbih.n += 1; save(); paint();
    buzz(goal() && prefs.tasbih.n % goal() === 0 ? 220 : undefined); // the end of a round is felt without looking
  };
  document.addEventListener('langchange', render);
  render();
}
