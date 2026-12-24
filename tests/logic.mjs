// Date, progress, and Quranic recitation alignment rules, without a browser.
import assert from 'node:assert/strict';
import { addDays, daysBetween, streak, portion, nextStart, khatmaToday, khatmaRead, PAGES } from '../src/today/logic.js';
import { alignUtterance, cleanWhisperTokens, normalizeAr, skeletonAr, wordSimilarity, wordsMatch } from '../src/memo/align.js';
import { makeSegmenter } from '../src/memo/segment.js';
import { shrinkEncoder } from '../src/memo/shrink.js';

assert.equal(addDays('2026-12-31', 1), '2027-01-01');
assert.equal(addDays('2028-02-28', 1), '2028-02-29');
assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2); // across a change of summer time

assert.equal(streak([], '2026-11-28'), 0);
assert.equal(streak(['2026-11-26', '2026-11-27'], '2026-11-28'), 2); // today still open
assert.equal(streak(['2026-11-26', '2026-11-27', '2026-11-28'], '2026-11-28'), 3);
assert.equal(streak(['2026-11-25', '2026-11-26'], '2026-11-28'), 0);

assert.deepEqual(portion({ s: 1, a: 6, n: 5 }, 7), { s: 1, a: 6, b: 7 });
assert.deepEqual(nextStart({ s: 1, a: 1, n: 3 }, 7), { s: 1, a: 4 });
assert.deepEqual(nextStart({ s: 1, a: 6, n: 3 }, 7), { s: 2, a: 1 });
assert.deepEqual(nextStart({ s: 114, a: 4, n: 5 }, 6), { s: 1, a: 1 });

// reading exactly what is asked each day finishes on the last day, never later
for (const days of [30, 60, 90, 180, 365]) {
  let k = { start: '2026-01-01', days, read: 0, base: null }, d = 0;
  while (k.read < PAGES) {
    const today = addDays(k.start, d), t = khatmaToday(k, today);
    assert.equal(t.from, k.read + 1);
    k = khatmaRead(k, t.to, today);
    const after = khatmaToday(k, today);
    assert.equal(after.to, t.to, 'the goal of the day does not move while reading');
    assert.ok(after.done);
    d++;
    assert.ok(d <= days);
  }
}
// late: everything left is due
assert.equal(khatmaToday({ start: '2026-01-01', days: 30, read: 100, base: null }, '2026-03-01').to, PAGES);
// part of the goal read: still the same goal, not done
const part = khatmaRead({ start: '2026-01-01', days: 30, read: 0, base: null }, 5, '2026-01-01');
assert.deepEqual([khatmaToday(part, '2026-01-01').to, khatmaToday(part, '2026-01-01').done], [21, false]);

// ---------- Quranic Uthmani vs Imla'i normalization & matching ----------
for (const [spoken, uthmani] of [
  ['مالك', 'مَـٰلِكِ'],
  ['ميثاق', 'مِيثَـٰقَ'],
  ['الكتاب', 'ٱلْكِتَـٰبَ'],
  ['الصلاة', 'ٱلصَّلَوٰةَ'],
  ['الزكاة', 'ٱلزَّكَوٰةَ'],
  ['الربا', 'ٱلرِّبَوٰا۟'],
  ['آمنوا', 'ءَامَنُوا۟'],
  ['أوتوا', 'أُوتُوا۟'],
  ['أولئك', 'أُو۟لَـٰٓئِكَ'],
  ['هذا', 'هَـٰذَا'],
  ['ذلك', 'ذَٰلِكَ'],
  ['الرحمن', 'ٱلرَّحْمَـٰنِ'],
  ['الليل', 'ٱلَّيْلِ'],
  ['السماوات', 'ٱلسَّمَـٰوَٰتِ'],
  ['السموات', 'ٱلسَّمَـٰوَٰتِ'],
  ['إبراهيم', 'إِبْرَٰهِـۧمَ'],
  ['ننجي', 'نُـۨجِى'],
  ['شيء', 'شَىْءٍۢ'],
  ['لآيات', 'لَـَٔايَـٰتٍۢ'],
  ['على', 'عَلَىٰ'],
]) {
  assert.ok(wordsMatch(spoken, uthmani), `Expected "${spoken}" to match Uthmani "${uthmani}" (norm: ${normalizeAr(spoken)} vs ${normalizeAr(uthmani)}, sk: ${skeletonAr(spoken)} vs ${skeletonAr(uthmani)})`);
}

// Guard against false short-word or case-ending matches
assert.equal(wordsMatch('لم', 'لِمَا'), false);
assert.equal(wordsMatch('من', 'مِنَّا'), false);
assert.equal(wordsMatch('المفلحين', 'ٱلْمُفْلِحُونَ'), false);
assert.ok(wordSimilarity('المفلحين', 'ٱلْمُفْلِحُونَ') > 0.8);

const mkWords = list => list.map((ar, i) => ({ id: `p:${i}`, ar }));

// Cumulative partials + final event on 3:188 (repeated "بما" must NEVER jump 4 words or trigger lunar orange words)
{
  const v3188 = mkWords([
    'لَا', 'تَحْسَبَنَّ', 'ٱلَّذِينَ', 'يَفْرَحُونَ', 'بِمَآ', 'أَتَوا۟',
    'وَّيُحِبُّونَ', 'أَن', 'يُحْمَدُوا۟', 'بِمَا', 'لَمْ', 'يَفْعَلُوا۟',
  ]);
  let res;
  for (const [tokens, isFinal] of [
    [['لا', 'تحسبن'], false],
    [['لا', 'تحسبن', 'الذين', 'يفرحون', 'بما'], false],
    [['لا', 'تحسبن', 'الذين', 'يفرحون', 'بما', 'اتوا'], false],
    [['لا', 'تحسبن', 'الذين', 'يفرحون', 'بما', 'اتوا'], true],
  ]) {
    res = alignUtterance({ words: v3188, startCursor: 0, candidates: [tokens], isFinal });
  }
  assert.equal(res.cursor, 6);
  for (let i = 0; i < 6; i++) assert.equal(res.vStatus[`p:${i}`], 'ok');
  for (let i = 6; i < v3188.length; i++) assert.equal(res.vStatus[`p:${i}`], undefined);
  assert.deepEqual(res.vHeard, {});
}

// Compound Uthmani split ("يا" + "أيها" -> "يَـٰٓأَيُّهَا") & merge ("ألا" -> "أَن" + "لَّا")
{
  const w1 = mkWords(['يَـٰٓأَيُّهَا', 'ٱلَّذِينَ', 'ءَامَنُوا۟']);
  const r1 = alignUtterance({ words: w1, startCursor: 0, candidates: [['يا', 'أيها', 'الذين', 'آمنوا']], isFinal: true });
  assert.equal(r1.cursor, 3);
  assert.deepEqual(Object.values(r1.vStatus), ['ok', 'ok', 'ok']);

  const w2 = mkWords(['أَن', 'لَّا', 'تَعْبُدُوٓا۟']);
  const r2 = alignUtterance({ words: w2, startCursor: 0, candidates: [['ألا', 'تعبدوا']], isFinal: true });
  assert.equal(r2.cursor, 3);
  assert.deepEqual(Object.values(r2.vStatus), ['ok', 'ok', 'ok']);
}

// Resumption echo after a breath (backing up 1 word before startCursor)
{
  const v3187 = mkWords(['وَإِذْ', 'أَخَذَ', 'ٱللَّهُ', 'مِيثَـٰقَ', 'ٱلَّذِينَ', 'أُوتُوا۟', 'ٱلْكِتَـٰبَ']);
  const baseStatus = { 'p:0': 'ok', 'p:1': 'ok', 'p:2': 'ok', 'p:3': 'ok' };
  const r = alignUtterance({
    words: v3187,
    startCursor: 4,
    baseStatus,
    candidates: [['ميثاق', 'الذين', 'أوتوا', 'الكتاب']],
    isFinal: true,
  });
  assert.equal(r.cursor, 7);
  for (let i = 0; i < 7; i++) assert.equal(r.vStatus[`p:${i}`], 'ok');
  assert.deepEqual(r.vHeard, {});
}

// Genuine mispronunciation -> ORANGE ('mis') with exact heard word; genuine skip -> RED ('err')
{
  const v25 = mkWords(['أُو۟لَـٰٓئِكَ', 'عَلَىٰ', 'هُدًۭى', 'مِّن', 'رَّبِّهِمْ', 'وَأُو۟لَـٰٓئِكَ', 'هُمُ', 'ٱلْمُفْلِحُونَ']);
  const rMis = alignUtterance({
    words: v25,
    startCursor: 0,
    candidates: [['أولئك', 'على', 'هدى', 'من', 'ربهم', 'وأولئك', 'هم', 'المفلحين']],
    isFinal: true,
  });
  assert.equal(rMis.cursor, 8);
  for (let i = 0; i < 7; i++) assert.equal(rMis.vStatus[`p:${i}`], 'ok');
  assert.equal(rMis.vStatus['p:7'], 'mis');
  assert.equal(rMis.vHeard['p:7'], 'المفلحين');

  const v12 = mkWords(['ٱلْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'ٱلْعَـٰلَمِينَ']);
  const rSkip = alignUtterance({
    words: v12,
    startCursor: 0,
    candidates: [['الحمد', 'لله', 'العالمين']],
    isFinal: true,
  });
  assert.equal(rSkip.cursor, 4);
  assert.equal(rSkip.vStatus['p:0'], 'ok');
  assert.equal(rSkip.vStatus['p:1'], 'ok');
  assert.equal(rSkip.vStatus['p:2'], 'err');
  assert.equal(rSkip.vHeard['p:2'], undefined);
  assert.equal(rSkip.vStatus['p:3'], 'ok');
}

// Whisper hallucination & unrelated noise rejection
{
  assert.deepEqual(cleanWhisperTokens(['صدق', 'الله', 'العظيم']), []);
  assert.deepEqual(cleanWhisperTokens(['الله', 'الله', 'الله', 'الله']).length, 2);
  const v3191 = mkWords(['ٱلَّذِينَ', 'يَذْكُرُونَ', 'ٱللَّهَ', 'قِيَـٰمًۭا']);
  const rHalluc = alignUtterance({
    words: v3191,
    startCursor: 0,
    candidates: [['اشتركوا', 'في', 'القناة']],
    isFinal: true,
    source: 'whisper',
  });
  assert.equal(rHalluc.cursor, 0);
  assert.deepEqual(rHalluc.vStatus, {});
  assert.deepEqual(rHalluc.vHeard, {});
}

// Live transcription: words are offered while the phrase goes on, then closed by a pause
{
  const frame = v => new Float32Array(1600).fill(v); // 0.1 s
  const seg = makeSegmenter(), feed = (v, tenths) => { for (let i = 0; i < tenths; i++) seg.push(frame(v)); };
  feed(0, 10); assert.equal(seg.next(), null, 'silence is never transcribed');
  feed(0.2, 2); assert.equal(seg.next(), null, 'too short yet');
  feed(0.2, 3); const a = seg.next();
  assert.ok(a && !a.final, 'heard before any pause');
  assert.equal(seg.next(), null, 'nothing new to hear');
  feed(0.2, 5); const b = seg.next();
  assert.ok(b.id === a.id && b.pcm.length > a.pcm.length);
  feed(0, 4); const c = seg.next();
  assert.deepEqual([c.id, c.final, c.reuse], [a.id, true, true], 'a pause closes the phrase at once');
  feed(0.2, 6); feed(0, 4); const d = seg.next();
  assert.ok(d.id !== a.id && d.final && !d.reuse, 'a phrase never offered before is transcribed');
  // someone who never pauses: phrases fit in the model's window, and nothing is lost between them
  const long = makeSegmenter(), jobs = [];
  for (let i = 0; i < 200; i++) { long.push(frame(0.2)); for (let j; (j = long.next());) jobs.push(j); }
  assert.ok(jobs.every(j => j.pcm.length <= 7 * 16000) && new Set(jobs.map(j => j.id)).size >= 3);
  // slow phone: the queue is caught up without dropping sound
  const slow = makeSegmenter();
  for (let k = 0; k < 4; k++) { for (let i = 0; i < 10; i++) slow.push(frame(0.2)); for (let i = 0; i < 4; i++) slow.push(frame(0)); }
  let loud = 0;
  for (let j; (j = slow.next());) loud += j.pcm.filter(v => v > 0.1).length;
  assert.equal(loud, 4 * 16000);
}

// Shortening the speech model: a tiny imitation of its file
{
  const vi = v => (v < 128 ? [v] : [(v & 127) | 128, ...vi(v >> 7)]);
  const msg = (id, body) => [...vi(id * 8 + 2), ...vi(body.length), ...body];
  const table = new Uint8Array(1500 * 4).map((_, i) => i % 251);
  const model = (name, rows = 1500) => Uint8Array.from([8, 9, ...msg(7, [
    ...msg(5, [8, ...vi(rows), 8, 1, 16, 1, ...msg(8, [...Buffer.from(name)]), ...msg(9, [...table])]),
    ...msg(11, msg(2, msg(1, [8, 1, ...msg(2, [...msg(1, [8, 80]), ...msg(1, [8, ...vi(3000)])])]))),
  ]), 66, 0]);
  const other = model('something.else', 1499);
  assert.equal(shrinkEncoder(other, 400), other, 'other files are left alone');
  const small = Buffer.from(shrinkEncoder(model('embed_positions.weight'), 400));
  assert.ok(small.includes(Buffer.from(table.subarray(0, 1600))) && !small.includes(Buffer.from(table.subarray(0, 1604))));
  assert.ok(small.includes(Buffer.from([8, ...vi(800)])) && !small.includes(Buffer.from([8, ...vi(3000)])));
  assert.deepEqual([...small.subarray(-2)], [66, 0]);
}

// Voix Coran mishears: no verdict without solid ground, but real mistakes are still marked
{
  const w = mkWords(['خَلَقَ', 'ٱلْمَوْتَ', 'وَٱلْحَيَوٰةَ', 'لِيَبْلُوَكُمْ', 'أَيُّكُمْ']);
  const third = (text, extra = {}) => alignUtterance({ words: w, candidates: [text.split(' ')], isFinal: true, source: 'whisper', ...extra }).vStatus[w[2].id];
  assert.equal(third('خلق الموت والحياق ليبلوكم أيكم'), 'near', 'a word that sounds alike is not an error');
  assert.equal(third('خلق الموت والسماء ليبلوكم أيكم'), 'mis', 'another word is');
  assert.equal(third('خلق الموت ليبلوكم أيكم'), 'err', 'a skipped word is');
  assert.equal(third('خلق الموت والسماء ليبلوكم أيكم', { isFinal: false }), 'near', 'not before the end of the phrase');
  assert.equal(third('خلق الموت والسماء ليبلوكم أيكم', { known: { [w[2].id]: 'ok' } }), 'ok', 'once right, stays right');
}

console.log('logic: ok');
