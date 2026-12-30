// Live sound, a little at a time, followed in the text (track.js). Each pass analyses the last few seconds again: what was
// already heard gives the model its bearings, and the last moments, heard without what follows, are only provisional.
// No microphone, no model, no page here. Time is counted in answers of the model, one every 40 ms, long silences left out.
import { RATE, SHIFT, fbank, framesOf } from './fbank.js';
import { BLANK, SYMBOLS, lettersOf, makeJudge, makeTracker, written } from './track.js';

// what may be said before reciting, and before a surah: only listened for, never shown
export const BASMALA = 'بسم الله الرحمن الرحيم', REFUGE = 'اعوذ بالله من الشيطن الرجيم';
const freely = (text, first) => text.split(' ').map((ar, i, all) => ({ id: null, letters: lettersOf(ar), first: first && !i, free: i ? -1 : all.length }));

const ROW = 4 * SHIFT; // samples for each answer
const KEPT = 25 * 60 * 2; // answers kept: two minutes
const PAUSE = RATE / 2; // what is kept of a silence
const LONGEST = 300; // answers waiting to be sure: beyond, it is noise
// sound heard again before what is new, sound needed after a word to be sure of it, and new sound before another pass
export const TUNING = { before: 75, after: 40, hop: 10 };

export function makeFollower(tuning = TUNING) {
  const { after } = tuning;
  let { before, hop } = tuning;
  let sound = new Float32Array(RATE * 20), size = 0, start = 0; // start: number of the first sample kept
  let asked = 0, voice = 0; // last sample analysed, last sample with a voice in it
  let quiet = 0, over = false, closed = false, lost = []; // samples since the voice, nothing more will come, all was read, the end of a silence left out
  let noise = 0.004, loud = 0.02;
  let rows = new Float32Array(KEPT * 2 * SYMBOLS), first = 0, sure = 0; // answers that will not come again, from `first` to `sure`
  let words = [], tracker = null, judge = null, origin = 0, firm = null; // firm: the last word surely right, { id, end }

  const now = () => start + size;
  function keep(more) {
    if ((sure - first) * SYMBOLS + more.length > rows.length) { rows.copyWithin(0, (sure - first - KEPT) * SYMBOLS, (sure - first) * SYMBOLS); first = sure - KEPT; }
    rows.set(more, (sure - first) * SYMBOLS);
    sure += more.length / SYMBOLS;
  }
  const heard = (a, b) => rows.subarray(Math.max(0, a - first) * SYMBOLS, Math.max(0, b - first) * SYMBOLS);
  // begins: the recitation starts here; right, early: the words already surely right, or not surely yet
  function track(list, at, from, begins, right, early) {
    // the first verse of the first surah is that very sentence
    const said = i => freely(BASMALA).every((b, j) => String(b.letters) === String(lettersOf(list[i + j]?.ar || '')));
    words = list.flatMap((w, i) => {
      const starts = begins && i === at, before = [...(starts ? freely(REFUGE) : []), ...((starts || w.opens) && !said(i) ? freely(BASMALA, w.opens) : [])];
      return [...before, { ...w, letters: lettersOf(w.ar) }];
    });
    const place = i => words.findIndex(w => w.id === list[i]?.id);
    let where = at < list.length ? place(at) : words.length;
    while (words[where - 1]?.free) where--;
    tracker = makeTracker(words); tracker.begin(where);
    const those = ids => words.flatMap((w, i) => (ids?.has(w.id) ? [i] : []));
    judge = makeJudge(new Set(those(right)), new Map(those(early).map(i => [i, sure - from]))); origin = from; firm = null;
  }
  function read(answers, known, settled, ended) { // known: the number of the first of them
    const reading = tracker.hear(answers, settled, ended), limit = sure - origin;
    // the letters between two moments, those that can still change included
    const between = (a, b) => written(heard(origin + a, Math.min(origin + b, known))) + written(answers.subarray(Math.max(0, origin + a - known) * SYMBOLS, Math.max(0, origin + b - known) * SYMBOLS));
    const said = judge.read(reading, limit, (a, b) => between(a, b).replaceAll(' ', '').length).filter(x => !words[x.w].free).map(({ w, verdict, a, b }) => ({ id: words[w].id, verdict, ...(verdict === 'mis' && { heard: between(a, b) }) }));
    const last = reading.path.findLast(p => p.kind === 'ok' && p.b < limit && judge.firm.has(p.w) && !words[p.w].free);
    if (last) firm = { id: words[last.w].id, end: origin + last.b };
    return { said, at: words.slice(reading.where).find(w => !w.free)?.id ?? null };
  }
  function add(pcm) {
    if (size + pcm.length > sound.length) {
      const from = Math.min(size, Math.max(0, (sure - before) * ROW - start)), kept = sound.slice(from, size); // whole answers
      start += from; size = kept.length;
      if (size + pcm.length > sound.length) sound = new Float32Array(2 * (size + pcm.length));
      sound.set(kept);
    }
    sound.set(pcm, size); size += pcm.length;
  }
  // The model can write the first letters after a pause anywhere in that pause, and hold the last ones all along it: what is
  // sure stops where the last letter begins.
  function settle(answers, from, limit) {
    const letter = r => { const o = (r - from) * SYMBOLS; let best = 0; for (let k = 1; k < SYMBOLS; k++) if (answers[o + k] > answers[o + best]) best = k; return best; };
    let to = limit - 1;
    while (to >= sure && letter(to) === BLANK) to--;
    if (to < sure) return limit - sure > LONGEST ? limit - LONGEST / 2 : sure;
    while (to > sure && letter(to - 1) === letter(to)) to--;
    return Math.min(limit, to + 3);
  }

  return {
    /** Follow these words from the one numbered `at`, from now on: [{ id, ar, first, opens }], first: it begins a verse; opens: a surah. */
    follow(list, at = 0) { track(list, at, Math.ceil((quiet ? voice : now()) / ROW), true); },
    /** The same recitation goes on in this list (the next page): it is taken up after the last word surely heard. */
    goOn(list) {
      const ids = list => new Set([...list].map(w => words[w].id)), right = ids(judge.firm), early = ids(judge.early()), from = Math.max(first, firm ? firm.end : origin), at = firm ? list.findIndex(w => w.id === firm.id) + 1 : 0;
      track(list, at, from, false, right, early);
      if (sure > from) tracker.hear(heard(from, sure), sure - from);
    },
    /** How long the last pass took, in ms: a slow phone hears less again, waits for more sound before the next, and is never busy all the time. */
    pace(ms) { if (ms > 500) before = Math.min(before, 50); hop = Math.min(30, Math.max(tuning.hop, Math.ceil(1.4 * ms / 40))); },
    push(pcm) {
      let sum = 0;
      for (const x of pcm) sum += x * x;
      const level = Math.sqrt(sum / pcm.length);
      noise = Math.min(0.02, Math.max(0.0008, level < noise ? 0.7 * noise + 0.3 * level : noise * 1.01));
      loud = Math.max(level, loud * 0.995);
      if (level > Math.max(0.002, Math.min(noise * 2.2, loud * 0.12))) {
        lost.forEach(add); lost = []; // a word can begin softly
        add(pcm); voice = now(); quiet = 0;
      } else if (quiet < PAUSE) { add(pcm); quiet += pcm.length; } else lost = [...lost.slice(-1), pcm];
    },
    /** Nothing more will come. */
    finish() { over = true; },
    /** What to analyse now, or null: { x: features, frames, from, last }. last: a silence, or the end, follows. */
    next() {
      const last = over || quiet >= PAUSE, fresh = now() - asked;
      if (!voice || closed || (!over && fresh < (last ? 1 : hop * ROW))) return null;
      const from = Math.max(start / ROW, sure - before), pcm = sound.subarray(from * ROW - start, size), frames = framesOf(pcm.length);
      if (frames < 9) return null;
      asked = now(); closed = over;
      return { x: fbank(pcm), frames, from, last };
    },
    /** The answers to that job. What it changes: { said: [{ id, verdict, heard }], at: the word expected now, null after the last }. */
    answer({ from, last }, answers) {
      const end = from + answers.length / SYMBOLS, known = sure, to = settle(answers, from, last ? end : end - after);
      if (to > sure) keep(answers.subarray((sure - from) * SYMBOLS, (to - from) * SYMBOLS));
      const a = Math.max(known, origin);
      return tracker && end > a ? read(answers.subarray((a - from) * SYMBOLS), a, Math.max(0, sure - a), last) : { said: [], at: undefined };
    },
  };
}
