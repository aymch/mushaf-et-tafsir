// Date, progress, recitation followed in the text, and other rules, without a browser.
import { CalculationParameters, Coordinates, PrayerTimes } from 'adhan';
import { follow, fromAngles, pointing, sunAt, trust, turn } from '../src/prayer/bearing.js';
import { magnetism } from '../src/prayer/wmm.js';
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
import { civilDate, coming, dayKind, hijriDate, monthPage, threeDays, weekDays, whiteDays } from '../src/home/date.js';
import { SKY_VERSES, TIMED, VERSES, slot } from '../src/home/verses.js';
import { hoursOf, skyAt } from '../src/home/weather.js';
import { countdown, coverOf, partOfDay } from '../src/home/sky.js';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { FROM_QURAN, NAMES } from '../src/library/names.js';
import { EXPLAINED } from '../src/library/explained.js';
import { CHAPTERS, opening } from '../src/library/book-map.js';
import { brotliDecompressSync, gunzipSync, gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { FREE, covers, evenings, finish, freeCount, isFriday, readToday, moveSurah, moveTo, newDay, newReading, newSurah, portion, surahDay, surahDue, upgrade, withKahf } from '../src/today/logic.js';
import { fbank, framesOf } from '../src/memo/ear/fbank.js';
import { BASMALA, REFUGE, makeFollower } from '../src/memo/ear/follow.js';
import { SYMBOLS, lettersOf, makeJudge, makeTracker, written } from '../src/memo/ear/track.js';
import { kmBetween, mergeMosques } from '../src/prayer/merge.js';
import { AWAY, HERE, blur } from '../src/prayer/blur.js';
import { ONLINE } from '../src/tafsirs.js';
import { active, isoOf, period, rested, streak, summary } from '../src/parcours/rules.js';
import { runs, share } from '../src/memo/share.js';
import { MUEZZINS, muezzinOf, voiceFor } from '../src/prayer/voices.js';
import { RECITERS, RENAMED } from '../src/listen/reciters.js';
import { WORDS } from '../src/words/list.js';
import { STEPS, alreadyKnown, answered, due, fresh, learnt, meaning, others, quizzed, toLearn, wait } from '../src/words/rules.js';
import { FORMS, count, isForm } from '../scripts/words.mjs';
import { pack } from '../scripts/pack.mjs';

// memorisation: the share of the day
{
  const seq = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), all = seq(190, 200);
  const of = (now, had, days, pages, list = all) => { const x = share(list, now, had, days, pages); return [x.today.join(), x.left.join(), x.every]; };
  assert.deepEqual(of([], [], 8), ['190,191', '190,191', 1], '11 verses in 8 days');
  assert.deepEqual(of([190], [], 8), ['190,191', '191', 1], 'the share does not move during the day');
  assert.deepEqual(of([190, 191], [], 8), ['190,191', '', 1], 'done');
  assert.deepEqual(of([190, 191], [190, 191], 7), ['192,193', '192,193', 1], 'the day after');
  assert.deepEqual(of([], [], 3), ['190,191,192,193', '190,191,192,193', 1], 'days missed: spread over those left');
  assert.deepEqual(of([190, 191, 192, 193, 194], [], 8), [seq(190, 194).join(), '', 1], 'further than asked');
  assert.deepEqual(of(seq(190, 194), seq(190, 194), 7), ['195', '195', 1], 'then less every day');
  assert.deepEqual(of([195, 199], [], 8), ['195,199', '', 1], 'in another order');
  assert.deepEqual(of([190], [190, 191], 7), ['191,192', '191,192', 1], 'taken back: to be learned again');
  assert.deepEqual(of([], [], 1), [all.join(), all.join(), 1], 'the last day: all that is left');
  assert.deepEqual(of([], [], 0), ['190,191', '190,191', 1], 'date gone by: a week more, not everything at once');
  assert.deepEqual(of([], [], 30), ['190', '190', 1], 'a verse a day at least');
  assert.deepEqual(of(all, [190], 5), [seq(191, 200).join(), '', 1], 'all known');
  assert.deepEqual(of(all, all, 5), ['', '', 1]);
  // page by page
  const pages = seq(582, 604);
  assert.deepEqual(of([], [], 23, true, pages), ['582', '582', 1]);
  assert.deepEqual(of([], [], 10, true, pages), ['582,583,584', '582,583,584', 1]);
  assert.deepEqual(of([], [], 8, true, [582, 583, 584]), ['582', '582', 2], 'a page every two days');
  assert.deepEqual(of([582], [], 8, true, [582, 583, 584]), ['582', '', 2]);
  assert.deepEqual(of([], [], -3, true, pages), ['582', '582', 1], 'date gone by: a page a day');
  // from the first day to the last, whatever the length: finished on the day, and never a day with much more than another
  for (const [n, days] of [[11, 8], [286, 60], [7, 7], [5, 30], [200, 31], [1, 1]]) {
    const list = seq(1, n), shares = []; let known = [];
    for (let d = days; d > 0; d--) { const x = share(list, known, known, d); shares.push(x.today.length); known = [...known, ...x.today]; }
    assert.ok(known.length === n && Math.max(...shares) === Math.ceil(n / days) && shares.every((x, i) => !i || x <= shares[i - 1]), `${n} in ${days} days`);
  }
  assert.deepEqual(runs([3, 4, 5, 9, 11, 12]), [[3, 5], [9, 9], [11, 12]]);
  assert.deepEqual(runs([]), []);
}

// "Mon bilan": the days in a row and the summaries
{
  const days = (...list) => Object.fromEntries(list.map(d => [`2026-12-${String(d).padStart(2, '0')}`, { p: 2 }]));
  const count = (list, today, pause) => streak(days(...list), today, pause).count;
  assert.deepEqual(streak({}, '2026-12-30'), { count: 0, best: 0, done: false });
  assert.deepEqual(streak(days(28, 29, 30), '2026-12-30'), { count: 3, best: 3, done: true });
  assert.deepEqual(streak(days(28, 29), '2026-12-30'), { count: 2, best: 2, done: false }, 'today does not break it');
  assert.equal(count([26, 27, 29], '2026-12-30'), 3, 'one missed day is not counted, nor held against the reader');
  assert.equal(count([26, 27, 28], '2026-12-30'), 3, 'yesterday missed');
  assert.equal(count([26, 27], '2026-12-30'), 0, 'two missed days in a row put it out');
  assert.equal(count([20, 21, 22, 23, 25, 27, 28], '2026-12-28'), 3, 'nor two in the same week');
  assert.equal(count([16, 17, 19, 20, 21, 22, 23, 24, 26], '2026-12-26'), 9, 'a week apart');
  assert.equal(streak(days(1, 2, 3, 4, 5, 20), '2026-12-20').best, 5);
  // paused
  assert.equal(count([10, 11, 12], '2026-12-30', '2026-12-13'), 3, 'kept while paused');
  assert.equal(count([10, 11, 12], '2026-12-30', '2026-12-12'), 3, 'paused on a day already counted');
  const on = rested(days(10, 11, 12), '2026-12-13', '2026-12-20');
  assert.deepEqual([on['2026-12-13'], on['2026-12-19'], on['2026-12-20'], on['2026-12-12']], [{ x: 1 }, { x: 1 }, undefined, { p: 2 }]);
  assert.equal(streak({ ...on, '2026-12-20': { h: 1 } }, '2026-12-20').count, 4, 'goes on after the pause');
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
  // by itself on a Friday, for that day only, once, and not for whoever took it out
  const [own] = withKahf([], '2027-01-01', 293);
  assert.deepEqual(own, { ...newSurah(18, 'friday', '2027-01-01', 293), auto: true });
  assert.deepEqual([withKahf([], '2026-12-31', 293), withKahf([], '2027-01-01', 293, true), withKahf([g], '2027-01-01', 293), withKahf([newSurah(18, 'once', '2027-01-01', 293, 1, 10)], '2027-01-01', 293)].map(l => l.length), [0, 0, 1, 2]);
  assert.deepEqual([surahDay(own, '2027-01-01', 293), surahDay(own, '2027-01-02', 293)], [own, null]);
  const once = newSurah(2, 'once', '2026-12-25', 2);
  assert.equal(surahDay({ ...once, at: 9 }, '2026-12-26', 2).at, 9, 'a long surah goes on the next day');
  assert.equal(surahDay({ ...once, done: true }, '2026-12-26', 2), null, 'and leaves the list the day after it is finished');
}

// the reading of the day follows the page where the reader stops
{
  const go = (r, ...pages) => { let last = r.at; for (const p of pages) { r = moveTo(r, p, last); last = p; } return r; };
  const r = { ...newReading(57, '2026-12-24'), goal: 5 };
  assert.deepEqual(portion(r), { pages: [57, 58, 59, 60, 61], to: 61, count: 0, done: false });
  // read freely: nothing below five pages, then all of them; a page of the daily reading is not counted twice
  assert.deepEqual([0, FREE - 1, FREE, 12].map(freeCount), [0, 0, 5, 12]);
  assert.deepEqual([56, 57, 59, 60].map(p => readToday({ ...r, set: true, at: 60 }, p)), [false, true, true, false]);
  assert.ok(!readToday({ ...r, at: 60 }, 57), 'only a suggestion: nothing was read');
  const kahf = [294, 295, 296, 297, 298, 299, 300, 301, 302, 303, 304];
  assert.ok(covers(kahf, [293, 304]) && !covers(kahf.slice(0, -1), [293, 304]) && !covers([604], [604, 604]), 'its first page is not asked for; a surah of one page is never guessed');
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

// Recitation: the words are followed from what the model would hear, here letters written by hand
{
  const VERSES = ['قُلْ هُوَ ٱللَّهُ أَحَدٌ', 'ٱللَّهُ ٱلصَّمَدُ', 'لَمْ يَلِدْ وَلَمْ يُولَدْ', 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ'];
  const textOf = (verses, page = 1, opens = false) => verses.flatMap((v, k) => v.split(' ').map((ar, i) => ({ ar, first: !i, opens: opens && !k && !i }))).map((w, i) => ({ ...w, id: `${page}:${i}` }));
  // 80 ms for each letter, a gap after it, a space after each word; "…" is a pause of half a second
  const spoken = text => {
    const out = [], say = (k, n) => { for (let i = 0; i < n; i++) out.push(...new Float32Array(SYMBOLS).fill(-9).fill(0, k, k + 1)); };
    for (const word of text.split(' ')) { if (word === '…') say(0, 12); else { for (const k of lettersOf(word)) { say(k, 2); say(0, 1); } say(SYMBOLS - 1, 1); } }
    say(0, 12);
    return Float32Array.from(out);
  };
  const verdicts = text => {
    const words = textOf(VERSES).map(w => ({ ...w, letters: lettersOf(w.ar) })), rows = spoken(text), n = rows.length / SYMBOLS, out = Array(words.length).fill('-');
    for (const x of makeJudge().read(makeTracker(words).hear(rows, n), n)) out[x.w] = x.verdict;
    return out.join(' ');
  };
  const right = 'ok ok ok ok ok ok ok ok ok ok ok ok ok ok ok';
  assert.equal(written(spoken('قل هو الله')), 'قل هو الله');
  assert.equal(verdicts('قل هو الله احد الله الصمد لم يلد ولم يولد ولم يكن له كفوا احد'), right);
  assert.equal(verdicts('قل هو الله احد … الله الصمد … … لم يلد ولم يولد ولم يكن له كفوا احد'), right, 'with pauses');
  assert.equal(verdicts('قل هو الله قل هو الله احد الله الصمد الله الصمد لم يلد ولم يولد ولم يكن له كفوا احد'), right, 'said again');
  assert.equal(verdicts('قل هو الله احد الله الصمد لم يلد ولم يولد ولم يكن له احد'), 'ok ok ok ok ok ok ok ok ok ok ok ok ok err ok', 'a word left out');
  assert.equal(verdicts('قل هو الرحمن احد الله الصمد لم يلد ولم يولد ولم يكن له كفوا احد'), 'ok ok mis ok ok ok ok ok ok ok ok ok ok ok ok', 'another word');
  assert.equal(verdicts('قل هو الله احد لم يلد ولم يولد ولم يكن له كفوا احد'), 'ok ok ok ok err err ok ok ok ok ok ok ok ok ok', 'a verse left out');
  assert.equal(verdicts('… ولم يكن له كفوا احد'), '- - - - - - - - - - ok ok ok ok ok', 'begun elsewhere: nothing is held against the reader');
  assert.equal(verdicts('قل هو الله احد'), 'ok ok ok ok - - - - - - - - - - -', 'nothing is said of what was not reached');
  assert.ok(!/mis|err/.test(verdicts('قل هو الله احد الله الصمد لم يلد ولم يولد امين امين')), 'a word after the end is no mistake');

  // live: sound comes in, the same moments are analysed several times, the page turns
  const live = (list, text, { turn, at = 0 } = {}) => {
    const rows = spoken(text), n = rows.length / SYMBOLS, f = makeFollower(), said = {}, all = []; let where;
    f.follow(list, at);
    const work = () => { for (let job; (job = f.next());) {
      const heard = new Float32Array((Math.floor(job.frames / 4) - 1) * SYMBOLS).map((_, i) => (i % SYMBOLS ? -9 : 0)); // silence
      heard.set(rows.subarray(job.from * SYMBOLS, Math.min(n * SYMBOLS, job.from * SYMBOLS + heard.length)));
      const r = f.answer(job, heard);
      for (const x of r.said) { said[x.id] = x.verdict; all.push(x); }
      if (r.at !== undefined) where = r.at;
      if (turn && r.at === turn.when) { f.goOn(turn.list); turn = null; }
    } };
    for (let r = 0; r < n; r += 5) { f.push(new Float32Array(3200).map((_, i) => 0.1 * Math.sin(i / 9))); work(); }
    f.finish(); work();
    return { said, all, at: where };
  };
  const one = textOf(VERSES.slice(0, 2)), two = textOf(VERSES.slice(2), 2), whole = 'قل هو الله احد الله الصمد لم يلد ولم يولد ولم يكن له كفوا احد';
  const read = live([...one, ...two], whole, { turn: { when: '2:0', list: [...one, ...two] } });
  assert.deepEqual([Object.keys(read.said).length, new Set(read.all.map(x => x.verdict)).size, read.at], [15, 1, null], 'over the turn of the page');
  for (const when of ['1:4', '1:5', '2:0', '2:1', '2:2', '2:3', '2:4', '2:5', '2:6']) {
    const { said } = live([...one, ...two], whole, { turn: { when, list: [...one, ...two] } });
    assert.deepEqual(Object.values(said), Array(15).fill('ok'), `turned at ${when}`);
  }
  const over = live([...one, ...two], 'قل هو الله احد لم يلد ولم يولد ولم يكن له كفوا احد', { turn: { when: '2:1', list: [...one, ...two] } }).said;
  assert.deepEqual([over['1:4'], over['1:5'], ...two.map(w => over[w.id])], ['err', 'err', ...two.map(() => 'ok')], 'a verse left out just before the turn of the page');
  // "قل هو" could be the beginning; what follows says that it was not
  const astray = live(textOf([...VERSES, 'قُلْ هُوَ نَبَؤٌا۟ عَظِيمٌ', 'أَنتُمْ عَنْهُ مُعْرِضُونَ']), 'قل هو نبؤا عظيم انتم عنه معرضون').said;
  assert.deepEqual(Object.entries(astray).filter(([, x]) => x).map(([id, x]) => id + x), [15, 16, 17, 18, 19, 20, 21].map(i => `1:${i}ok`), 'said right too soon, then taken back');
  const wrong = live(one, 'قل هو الرحمن احد الله الصمد');
  assert.deepEqual(wrong.all.filter(x => x.verdict !== 'ok'), [{ id: '1:2', verdict: 'mis', heard: 'الرحمن' }], 'what was heard instead');
  // a mistake is shown as soon as the reader stops, without waiting for the next right word; said again rightly, it is right
  assert.deepEqual(live(one, 'قل هو الرحمن').all.map(x => x.id + x.verdict), ['1:0ok', '1:1ok', '1:2mis'], 'wrong, then nothing');
  const again = live(one, 'قل هو الرحمن … … … … الله احد الله الصمد');
  assert.deepEqual([again.all.filter(x => x.id === '1:2').map(x => x.verdict), Object.values(again.said).join()], [['mis', 'ok'], 'ok,ok,ok,ok,ok,ok'], 'wrong, then corrected');
  assert.deepEqual(live(one, 'قل هو الله … … … … الصمد').said, { '1:0': 'ok', '1:1': 'ok', '1:2': 'ok', '1:3': 'mis' }, 'a word left out, then nothing');
  const other = live(one, 'قل هو تبت يدا ابي لهب وتب ما اغني عنه ماله وما كسب').all.filter(x => x.verdict !== 'ok');
  assert.deepEqual(other.map(x => x.id + x.verdict), ['1:2mis'], 'another surah: the first word that went wrong, once');
  assert.deepEqual(Object.values(live(one, 'قل هو الل … … … … الله احد الله الصمد').said), Array(6).fill('ok'), 'a word begun, a silence, then the whole word: no mistake');
  assert.ok(!live(one, 'قل هو الل').all.some(x => x.verdict === 'mis'), 'nor if nothing follows');
  const opened = textOf(VERSES.slice(0, 2), 1, true);
  assert.deepEqual(Object.values(live(opened, `${REFUGE} ${BASMALA} قل هو الله احد الله الصمد`).said), Array(6).fill('ok'), 'what is said before a surah');
  assert.deepEqual(Object.values(live(opened, 'قل هو الله احد الله الصمد').said), Array(6).fill('ok'), 'or not');
  assert.equal(live(one, 'الله الصمد', { at: 4 }).said['1:4'], 'ok', 'from another word');
  assert.deepEqual(Object.values(live(textOf(['بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ', 'ٱلْحَمْدُ لِلَّهِ']), `${BASMALA} الحمد لله`).said), Array(6).fill('ok'), 'the first verse of the Quran is that sentence');

  // a silence is not analysed, however long
  const f = makeFollower(), feed = (v, tenths) => { for (let i = 0; i < tenths; i++) f.push(new Float32Array(1600).fill(v)); };
  f.follow(one); feed(0, 50); assert.equal(f.next(), null, 'silence');
  feed(0.2, 10); const heard = f.next(); assert.ok(heard && !heard.last && heard.frames < 180, 'the silence before is left out');
  f.answer(heard, new Float32Array(20 * SYMBOLS)); feed(0, 100); const pause = f.next();
  assert.ok(pause.last && pause.frames < 230, 'a pause closes what was said');
  f.answer(pause, new Float32Array(30 * SYMBOLS)); feed(0, 100); assert.equal(f.next(), null, 'then nothing more');

  // the sound as the model was trained to read it: numbers checked against its own code
  const tone = Float32Array.from({ length: 8000 }, (_, i) => 0.3 * Math.sin(i * i / 9000)), bands = fbank(tone);
  assert.deepEqual([framesOf(8000), bands.length, ...[0, 1000, 2500, 3999].map(i => +bands[i].toFixed(3))], [50, 4000, -2.071, -11.237, -15.942, -3.152]);

  // every word of the mushaf has letters the model can hear, and what may be said before a surah is written as in the first verse
  const pages = readdirSync('public/data/p').flatMap(x => JSON.parse(readFileSync(`public/data/p/${x}`, 'utf8'))), spelled = pages.flatMap(d => d.l.filter(l => l[0] === 't').flatMap(l => l[1])).filter(w => !/^[٠-٩\s]+$/.test(w[3]));
  assert.ok(spelled.length > 77000 && spelled.every(w => lettersOf(w[3]).length));
  assert.deepEqual(BASMALA.split(' ').map(lettersOf), spelled.filter(w => w[0] === 1 && w[1] === 1).map(w => lettersOf(w[3])));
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
  // Friday and the white days: every hour of the day but the night; the white days leave one hour out of three to the rain, Friday none
  const white = new Date(2026, 11, 22), days = [7, 10, 14, 16, 19, 20];
  assert.ok(days.every(h => shown(h, { friday: true }).friday && shown(h, { white }).hadith === 10108));
  assert.ok([10, 11].every(h => shown(h, { friday: true, white }).friday), 'both the same day: Friday');
  assert.deepEqual([0, 1, 2, 3].map(n => [Boolean(shown(14, { friday: true, ...sky('rain', n) }).friday), shown(14, { white, ...sky('rain', n) }).hadith === 10108]), [[true, false], [true, true], [true, true], [true, false]]);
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

// the Qibla: the true north (values published by NOAA with the model), the sun (the example of the NREL algorithm) and the way to turn
{
  const near = (a, b, by) => Math.abs(turn(a, b)) <= by;
  for (const [year, km, lat, lng, declination, strength] of [[2025, 28, 89, -121, -99.77, 56.214], [2025, 65, 43, 93, .5, 55.627], [2025, 51, -33, 109, -5.49, 57.055], [2025, 39, -59, -8, -15.75, 28.59]]) {
    const m = magnetism(lat, lng, new Date(Date.UTC(year, 0, 1)), km);
    assert.ok(near(m.declination, declination, .01) && Math.abs(m.strength - strength) < .001, `${lat}, ${lng}: ${JSON.stringify(m)}`);
  }
  const now = new Date(Date.UTC(2027, 0, 1));
  for (const [lat, lng, d] of [[50.85, 4.35, 2.6], [45.5, -73.57, -13.6], [41, 28.98, 6.1]]) assert.ok(near(magnetism(lat, lng, now).declination, d, .1));
  const sun = sunAt(new Date('2003-10-17T19:30:30Z'), 39.742476, -105.1786); assert.ok(near(sun.azimuth, 194.34, .1) && Math.abs(sun.height - 39.87) < .1);
  assert.deepEqual([turn(350, 10), turn(10, 350), turn(0, 180), turn(90, 90)], [20, -20, -180, 0]);
  // the top of a phone held flat or tilted; what is in front of it when it is upright; its screen turned on its side
  const points = (...a) => pointing(...Object.values(fromAngles(...a))).heading;
  for (const [angles, to] of [[[0, 0, 0], 0], [[90, 0, 0], 270], [[270, 40, 0], 90], [[270, 30, 20], 90], [[180, 85, 0], 180], [[0, 0, 0, 90], 90], [[0, 0, 0, 270], 270]]) assert.ok(near(points(...angles), to, .01), angles.join());
  assert.equal(pointing([0, .5], [0, 1]).upright, false); assert.equal(pointing([0, .5], [0, 1], true).upright, true); // no hesitation between the two
  let shown = 350; for (let i = 0; i < 40; i++) shown = follow(shown, 10, 33);
  assert.ok(near(shown, 10, .5)); assert.ok(near(follow(100, 101, 16), 100.05, .03)); // through the north, and a shake that hardly shows
  assert.deepEqual([{}, { status: 3 }, { status: 2 }, { status: 1 }, { status: 3, strength: 90 }, { status: 3, strength: 63 }, { error: 8 }, { error: 15 }, { error: 40 }].map(x => trust(x, 49)), [null, 'good', 'fair', 'bad', 'metal', 'fair', 'good', 'fair', 'bad']);
}

// names of Allah: each one is found in the verse shown with it (when the data has been built)
{
  assert.equal(NAMES.length, 99);
  assert.equal(new Set(NAMES.map(n => n.ph)).size, 99); // the names learnt are kept by it
  assert.ok(NAMES.every((n, i) => Boolean(n.verse) === (i < FROM_QURAN || n.ph === 'Ar-Rabb')));
  assert.deepEqual(Object.keys(EXPLAINED), NAMES.filter(n => n.verse).map(n => n.ph));
  // the book: the right chapter for each name, and paragraphs that stand on their own
  const latin = s => s.normalize('NFD').toLowerCase().replace(/zh/g, 'dh').replace(/\p{M}|[^a-z -]/gu, '').replace(/(.)\1/g, '$1');
  const books = Object.fromEntries(['fr', 'en', 'ar'].map(l => [l, JSON.parse(readFileSync(new URL(`../src/library/data/book.${l}.json`, import.meta.url)))]));
  assert.deepEqual(NAMES.map(n => n.ph).filter(ph => !CHAPTERS[ph]), ['Al-Hafiyy']);
  const letters = s => s.replace(/[^\u0621-\u064a]/g, '').replace(/[أإآ]/g, 'ا').replace(/^ال|ي$/g, '');
  for (const [ph, [chapter]] of Object.entries(CHAPTERS)) {
    const name = NAMES.find(n => n.ph === ph), arabic = books.ar[chapter]?.t; assert.ok(name, ph);
    assert.ok(arabic ? letters(arabic).includes(letters(name.ar)) || ['Al-Hâfidh', 'Al-‘Âlim'].includes(ph) : ['At-Tayyib', 'Al-Witr'].includes(ph), `${ph}: ${arabic}`);
    const title = books.en[chapter]?.t; // the English titles give the names in Latin letters
    if (title) assert.ok(latin(title).replace(/ /g, '').includes(latin(ph).replace(/^[a-z]+-/, '').slice(0, 5)), `${ph}: ${title}`);
    else assert.ok(['At-Tayyib', 'Al-Witr'].includes(ph), ph);
  }
  for (const [lang, book] of Object.entries(books)) {
    const used = new Set();
    for (const ph of Object.keys(CHAPTERS)) {
      const at = opening(ph, lang);
      if (!at) { assert.ok((lang === 'fr' ? ['As-Sayyid'] : ['At-Tayyib', 'Al-Witr']).includes(ph), `${ph}, ${lang}`); continue; }
      const blocks = book[at[0]].b; used.add(String(at[0]));
      for (const [from, to] of at[1]) {
        const run = blocks.slice(from, to + 1), text = run.map(b => b[0] === 'a' ? '' : b[1]).join(' '), least = lang === 'ar' ? 25 : 40;
        assert.ok(run.length === to - from + 1 && run.every(b => b[0] !== 'h') && text.length > least && !/:\s*$/.test(text) && run.at(-1)[0] === 'p', `${ph}, ${lang}: ${text}`);
        assert.ok(!text.startsWith('<v>'), `${ph}, ${lang}: a verse without what leads to it`);
      }
    }
    assert.deepEqual(Object.keys(book).filter(i => !used.has(i)), [], `${lang}: chapters nobody can open`);
    for (const { t: title, b } of Object.values(book)) for (const x of b) {
      if (lang === 'ar') assert.ok(x.length === (x[0] === 'b' ? 3 : 2) && 'hpb'.includes(x[0]) && !/[\w<>\u0640\ue000-\uf8ff]|﴿(?!§﴾)/.test(x.slice(1).join(' ').replace(/<a>\d+(,\d+){4}<\/a>/g, '§').replace(/<d>(.*?)<\/d>/g, '$1')), `${title}: ${x}`);
      else if (x[0] === 'a') assert.ok(x.length === 6 && x.slice(1).every(Number.isInteger), title);
      else assert.ok(!/[\u0600-\u06ff\ue000-\uf8ff]|<(?!\/?[vd]>)|Le Tyran,/.test(x[1]), `${title}: ${x[1].slice(0, 200)}`);
    }
  }
  const dir = new URL('../public/data/p/', import.meta.url), words = {};
  // consonants only, without the letters written differently in the mushaf
  const bare = s => s.replace(/[^\u0628-\u063A\u0641-\u0648\u064A]/g, '').replace(/[ىي]$/, '').replace(/^ل(?=.)/, '');
  if (existsSync(dir)) {
    for (const f of readdirSync(dir)) for (const d of JSON.parse(readFileSync(new URL(f, dir)))) for (const l of d.l) if (l[0] === 't') for (const [s, a, , w] of l[1]) (words[`${s}:${a}`] ??= []).push(w);
    for (const n of NAMES.filter(n => n.verse)) assert.ok(words[n.verse]?.some(w => bare(w).includes(bare(n.ar.replace('ؤُو', 'و')))), `${n.ph} is not in ${n.verse}`);
    // the verses quoted in the book exist, from the first word to the last, and carry the number printed with their translation (its misprints apart)
    for (const [lang, book] of Object.entries(books)) {
      let same = 0, all = 0;
      const check = ([s, from, first, to, last], after) => {
        const x = [s, from, first, to, last], printed = /\[[^\][]*?(\d+)[^\d\][]*\]/.exec(after.replace(/<\/?[vd]>/g, ''));
        assert.ok(words[`${s}:${from}`]?.[first] && words[`${s}:${to}`]?.[last] && (from < to || first <= last), x.join());
        if (printed) { all++; if (new RegExp(`\\b(${from}|${to})\\b`).test(printed[0])) same++; }
      };
      for (const { b } of Object.values(book)) b.forEach((x, i) => {
        if (x[0] === 'a') check(x.slice(1), String(b[i + 1]?.[1]));
        // in Arabic the verses are in the sentences, followed by the name of the surah and the number, in Arabic figures
        else if (lang === 'ar') for (const [, place, after] of x[1].matchAll(/<a>(.*?)<\/a>(?=(﴾ ?\[[^\]]*\])?)/g)) check(place.split(',').map(Number), (after ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660));
      });
      assert.ok(all > 850 && all - same < (lang === 'ar' ? 12 : 16), `${lang}: ${same} of ${all}`);
    }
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

// phonetics: a letter of its own for ح, ص, ض, ط and ظ, as many times as in the Arabic, in the Quran and in the invocations
{
  const own = { ḥ: 'ح', ṣ: 'ص', ḍ: 'ض', ṭ: 'ط', ẓ: 'ظ' }, times = (x, l) => x.split(l).length - 1;
  const wrong = (ph, ar) => Object.entries(own).filter(([l, a]) => times(ph.toLowerCase().replace(/([ḥṣḍṭẓ])-?\1/g, '$1'), l) !== times(ar, a)).map(([l]) => l);
  for (const name of ['prayer/guide', 'practise/fasting', 'practise/janaza', 'omra/data', 'purify/data', 'library/tasbih', 'mood/data', 'dua/data']) {
    const code = readFileSync(new URL(`../src/${name}.js`, import.meta.url), 'utf8');
    for (const m of code.matchAll(/\bph:\s*'([^']*)'/g)) {
      const near = [[...code.slice(0, m.index).matchAll(/\bar:\s*'([^']*)'/g)].at(-1)?.[1], /\bar:\s*'([^']*)'/.exec(code.slice(m.index))?.[1]].filter(Boolean);
      assert.ok(near.some(ar => !wrong(m[1], ar).length), `${name}: ${m[1]}`);
    }
  }
  const at = f => new URL(`../public/data/${f}`, import.meta.url);
  if (existsSync(at('ph.json'))) {
    const ph = JSON.parse(readFileSync(at('ph.json'))), core = JSON.parse(readFileSync(at('core.json'))), verses = {};
    for (const f of readdirSync(at('p/'))) for (const d of JSON.parse(readFileSync(at('p/' + f)))) for (const l of d.l) if (l[0] === 't') for (const [s, a, , w] of l[1]) verses[`${s}:${a}`] = `${verses[`${s}:${a}`] || ''} ${w}`;
    const keys = core.vp.flatMap((v, s) => v.map((_, a) => `${s + 1}:${a + 1}`));
    assert.deepEqual(keys.filter((k, i) => wrong(ph[i], verses[k]).length), ['2:245', '7:69'], 'the two words that Hafs reads with a س');
  }
}

// files packed tighter in the Android app: the same bytes once unpacked, the tafsirs plain, and nothing touched of what the app reads to open
{
  const box = mkdtempSync(join(tmpdir(), 'pack-')), text = '{"é":"' + 'قل '.repeat(500) + '"}', tafsir = '[[1,1,7,"نص"]]', put = (f, x) => { mkdirSync(dirname(join(box, f)), { recursive: true }); writeFileSync(join(box, f), x); };
  const stay = ['index.html', 'data/core.json', 'data/p/0.json', 'data/q/1.woff2', 'data/t/fr1.json', 'data/t/fr1.notes.json', 'data/t/en1.json', 'assets/index-aaaaaaaa.js', 'assets/more-aaaaaaaa.js', 'assets/mp3q.husary-aaaaaaaa.js', 'ear/model.int8.onnx'], go = ['data/t/es.json', 'data/ph.json', 'assets/places-aaaaaaaa.js', 'assets/ort-aaaaaaaa.wasm'];
  for (const f of [...stay, ...go]) put(f, text);
  put('data/f/x/0.json', JSON.stringify({ z: gzipSync(tafsir).toString('base64') }));
  assert.equal((await pack(box)).files, go.length + 1);
  for (const f of stay) assert.equal(readFileSync(join(box, f), 'utf8'), text, f);
  for (const f of go) { assert.ok(!existsSync(join(box, f)), f); assert.equal(brotliDecompressSync(readFileSync(join(box, f + '.br'))).toString(), text, f); }
  assert.equal(brotliDecompressSync(readFileSync(join(box, 'data/f/x/0.json.br'))).toString(), tafsir);
  rmSync(box, { recursive: true });
}

// words of the Quran: each one in its verse, its meaning in the two translations letter for letter, and how often it comes
{
  const ids = WORDS.map(w => w.id), at = f => new URL(`../public/data/${f}`, import.meta.url);
  assert.equal(new Set(ids).size, 100); assert.deepEqual(ids, Object.keys(FORMS));
  assert.ok(WORDS.every(w => ['small', 'word'].includes(w.kind) && w.verses.length && w.verses.every(v => meaning(v.fr) && meaning(v.en))));
  if (existsSync(at('core.json'))) {
    const { total, verses, counts, twice } = count(at('').pathname.replace(/\/$/, '').replace(/^\/([A-Z]:)/, '$1')), core = JSON.parse(readFileSync(at('core.json'))), tr = { fr: JSON.parse(readFileSync(at('t/fr1.json'))), en: JSON.parse(readFileSync(at('t/en1.json'))) };
    const rank = k => { const [s, a] = k.split(':').map(Number); return core.vp.slice(0, s - 1).reduce((n, v) => n + v.length, 0) + a - 1; };
    assert.deepEqual(twice, []); assert.ok(WORDS.reduce((n, w) => n + w.n, 0) > total * .46);
    for (const w of WORDS) {
      assert.equal(w.n, counts[w.id], w.id);
      for (const v of w.verses) {
        assert.ok(isForm(w.id, verses[v.k][v.at]) && !/[۞۩]/.test(verses[v.k][v.at]), `${w.id}, ${v.k}: ${verses[v.k][v.at]}`);
        for (const lang of ['fr', 'en']) assert.equal(tr[lang][rank(v.k)].split(v[lang].replace(/[{}]/g, '')).length, 2, `${w.id}, ${v.k}: ${v[lang]}`); // found, and only once
      }
    }
  }
  // three other meanings for each question, never one that could be right too
  for (const w of WORDS) for (const lang of ['fr', 'en']) for (const seen of [[], ids.slice(0, 5), ids]) {
    const list = others(w, WORDS, lang, seen), said = [w, ...list].map(x => meaning(x.verses[0][lang]).toLowerCase());
    assert.equal(list.length, 3, w.id); assert.equal(new Set(said).size, 4, said.join()); assert.ok(list.every(x => x.id !== w.id && !(w.kin && x.kin === w.kin)), w.id);
  }
  // five a day, then asked after 1, 3, 7, 14 and 30 days
  let w = fresh(); const day = 20000;
  assert.deepEqual(toLearn(w, ids), ids.slice(0, 5));
  for (const id of ids.slice(0, 5)) w = learnt(w, id, day);
  assert.deepEqual(toLearn(w, ids), ids.slice(5, 10), 'five more the same day, for whoever wants them'); assert.deepEqual(due(w, day), []);
  assert.deepEqual(due(w, day + 1), ids.slice(0, 5));
  let when = day + 1; const waits = [];
  for (let i = 0; i < 5; i++) { assert.ok(due(w, when).includes(ids[0])); w = answered(w, ids[0], true, when); waits.push(wait(w, ids[0])); assert.ok(!due(w, when).includes(ids[0])); when += waits.at(-1); }
  assert.deepEqual(waits, [...STEPS.slice(1), 0]); assert.ok(!due(w, day + 9999).includes(ids[0]), 'known for good');
  w = answered(answered(w, ids[1], true, day + 1), ids[1], false, day + 4); assert.deepEqual([wait(w, ids[1]), due(w, day + 5).includes(ids[1])], [1, true], 'missed: from the start');
  w = alreadyKnown(w, ids[7], day); assert.deepEqual([wait(w, ids[7]), toLearn(w, ids).includes(ids[7])], [14, false], 'already known: not a new one');
  const q = { known: { a: [2, day + 5], b: [1, day], c: [5, 0] } };
  assert.equal(quizzed(q, 'a', true, day), q, 'the quiz: known before its day, nothing moves');
  assert.deepEqual([quizzed(q, 'b', true, day).known.b, quizzed(q, 'a', false, day).known.a, quizzed(q, 'c', false, day).known.c], [[2, day + 7], [0, day + 1], [0, day + 1]], 'due or missed: as any question');
  let away = fresh(); for (const id of ids) away = learnt(away, id, day);
  assert.equal(due(away, day + 60).length, 30, 'after days away: not everything at once'); assert.deepEqual(toLearn(away, ids), []);
}

// mosques: several sources, each mosque once
{
  const osm = [{ name: 'Mosquée Al-Ihsan', lat: 48.8341, lng: 2.5458 }, { name: '', lat: 48.7355, lng: 2.4498 }, { name: 'Mosquée Sahaba', lat: 48.7814, lng: 2.446 }];
  const own = [{ name: 'Mosquée Al Ihsan de Villiers', lat: 48.8365, lng: 2.5459, address: '8 boulevard de Friedberg' }, { name: 'Mosquée Al-Hidaya', lat: 48.7355, lng: 2.4499 }, { name: 'Mosquée Bilal', lat: 48.775, lng: 2.5264 }, { name: 'Mosquée de Créteil', lat: 48.7835, lng: 2.446 }];
  const all = mergeMosques([osm, own], 48.77, 2.52, 15);
  assert.deepEqual(all.map(m => m.name), ['Mosquée Bilal', 'Mosquée Sahaba', 'Mosquée de Créteil', 'Mosquée Al-Hidaya', 'Mosquée Al-Ihsan'], 'the nearest first; a missing name is filled in; near one another but not the same name: two mosques');
  assert.equal(all.at(-1).address, '8 boulevard de Friedberg');
  assert.equal(mergeMosques([osm, own], 48.77, 2.52, 2).length, 1);
  // the same one again, with nothing but its town for an address: its place is a guess; a real address, or another name, is another mosque
  const great = [{ name: 'Grande Mosquée de Paris', lat: 48.842, lng: 2.3555 }], guess = { name: 'La Grande Mosquee De Paris', lat: 48.8799, lng: 2.387, address: 'Paris', guess: true };
  assert.equal(mergeMosques([great, [guess]], 48.85, 2.35, 10).length, 1);
  assert.equal(mergeMosques([great, [{ ...guess, address: '3 rue des Lilas, 75019 Paris', guess: false }]], 48.85, 2.35, 10).length, 2);
  assert.equal(mergeMosques([great, [{ ...guess, name: 'Mosquée Bilal' }]], 48.85, 2.35, 10).length, 2);
  assert.equal(mergeMosques([[...great, { ...great[0], lat: 48.88 }]], 48.85, 2.35, 10).length, 2); // OpenStreetMap knows where its own are
}

// the place of the user: moved by 30 m at most in the app, and sent or kept as an area of more than 3 km²
for (const metres of [HERE, AWAY]) {
  let most = 0;
  for (const lat of [-33.9, 0.3, 21.4225, 48.8566, 50.8467, 64.1]) for (let i = 0; i < 400; i++) {
    const at = { lat: lat + i * 7e-5, lng: 4.35 + i * 1.3e-4 }, b = blur(at, metres), again = blur(b, metres);
    most = Math.max(most, kmBetween(at.lat, at.lng, b.lat, b.lng) * 1000);
    assert.ok(kmBetween(b.lat, b.lng, again.lat, again.lng) < 1e-5, 'blurred twice: the same place');
  }
  assert.ok(most <= metres * 1.01 && most > metres * .8, `${most} m`);
}
assert.ok((AWAY * Math.SQRT2 / 1000) ** 2 > 3);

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
  // Dhuhr and Maghrib against the published calendars: that of the Grande Mosquée de Paris (January), then horaire-prieres.fr
  const spots = { paris: [48.842, 2.3555], lyon: [45.764, 4.8357], marseille: [43.2965, 5.3698] }, minutes = t => +t.slice(0, 2) * 60 + +t.slice(3);
  const published = `paris 2027-01-01 12:59 17:08, paris 2027-01-08 13:02 17:15, paris 2027-01-15 13:05 17:25, paris 2027-01-22 13:07 17:35, paris 2027-01-31 13:09 17:49,
    paris 2027-03-01 13:08 18:38, paris 2027-03-21 13:03 19:08, paris 2027-06-01 13:53 21:49, paris 2027-06-21 13:57 22:02, paris 2027-09-01 13:56 20:38, paris 2027-09-21 13:49 19:55, paris 2027-12-01 12:45 17:00,
    paris 2027-12-21 12:54 17:00, lyon 2027-06-01 13:43 21:27, lyon 2027-06-21 13:47 21:38, marseille 2027-06-01 13:41 21:16, marseille 2027-06-21 13:45 21:26`.split(',').map(x => x.trim().split(' '));
  for (const prayerMethod of ['FR16', 'UOIF']) for (const [place, date, ...times] of published) {
    const x = timesOf(...spots[place], new Date(date + 'T12:00'), { prayerMethod, prayerMadhab: 'shafi' }), ours = [x.dhuhr, x.maghrib].map(d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }));
    assert.ok(ours.every((t, i) => Math.abs(minutes(t) - minutes(times[i])) <= 1), `${prayerMethod} ${place} ${date}: ${ours} / ${times}`);
  }
}

// the Netherlands and Germany: the calendars of the Diyanet for 2027 (namazvakitleri.diyanet.gov.tr), and its own rules in Turkey
{
  const places = { amsterdam: [52.3676, 4.9041, 'NL'], berlin: [52.52, 13.405, 'DE'], hamburg: [53.5511, 9.9937, 'DE'], cologne: [50.9375, 6.9603, 'DE'], munich: [48.1372, 11.5756, 'DE'] };
  const published = {
    berlin: `01-01 06:10 08:10 12:15 13:50 16:09 17:55, 02-15 05:29 07:17 12:26 14:51 17:24 18:59, 03-21 04:11 06:01 12:19 15:35 18:27 20:02, 04-26 03:42 05:39 13:09 17:07 20:30 22:13, 05-21 03:25 04:55 13:08 17:24 21:11 22:31, 06-21 03:15 04:36 13:13 17:37 21:40 22:52, 07-20 03:32 05:01 13:18 17:35 21:25 22:44, 08-19 03:52 05:48 13:15 17:12 20:33 22:21, 09-23 04:56 06:46 13:04 16:20 19:12 20:47, 11-07 05:15 07:06 11:55 14:06 16:35 18:12, 12-17 06:04 08:05 12:07 13:41 15:59 17:46`,
    hamburg: `01-01 06:26 08:29 12:28 13:58 16:17 18:07, 02-15 05:42 07:33 12:39 15:01 17:35 19:13, 03-21 04:22 06:14 12:32 15:47 18:40 20:18, 04-26 03:50 05:50 13:23 17:21 20:46 22:31, 05-21 03:31 05:04 13:22 17:39 21:29 22:52, 06-21 03:20 04:43 13:27 17:53 22:00 23:14, 07-20 03:38 05:09 13:31 17:50 21:44 23:05, 08-19 04:00 05:58 13:29 17:26 20:49 22:39, 09-23 05:07 06:59 13:18 16:32 19:26 21:04, 11-07 05:29 07:23 12:09 14:15 16:45 18:24, 12-17 06:20 08:24 12:21 13:49 16:07 17:58`,
    cologne: `01-01 06:33 08:28 12:41 14:23 16:43 18:24, 02-15 05:55 07:39 12:51 15:21 17:54 19:25, 03-21 04:42 06:27 12:45 16:02 18:52 20:24, 04-26 04:10 06:09 13:35 17:32 20:51 22:38, 05-21 03:56 05:28 13:34 17:47 21:29 22:53, 06-21 03:48 05:11 13:39 18:00 21:57 23:11, 07-20 04:03 05:34 13:44 17:58 21:43 23:04, 08-19 04:20 06:18 13:41 17:36 20:54 22:44, 09-23 05:27 07:12 13:30 16:47 19:38 21:09, 11-07 05:41 07:27 12:21 14:37 17:05 18:39, 12-17 06:27 08:23 12:33 14:14 16:33 18:15`,
    munich: `01-01 06:10 07:57 12:22 14:16 16:37 18:11, 02-15 05:37 07:14 12:33 15:10 17:41 19:07, 03-21 04:30 06:09 12:26 15:46 18:33 19:59, 04-26 04:00 05:58 13:17 17:11 20:26 22:06, 05-21 03:39 05:21 13:15 17:24 21:00 22:39, 06-21 03:27 05:06 13:20 17:35 21:24 22:53, 07-20 03:39 05:27 13:25 17:35 21:13 22:41, 08-19 04:10 06:06 13:23 17:16 20:29 22:09, 09-23 05:16 06:54 13:11 16:31 19:19 20:44, 11-07 05:21 07:00 12:02 14:27 16:54 18:22, 12-17 06:04 07:51 12:14 14:07 16:28 18:02`,
    amsterdam: `01-01 06:44 08:44 12:49 14:25 16:44 18:30, 02-15 06:03 07:50 13:00 15:25 17:59 19:33, 03-21 04:46 06:35 12:53 16:09 19:01 20:36, 04-26 04:12 06:14 13:43 17:41 21:03 22:50, 05-21 03:54 05:30 13:42 17:57 21:44 23:09, 06-21 03:45 05:11 13:47 18:11 22:13 23:30, 07-20 04:01 05:35 13:52 18:09 21:58 23:22, 08-19 04:22 06:22 13:49 17:45 21:06 22:58, 09-23 05:31 07:20 13:38 16:54 19:46 21:21, 11-07 05:49 07:39 12:29 14:40 17:09 18:46, 12-17 06:38 08:38 12:41 14:16 16:34 18:21`,
  };
  const clock = (d, timeZone) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone }), minutes = t => +t.slice(0, 2) * 60 + +t.slice(3), six = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  for (const [name, [lat, lng, cc]] of Object.entries(places)) {
    assert.equal(methodNear(lat, lng, cc), 'Turkey', name);
    for (const line of published[name].split(', ')) {
      const [day, ...times] = line.split(' '), summer = day > '04-15' && day < '09-01', x = timesOf(lat, lng, new Date(`2027-${day}T12:00`), { prayerMethod: 'Turkey', prayerMadhab: 'shafi' });
      six.forEach((k, i) => assert.ok(Math.abs(minutes(clock(x[k], 'Europe/Berlin')) - minutes(times[i])) <= (summer && (k === 'fajr' || k === 'isha') ? 10 : 3), `${name} ${day} ${k}: ${clock(x[k], 'Europe/Berlin')} / ${times[i]}`));
    }
  }
  const x = timesOf(41.0082, 28.9784, new Date(2027, 0, 1, 12), { prayerMethod: 'Turkey', prayerMadhab: 'shafi' });
  assert.deepEqual(six.map(k => clock(x[k], 'Europe/Istanbul')), ['06:50', '08:22', '13:13', '15:32', '17:53', '19:20'], 'Istanbul');
}

// Tunisia: January 2027 as Tunisie Numérique and Muslim Pro give it, December 2026 (Assabile), Ramadan 2026 (Mosaïque FM: ten minutes before Fajr, then Maghrib)
{
  const clock = d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Tunis' }), minutes = t => +t.slice(0, 2) * 60 + +t.slice(3), tunis = [36.8065, 10.1815];
  assert.equal(methodNear(...tunis, 'TN'), 'Tunisia'); assert.equal(methodNear(33.88, 10.1, 'TN'), 'Tunisia', 'Gabès');
  assert.equal(methodNear(35.9, 14.5, 'MT'), 'MWL', 'Malta does not take the minutes of Tunisia');
  const near = (day, keys, times) => { const x = timesOf(...tunis, new Date(`${day}T12:00`), { prayerMethod: 'Tunisia', prayerMadhab: 'shafi' }); keys.forEach((k, i) => assert.ok(Math.abs(minutes(clock(x[k])) - minutes(times[i])) <= 1, `Tunis ${day} ${k}: ${clock(x[k])} / ${times[i]}`)); };
  for (const line of ['2027-01-01 05:59 12:30 14:55 17:16 18:47', '2027-01-09 06:00 12:33 15:02 17:23 18:53', '2027-01-15 05:59 12:36 15:07 17:29 18:58', '2027-01-22 05:57 12:38 15:13 17:37 19:05', '2027-01-31 05:53 12:40 15:22 17:46 19:13', '2026-12-01 05:41 12:15 14:45 17:06 18:35', '2026-12-06 05:45 12:17 14:44 17:05 18:36']) {
    const [day, ...times] = line.split(' '); near(day, ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], times);
  }
  for (const line of ['2026-02-19 05:36 18:06', '2026-02-28 05:25 18:15', '2026-03-10 05:11 18:24', '2026-03-20 04:56 18:33']) { const [day, ...times] = line.split(' '); near(day, ['fajr', 'maghrib'], times); }
}

// Morocco: the times of the Habous, all in GMT (priere.ma in January 2027, madar21.com in December, almosaly.com in June); Algeria: dzmeteo.com, and the official first day of Ramadan 2026 (ten minutes before Fajr, then Maghrib)
{
  const six = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], minutes = t => +t.slice(0, 2) * 60 + +t.slice(3);
  const near = (method, timeZone, name, [lat, lng], day, keys, times, most) => {
    const x = timesOf(lat, lng, new Date(`${day}T12:00`), { prayerMethod: method, prayerMadhab: 'shafi' });
    keys.forEach((k, i) => { const t = x[k].toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone }); assert.ok(Math.abs(minutes(t) - minutes(times[i])) <= most, `${name} ${day} ${k}: ${t} / ${times[i]}`); });
  };
  const casablanca = [33.5731, -7.5898], rabat = [34.0209, -6.8416], algiers = [36.7538, 3.0588];
  assert.equal(methodNear(...casablanca, 'MA'), 'Morocco'); assert.equal(methodNear(34.68, -1.91, 'MA'), 'Morocco', 'Oujda, closer to Algeria'); assert.equal(methodNear(...algiers, 'DZ'), 'Algeria');
  assert.equal(methodNear(36.72, -4.42, 'ES'), 'MWL', 'Málaga does not take the minutes of Morocco'); assert.equal(methodNear(39.57, 2.65, 'ES'), 'MWL', 'nor Palma those of Algeria');
  for (const [name, place, line] of [
    ['Casablanca', casablanca, '2027-01-01 06:01 07:31 12:39 15:15 17:38 18:57'], ['Casablanca', casablanca, '2026-12-01 05:44 07:14 12:24 15:03 17:27 18:45'], ['Casablanca', casablanca, '2026-12-15 05:53 07:24 12:31 15:05 17:29 18:48'],
    ['Rabat', rabat, '2027-01-01 05:58 07:30 12:36 15:11 17:33 18:53'], ['Rabat', rabat, '2026-06-01 03:28 05:14 12:30 16:11 19:37 21:09'],
    ['Tangier', [35.7595, -5.834], '2027-01-01 05:56 07:29 12:32 15:02 17:26 18:46'], ['Agadir', [30.4278, -9.5981], '2027-01-01 06:04 07:31 12:47 15:30 17:53 19:09'],
  ]) { const [day, ...times] = line.split(' '); near('Morocco', 'UTC', name, place, day, six, times, 2); }
  for (const line of ['2027-01-01 06:28 08:01 12:52 15:25 17:46 19:10', '2027-01-07 06:29 08:01 12:54 15:29 17:51 19:15']) { const [day, ...times] = line.split(' '); near('Algeria', 'Africa/Algiers', 'Algiers', algiers, day, six, times, 1); }
  for (const [name, place, fajr, maghrib] of [['Algiers', algiers, '06:06', '18:36'], ['Oran', [35.6971, -0.6308], '06:20', '18:52'], ['Constantine', [36.365, 6.6147], '05:51', '18:22'], ['Béchar', [31.6167, -2.2167], '06:26', '19:03'], ['Tamanrasset', [22.785, 5.5228], '05:52', '18:40'], ['Adrar', [27.8743, -0.2939], '06:17', '18:59']]) near('Algeria', 'Africa/Algiers', name, place, '2026-02-19', ['fajr', 'maghrib'], [fajr, maghrib], 1);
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
  assert.equal(hijriDate(on(2025, 2, 1), 'fr'), '1er ramadan 1446');
  assert.equal(hijriDate(on(2025, 5, 6), 'en'), '10 Dhu al-hijjah 1446');
  assert.equal(hijriDate(on(2025, 5, 26), 'fr'), '1er mouharram 1447');
  assert.match(hijriDate(on(2025, 2, 1), 'ar'), /^\S+ رمضان \S+$/);
  // the white days: seen from the 11th to the 14th, neither in Ramadan nor in dhu al-hijjah
  for (let i = 0; i < 400; i++) {
    const d = on(2026, 11, 1 + i), [n, ...month] = hijriDate(d, 'en').split(' '), near = +n >= 11 && +n <= 14 && !/Ramadan|hijjah/.test(month.join(' ')), w = whiteDays(d);
    assert.equal(Boolean(w), near, hijriDate(d, 'en')); if (w) assert.match(hijriDate(w, 'en'), /^13 /);
  }
  assert.equal(threeDays(whiteDays(on(2027, 0, 20)), 'fr'), 'Jeudi 21 – samedi 23 janvier');
  assert.equal(civilDate(on(2026, 11, 25), 'fr'), 'Vendredi 25 décembre');
  assert.deepEqual([civilDate(on(2027, 0, 1), 'fr'), civilDate(on(2027, 0, 1), 'en'), civilDate(on(2027, 0, 21), 'fr')], ['Vendredi 1er janvier', 'Friday 1 January', 'Jeudi 21 janvier']);
  // the calendar: known days, then every month of three years
  const kinds = { '2025-3-1': 'ramadan', '2025-3-29': 'ramadan', '2025-3-30': 'fitr', '2025-6-5': 'arafa', '2025-6-6': 'adha', '2025-7-5': 'ashura', '2025-6-9': '' };
  for (const [d, kind] of Object.entries(kinds)) { const [y, m, n] = d.split('-').map(Number); assert.equal(dayKind(on(y, m - 1, n)), kind, d); }
  const page = (y, m, lang = 'fr') => monthPage(y, m, lang), told = p => p.events.map(e => `${e.kind} ${e.when}`.replace(/\s*–\s*/g, '-'));
  const dec = page(2026, 11), feb = page(2027, 1);
  assert.deepEqual([dec.title, dec.lunar, dec.days.length, dec.blank, dec.days[30].lunar, told(dec)], ['Décembre 2026', 'joumada ath-thania – rajab 1448', 31, 1, '22', ['white 22-24 décembre']]);
  assert.deepEqual([feb.title, feb.lunar, feb.blank, feb.days.filter(d => d.kind).length, told(feb)], ['Février 2027', 'cha‘bane – ramadan 1448', 0, 21, ['ramadan 8 février-8 mars']]);
  assert.deepEqual(told(page(2027, 2)), ['ramadan 8 février-8 mars', 'fitr 9 mars', 'white 21-23 mars'], 'whole even when it began the month before');
  assert.deepEqual([page(2027, 5).lunar, told(page(2027, 5))], ['dhou al-hijja 1448 – mouharram 1449', ['ashura 15 juin', 'white 18-20 juin']]);
  assert.equal(page(2026, 11, 'ar').blank, 2, 'from Sunday in Arabic'); assert.deepEqual([weekDays('fr'), weekDays('en')[0], weekDays('ar')[0]], [['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'], 'Mon', 'الأحد']);
  for (let i = 0; i < 36; i++) {
    const p = page(2026, i), days = p.days, y = days[0].date;
    assert.equal(days.length, new Date(y.getFullYear(), y.getMonth() + 1, 0).getDate()); assert.equal((p.blank + 1) % 7, y.getDay(), p.title);
    days.forEach((d, j) => { assert.match(hijriDate(d.date, 'en'), new RegExp(`^${d.lunar} `)); assert.ok(!j || +d.lunar === +days[j - 1].lunar + 1 || (d.lunar === '1' && +days[j - 1].lunar >= 29), p.title); });
    assert.ok(p.events.length <= 3 && days.every(d => !d.kind || p.events.some(e => e.kind === d.kind && e.from <= d.date && e.to >= d.date)), p.title);
    if (p.events.some(e => e.kind === 'adha')) assert.ok(days.every(d => d.kind !== 'white' || !/hijja/.test(hijriDate(d.date, 'fr'))), 'the 13th of dhu al-hijjah is not fasted');
  }
  const soon = (...d) => coming(on(...d), 'fr').map(x => `${x.kind} ${x.when} ${x.left}`);
  assert.deepEqual(soon(2026, 11, 31), ['ramadan 8 février dans 39 jours', 'fitr 9 mars dans 68 jours', 'adha 16 mai dans 136 jours']);
  assert.deepEqual(soon(2027, 2, 8).slice(0, 2), ['fitr 9 mars demain', 'adha 16 mai dans 69 jours'], 'in Ramadan, the feast comes first');
  assert.equal(soon(2027, 2, 9)[0], 'fitr 9 mars aujourd’hui'); assert.equal(soon(2027, 2, 9).length, 3);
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
