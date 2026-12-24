// Plays a range of verses of one surah, one file per verse. No page elements here.
import { surah, verseIndex } from '../data.js';
import { prefs } from '../state.js';
import { localUrl, offered } from './downloads.js';
import { RECITERS, BITRATES, reciterUrl } from './reciters.js';

// Two players taking turns: while one recites, the other holds the next verse, ready to start. With a single one,
// loading each file left a small cut between the verses.
let audio = new Audio(), spare = new Audio();
audio.preload = spare.preload = 'auto';
const LEAD = 0.08; // seconds: starting takes a moment, so the next verse is started slightly before the end

// status: idle, loading, playing, paused, gap (silence between verses), error
export const player = { status: 'idle', s: 0, a: 0, from: 0, to: 0, verseRound: 1, rangeRound: 1, chain: false };
const listeners = new Set();
export const onPlayer = fn => listeners.add(fn);
const emit = status => { if (status) player.status = status; listeners.forEach(fn => fn(player)); };
export const reciter = () => RECITERS.find(r => r.id === prefs.reciter) || RECITERS[0];

const worked = {}; // reciter id -> quality that answered
let qualities = [], timer = 0, alone = false, local = ''; // local: the file on the device, if the surah was downloaded
const url = (s, a, kbps) => reciterUrl(reciter(), kbps, verseIndex(s, a) + 1, s, a);
const qualitiesOf = r => (r.everyayah || r.surahServer) ? [...r.kbps] : [...new Set([worked[r.id], ...r.kbps, ...BITRATES].filter(Boolean))];

// chain: at the end of the surah, go on with the next one if the setting says so
export function playRange(s, from, to, chain = false) {
  Object.assign(player, { s, from, to, chain, a: from, verseRound: 1, rangeRound: 1 });
  load();
}
// the same button starts a range, then pauses and resumes it
export function toggleRange(s, from, to) {
  if (player.status !== 'idle' && player.s === s && player.from === from && player.to === to) toggle();
  else playRange(s, from, to);
}

// the surah before or after, among those of the reciter; 0 when there is none or when the range stops inside a surah
function neighbour(d) {
  const r = reciter(), whole = r.surahServer || (d > 0 ? player.to === surah(player.s)[3] : player.from === 1);
  if (!player.chain || !prefs.chain || !whole) return 0;
  let s = player.s + d;
  while (s >= 1 && s <= 114 && !offered(r, s)) s += d;
  return s >= 1 && s <= 114 ? s : 0;
}
const playSurah = s => playRange(s, 1, surah(s)[3], true);

// what comes after the current file; null at the end
function following() {
  const p = player;
  if (!reciter().surahServer) {
    if (p.verseRound < +prefs.verseRepeat) return { verseRound: p.verseRound + 1 };
    if (p.a < p.to) return { a: p.a + 1, verseRound: 1 };
  }
  if (+prefs.rangeRepeat === 0 || p.rangeRound < +prefs.rangeRepeat) return { a: p.from, verseRound: 1, rangeRound: p.rangeRound + 1 };
  const s = neighbour(1);
  return s ? { s, from: 1, to: surah(s)[3], a: 1, verseRound: 1, rangeRound: 1 } : null;
}
function followingSrc() {
  const r = reciter(), f = r.surahServer ? null : following(); // a whole surah is too large to be fetched in advance
  if (!f) return '';
  const { s, a } = { ...player, ...f };
  return localUrl(r, s, a) || url(s, a, qualitiesOf(r)[0]);
}
const ready = src => Boolean(src) && spare.src === src && spare.readyState >= 3 && !spare.error;
function prepare() {
  if (alone || (!spare.paused && !spare.ended)) return; // still finishing the verse before: called again when it ends
  const src = followingSrc();
  if (!src) return;
  spare.defaultPlaybackRate = spare.playbackRate = +prefs.speed;
  if (spare.src !== src) spare.src = src;
  else if (spare.currentTime) spare.currentTime = 0;
}

// handover: the verse before is still finishing on the other player
function load(handover = false) {
  clearTimeout(timer);
  const r = reciter();
  if (r.surahServer && r.surahs && !r.surahs.includes(player.s)) {
    mediaSession();
    return emit('missing');
  }
  qualities = qualitiesOf(r);
  local = localUrl(r, player.s, player.a);
  mediaSession();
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

const on = (event, fn) => [audio, spare].forEach(x => x.addEventListener(event, () => { if (x === audio) fn(); }));
on('error', () => {
  if (player.status === 'idle') return;
  if (local) local = ''; else qualities.shift(); // an unreadable file: back to the network
  if (qualities.length && player.status !== 'paused') attempt(); else emit('error');
});
on('playing', () => {
  if (!local) worked[reciter().id] = qualities[0];
  emit('playing');
  prepare();
});
on('pause', () => { if (!audio.ended && player.status === 'playing') emit('paused'); });
// hand over to the next verse just before the end; with the screen off timers are late, and "ended" does it
on('timeupdate', () => {
  const left = (audio.duration - audio.currentTime) / audio.playbackRate;
  if (player.status !== 'playing' || +prefs.gap || !(left < 0.4)) return;
  clearTimeout(timer);
  timer = setTimeout(() => { if (player.status === 'playing' && ready(followingSrc())) advance(true); }, Math.max(0, left - LEAD) * 1000);
});
on('ended', () => {
  if (player.status === 'idle') return;
  clearTimeout(timer);
  const silence = +prefs.gap * (audio.duration || 0) / +prefs.speed;
  if (!silence) return advance(); // no timer: they are slowed down with the screen off
  emit('gap');
  timer = setTimeout(() => advance(), silence * 1000);
});
[audio, spare].forEach(x => x.addEventListener('ended', () => { if (x === spare && player.status === 'playing') prepare(); }));

function advance(handover = false) {
  const next = following();
  if (!next) return stop();
  Object.assign(player, next);
  load(handover);
}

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
const inside = d => !reciter().surahServer && player.a + d >= player.from && player.a + d <= player.to;
export const canSkip = d => inside(d) || neighbour(d) > 0;
export function skip(d) {
  if (player.status === 'idle' || !canSkip(d)) return;
  if (!inside(d)) return playSurah(neighbour(d));
  const a = player.a + d;
  player.a = a; player.verseRound = 1;
  load();
}
export function stop() {
  clearTimeout(timer);
  emit('idle');
  for (const x of [audio, spare]) { x.pause(); x.removeAttribute('src'); x.load(); }
}
export function reload() { if (player.status !== 'idle') load(); } // after a change of reciter
export function setSpeed() { for (const x of [audio, spare]) x.defaultPlaybackRate = x.playbackRate = +prefs.speed; }

// title and buttons on the lock screen, where the system offers it
function mediaSession() {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: `${surah(player.s)[1]} ${player.s}:${player.a}`, artist: reciter().name });
  for (const [action, fn] of [['play', toggle], ['pause', pause], ['nexttrack', () => skip(1)], ['previoustrack', () => skip(-1)]])
    navigator.mediaSession.setActionHandler(action, fn);
}
