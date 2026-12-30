// Date, progress, and Quranic recitation alignment rules, without a browser.
import { CalculationParameters, Coordinates, PrayerTimes } from 'adhan';
import { PRAYERS, timesOf } from '../src/prayer/method.js';
import { methodNear } from '../src/prayer/cities.js';
import { planReminders } from '../src/prayer/plan.js';
import { DUA_THEMES } from '../src/dua/data.js';
import { adhkarNow, momentItem } from '../src/dua/moment.js';
import { TASBIH } from '../src/library/tasbih.js';
import { OWN } from '../src/dua/salat.js';
import { isTown } from '../src/prayer/cities.js';
import { findTowns, readTowns } from '../src/prayer/towns.js';
import { splitColours } from '../src/reader/colourfont.js';
import { FIRST, LAST, colourFont } from './colourfont.mjs';
import { civilDate, hijriDate, threeDays, whiteDays } from '../src/home/date.js';
import { SKY_VERSES, TIMED, VERSES, slot } from '../src/home/verses.js';
import { hoursOf, skyAt } from '../src/home/weather.js';
import { countdown, coverOf, partOfDay } from '../src/home/sky.js';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { FROM_QURAN, NAMES } from '../src/library/names.js';
import { EXPLAINED } from '../src/library/explained.js';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { evenings, finish, isFriday, moveSurah, moveTo, newDay, newReading, newSurah, portion, surahDay, surahDue, upgrade } from '../src/today/logic.js';
import { alignUtterance, cleanWhisperTokens, normalizeAr, skeletonAr, wordSimilarity, wordsMatch } from '../src/memo/align.js';
import { makeSegmenter } from '../src/memo/segment.js';
import { shrinkEncoder } from '../src/memo/shrink.js';
import { mergeMosques } from '../src/prayer/merge.js';
import { ONLINE } from '../src/tafsirs.js';
import { active, flame, isoOf, period, rested, summary } from '../src/parcours/rules.js';
import { MUEZZINS, muezzinOf, voiceFor } from '../src/prayer/voices.js';
import { RECITERS, RENAMED } from '../src/listen/reciters.js';

// "Mon bilan": the flame and the summaries
{
  const days = (...list) => Object.fromEntries(list.map(d => [`2026-12-${String(d).padStart(2, '0')}`, { p: 2 }]));
  const count = (list, today, pause) => flame(days(...list), today, pause).count;
  assert.deepEqual(flame({}, '2026-12-30'), { count: 0, best: 0, lit: false });
  assert.deepEqual(flame(days(28, 29, 30), '2026-12-30'), { count: 3, best: 3, lit: true });
  assert.deepEqual(flame(days(28, 29), '2026-12-30'), { count: 2, best: 2, lit: false }, 'today does not put it out');
  assert.equal(count([26, 27, 29], '2026-12-30'), 3, 'one missed day is not counted, nor held against the reader');
  assert.equal(count([26, 27, 28], '2026-12-30'), 3, 'yesterday missed');
  assert.equal(count([26, 27], '2026-12-30'), 0, 'two missed days in a row put it out');
  assert.equal(count([20, 21, 22, 23, 25, 27, 28], '2026-12-28'), 3, 'nor two in the same week');
  assert.equal(count([16, 17, 19, 20, 21, 22, 23, 24, 26], '2026-12-26'), 9, 'a week apart');
  assert.equal(flame(days(1, 2, 3, 4, 5, 20), '2026-12-20').best, 5);
  // paused
  assert.equal(count([10, 11, 12], '2026-12-30', '2026-12-13'), 3, 'kept while paused');
  assert.equal(count([10, 11, 12], '2026-12-30', '2026-12-12'), 3, 'paused on a day already counted');
  const on = rested(days(10, 11, 12), '2026-12-13', '2026-12-20');
  assert.deepEqual([on['2026-12-13'], on['2026-12-19'], on['2026-12-20'], on['2026-12-12']], [{ x: 1 }, { x: 1 }, undefined, { p: 2 }]);
  assert.equal(flame({ ...on, '2026-12-20': { h: 1 } }, '2026-12-20').count, 4, 'goes on after the pause');
  // what is taken back
  assert.ok(!active({ p: -1 }) && !active({ p: 0, v: 0 }) && !active({ x: 1 }) && active({ v: 1 }) && active({ h: 1 }));
  // summaries
  assert.deepEqual(period('week', '2026-12-30').map(isoOf), ['2026-12-28', '2027-01-04']);
  assert.deepEqual(period('week', '2026-12-28', -1).map(isoOf), ['2026-12-21', '2026-12-28']);
  assert.deepEqual(period('week', '2027-01-03').map(isoOf), ['2026-12-28', '2027-01-04'], 'Sunday ends the week');
  assert.deepEqual(period('month', '2027-01-31', -2).map(isoOf), ['2026-11-01', '2026-12-01']);
  assert.deepEqual(period('year', '2026-12-30', 1).map(isoOf), ['2027-01-01', '2028-01-01']);
  const all = { '2026-02-28': { p: 3 }, '2026-12-01': { p: 2, v: 4 }, '2026-12-29': { p: 5, v: -2 }, '2026-12-30': { h: 1 } };
  const year = summary(all, 'year', '2026-12-30'), week = summary(all, 'week', '2026-12-30');
  assert.deepEqual([year.p, year.v, year.on, year.bars.length, year.bars[1].p, year.bars[11].p], [10, 4, 4, 12, 3, 7]);
  assert.deepEqual([week.p, week.v, week.on, week.bars.map(b => b.p)], [5, 0, 2, [0, 5, 0, 0, 0, 0, 0]]);
  assert.equal(summary(all, 'month', '2024-02-10').bars.length, 29);
}

// a surah read in full, beside the daily reading
{
  const kahf = [293, 304], g = newSurah(18, 'friday', '2026-12-25', 293);
  assert.ok(isFriday('2026-12-25') && !isFriday('2026-12-24'));
  assert.deepEqual([surahDue(g, '2026-12-25'), surahDue(g, '2026-12-26'), surahDue({ ...g, every: 'day' }, '2026-12-26')], [true, false, true]);
  const at294 = moveSurah(g, 294, 293, kahf);
  assert.equal(at294.at, 294, 'page after page');
  assert.equal(moveSurah(at294, 300, 57, kahf).at, 300, 'any of its pages');
  assert.equal(moveSurah(at294, 57, 294, kahf), at294, 'a page elsewhere does not move it');
  assert.ok(moveSurah({ ...g, at: 304 }, 305, 304, kahf).done, 'finished when the page after the last one is reached');
  assert.deepEqual(surahDay(at294, '2027-01-01', 293), newSurah(18, 'friday', '2027-01-01', 293), 'from the beginning the week after');
  const once = newSurah(2, 'once', '2026-12-25', 2);
  assert.equal(surahDay({ ...once, at: 9 }, '2026-12-26', 2).at, 9, 'a long surah goes on the next day');
  assert.equal(surahDay({ ...once, done: true }, '2026-12-26', 2), null, 'and leaves the list the day after it is finished');
}

// the reading of the day follows the page where the reader stops
{
  const go = (r, ...pages) => { let last = r.at; for (const p of pages) { r = moveTo(r, p, last); last = p; } return r; };
  const r = { ...newReading(57, '2026-12-24'), goal: 5 };
  assert.deepEqual(portion(r), { pages: [57, 58, 59, 60, 61], to: 61, count: 0, done: false });
  const at60 = go(r, 58, 59, 60);
  assert.deepEqual([at60.at, portion(at60).count], [60, 3], 'stopped at 60: 60 is still to be read');
  assert.equal(go(at60, 59).at, 59, 'and back');
  assert.equal(go(r, 56).at, 57, 'never before the portion');
  assert.equal(go(at60, 300, 301, 302).at, 60, 'reading elsewhere does not move the place');
  assert.equal(go(at60, 300, 61).at, 61, 'a page of the portion does');
  const over = go(at60, 61, 62, 63, 64);
  assert.ok(portion(over).done && over.at === 64 && portion(over).count === 5);
  assert.equal(go(over, 63).at, 63);
  assert.equal(newDay(over, '2026-12-24'), over, 'same day, nothing moves');
  assert.deepEqual([newDay(at60, '2026-12-25').from, newDay(over, '2026-12-25').from], [60, 64], 'the next day starts where the reader stopped');
  assert.ok(portion(finish(r)).done && finish(r).at === 62);
  // by hizb: 10 pages each here, the last one shared with the next
  const bounds = (q, n) => ({ from: 1 + q * 9 / 4, goal: n * 9 / 4 + 1 }), hizb = { ...newReading(1, 'x'), set: true, u: 'hizb', n: 4, q: 0, ...bounds(0, 4) };
  assert.deepEqual(newDay({ ...hizb, at: 6 }, 'y', bounds), { ...hizb, at: 6, date: 'y' }, 'an unfinished hizb goes on the next day');
  assert.deepEqual(newDay(finish(hizb), 'y', bounds), { ...hizb, date: 'y', q: 4, from: 10, at: 10 }, 'then the next one, from the page they share');
  assert.deepEqual(newDay({ ...hizb, at: 23 }, 'y', bounds), { ...hizb, date: 'y', q: 8, from: 19, at: 23 }, 'the reader went further');
  assert.equal(newDay(finish({ ...hizb, q: 236 }), 'y', bounds).q, 0, 'after the last one, the first');
  assert.deepEqual(upgrade(hizb), hizb);
  const end = { ...newReading(604, 'x'), goal: 2 };
  assert.deepEqual([portion(end).pages, go(end, 1).at, finish(end).at], [[604, 1], 1, 2], 'after the last page, the first');
  assert.deepEqual(upgrade({ goal: 5, start: '05:00', date: 'x', from: 57, read: [57, 58, 300] }), { goal: 5, date: 'x', from: 57, at: 59, set: true });
  assert.equal(upgrade({ goal: 2, date: 'x', from: 1, at: 1 }).set, false, 'the old suggestion was not chosen');
  assert.equal(upgrade(at60).at, 60);
}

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

// Long tafsirs, read online by the app: known ones, of the size told, never those opened by default nor by the 99 names
{
  const ids = JSON.parse(readFileSync('public/data/core.json', 'utf8')).tf.map(x => x.id);
  for (const [id, mb] of Object.entries(ONLINE)) {
    const size = readdirSync(`public/data/f/${id}`).reduce((n, f) => n + statSync(`public/data/f/${id}/${f}`).size * .75, 0) / 1e6;
    assert.ok(ids.includes(id) && Math.abs(size - mb) < 1, `${id}: ${size.toFixed(1)} MB`);
  }
  assert.ok(['mukhtasar-fr', 'mukhtasar-en', 'muyassar'].every(id => ids.includes(id) && !(id in ONLINE)));
}

// Muezzins: six at most, a Fajr adhan for Fajr only, and files the phone accepts (AdhanService.java)
{
  const all = MUEZZINS.flatMap(m => [m.adhan, m.fajr].filter(Boolean));
  assert.ok(MUEZZINS.length <= 6 && new Set(all.map(v => v.id)).size === all.length && new Set(all.map(v => v.url)).size === all.length);
  for (const v of all) assert.ok(/^[a-z0-9-]+$/.test(v.id) && v.url.startsWith('https://') && v.size > 0 && v.short > 5000 && v.short < 45000, v.id);
  for (const m of MUEZZINS) assert.ok(voiceFor(m, 'dhuhr') === m.adhan && voiceFor(m, 'fajr').id.endsWith('-fajr') && !m.adhan.id.endsWith('-fajr'), m.id);
  assert.equal(muezzinOf('gone'), MUEZZINS[0]);
}

// Reciters: once each, the 114 surahs, and a time for every verse when a file holds a whole surah
{
  const { surahs } = JSON.parse(readFileSync('public/data/core.json', 'utf8')), ids = RECITERS.map(r => r.id), whole = RECITERS.filter(r => r.surahServer);
  assert.ok(new Set(ids).size === ids.length && new Set(RECITERS.map(r => r.name)).size === ids.length, 'each reciter once');
  for (const [was, now] of Object.entries(RENAMED)) assert.ok(!ids.includes(was) && ids.includes(now), `renamed: ${was}`);
  const UNTIMED = { 'mp3q.shuraym': [91] }; // 16 verses instead of 15 in the source
  for (const { id } of whole) {
    const times = JSON.parse(readFileSync(`src/listen/timings/${id}.json`, 'utf8'));
    for (let s = 1; s <= 114; s++) assert.ok(UNTIMED[id]?.includes(s) || (times[s]?.length === surahs[s - 1][3] + 1 && times[s].every((t, i) => !i || t > times[s][i - 1])), `${id}: surah ${s}`);
  }
  assert.deepEqual(readdirSync('src/listen/timings').sort(), whole.map(r => `${r.id}.json`).sort(), 'no timings left behind');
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

// card of the home screen: what is shown at each hour, and by which weather
{
  const at = (h, day = 24, m = 0) => new Date(2026, 11, day, h, m), next = h => (h < 6 || h >= 19 ? 'fajr' : h < 9 ? 'sunrise' : h < 13 ? 'dhuhr' : h < 15 ? 'asr' : h < 17 ? 'maghrib' : 'isha');
  const shown = (h, x = {}) => momentItem({ next: next(h), now: at(h, x.day), ...x }), sky = (kind, since = 0, more = {}) => ({ sky: { kind, since, ...more } });
  assert.equal(new Set(VERSES).size, VERSES.length);
  // the adhkar are in the button, the card has none of them
  assert.deepEqual([3, 5, 7, 12, 14, 16, 18, 20, 21, 23, 0].map(h => adhkarNow(next(h), at(h))), ['sleep', 'sleep', 'morning', 'morning', 'after', 'after', 'evening', 'evening', 'sleep', 'sleep', 'sleep']);
  assert.ok(['morning', 'after', 'evening', 'sleep'].every(id => DUA_THEMES.find(x => x.id === id).items.length >= 6));
  for (const x of DUA_THEMES.flatMap(y => y.items)) assert.ok(x.src.fr && x.src.ar && (x.verses || (x.ar && x.ph && x.fr && x.en)) && (!x.note || (x.note.fr && x.note.en && x.note.ar)), JSON.stringify(x));
  assert.ok(new Set(TASBIH.map(x => x.id)).size === 8 && TASBIH.every(x => x.ar && x.ph && x.fr && x.en && x.src.fr && x.src.ar));
  // going to bed: from 21 h, even in the rain
  for (const x of [{}, sky('rain')]) assert.deepEqual([21, 22, 23].map(h => Boolean(shown(h, x).verse)), [true, false, true]);
  assert.equal(shown(22).title, 'beforeSleep');
  assert.equal(slot('maghrib', at(21)), 'sleep', 'in summer, before Maghrib');
  assert.deepEqual([slot('maghrib', at(16)), slot('maghrib', at(20)), slot('isha', at(17)), slot('fajr', at(19))], ['noon', 'noon', 'evening', 'evening'], 'the evening starts at Maghrib'); assert.equal(slot('isha', at(0)), 'night');
  // another card every hour, and not the same one at the same hour the next day
  const key = x => JSON.stringify(x), day = [...Array(24).keys()].map(h => key(shown(h)));
  day.forEach((x, h) => { if (h) assert.notEqual(x, day[h - 1], `${h} h`); });
  for (let h = 6; h < 21; h++) assert.notEqual(day[h], key(shown(h, { day: 25 })), `${h} h`);
  for (let d = 1; d < 29; d++) for (let h = 0; h < 24; h++) {
    const x = shown(h, { day: d });
    assert.ok(!x.dua, `no invocation but those of the weather: ${h} h`);
    if (h >= 9 && h < 21 && x.verse) assert.notEqual(key(x), key(shown(h - 2, { day: d })), 'not the same verse two hours later');
  }
  // "of the moment" is only said of a text that speaks of it
  const month = [...Array(31)].flatMap((_, d) => [...Array(24)].map((_, h) => [h, shown(h, { day: d + 1 })]));
  for (const [h, x] of month.filter(([, x]) => x.verse)) assert.equal(x.title, TIMED[slot(next(h), at(h))].includes(x.verse) ? 'verseNow' : 'verseThink', `${h} h, ${x.verse}`);
  for (const [h, x] of month.filter(([h, x]) => x.hadith && h < 21)) assert.equal(x.title, [5941, 10412, 11275].includes(x.hadith) ? 'hadithNow' : 'hadithThink', `${h} h, ${x.hadith}`);
  assert.deepEqual([...new Set(month.map(([, x]) => x.title).filter(x => /Now|Think/.test(x)))].sort(), ['hadithNow', 'hadithThink', 'verseNow', 'verseThink']);
  assert.ok(Object.values(TIMED).flat().every(k => !VERSES.includes(k)), 'a verse is of one kind or the other');
  // the weather
  assert.deepEqual([0, 3, 6].map(n => shown(14, sky('rain', n)).dua), Array(3).fill(['weather', 0]), 'the invocation of the rain first');
  assert.ok(SKY_VERSES.rain.includes(shown(14, sky('rain', 1)).verse) && !shown(14, sky('rain', 2)).sky, 'the rest of the day keeps its turn');
  assert.deepEqual(shown(14, sky('rain', 1, { heavy: true })).dua, ['weather', 1]);
  assert.deepEqual(['after', 'storm'].map(k => shown(14, sky(k)).dua[1]), [2, 3]);
  assert.equal(shown(14, sky('wind')).verse, '25:48');
  assert.ok(Object.values(SKY_VERSES).concat(Object.values(TIMED)).flat().every(k => /^\d+:\d+$/.test(k)));
  // Friday and the white days: every hour of the day but the night, one hour out of three left to the rain
  const white = new Date(2026, 11, 22), days = [7, 10, 14, 16, 19, 20];
  assert.ok(days.every(h => shown(h, { friday: true }).friday && shown(h, { white }).hadith === 10108));
  assert.equal(new Set([10, 11].map(h => Boolean(shown(h, { friday: true, white }).friday))).size, 2, 'both the same day: in turn');
  assert.deepEqual([0, 1, 2, 3].map(n => Boolean(shown(14, { friday: true, ...sky('rain', n) }).friday)), [false, true, true, false]);
  assert.ok(!shown(21, { friday: true, white }).special);
  // when a prayer comes: before the weather and the days that stand out
  const called = (key, h, minutes, x = {}) => shown(h, { entered: { key, time: new Date(+at(h, x.day) - minutes * 60e3) }, ...x });
  assert.deepEqual([called('maghrib', 17, 5).hadith, called('isha', 19, 44).hadith, called('dhuhr', 13, 0).verse, called('asr', 15, 20).verse], ['maghrib', 3366, '2:238', '2:238']);
  assert.deepEqual([24, 25].map(day => called('fajr', 8, 80, { day }).hadith).sort(), [3366, 5435], 'Fajr: until sunrise, in turn');
  assert.ok(called('maghrib', 17, 5, { friday: true, ...sky('rain') }).hadith === 'maghrib');
  for (const [key, h] of [['dhuhr', 14], ['asr', 16], ['maghrib', 18], ['isha', 20], ['sunrise', 9]]) assert.deepEqual(called(key, h, 46), shown(h), `${key}: over after three quarters of an hour`);
  assert.ok(['ar', 'fr', 'en'].every(l => OWN.maghrib[l].title && OWN.maghrib[l].by));
  // the texts of every hadith named are in the app, in the three languages
  const texts = ['ar', 'fr', 'en'].map(l => JSON.parse(readFileSync(new URL(`../src/library/data/moment.${l}.json`, import.meta.url), 'utf8')));
  const named = new Set([3106, 10108, 3366, 5435]); for (let d = 1; d < 29; d++) for (let h = 0; h < 24; h++) { const x = shown(h, { day: d }); if (x.hadith) named.add(x.hadith); }
  assert.deepEqual([...named].sort(), texts[0].map(h => h.id).sort());
  texts.forEach((list, i) => { for (const { id } of texts[0]) { const h = list.find(x => x.id === id) || OWN[id]?.[['ar', 'fr', 'en'][i]]; assert.ok(h?.title && h.by, `${id}`); } });

  // each opens on its explanation; only those the source has not published are without
  for (const [i, list] of texts.entries()) assert.ok(list.every(h => h.text && h.about && Array.isArray(h.hints)) && list.length === (i === 1 ? 20 : 21));

  // reading the weather: 12 hours before and after
  const T = 500000, hours = [...Array(25)].map(() => ['cloudy', 2, 8]), data = { from: T - 12, hours }, look = (h = 0) => skyAt(data, (T + h) * 36e5);
  assert.deepEqual(look(), { kind: '', since: 0, heavy: false, sun: false, stars: false, drawing: 'cloud', temp: 8 });
  const drawn = [['clearsky_day', 1, -0.4], ['fair_night', 1, 3], ['partlycloudy_day', 1, 3], ['partlycloudy_night', 1, 3], ['fog', 1, 3], ['lightrain', 1, 3], ['snow', 1, -4.6], ['rainshowers_day', 1, 3], ['sleet', 1, 3], ['rainandthunder', 1, 3]].map(x => skyAt({ from: T, hours: [x] }, T * 36e5));
  assert.deepEqual(drawn.map(x => x.drawing), ['sun', 'moon', 'cloudsun', 'cloudmoon', 'fog', 'rain', 'snow', 'rain', 'rain', 'storm']);
  assert.ok(Object.is(drawn[0].temp, 0) && drawn[6].temp === -5, 'whole degrees, never -0');
  hours[10] = hours[11] = ['lightrain', 2, 8]; hours[12] = ['heavyrain', 2, 8];
  assert.deepEqual([look().kind, look().since, look().heavy], ['rain', 2, true]);
  hours[12] = ['partlycloudy_day', 2, 8]; assert.equal(look().kind, 'after');
  assert.equal(look(2).kind, '', 'later: the forecast'); hours[17] = ['heavyrainandthunder', 15, 8]; assert.equal(look(5).kind, 'storm');
  hours[19] = ['fair_night', 9, 8]; assert.equal(look(7).kind, 'wind'); hours[21] = ['clearsky_day', 1, 35]; assert.equal(look(9).kind, 'heat');
  hours[23] = ['clearsky_night', 1, 10]; assert.ok(look(11).stars && !look(11).sun);
  // an answer only gives the hours to come: those already known are kept before them
  const answer = (from, symbol) => ({ properties: { timeseries: [...Array(60)].map((_, i) => ({ time: new Date((from + i) * 36e5).toISOString(), data: { instant: { details: { wind_speed: 2, air_temperature: 8 } }, ...(i < 54 ? { next_1_hours: { summary: { symbol_code: symbol } } } : {}) } })) } });
  const one = hoursOf(answer(T, 'rain'), null), two = hoursOf(answer(T + 3, 'cloudy'), one);
  assert.deepEqual([one.from, one.hours.length, two.from, two.hours.length], [T, 13, T, 16]);
  assert.deepEqual([2, 3, 4].map(h => skyAt(two, (T + h) * 36e5).kind), ['rain', 'after', '']);
  assert.deepEqual([hoursOf(answer(T + 40, 'cloudy'), one).from, hoursOf(answer(T, 'cloudy'), one).from], [T + 40, T], 'nothing kept that is too old');
  assert.equal(look(20), null, 'too old: nothing is known'); assert.equal(skyAt(null, 0), null);
}

// names of Allah: each one is found in the verse shown with it (when the data has been built)
{
  assert.equal(NAMES.length, 99);
  assert.equal(new Set(NAMES.map(n => n.ph)).size, 99); // the names learnt are kept by it
  assert.ok(NAMES.every((n, i) => Boolean(n.verse) === (i < FROM_QURAN || n.ph === 'Ar-Rabb')));
  assert.deepEqual(Object.keys(EXPLAINED), NAMES.filter(n => n.verse).map(n => n.ph));
  const dir = new URL('../public/data/p/', import.meta.url), words = {};
  // consonants only, without the letters written differently in the mushaf
  const bare = s => s.replace(/[^\u0628-\u063A\u0641-\u0648\u064A]/g, '').replace(/[ىي]$/, '').replace(/^ل(?=.)/, '');
  if (existsSync(dir)) {
    for (const f of readdirSync(dir)) for (const d of JSON.parse(readFileSync(new URL(f, dir)))) for (const l of d.l) if (l[0] === 't') for (const [s, a, , w] of l[1]) (words[`${s}:${a}`] ??= []).push(w);
    for (const n of NAMES.filter(n => n.verse)) assert.ok(words[n.verse]?.some(w => bare(w).includes(bare(n.ar.replace('ؤُو', 'و')))), `${n.ph} is not in ${n.verse}`);
    // the words highlighted in the commentary of that verse are there, letter for letter
    ['mukhtasar-fr', 'mukhtasar-en', 'muyassar'].forEach((id, i) => {
      const own = new URL(`../public/data/f/${id}/`, import.meta.url);
      const all = readdirSync(own).flatMap(f => JSON.parse(gunzipSync(Buffer.from(JSON.parse(readFileSync(new URL(f, own))).z, 'base64'))));
      for (const n of NAMES.filter(n => n.verse)) {
        const [s, a] = n.verse.split(':').map(Number), e = all.find(e => e[0] === s && e[1] <= a && a <= e[2]);
        assert.ok(e[3].split('\n').some(line => line.includes(EXPLAINED[n.ph][i])), `${n.ph}, ${id}: ${EXPLAINED[n.ph][i]}`);
      }
    });
  }
}

// mosques: several sources, each mosque once
{
  const osm = [{ name: 'Mosquée Al-Ihsan', lat: 48.8341, lng: 2.5458 }, { name: '', lat: 48.7355, lng: 2.4498 }, { name: 'Mosquée Sahaba', lat: 48.7814, lng: 2.446 }];
  const own = [{ name: 'Mosquée Al Ihsan de Villiers', lat: 48.8365, lng: 2.5459, address: '8 boulevard de Friedberg' }, { name: 'Mosquée Al-Hidaya', lat: 48.7355, lng: 2.4499 }, { name: 'Mosquée Bilal', lat: 48.775, lng: 2.5264 }, { name: 'Mosquée de Créteil', lat: 48.7835, lng: 2.446 }];
  const all = mergeMosques([osm, own], 48.77, 2.52, 15);
  assert.deepEqual(all.map(m => m.name), ['Mosquée Bilal', 'Mosquée Sahaba', 'Mosquée de Créteil', 'Mosquée Al-Hidaya', 'Mosquée Al-Ihsan'], 'the nearest first; a missing name is filled in; near one another but not the same name: two mosques');
  assert.equal(all.at(-1).address, '8 boulevard de Friedberg');
  assert.equal(mergeMosques([osm, own], 48.77, 2.52, 2).length, 1);
}

// Brussels: the times of the calendars published there, in winter and in summer
{
  const at = (...day) => { const x = timesOf(50.8503, 4.3517, new Date(...day, 12), { prayerMethod: 'BEL', prayerMadhab: 'shafi' }); return PRAYERS.map(k => x[k].toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' })).join(' '); };
  assert.equal(at(2026, 11, 25), '06:42 12:43 14:25 16:43 18:37');
  assert.match(at(2026, 5, 21), /^03:1[34] 13:44 18:06 22:02 00:0[67]$/);
}

// France: 16° everywhere, up to the borders
{
  const near = { Metz: [49.119, 6.176, 'FR'], Annecy: [45.899, 6.129, 'FR'], Brest: [48.39, -4.486, 'FR'], Tournai: [50.605, 3.389, 'BE'], Arlon: [49.684, 5.816, 'BE'], Esch: [49.5, 5.98, 'LU'] };
  assert.deepEqual(Object.values(near).map(x => methodNear(...x)), ['FR16', 'FR16', 'FR16', 'BEL', 'BEL', 'A15']);
  assert.equal(methodNear(48.692, 6.184), 'A15', 'country unknown: the nearest city');
  const at = (...day) => { const x = timesOf(48.8566, 2.3522, new Date(...day, 12), { prayerMethod: 'FR16', prayerMadhab: 'shafi' }); return [x.fajr, x.isha].map(d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })).join(' '); };
  assert.deepEqual([at(2027, 2, 21), at(2027, 5, 21)], ['05:18 20:39', '03:42 00:03']);
}

// prayer reminders: each one at the time of its own day, none in the past
{
  const paris = new Coordinates(48.8566, 2.3522), now = new Date(2026, 11, 24, 15, 0);
  const timesOf = date => { const x = new PrayerTimes(paris, date, new CalculationParameters('Other', 12, 12)); return ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map(key => ({ key, time: x[key] })); };
  const plan = planReminders(now, 30, timesOf);
  assert.ok(plan.every((x, i) => x.time > now && x.key !== 'sunrise' && (!i || x.time > plan[i - 1].time)), 'in order, to come');
  assert.equal(plan.length, 29 * 5 + 2, 'after ‘Asr, two are left today');
  const last = plan.filter(x => x.key === 'maghrib').at(-1), expected = timesOf(new Date(2027, 0, 22, 12)).find(x => x.key === 'maghrib');
  assert.equal(+last.time, +expected.time);
  assert.ok((last.time - plan[0].time) % 864e5 > 30 * 60000, 'Maghrib is more than 30 minutes later after 29 days');
  assert.ok(planReminders(now, 12, timesOf).length <= 60, 'iOS keeps 64 at most');
}

// reminder of the evening: only when the reading of the day is not finished, none in the past
{
  const list = (hour, minute, done, time = '22:00') => evenings(new Date(2026, 11, 30, hour, minute), 4, time, done).map(x => `${x.getMonth() + 1}/${x.getDate()} ${x.getHours()}:${x.getMinutes()}`);
  assert.deepEqual(list(15, 0, false), ['12/30 22:0', '12/31 22:0', '1/1 22:0', '1/2 22:0'], 'tonight first, over the new year');
  assert.deepEqual(list(15, 0, true), ['12/31 22:0', '1/1 22:0', '1/2 22:0'], 'done: not tonight');
  assert.deepEqual(list(22, 0, false), ['12/31 22:0', '1/1 22:0', '1/2 22:0'], 'too late for tonight');
  assert.equal(list(15, 0, false, '21:05')[0], '12/30 21:5');
  const spring = evenings(new Date(2027, 2, 27, 12), 3, '22:00', false);
  assert.ok(spring.every(x => x.getHours() === 22), 'ten in the evening also after the clocks change');
}

// both calendars: known days of the Umm al-Qura calendar
{
  const on = (...d) => new Date(...d, 12);
  assert.equal(hijriDate(on(2025, 2, 1), 'fr'), '1 ramadan 1446');
  assert.equal(hijriDate(on(2025, 5, 6), 'en'), '10 Dhu al-hijjah 1446');
  assert.equal(hijriDate(on(2025, 5, 26), 'fr'), '1 mouharram 1447');
  assert.match(hijriDate(on(2025, 2, 1), 'ar'), /^\S+ رمضان \S+$/);
  // the white days: seen from the 11th to the 14th, neither in Ramadan nor in dhu al-hijjah
  for (let i = 0; i < 400; i++) {
    const d = on(2026, 11, 1 + i), [n, ...month] = hijriDate(d, 'en').split(' '), near = +n >= 11 && +n <= 14 && !/Ramadan|hijjah/.test(month.join(' ')), w = whiteDays(d);
    assert.equal(Boolean(w), near, hijriDate(d, 'en')); if (w) assert.match(hijriDate(w, 'en'), /^13 /);
  }
  assert.equal(threeDays(whiteDays(on(2027, 0, 20)), 'fr'), 'Jeudi 21 – samedi 23 janvier');
  assert.equal(civilDate(on(2026, 11, 25), 'fr'), 'Vendredi 25 décembre');
}

// the opening screen: same drawing and colour in the page and on the phones
{
  const read = f => readFileSync(f, 'utf8'), html = read('index.html');
  assert.ok(html.includes(read('assets/splash.svg').trim().replace(/\n\s*/g, '')), 'run node scripts/build_icons.mjs');
  assert.ok(html.includes('background:#0a4a3a') && read('capacitor.config.json').includes('#0a4a3a') && read('android/app/src/main/res/values/ic_launcher_background.xml').includes('#0A4A3A'));
}

// the letters in colours, one character per piece
{
  const { font, pieces, palettes } = await splitColours(colourFont.buffer.slice(colourFont.byteOffset, colourFont.byteOffset + colourFont.length));
  const v = new DataView(font), tables = new Map(Array.from({ length: v.getUint16(4) }, (_, i) => [String.fromCharCode(...new Uint8Array(font, 12 + i * 16, 4)), v.getUint32(12 + i * 16 + 8)]));
  assert.ok(!tables.has('COLR') && pieces.size === LAST - FIRST + 1);
  const letter = pieces.get(String.fromCodePoint(FIRST)), cmap = tables.get('cmap');
  assert.deepEqual(letter.map(([, colour]) => colour), [0, 6]);
  assert.deepEqual([palettes[0][6], palettes[1][6]], ['#09b000', '#26b55d']);
  const drawing = c => { for (let g = 0; g < v.getUint32(cmap + 24); g++) if (v.getUint32(cmap + 28 + g * 12) === c.codePointAt(0)) return v.getUint32(cmap + 36 + g * 12); return 0; };
  assert.deepEqual([drawing(String.fromCodePoint(FIRST)), ...letter.map(([c]) => drawing(c))], [1, 2, 3], 'each piece leads to its own drawing');
  assert.equal(v.getUint16(tables.get('hmtx') + 12), 300, 'a piece is as wide as its letter');
}

// a town written by hand
{
  const all = readTowns(JSON.parse(readFileSync(new URL('../src/prayer/data/places.json', import.meta.url)))), first = q => { const x = findTowns(q, all)[0]; return x && (x.id || `${x.name} ${x.cc}`); };
  assert.deepEqual(['wavre', 'Malines', 'BRUXELLES', 'mantes la jol', 'وجده', 'الدار البيضاء', 'Alger', 'st-denis'].map(first), ['Wavre BE', 'Malines BE', 'brussels', 'Mantes-la-Jolie FR', 'وجدة MA', 'casablanca', 'algiers', 'Saint-Denis RE']);
  assert.ok(!first('xzqk') && !first('p') && findTowns('saint', all).length === 40);
  const alike = findTowns('Saint-Denis', all).filter((x, i, l) => l.some((y, k) => k !== i && y.cc === x.cc && y.name === x.name));
  assert.ok(alike.length > 1 && alike.every(x => x.region), 'towns of the same name are told apart');
  assert.ok(all.every(isTown) && !isTown({}) && !isTown({ cc: 'BE', name: 'x', lat: 91, lng: 0 }) && !isTown({ cc: 'BE', name: '', lat: 1, lng: 0 }));
}

// the sky of the home screen
{
  const at = (h, m = 0) => new Date(2026, 11, 29, h, m), day = { fajr: at(6, 48), sunrise: at(8, 44), maghrib: at(17, 3) };
  const parts = [[3], [6, 47], [6, 48], [9, 3], [9, 4], [16, 22], [16, 23], [17, 32], [17, 33]].map(x => partOfDay(at(...x), day));
  assert.deepEqual(parts, ['night', 'night', 'dawn', 'dawn', 'day', 'day', 'dusk', 'dusk', 'night']);
  assert.deepEqual([2, 7, 12, 19, 21].map(h => partOfDay(at(h))), ['night', 'dawn', 'day', 'dusk', 'night'], 'without a place, by the clock');
  assert.deepEqual(['sun', 'moon', '', 'cloudmoon', 'cloud', 'fog', 'rain', 'snow', 'storm'].map(coverOf), ['clear', 'clear', 'clear', 'some', 'cloud', 'fog', 'rain', 'snow', 'storm']);
  assert.deepEqual([3909000, 309000, 1, 0, -5].map(countdown), ['01:05:09', '00:05:09', '00:00:01', '00:00:00', '00:00:00']);
}

console.log('logic: ok');
