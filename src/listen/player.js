// Plays a range of verses of one surah, one file per verse. No page elements here.
import { surah, verseIndex } from '../data.js';
import { prefs } from '../state.js';
import { localUrl } from './downloads.js';
import { RECITERS, BITRATES, reciterUrl } from './reciters.js';

const audio = new Audio(), ahead = new Audio(); // `ahead` warms the cache for the next verse
audio.preload = ahead.preload = 'auto';

// status: idle, loading, playing, paused, gap (silence between verses), error
export const player = { status: 'idle', s: 0, a: 0, from: 0, to: 0, verseRound: 1, rangeRound: 1 };
const listeners = new Set();
export const onPlayer = fn => listeners.add(fn);
const emit = status => { if (status) player.status = status; listeners.forEach(fn => fn(player)); };
export const reciter = () => RECITERS.find(r => r.id === prefs.reciter) || RECITERS[0];

const worked = {}; // reciter id -> quality that answered
let qualities = [], timer = 0, local = ''; // local: the file on the device, if the surah was downloaded
const url = (a, kbps) => reciterUrl(reciter(), kbps, verseIndex(player.s, a) + 1, player.s, a);

export function playRange(s, from, to) {
  Object.assign(player, { s, from, to, a: from, verseRound: 1, rangeRound: 1 });
  load();
}
// the same button starts a range, then pauses and resumes it
export function toggleRange(s, from, to) {
  if (player.status !== 'idle' && player.s === s && player.from === from && player.to === to) toggle();
  else playRange(s, from, to);
}

function load() {
  clearTimeout(timer);
  const r = reciter();
  if (r.surahServer && r.surahs && !r.surahs.includes(player.s)) {
    mediaSession();
    return emit('missing');
  }
  qualities = (r.everyayah || r.surahServer) ? [...r.kbps] : [...new Set([worked[r.id], ...r.kbps, ...BITRATES].filter(Boolean))];
  local = localUrl(r, player.s, player.a);
  mediaSession();
  attempt();
}
function attempt() {
  audio.src = local || url(player.a, qualities[0]);
  audio.defaultPlaybackRate = audio.playbackRate = +prefs.speed;
  emit('loading');
  start();
}
function start() {
  const src = audio.src;
  audio.play().catch(e => {
    // other failures are reported by the "error" event
    if (e.name === 'NotAllowedError' && audio.src === src) emit('paused');
  });
}

audio.addEventListener('error', () => {
  if (player.status === 'idle') return;
  if (local) local = ''; else qualities.shift(); // an unreadable file: back to the network
  if (qualities.length && player.status !== 'paused') attempt(); else emit('error');
});
audio.addEventListener('playing', () => {
  const r = reciter();
  if (!local) worked[r.id] = qualities[0];
  if (!r.surahServer && player.a < player.to && !localUrl(r, player.s, player.a + 1)) ahead.src = url(player.a + 1, qualities[0]);
  emit('playing');
});
audio.addEventListener('pause', () => { if (!audio.ended && player.status === 'playing') emit('paused'); });
audio.addEventListener('ended', () => {
  if (player.status === 'idle') return;
  const silence = +prefs.gap * (audio.duration || 0) / +prefs.speed;
  emit('gap');
  if (silence) timer = setTimeout(advance, silence * 1000);
  else advance(); // no timer: they are slowed down with the screen off
});

function advance() {
  if (reciter().surahServer) {
    if (+prefs.rangeRepeat === 0 || player.rangeRound < +prefs.rangeRepeat) { player.rangeRound++; return load(); }
    return stop();
  }
  if (player.verseRound < +prefs.verseRepeat) player.verseRound++;
  else {
    player.verseRound = 1;
    if (player.a < player.to) player.a++;
    else if (+prefs.rangeRepeat === 0 || player.rangeRound < +prefs.rangeRepeat) { player.rangeRound++; player.a = player.from; }
    else return stop();
  }
  load();
}

export function pause() {
  if (player.status === 'idle' || player.status === 'error') return;
  clearTimeout(timer);
  emit('paused');
  audio.pause();
}
export function toggle() {
  if (player.status === 'idle') return;
  if (player.status === 'error') return load();
  if (player.status !== 'paused') return pause();
  if (audio.ended) return advance();
  emit('loading');
  start();
}
export function skip(d) {
  if (reciter().surahServer) return;
  const a = player.a + d;
  if (player.status === 'idle' || a < player.from || a > player.to) return;
  player.a = a; player.verseRound = 1;
  load();
}
export function stop() {
  clearTimeout(timer);
  emit('idle');
  audio.pause();
  audio.removeAttribute('src'); audio.load();
}
export function reload() { if (player.status !== 'idle') load(); } // after a change of reciter
export function setSpeed() { audio.defaultPlaybackRate = audio.playbackRate = +prefs.speed; }

// title and buttons on the lock screen, where the system offers it
function mediaSession() {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: `${surah(player.s)[1]} ${player.s}:${player.a}`, artist: reciter().name });
  for (const [action, fn] of [['play', toggle], ['pause', pause], ['nexttrack', () => skip(1)], ['previoustrack', () => skip(-1)]])
    navigator.mediaSession.setActionHandler(action, fn);
}
