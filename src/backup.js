// Copy of the personal data as text, to keep it or move it to another device. No account needed.
import { prefs, save } from './state.js';
import { hifz, valid, saveHifz } from './memo/store.js';
import { journey, emptyJourney, saveJourney } from './today/store.js';
import { day } from './memo/dashboard.js';
import { core, surah } from './data.js';
import { setReminder } from './today/reminder.js';

export const makeBackup = () => JSON.stringify({ app: 'mushaf-tafsir', version: 1, date: day(), prefs, hifz: hifz.items, journey });

const object = x => x && typeof x === 'object' && !Array.isArray(x);
const date = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const verse = (s, a) => int(s, 1, 114) && int(a, 1, surah(s)[3]);

// values that would stop the app from opening go back to their default
function repairPrefs() {
  if (!int(prefs.page, 1, 604)) prefs.page = 1;
  prefs.marks = prefs.marks.filter(p => int(p, 1, 604));
  prefs.verseMarks = (Array.isArray(prefs.verseMarks) ? prefs.verseMarks : []).filter(k => typeof k === 'string' && /^\d{1,3}:\d{1,3}$/.test(k));
  if (!['hanafi', 'maliki', 'shafii', 'hanbali'].includes(prefs.madhhab)) prefs.madhhab = 'maliki';
  if (!core.tr.some(t => t.id === prefs.tr)) prefs.tr = 'fr1';
  if (!core.tf.some(t => t.id === prefs.tf)) prefs.tf = 'mukhtasar-fr';
  if (![null, 'page', 'split', 'verses'].includes(prefs.mode)) prefs.mode = null;
}

// keeps only what has the expected shape; throws if the text is not a backup at all
export async function restoreBackup(text) {
  const b = JSON.parse(text);
  if (!object(b) || b.app !== 'mushaf-tafsir' || b.version !== 1) throw new Error('not a backup');
  for (const [k, v] of Object.entries(object(b.prefs) ? b.prefs : {}))
    if (Object.hasOwn(prefs, k) && (prefs[k] === null ? typeof v === 'string' : typeof v === typeof prefs[k] && Array.isArray(v) === Array.isArray(prefs[k]))) prefs[k] = v;
  repairPrefs();
  hifz.items = Object.fromEntries(Object.entries(object(b.hifz) ? b.hifz : {}).filter(([, r]) => valid(r)));
  const j = object(b.journey) ? b.journey : {}, next = emptyJourney();
  if (Array.isArray(j.days)) next.days = j.days.filter(date);
  if (object(j.path) && verse(j.path.s, j.path.a) && int(j.path.n, 1, 10)) next.path = { s: j.path.s, a: j.path.a, n: j.path.n, done: date(j.path.done) ? j.path.done : '' };
  const k = j.khatma;
  if (object(k) && date(k.start) && int(k.days, 1, 1000) && int(k.read, 0, 604)) next.khatma = { start: k.start, days: k.days, read: k.read, base: object(k.base) && date(k.base.date) && int(k.base.read, 0, 604) ? k.base : null };
  for (const [key, n] of Object.entries(object(j.notes) ? j.notes : {})) {
    const [s, a] = key.split(':').map(Number);
    if (verse(s, a) && typeof n?.text === 'string' && date(n.date)) next.notes[key] = { text: n.text, date: n.date };
  }
  if (object(j.reminder) && /^\d\d:\d\d$/.test(j.reminder.time)) next.reminder = { on: false, time: j.reminder.time };
  Object.assign(journey, next);
  await setReminder(false); // a restored reminder has to be switched on again on this device
  await Promise.all([save(), saveHifz(), saveJourney()]);
}
