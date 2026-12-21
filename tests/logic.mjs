// Date and progress rules, without a browser.
import assert from 'node:assert/strict';
import { addDays, daysBetween, streak, portion, nextStart, khatmaToday, khatmaRead, PAGES } from '../src/today/logic.js';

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

console.log('logic: ok');
