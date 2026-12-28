// Copy of the personal data as text, to keep it or move it to another device. No account needed.
import { RENAMED } from './listen/reciters.js';
import { prefs, repairAdhan, save } from './state.js';
import { UNITS } from './memo/passage.js';
import { hifz, valid, saveHifz } from './memo/store.js';
import { SIZE, bounds, journey, emptyJourney, fromKhatma, saveJourney, span } from './today/store.js';
import { EVERY, newReading, newSurah, surahKey, upgrade } from './today/logic.js';
import { day } from './memo/dashboard.js';
import { core, surah } from './data.js';
import { isTown } from './prayer/cities.js';
import { MAX_GAP, PRAYERS } from './prayer/method.js';
import { THEMES } from './ui/theme.js';
import { TIPS } from './ui/tips.js';
import { setEvenings, setReminder } from './today/reminder.js';

export const makeBackup = () => JSON.stringify({ app: 'mushaf-tafsir', version: 1, date: day(), prefs, hifz: hifz.items, journey });

const object = x => x && typeof x === 'object' && !Array.isArray(x);
const date = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const verse = (s, a) => int(s, 1, 114) && int(a, 1, surah(s)[3]);

// values that would stop the app from opening go back to their default
function repairPrefs() {
  if (!int(prefs.page, 1, 604)) prefs.page = 1;
  if (!THEMES.includes(prefs.theme)) prefs.theme = 'auto';
  if (!UNITS.includes(prefs.hifzBy)) prefs.hifzBy = 'verses';
  prefs.marks = prefs.marks.filter(p => int(p, 1, 604));
  prefs.verseMarks = (Array.isArray(prefs.verseMarks) ? prefs.verseMarks : []).filter(k => typeof k === 'string' && /^\d{1,3}:\d{1,3}$/.test(k));
  if (!(prefs.prayerAngles.length === 2 && prefs.prayerAngles.every(a => a >= 9 && a <= 20))) {
    prefs.prayerAngles = [];
    if (prefs.prayerMethod === 'Custom') { prefs.prayerMethod = 'MWL'; prefs.prayerMethodCustom = false; }
  }
  prefs.prayerAdjust = Object.fromEntries(Object.entries(prefs.prayerAdjust || {}).filter(([k, m]) => PRAYERS.includes(k) && int(m, -MAX_GAP, MAX_GAP)));
  if (!isTown(prefs.prayerTown)) prefs.prayerTown = {};
  repairAdhan();
  prefs.woke = 0;
  prefs.tips = TIPS.filter(id => prefs.tips.includes(id));
  for (const k of ['omraTawaf', 'omraSai']) if (!int(prefs[k], 0, 7)) prefs[k] = 0;
  if (Object.hasOwn(RENAMED, prefs.reciter)) prefs.reciter = RENAMED[prefs.reciter];
  if (!core.tr.some(t => t.id === prefs.tr)) prefs.tr = 'fr1';
  if (!core.tf.some(t => t.id === prefs.tf)) prefs.tf = String(prefs.tf).endsWith('-en') ? 'mukhtasar-en' : 'mukhtasar-fr';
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
  const r = j.reading, page = x => int(x, 1, 604);
  const byUnit = object(r) && Object.hasOwn(SIZE, r.u) && int(r.n, 1, 240) && int(r.q, 0, 239);
  if (object(r) && (r.u === undefined || byUnit) && page(r.goal) && date(r.date) && page(r.from) && (page(r.at) || Array.isArray(r.read))) next.reading = upgrade({ ...r, ...(byUnit && bounds(r.q, r.n)), at: page(r.at) ? r.at : 0 });
  else if (object(j.khatma) && int(j.khatma.read, 0, 603)) next.reading = newReading(fromKhatma(j.khatma), day());
  for (const g of Array.isArray(j.surahs) ? j.surahs : []) {
    if (!object(g) || !int(g.s, 1, 114) || !EVERY.includes(g.every) || !date(g.date) || !(g.a === undefined || (verse(g.s, g.a) && int(g.b, g.a, surah(g.s)[3]))) || next.surahs.some(x => surahKey(x) === surahKey(g))) continue;
    const [first, last] = span(g);
    if (int(g.at, first, last)) next.surahs.push({ ...newSurah(g.s, g.every, g.date, g.at, g.a, g.b), done: g.done === true });
  }
  for (const [key, n] of Object.entries(object(j.notes) ? j.notes : {})) {
    const [s, a] = key.split(':').map(Number);
    if (verse(s, a) && typeof n?.text === 'string' && date(n.date)) next.notes[key] = { text: n.text, date: n.date };
  }
  if (object(j.reminder) && /^\d\d:\d\d$/.test(j.reminder.time)) next.reminder = { on: false, time: j.reminder.time };
  if (object(j.evening) && /^([01]\d|2[0-3]):[0-5]\d$/.test(j.evening.time)) next.evening = { on: j.evening.on !== false, time: j.evening.time };
  Object.assign(journey, next);
  await setReminder(false); // a restored reminder has to be switched on again on this device
  setEvenings({ again: true });
  await Promise.all([save(), saveHifz(), saveJourney()]);
}
