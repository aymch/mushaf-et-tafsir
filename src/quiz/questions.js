// Quiz questions built only from the source texts: every choice is a real verse or its real translation.
import { surah, verseIndex } from '../data.js';

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const ref = i => { let s = 1; while (verseIndex(s, 1) + surah(s)[3] <= i) s++; return { s, a: i - verseIndex(s, 1) + 1 }; };

// up to three wrong choices, close to the right one, none worded like it or like each other
function others(right, exclude, { tr, ph }) {
  const used = new Set([tr[right], ph[right]]);
  const { s } = ref(right), first = verseIndex(s, 1), last = first + surah(s)[3] - 1;
  const near = shuffle(Array.from({ length: last - first + 1 }, (_, k) => first + k));
  for (let d = 1; near.length < 24; d++) { if (first - d >= 0) near.push(first - d); if (last + d < 6236) near.push(last + d); }
  const out = [];
  for (const i of near) {
    if (i === right || exclude.includes(i) || used.has(tr[i]) || used.has(ph[i])) continue;
    used.add(tr[i]); used.add(ph[i]); out.push(i);
    if (out.length === 3) break;
  }
  return out;
}
const choices = (right, wrong) => shuffle([right, ...wrong]).map(i => ({ ...ref(i), ok: i === right }));

export function meaningQuestion(s, a, texts) {
  const i = verseIndex(s, a);
  return { kind: 'meaning', s, a, options: choices(i, others(i, [], texts)) };
}
// null when the question would be ambiguous: last verse, or a verse repeated in the surah
export function nextQuestion(s, a, texts) {
  if (a >= surah(s)[3]) return null;
  const i = verseIndex(s, a), first = verseIndex(s, 1);
  if (texts.ph.slice(first, first + surah(s)[3]).filter(t => t === texts.ph[i]).length > 1) return null;
  return { kind: 'next', s, a, options: choices(i + 1, others(i + 1, [i], texts)) };
}
// questions on a memorised passage: what comes next, then meanings if the passage is short
export function passageQuestions(s, a, b, texts, max = 5) {
  const verses = Array.from({ length: b - a + 1 }, (_, k) => a + k);
  const next = shuffle(verses.slice(0, -1)).map(v => nextQuestion(s, v, texts)).filter(Boolean);
  const meaning = shuffle(verses).map(v => meaningQuestion(s, v, texts));
  return [...next.slice(0, max - 1), ...meaning].slice(0, max);
}
