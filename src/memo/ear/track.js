// Follows a recitation in a text that is known. The model (worker.js) says, every 40 ms, how likely each letter is; here
// every way of reading the text is weighed at once, and the best one is kept: word after word, a word said otherwise, a
// word left out, a hesitation, going back to say it again, or going on from another verse. No microphone, no page here.
// All scores are compared with the best letter heard at that moment: 0 is what was heard best, less is less likely.
export const SYMBOLS = 31, BLANK = 0, SPACE = 30;
const LETTERS = 'ءابتثجحخدذرزسشصضطظعغفقكلمنهوي', SAME = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ئ': 'ي', 'ؤ': 'و', 'ة': 'ه' };
/** The letters of a word as the model writes them: its number for each, without vowels nor signs. */
export const lettersOf = ar => [...ar].map(c => LETTERS.indexOf(SAME[c] || c) + 1).filter(Boolean);

export const COSTS = {
  other: 7, otherFrame: 0.35, // another word in its place, then for each 40 ms of it
  extra: 6, extraFrame: 0.45, // a sound that is not in the text
  skip: 9, back: 7, backWord: 0.5, jump: 16, // backWord: for each word, unless it is to the beginning of a verse
};
const REACH = 14; // words one can go back, besides the beginning of a verse; into the basmala, only to its beginning: one of its words is another word
const RIGHT = 5; // a word this close to what was heard is right
const right = p => p.kind === 'ok' && -p.sum < RIGHT, wrong = p => p.kind === 'other' || p.kind === 'extra';

/** words: [{ letters, first, free }], first: it begins a verse; free: it is part of what may be said before a surah, or left out as a whole (on its first word, how many there are). */
export function makeTracker(words, costs = COSTS) {
  const n = words.length, at = [], verse = []; // for word w: its nodes are at[w].. : letter, pause, letter, …, letter
  let size = 0, verses = 0;
  for (const { letters, first, free } of words) { at.push(size); size += Math.max(1, 2 * letters.length - 1); if (first && !free) verses++; verse.push(verses); }
  // then the pauses before each word and after the last, another word instead, and sounds that are not in the text
  const GAP = size, OTHER = GAP + n + 1, EXTRA = OTHER + n;
  size = EXTRA + n + 1;
  const fresh = () => ({ score: new Float64Array(size).fill(-Infinity), past: Array(size).fill(null), from: new Int32Array(size), sum: new Float64Array(size), t: 0 });
  let kept = fresh(); // up to the last sound that will not be analysed again

  function begin(where) {
    kept = fresh();
    for (let g = where; ; g += words[g].free) { kept.score[GAP + g] = 0; if (!(words[g]?.free > 0)) break; } // what may be left out
  }
  begin(0);

  // one moment of sound: e, how likely each letter is
  function step(s, e) {
    const d = fresh(), t = s.t, quiet = Math.max(e[BLANK], e[SPACE]);
    d.t = t + 1;
    const take = (to, from, gain) => { const v = s.score[from] + gain; if (v > d.score[to]) { d.score[to] = v; d.past[to] = s.past[from]; d.from[to] = s.from[from]; d.sum[to] = s.sum[from] + gain; return true; } return false; };
    const enter = (to, from, gain, cost) => { const v = s.score[from] + gain - cost; if (v > d.score[to]) { d.score[to] = v; d.past[to] = s.past[from]; d.from[to] = t; d.sum[to] = gain; } };
    const leave = (to, from, gain, kind, w) => { const v = s.score[from] + gain; if (v > d.score[to]) { d.score[to] = v; d.past[to] = { past: s.past[from], w, kind, a: s.from[from], b: t, sum: s.sum[from] }; } };
    for (let w = 0; w < n; w++) {
      const { letters } = words[w], base = at[w], last = base + 2 * letters.length - 2;
      if (letters.length) {
        for (let i = 0; i < letters.length; i++) {
          const node = base + 2 * i, own = e[letters[i]];
          take(node, node, own);
          if (i) { take(node, node - 1, own); if (letters[i] !== letters[i - 1]) take(node, node - 2, own); take(node - 1, node - 1, quiet); take(node - 1, node - 2, quiet); }
        }
        enter(base, GAP + w, e[letters[0]], 0);
        leave(GAP + w + 1, last, quiet, 'ok', w);
        // straight from the last letter of the word before, without a pause
        const before = w && words[w - 1].letters;
        if (before?.length && before.at(-1) !== letters[0]) {
          const from = at[w - 1] + 2 * before.length - 2, v = s.score[from] + e[letters[0]];
          if (v > d.score[base]) { d.score[base] = v; d.past[base] = { past: s.past[from], w: w - 1, kind: 'ok', a: s.from[from], b: t, sum: s.sum[from] }; d.from[base] = t; d.sum[base] = e[letters[0]]; }
        }
      }
      enter(OTHER + w, GAP + w, -costs.otherFrame, costs.other); take(OTHER + w, OTHER + w, -costs.otherFrame);
      leave(GAP + w + 1, OTHER + w, quiet, 'other', w);
    }
    for (let g = 0; g <= n; g++) {
      take(GAP + g, GAP + g, quiet);
      enter(EXTRA + g, GAP + g, -costs.extraFrame, costs.extra); take(EXTRA + g, EXTRA + g, -costs.extraFrame);
      leave(GAP + g, EXTRA + g, quiet, 'extra', g);
    }
    // without any sound: back, further, or a word left out
    const move = (to, from, cost, event) => { const v = d.score[GAP + from] - cost; if (v > d.score[GAP + to]) { d.score[GAP + to] = v; d.past[GAP + to] = { past: d.past[GAP + from], a: t, b: t, sum: 0, ...event }; } };
    let ahead = 0; for (let g = 1; g <= n; g++) if (d.score[GAP + g] > d.score[GAP + ahead]) ahead = g;
    for (let g = 0; g < n; g++) if (g < ahead ? words[g].first || (ahead - g <= REACH && !(words[g].free < 0)) : g > ahead && words[g].first) move(g, ahead, g > ahead ? costs.jump : costs.back + (words[g].first ? 0 : costs.backWord * (ahead - g)), { w: g, kind: g < ahead ? 'back' : 'jump', from: ahead, over: verse[g] - verse[ahead] });
    for (let g = 0; g < n; g++) { if (words[g].free > 0) move(g + words[g].free, g, 0, { w: g, kind: 'free' }); move(g + 1, g, costs.skip, { w: g, kind: 'skip' }); }
    return d;
  }
  /** rows: SYMBOLS numbers for each 40 ms. sure: how many of them will not come again, analysed with more sound around. ended: a silence follows. */
  function hear(rows, sure, ended) {
    let s = kept;
    const e = new Float64Array(SYMBOLS), total = rows.length / SYMBOLS;
    for (let t = 0; t < total; t++) {
      let best = -Infinity;
      for (let k = 0; k < SYMBOLS; k++) best = Math.max(best, e[k] = rows[t * SYMBOLS + k]);
      for (let k = 0; k < SYMBOLS; k++) e[k] -= best;
      s = step(s, e);
      if (t + 1 === sure) kept = s;
    }
    let best = 0;
    for (let i = 1; i < size; i++) if (s.score[i] > s.score[best]) best = i;
    if (ended) { // nobody stops inside a word: the last one is over, even if its last letter was hardly heard
      let rest = 0;
      for (let g = 1; g <= n; g++) if (s.score[GAP + g] > s.score[GAP + rest]) rest = g;
      if (s.score[best] - s.score[GAP + rest] < RIGHT) best = GAP + rest;
    }
    const path = [];
    for (let p = s.past[best]; p; p = p.past) path.unshift(p);
    // where the reader is: the word expected now, or the one under way, or the next once its last letter is being said
    let where = best >= EXTRA ? best - EXTRA : best >= OTHER ? best - OTHER : best >= GAP ? best - GAP : at.findLastIndex(x => x <= best);
    if (best < GAP && best === at[where] + 2 * words[where].letters.length - 2) {
      path.push({ w: where, kind: 'ok', a: s.from[best], b: s.t, sum: s.sum[best], ended });
      where++;
    }
    // said instead of the text, and not over yet
    if (best >= OTHER) path.push({ w: where, kind: best >= EXTRA ? 'extra' : 'other', a: s.from[best], b: s.t, sum: s.sum[best], under: true });
    // the reader has stopped: a silence, or, where it is noisy, no letter for a while
    const stopped = ended || (best >= GAP && best < OTHER && path.length > 0 && s.t - path.at(-1).b >= STRAY.silent);
    return { path, where, t: s.t, stopped, stray: astray(s, best, path) };
  }
  // Something else than the text since the last right word: { w: the word expected, a, b, long, margin }, or null.
  function astray(s, best, path) {
    const parts = path.slice(path.findLastIndex(right) + 1).filter(wrong);
    if (!parts.length) return null;
    let w = parts[0].w;
    while (words[w]?.free) w++;
    if (w >= n) return null;
    // margin: how much less likely it is that nothing went wrong, only a word hardly heard, or begun
    const well = node => { for (let p = s.past[node]; p && !right(p); p = p.past) if (wrong(p) || p.kind === 'skip') return false; return true; };
    let good = -Infinity;
    for (let i = 0; i < OTHER; i++) if (s.score[i] > good && well(i)) good = s.score[i];
    return { w, a: parts[0].a, b: parts.at(-1).b, long: parts.reduce((sum, p) => sum + p.b - p.a, 0), margin: s.score[best] - good };
  }
  return { hear, begin };
}

// something else than the text is a mistake after so many moments of 40 ms, when the reader stops, or else goes on with it; if so
// many letters were heard, and it explains the sound that much better. silent: without any letter, the reader has stopped
export const STRAY = { stopped: 6, long: 35, letters: 2, margin: 1.5, silent: 15 };
const VERSES = 2; // leaving out so many verses is a mistake; more, the reader went on elsewhere
const SETTLE = 3; // moments of 40 ms after a word before it is said right: it may be the beginning of another
/**
 * What is said of each word as the recitation goes on: 'ok', 'near' (heard badly: nothing is held against the reader),
 * 'mis' (another word), 'err' (left out). A right word is said almost at once, and can still be corrected while the sound
 * around it is analysed again; a fault is said once the next right word no longer is, or, for the first word that went
 * wrong, as soon as the reader stops, or goes on for long with something else. Said again rightly, it is right. A word said
 * to be right, or wrong, that was not, in the end, even reached: '' (it is covered again).
 * firm: right, and never a fault afterwards; not empty at first: the recitation is already under way.
 * good: said right here: word → moment. Every word followed since the beginning is in the path, or it was a mistake to say it.
 */
export function makeJudge(firm = new Set(), good = new Map()) {
  const said = new Map([...good.keys()].map(w => [w, 'ok'])), underWay = firm.size > 0;
  let doubt = -1; // the word said to be a mistake before what follows is known
  return {
    firm,
    /** Said right, but not firm yet. */
    early: () => [...good.keys()].filter(w => !firm.has(w)),
    /** reading: from tracker.hear; sure: moments that will not be analysed again; letters: how many were heard between two moments.
     *  The verdicts that changed: { w, verdict, a, b }. */
    read({ path, t, stopped, stray }, sure, letters = () => Infinity) {
      const changes = new Map(), seen = new Set();
      const put = (p, verdict) => { if (said.get(p.w) !== verdict) { said.set(p.w, verdict); changes.set(p.w, { w: p.w, verdict, a: p.a, b: p.b }); } };
      const open = w => !firm.has(w) && !seen.has(w);
      path.forEach((p, i) => {
        const clear = path.slice(i + 1).find(right)?.a < sure; // the next right word is there to stay
        if (p.kind === 'jump' && p.over <= VERSES && clear && (underWay || path.slice(0, i).some(right))) for (let w = p.from; w < p.w; w++) if (open(w)) put({ w, a: p.a, b: p.b }, 'err');
        if (p.under || !['ok', 'other', 'skip'].includes(p.kind)) return;
        if (right(p)) {
          if (p.b < sure) firm.add(p.w);
          if (p.ended || p.b + SETTLE <= t || firm.has(p.w)) { put(p, 'ok'); seen.add(p.w); good.set(p.w, p.b); }
        } else if (open(p.w) && (clear || (stopped && p.kind === 'ok' && i === path.length - 1))) put(p, { ok: 'near', other: 'mis', skip: 'err' }[p.kind]);
      });
      const reached = new Set(path.filter(p => !p.under && ['ok', 'other', 'skip'].includes(p.kind)).map(p => p.w));
      if (stray && open(stray.w) && stray.long >= (stopped ? STRAY.stopped : STRAY.long) && stray.margin >= STRAY.margin && letters(stray.a, stray.b) >= STRAY.letters) {
        doubt = stray.w; put(stray, 'mis');
      } else if (doubt >= 0 && doubt !== stray?.w && !reached.has(doubt)) { // it was something else, after all
        if (said.get(doubt) === 'mis') put({ w: doubt }, '');
        doubt = -1;
      }
      for (const [w, b] of good) {
        if (b >= sure || reached.has(w)) continue;
        good.delete(w); firm.delete(w);
        if (said.get(w) === 'ok') put({ w }, '');
      }
      return [...changes.values()];
    },
  };
}
/** The letters heard, as they come out of the model. */
export function written(rows) {
  let out = '', last = -1;
  for (let o = 0; o < rows.length; o += SYMBOLS) {
    let k = 0;
    for (let i = 1; i < SYMBOLS; i++) if (rows[o + i] > rows[o + k]) k = i;
    if (k !== last && k !== BLANK) out += k === SPACE ? ' ' : LETTERS[k - 1];
    last = k;
  }
  return out.replace(/ +/g, ' ').trim();
}
