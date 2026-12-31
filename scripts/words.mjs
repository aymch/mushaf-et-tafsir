// Counts the words of "Mots du Coran" in the text of the app: node scripts/words.mjs. Used by tests/logic.mjs, not by the app.
// Each word with the forms counted as one. A vowel written here must be on the letter; + may follow bi-, li-, ka-; * may be followed by a pronoun;
// ! without shadda. "And" (wa-, fa-) before a form is always allowed.
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const FORMS = {
  rabb: '+رَب* ربى',
  nas: '+النَّاس',
  min: 'مِن',
  allah: '+الله لله تالله',
  qul: 'قُل',
  yawm: '+يَوم +اليَوم يوما',
  din: '+الدِّين +دِين* دينا',
  fi: 'فى لفى',
  la: 'لا',
  ard: '+الأَرض +أَرض* أرضا',
  alladhina: '+الَّذِين',
  amanu: 'ءامَنوا',
  inna: 'إِنَّ إِنَّه إِنَّهم إِنَّهما إِنَّها إِنَّك إِنَّكم إِنَّى إِنَّنى',
  insan: '+الإِنسٰن',
  ala: 'عَلى',
  rahman: '+الرَّحمٰن',
  rahim: '+الرَّحِيم +رَّحِيم رحيما',
  alamin: '+العٰلَمين',
  ma: 'مَا',
  hamd: '+الحَمد +حَمد*',
  kitab: '+الكِتٰب +كِتٰب* كتٰبا',
  ila: 'إِلَى',
  man: 'مَن',
  khalaqa: 'خَلَق خَلَق* خَلَقنا خَلَقنٰ*',
  alladhi: '+الَّذِى',
  huwa: 'هُوَ لَهُوَ',
  nabudu: 'نَعبُد أَعبُد يَعبُدون تَعبُدون اعبدوا تَعبُدوا يَعبُدوا يَعبُد تَعبُد',
  sirat: '+الصِّرٰط +صِرٰط* صرٰطا',
  illa: 'إِلَّا',
  ghayr: '+غَير*',
  dhalika: 'ذٰلك بذٰلك لذٰلك ذٰلكم بذٰلكم',
  kull: '+كُلّ كُلًّا +كُلّ*',
  shay: '+شَىء شئا',
  qala: 'قالَ',
  lahum: 'لَهم',
  idha: 'إِذَا',
  sama: '+السَّمَاء',
  samawat: '+السَّمٰوٰت',
  lahu: 'لَه',
  thumma: 'ثُم',
  kafaru: 'كَفَروا',
  adhab: '+العَذاب +عَذاب* عذابا',
  nar: '+النَّار +نار نارا',
  lam: 'لَم أَلَم',
  hum: 'هُم!',
  amilu: 'عَمِلوا',
  salihat: '+الصّٰلِحٰت',
  jannah: '+الجَنَّة +جَنَّة +جَنَّت* +جَنَّٰت +الجَنَّٰت جَنَّتين جَنَّتان',
  fiha: 'فيها',
  an: '+أَن أَنَّه أَنَّهم أَنَّهما أَنَّها أَنَّك أَنَّكم أَنَّما أَنّ!ا',
  kana: 'كانَ',
  alim: '+عَلِيم +العَلِيم عليما',
  qad: 'قَد لَقَد',
  ulaika: 'أُولٰئك',
  lakum: 'لَكم',
  rasul: '+رَسول* +الرَّسول رَسولا +رُسُل* +الرُّسُل',
  ayat: '+ءايٰت* +الايٰت ءايَة ءايَت* +ءايَة',
  hadha: '+هٰذا هٰذه',
  qalu: 'قالوا',
  antum: 'أَنتم',
  akhira: '+الاخِرَة',
  hayat: '+الحَيَوٰة +حَيَوٰة',
  dunya: '+الدُّنيا',
  khayr: '+خَير خيرا +الخَير',
  bal: 'بَل',
  haqq: '+الحَقّ حَقّ حَقّا',
  aw: 'أَو',
  in: 'إِن!',
  nafs: '+نَفس* +النَّفس نَفسا النُّفوس',
  innana: 'إِنَّا إِنَّنا',
  qulub: '+قُلوب* +القُلوب +قَلب* +القَلب',
  bima: 'بِما',
  bihi: 'بِه',
  kafirun: '+الكٰفِرين الكٰفِرون +كٰفِرين كٰفِرون',
  law: 'لَو',
  ilah: '+إِلٰه إِلٰه* إلٰها ءالِهة ءالِهت* +ءالِهة',
  idh: 'إِذ',
  shaa: 'شاء يَشاء تَشاء نَشاء شئنا',
  kanu: 'كانوا',
  bad: 'بَعد بَعد*',
  qawm: '+القَوم +قَوم* قوما',
  jaa: 'جاء جاء* جاءت جاءت*',
  an2: 'عَن',
  alayhim: 'عَلَيهم',
  jaala: 'جَعَل جَعَل* جَعَلنا جَعَلنٰ*',
  muminin: '+المُؤمِنين المُؤمِنون +مُؤمِنين مُؤمِنون +مُؤمِن +المُؤمِن مؤمنا',
  yalamu: 'يَعلَم يَعلَمون تَعلَمون تَعلَم أَعلَم نَعلَم',
  amr: '+أَمر* +الأَمر أمرا',
  inda: 'عِند عِند*',
  anzala: 'أَنزَل أُنزِل أَنزَلنا أَنزَلنٰ* أَنزَل*',
  sabil: '+سَبيل* +السَّبيل سبيلا',
  maa: 'مَع مَع*',
  bayna: 'بَين بَين*',
  yaayyuha: 'يٰأَيُّها',
  hatta: 'حَتّى',
  qablu: 'قَبل قَبل*',
  kuntum: 'كُنتُم',
  alaykum: 'عَلَيكم',
  lamma: 'لَمّا',
  minhum: 'مِنهم',
};
const M = '[\\u064B-\\u065F\\u0670]', isMark = c => /[\u064B-\u065F\u0670]/.test(c);
const alif = s => s.replace(/\u0671/g, '\u0627').replace(/\u0622/g, '\u0627\u0653');
/** Letters and vowels of a word, without the signs of recitation nor the number of the verse. */
export const plain = s => alif(s.replace(/[^\u0621-\u063A\u0641-\u064A\u0671\u064B-\u065F\u0670\u06E1]/g, '')).replace(/\u06E1/g, '\u0652');
function rx(form) {
  const letters = [];
  for (const c of alif(form)) if (isMark(c) || c === '!') letters.at(-1)[1] += c; else letters.push([c, '']);
  return letters.map(([c, marks]) => c + [...marks].map(m => (m === '!' ? `(?!${M}*\\u0651)` : `(?=${M}*${m})`)).join('') + `${M}*`).join('');
}
const PRONOUN = `(?:${['كما', 'كم', 'كن', 'ك', 'هما', 'هم', 'هن', 'ها', 'ه', 'نا', 'نى', 'ى'].map(rx).join('|')})?`;
function matcher(forms) {
  return new RegExp(`^(?:${forms.split(' ').map(f => {
    const core = f.replace(/^\+|\*$/g, ''), the = core.startsWith('ال'), body = rx(core);
    const before = f[0] !== '+' ? body : the ? `(?:(?:[بك]${M}*)?${body}|${rx('لل' + core.slice(2))})` : `(?:[بلك]${M}*)?${body}`;
    return `(?:[وف]${M}*)?${before}${f.endsWith('*') ? PRONOUN : ''}`;
  }).join('|')})$`);
}
/** data: the folder of the data. -> { total, verses: { '1:2': [words] }, counts: { id: n }, twice: words counted under two names } */
export function count(data) {
  const verses = {}, all = [];
  for (let i = 0; existsSync(`${data}/p/${i}.json`); i++) for (const page of JSON.parse(readFileSync(`${data}/p/${i}.json`, 'utf8'))) {
    for (const [kind, words] of page.l) if (kind === 't') for (const [s, a, , text] of words) { (verses[`${s}:${a}`] ||= []).push(text); all.push(plain(text)); }
  }
  const tally = new Map();
  for (const w of all) tally.set(w, (tally.get(w) || 0) + 1);
  const counts = {}, owner = new Map(), twice = [];
  for (const [id, forms] of Object.entries(FORMS)) {
    const is = matcher(forms); counts[id] = 0;
    for (const [w, n] of tally) if (is.test(w)) { counts[id] += n; if (owner.has(w)) twice.push(`${w}: ${owner.get(w)}, ${id}`); owner.set(w, id); }
  }
  return { total: all.length, verses, counts, twice };
}
export const isForm = (id, text) => matcher(FORMS[id]).test(plain(text));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { total, counts, twice } = count('public/data');
  console.log(total, 'words;', twice.length ? `counted twice: ${twice.join(' / ')}` : 'none counted twice');
  for (const [id, n] of Object.entries(counts)) console.log(id, n);
}
