// Verses joined end to end in one continuous sound (Media Source Extensions): no cut between them, since the phone
// never has to start another file. Only the blank left by the MP3 format at both ends of a file is skipped (see blank).
const TYPE = 'audio/mpeg', AHEAD = 30, BEHIND = 10; // seconds kept ready, and kept behind
export const streamSupported = () => typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported(TYPE);

// Seconds without any sound at the start and at the end of a file, 0.2 at most: complete silence, about a thousandth
// of the volume of the voice. The breath and the echo of the reciter are louder, and are kept.
const SILENCE = 0.0008, MOST = 0.2, MARGIN = 0.005;
const blanks = new WeakMap();
async function blank(data) {
  if (!blanks.has(data)) {
    let found = [0, 0, 0];
    try {
      const sound = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(data.slice(0)), most = MOST * 8000;
      const sides = Array.from({ length: sound.numberOfChannels }, (_, i) => sound.getChannelData(i)), quiet = i => sides.every(x => Math.abs(x[i]) < SILENCE);
      let a = 0, z = 0;
      while (a < most && a < sound.length && quiet(a)) a++;
      while (z < most && z < sound.length && quiet(sound.length - 1 - z)) z++;
      if (a + z < sound.length) found = [Math.max(0, a / 8000 - MARGIN), Math.max(0, z / 8000 - MARGIN), sound.duration];
    } catch (e) { console.warn('blank', e); }
    blanks.set(data, found);
  }
  return blanks.get(data);
}

// first: the verse to start with. next(state): the one after, or null. bytes(state): its file.
// changed(state): this verse is now heard. failed(error, state): the stream stops, `state` could not be reached.
export function openStream(audio, first, { next, bytes, changed, failed }) {
  const source = new MediaSource(), url = URL.createObjectURL(source);
  let queue = [], current = null, buffer = null, filling = false, closed = false, broken = null, version = 0, cut = false, timer = 0;

  const run = action => new Promise((done, no) => {
    buffer.onupdateend = done; buffer.onerror = () => no(new Error('unreadable sound'));
    action();
  });
  const fail = () => { if (!closed) { const tail = queue.at(-1); failed(broken, tail ? next(tail.state) : first); } };

  async function fill() {
    if (filling || closed || !buffer || broken) return;
    filling = true;
    try {
      while (!closed) {
        if (cut) { // the settings changed: what follows the current verse is prepared again
          cut = false;
          if (current && queue.at(-1) !== current) { queue = queue.slice(0, queue.indexOf(current) + 1); await run(() => buffer.remove(current.end, Infinity)); }
        }
        const tail = queue.at(-1), now = audio.currentTime;
        if (tail && tail.end - now > AHEAD) break;
        const state = tail ? next(tail.state) : first, asked = version;
        if (!state) { if (source.readyState === 'open') source.endOfStream(); break; }
        const data = await bytes(state), [before, after, length] = await blank(data);
        if (closed) return;
        if (asked !== version) continue;
        if (buffer.buffered.length && buffer.buffered.start(0) < audio.currentTime - 2 * BEHIND) await run(() => buffer.remove(0, audio.currentTime - BEHIND));
        const start = tail ? tail.end : 0;
        // what falls outside the window is left out
        buffer.appendWindowStart = 0; buffer.appendWindowEnd = Infinity;
        if (length) { buffer.appendWindowEnd = start + length - before - after; buffer.appendWindowStart = start; }
        buffer.timestampOffset = start - before;
        try { await run(() => buffer.appendBuffer(data)); }
        catch (e) { // full: try again once more has been heard
          if (e.name === 'QuotaExceededError' && tail && tail.end - audio.currentTime > 3) break;
          throw e;
        }
        const end = buffer.buffered.length ? buffer.buffered.end(buffer.buffered.length - 1) : 0;
        if (!(end > start)) throw new Error('unreadable sound');
        queue.push({ state, start, end });
        while (queue.length > 2 && queue[1].end < audio.currentTime - BEHIND) queue.shift();
        track();
      }
    } catch (e) {
      broken = e;
      if (!queue.length || audio.readyState < 3) fail(); // otherwise what is ready is heard first
    } finally { filling = false; }
  }

  function track() {
    clearTimeout(timer);
    if (closed || !queue.length) return;
    const now = audio.currentTime, heard = queue.find(q => now < q.end - 0.01) || queue.at(-1);
    if (heard !== current) { current = heard; changed(heard.state); }
    if (closed) return;
    const left = (heard.end - now) / audio.playbackRate;
    if (!audio.paused && left < 0.5) timer = setTimeout(track, Math.max(10, left * 1000));
    fill();
  }

  source.onsourceopen = () => {
    if (buffer || closed) return;
    try { buffer = source.addSourceBuffer(TYPE); buffer.mode = 'sequence'; } catch (e) { broken = e; return fail(); }
    fill();
  };
  return {
    url, track,
    waiting() { if (broken) fail(); },
    refresh() { version++; cut = true; fill(); },
    length: () => current ? current.end - current.start : 0,
    close() { closed = true; clearTimeout(timer); URL.revokeObjectURL(url); },
  };
}
