// Plays a range of verses. No page elements here. Three ways, from the best to the simplest:
// - one file for the whole surah (r.surahServer), followed verse by verse thanks to timings.js;
// - one file per verse, joined into a continuous sound (stream.js), on Android, and on the web where the server allows it;
// - one file per verse, with two players taking turns, everywhere else, for a pause between verses, or if the stream fails.
import { Capacitor } from '@capacitor/core';
import { surah, verseIndex } from '../data.js';
import { prefs } from '../state.js';
import { soundBytes } from './bytes.js';
import { localUrl, offered } from './downloads.js';
import { RECITERS, BITRATES, reciterUrl } from './reciters.js';
import { openStream, streamSupported } from './stream.js';
import { loadTimings, timingsOf } from './timings.js';

let audio = new Audio(), spare = new Audio(); // spare: the next verse, when the two take turns
audio.preload = spare.preload = 'auto';
const EDGE = 60; // milliseconds: in a whole surah a verse is said to start a little after its first sound; it is started, and left, that much earlier
const LEAD = 0.08; // seconds: starting takes a moment, so the next verse is started slightly before the end

// status: idle, loading, playing, paused, gap (silence between verses), error, missing
// parts: a range over several surahs, [[surah, from, to], …]; part: the one under way, whose bounds are s, from and to
export const player = { status: 'idle', s: 0, a: 0, from: 0, to: 0, verseRound: 1, rangeRound: 1, chain: false, parts: [], part: 0 };
const listeners = new Set();
export const onPlayer = fn => listeners.add(fn);
const emit = status => { if (status) player.status = status; listeners.forEach(fn => fn(player)); };
export const reciter = () => RECITERS.find(r => r.id === prefs.reciter) || RECITERS[0];

const whole = () => Boolean(reciter().surahServer);
const times = () => whole() ? timingsOf(reciter(), player.s) : null;
export const byVerse = () => !whole() || Boolean(times()); // is the verse being recited known?

const worked = {}; // reciter id -> quality that answered
let qualities = [], timer = 0, alone = false, local = ''; // local: the file on the device, if the surah was downloaded
let live = null, noStream = false; // the stream under way; whether this phone failed to play one
let aim = 0; // whole surah: the verse to go to as soon as the file allows it
const url = (s, a, kbps) => reciterUrl(reciter(), kbps, verseIndex(s, a) + 1, s, a);
const qualitiesOf = r => r.surahServer ? [...r.kbps] : [...new Set([worked[r.id], ...r.kbps, ...BITRATES].filter(Boolean))];

// chain: at the end of the surah, go on with the next one if the setting says so
export function playRange(s, from, to, chain = false, parts = [[s, from, to]]) {
  Object.assign(player, { s, from, to, chain, a: from, verseRound: 1, rangeRound: 1, parts, part: 0 });
  load();
}
// the same button starts a range, then pauses and resumes it
export function toggleRange(s, from, to) {
  if (player.status !== 'idle' && player.parts.length === 1 && player.s === s && player.from === from && player.to === to) toggle();
  else playRange(s, from, to);
}
/** The same for a range over several surahs: [[surah, from, to], …]. */
export function toggleParts(parts) {
  if (parts.length === 1) return toggleRange(...parts[0]);
  if (player.status !== 'idle' && String(player.parts) === String(parts)) toggle();
  else playRange(...parts[0], false, parts);
}
// the part after or before the one under way, from its first or its last verse
function nearPart(d, p = player) {
  const at = p.part + d, x = player.parts[at];
  return x ? { s: x[0], from: x[1], to: x[2], a: d > 0 ? x[1] : x[2], part: at, verseRound: 1 } : null;
}

/* ---------- what comes next ---------- */
// the surah before or after, among those of the reciter; 0 when there is none or when the range stops inside a surah
function neighbour(d, p = player) {
  const r = reciter(), complete = !byVerse() || (d > 0 ? p.to === surah(p.s)[3] : p.from === 1);
  if (!p.chain || !prefs.chain || !complete) return 0;
  let s = p.s + d;
  while (s >= 1 && s <= 114 && !offered(r, s)) s += d;
  return s >= 1 && s <= 114 ? s : 0;
}
const playSurah = s => playRange(s, 1, surah(s)[3], true);

function following(p = player) {
  const { s, a, from, to, verseRound, rangeRound, chain, part } = p, same = { s, a, from, to, verseRound, rangeRound, chain, part };
  if (byVerse()) {
    if (verseRound < +prefs.verseRepeat) return { ...same, verseRound: verseRound + 1 };
    if (a < to) return { ...same, a: a + 1, verseRound: 1 };
  }
  const after = nearPart(1, p);
  if (after) return { ...same, ...after };
  if (+prefs.rangeRepeat === 0 || rangeRound < +prefs.rangeRepeat) return { ...same, a: from, ...nearPart(1, { part: -1 }), verseRound: 1, rangeRound: rangeRound + 1 };
  const n = neighbour(1, p);
  return n ? { s: n, a: 1, from: 1, to: surah(n)[3], verseRound: 1, rangeRound: 1, chain, part } : null;
}
function advance(handover = false) {
  const next = following();
  if (!next) return stop();
  if (times() && next.s === player.s) return jump(next);
  Object.assign(player, next);
  load(handover);
}

/* ---------- starting ---------- */
// handover: the verse before is still finishing on the other player
function load(handover = false) {
  clearTimeout(timer);
  closeStream();
  const r = reciter();
  mediaSession();
  if (!offered(r, player.s)) { audio.pause(); return emit('missing'); }
  aim = 0;
  if (whole()) {
    aim = player.a > 1 ? player.a : 0;
    const { s } = player;
    if (!times()) loadTimings(r).then(() => { if (player.s === s && player.status !== 'idle') { reach(); emit(); } }).catch(e => console.warn('timings', e));
  } else if (!noStream && !+prefs.gap && streamSupported() && Capacitor.getPlatform() === 'android') return startStream();
  loadFile(handover);
}
function loadFile(handover = false) {
  qualities = qualitiesOf(reciter());
  local = localUrl(reciter(), player.s, player.a);
  attempt(handover);
}
function attempt(handover = false) {
  const src = local || url(player.s, player.a, qualities[0]);
  if (!handover) { audio.pause(); spare.pause(); }
  const swapped = ready(src);
  if (swapped) [audio, spare] = [spare, audio];
  else audio.src = src;
  audio.defaultPlaybackRate = audio.playbackRate = +prefs.speed;
  emit(swapped ? 'playing' : 'loading');
  start(swapped);
}
function start(swapped = false) {
  const mine = audio, src = mine.src;
  mine.play().catch(e => {
    // other failures are reported by the "error" event
    if (e.name !== 'NotAllowedError' || audio !== mine || mine.src !== src) return;
    if (!swapped) return emit('paused');
    // some browsers only let the player that was started by a touch go on
    alone = true;
    [audio, spare] = [spare, audio];
    audio.src = src;
    audio.defaultPlaybackRate = audio.playbackRate = +prefs.speed;
    start();
  });
}

/* ---------- one file per verse, joined ---------- */
async function verseBytes({ s, a }) {
  const r = reciter(), here = localUrl(r, s, a);
  if (here) { try { return await soundBytes(here, true); } catch (e) { console.warn('local file', e); } }
  let error;
  for (const kbps of qualitiesOf(r)) {
    try { const data = await soundBytes(url(s, a, kbps)); worked[r.id] = kbps; return data; }
    catch (e) { error = e; if (!e.status) break; } // no answer at all: another quality would not help
  }
  throw Object.assign(error, { network: true });
}
function startStream() {
  audio.pause(); spare.pause();
  const mine = live = openStream(audio, { ...player }, {
    next: p => +prefs.gap ? null : following(p),
    bytes: verseBytes,
    changed: ({ s, a, from, to, verseRound, rangeRound, part }) => {
      if (live && live !== mine) return;
      Object.assign(player, { s, a, from, to, verseRound, rangeRound, part });
      mediaSession(); emit();
    },
    failed: (e, next) => {
      if (live !== mine) return;
      console.warn('stream', e);
      if (!e?.network) noStream = true;
      closeStream();
      if (!next) return stop();
      const { s, a, from, to, verseRound, rangeRound, part } = next;
      Object.assign(player, { s, a, from, to, verseRound, rangeRound, part });
      if (player.status === 'paused') return emit('error');
      loadFile();
    },
  });
  audio.src = live.url;
  audio.defaultPlaybackRate = audio.playbackRate = +prefs.speed;
  emit('loading');
  start();
}
function closeStream() { live?.close(); live = null; }

/* ---------- one file per verse, two players ---------- */
function followingSrc() {
  const f = whole() ? null : following(); // a whole surah is too large to be fetched in advance
  return f ? localUrl(reciter(), f.s, f.a) || url(f.s, f.a, qualitiesOf(reciter())[0]) : '';
}
const ready = src => Boolean(src) && spare.src === src && spare.readyState >= 3 && !spare.error;
function prepare() {
  if (live || alone || (!spare.paused && !spare.ended)) return; // still finishing the verse before: called again when it ends
  const src = followingSrc();
  if (!src) return;
  spare.defaultPlaybackRate = spare.playbackRate = +prefs.speed;
  if (spare.src !== src) spare.src = src;
  else if (spare.currentTime) spare.currentTime = 0;
}
// hand over to the next verse just before the end; with the screen off timers are late, and "ended" does it
function handOver() {
  const left = (audio.duration - audio.currentTime) / audio.playbackRate;
  if (player.status !== 'playing' || +prefs.gap || !(left < 0.4)) return;
  clearTimeout(timer);
  timer = setTimeout(() => { if (player.status === 'playing' && ready(followingSrc())) advance(true); }, Math.max(0, left - LEAD) * 1000);
}

/* ---------- one file for the whole surah ---------- */
function reach() {
  const ts = times();
  if (!aim || !ts || audio.readyState < 1) return;
  audio.currentTime = aim > 1 ? Math.max(0, ts[aim - 1] - EDGE) / 1000 : 0; // from the first verse: with what comes before it
  aim = 0;
}
function jump(state) {
  clearTimeout(timer);
  Object.assign(player, state);
  aim = player.a;
  reach(); mediaSession();
  if (player.status !== 'paused') { emit('loading'); start(); } else emit();
}
function followWhole() {
  const ts = times();
  if (!ts || aim || audio.seeking || player.status !== 'playing') return;
  clearTimeout(timer);
  const next = following(), goesOn = next?.s === player.s && next.a === player.a + 1 && next.rangeRound === player.rangeRound;
  const now = audio.currentTime * 1000, left = (ts[player.a] - (goesOn && !+prefs.gap ? 0 : EDGE) - now) / audio.playbackRate;
  if (left > 20) { if (left < 500) timer = setTimeout(followWhole, left); return; }
  const last = ts.length - 1;
  if (player.a === last && next?.s !== player.s) return; // the recording ends by itself
  if (!next) return stop();
  if (next.s !== player.s) return advance(); // a range over several surahs, back to its beginning
  // timers are late with the screen off: more than one verse may have gone by
  if (goesOn && +prefs.verseRepeat <= 1 && !+prefs.gap) while (next.a < next.to && now >= ts[next.a]) next.a++;
  const go = () => { if (!goesOn) return jump(next); Object.assign(player, next); mediaSession(); emit('playing'); if (audio.paused) start(); };
  if (!+prefs.gap) return go();
  emit('gap');
  audio.pause();
  timer = setTimeout(go, +prefs.gap * (ts[player.a] - ts[player.a - 1]) / +prefs.speed);
}

/* ---------- events of the player ---------- */
const on = (event, fn) => [audio, spare].forEach(x => x.addEventListener(event, () => { if (x === audio && player.status !== 'idle') fn(); }));
on('error', () => {
  if (live) { noStream = true; closeStream(); return loadFile(); }
  if (local) local = ''; else qualities.shift(); // an unreadable file: back to the network
  if (qualities.length && player.status !== 'paused') attempt(); else emit('error');
});
on('playing', () => {
  if (!live && !local) worked[reciter().id] = qualities[0];
  emit('playing');
  prepare();
});
on('waiting', () => { if (live) { if (player.status === 'playing') emit('loading'); live.waiting(); } });
on('pause', () => { if (!audio.ended && player.status === 'playing') emit('paused'); });
on('loadedmetadata', reach);
on('timeupdate', () => { if (live) live.track(); else if (whole()) followWhole(); else handOver(); });
on('ended', () => {
  clearTimeout(timer);
  const ts = times();
  if (ts && player.a < player.to) { player.a = player.to; player.verseRound = +prefs.verseRepeat; } // the last verses went by with the screen off
  const silence = +prefs.gap * (live ? live.length() : ts ? 0 : audio.duration || 0) / +prefs.speed;
  if (!silence) return advance(); // no timer: they are slowed down with the screen off
  emit('gap');
  timer = setTimeout(() => advance(), silence * 1000);
});
[audio, spare].forEach(x => x.addEventListener('ended', () => { if (x === spare && player.status === 'playing') prepare(); }));

/* ---------- buttons ---------- */
export function pause() {
  if (player.status === 'idle' || player.status === 'error') return;
  clearTimeout(timer);
  emit('paused');
  audio.pause(); spare.pause();
}
export function toggle() {
  if (player.status === 'idle') return;
  if (player.status === 'error') return load();
  if (player.status !== 'paused') return pause();
  if (audio.ended) return advance();
  emit('loading');
  start();
}
// the next or previous verse, then the next or previous surah
const inside = d => byVerse() && player.a + d >= player.from && player.a + d <= player.to;
export const canSkip = d => inside(d) || Boolean(nearPart(d)) || neighbour(d) > 0;
export function skip(d) {
  if (player.status === 'idle' || !canSkip(d)) return;
  if (!inside(d)) {
    const near = nearPart(d);
    if (!near) return playSurah(neighbour(d));
    Object.assign(player, near);
    return load();
  }
  if (times() && player.status !== 'error') { player.status = 'loading'; return jump({ a: player.a + d, verseRound: 1 }); }
  player.a += d; player.verseRound = 1;
  load();
}
export function stop() {
  clearTimeout(timer);
  closeStream();
  emit('idle');
  for (const x of [audio, spare]) { x.pause(); x.removeAttribute('src'); x.load(); }
}
// after a change of reciter
export function reload() {
  loadTimings(reciter()).catch(e => console.warn('timings', e));
  if (player.status !== 'idle') load();
}
// after a change of the repeats, of the pause or of what follows a surah
export function settingsChanged() { live?.refresh(); }
export function setSpeed() { for (const x of [audio, spare]) x.defaultPlaybackRate = x.playbackRate = +prefs.speed; }

// title and buttons on the lock screen, where the system offers it
function mediaSession() {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: `${surah(player.s)[1]}${byVerse() ? ` ${player.s}:${player.a}` : ''}`, artist: reciter().name });
  for (const [action, fn] of [['play', toggle], ['pause', pause], ['nexttrack', () => skip(1)], ['previoustrack', () => skip(-1)]])
    navigator.mediaSession.setActionHandler(action, fn);
}
