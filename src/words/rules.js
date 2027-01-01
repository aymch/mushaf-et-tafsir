// "Mots du Coran": which words to learn and which to ask again today. Pure rules, tested by tests/logic.mjs.
// w.known: { word: [step, day of its next question, 0 when it is asked no more] }; days are numbers. Older versions also saved a number
// of new words a day: everyone now goes at their own pace (asked by the author).
export const STEPS = [1, 3, 7, 14, 30]; // days before each question: without them, a word is forgotten
const LOT = 5; // new words at a time, as many times as one wants
const MOST = 30; // questions in one sitting, after days away
const SURE = 3; // a word the reader says he knew: asked once, two weeks later, to be certain

export const fresh = () => ({ known: {} });
/** The words to ask, the latest first. */
export const due = (w, today) => Object.keys(w.known).filter(id => w.known[id][1] && w.known[id][1] <= today).sort((a, b) => w.known[a][1] - w.known[b][1]).slice(0, MOST);
/** The next new words. */
export const toLearn = (w, ids) => ids.filter(id => !w.known[id]).slice(0, LOT);

const know = (w, id, step, today) => ({ ...w, known: { ...w.known, [id]: [step, step < STEPS.length ? today + STEPS[step] : 0] } });
export const learnt = (w, id, today) => know(w, id, 0, today);
export const alreadyKnown = (w, id, today) => know(w, id, SURE, today);
export const answered = (w, id, right, today) => know(w, id, right ? w.known[id][0] + 1 : 0, today);
export const QUIZ = 10; // words known before a quiz on all of them is offered
/** Asked in the quiz: missed, the word is learnt again; known, its next question only moves when its day had come. */
export const quizzed = (w, id, right, today) => (right && !(w.known[id][1] && w.known[id][1] <= today) ? w : answered(w, id, right, today));
/** In how many days the word is asked again; 0: never. */
export const wait = (w, id) => STEPS[w.known[id][0]] || 0;

// the meaning of a word: what is between { } in the translation of its verse
export const meaning = piece => [...piece.matchAll(/\{([^}]*)\}/g)].map(m => m[1]).join(' … ');
const bare = s => s.toLowerCase().replace(/[[\]]/g, '').trim();
const holds = (a, b) => ` ${a.replace(/’/g, ' ')} `.includes(` ${b.replace(/’/g, ' ')} `);
/** Three other meanings, none that could also be right: from the words already met first, and of the same kind when there are enough. */
export function others(word, words, lang, known, random = Math.random) {
  const right = bare(meaning(word.verses[0][lang])), taken = [right], kins = [word.kin], out = [];
  const pool = words.filter(x => x.id !== word.id).map(x => [(x.kind === word.kind ? 0 : 2) + (known.includes(x.id) ? 0 : 1) + random(), x]).sort((a, b) => a[0] - b[0]);
  for (const [, x] of pool) {
    const m = bare(meaning(x.verses[0][lang])), all = word.verses.map(v => bare(meaning(v[lang])));
    if ((x.kin && kins.includes(x.kin)) || [...taken, ...all].some(y => holds(y, m) || holds(m, y))) continue;
    out.push(x); taken.push(m);
    if (out.length === 3) break;
  }
  return out;
}
