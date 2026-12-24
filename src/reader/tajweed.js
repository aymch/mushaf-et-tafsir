// Tajweed colours, word by word: the annotated text (Tanzil) laid on the words of the mushaf page. No interface here.
const lettered = s => /[\u0621-\u064A]/.test(s);

const parts = raw => raw.split(/\s+/).filter(x => x && !/^[٠-٩]+$/.test(x));
// the letters alone, whichever way the source writes hamza, long alif and small signs
const letters = s => s.replace(/[^\u0621-\u063A\u0641-\u064A\u0671]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/[ءئؤ]/g, '');

/** How many glyphs of a word on the page are ۞ before it, and pause marks or ۩ after it. */
export function signs(raw) {
  const p = parts(raw), at = p.findIndex(lettered);
  if (at < 0) return [0, 0];
  return [at, p.slice(at + 1).filter(x => !lettered(x)).length + (p[at].endsWith('ۜ') ? 1 : 0)];
}

/**
 * entry: [text, [[start, end, rule], …]] of one verse; page: the text of each of its words on the page.
 * Returns for each word of the page [[text, rule or -1], …], without its signs (see above), or null where the
 * annotated text does not have the same letters. Returns null if it does not have the same words.
 */
export function verseWords([text, spans], page, opening) {
  const chars = Array.from(text), rule = new Array(chars.length).fill(-1);
  let pos = 0;
  for (const [from, to, r] of [...spans].sort((x, y) => x[0] - y[0] || y[1] - x[1])) {
    if (from < pos || to > chars.length) continue;
    rule.fill(r, from, to);
    pos = to;
  }
  const words = [[]];
  chars.forEach((c, i) => {
    if (c === ' ') { words.push([]); return; }
    const w = words.at(-1), last = w.at(-1);
    if (last && last[1] === rule[i]) last[0] += c; else w.push([c, rule[i]]);
  });
  // the first verse of a surah begins there with the basmala, which has its own line on the page
  if (opening) words.splice(0, 4);
  let extra = words.length - page.filter(lettered).length;
  const out = page.map(raw => {
    const own = parts(raw).filter(lettered);
    if (!own.length) return null; // a verse number alone
    const word = words.shift() || [];
    if (extra > 0 && own.length > 1) { word.push([' ', -1], ...words.shift()); extra--; } // 37:130
    return letters(own.join('')) === letters(word.map(x => x[0]).join('')) ? word : null;
  });
  return extra || words.length ? null : out;
}

// what each colour means: [class that gives the colour, name, explanation]
export const LEGEND = [
  ['ghunnah', 'tjGhunnah', 'tjGhunnahInfo'],
  ['ikhfa', 'tjIkhfa', 'tjIkhfaInfo'],
  ['iqlab', 'tjIqlab', 'tjIqlabInfo'],
  ['qalqalah', 'tjQalqalah', 'tjQalqalahInfo'],
  ['madd_2', 'tjMadd', 'tjMaddInfo'],
  ['madd_246', 'tjMaddStop', 'tjMaddStopInfo'],
  ['madd_muttasil', 'tjMaddLong', 'tjMaddLongInfo'],
  ['hamzat_wasl', 'tjSilent', 'tjSilentInfo'],
];
