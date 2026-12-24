// Cuts live sound into phrases and says what to transcribe next. No microphone, no page elements here.
// While someone recites, the phrase so far is offered again and again ("partial"), so words can be
// uncovered as they are said; a pause closes the phrase.
const RATE = 16000;
const PAUSE = RATE * 0.36;       // silence that ends a phrase
const MIN_VOICE = RATE * 0.32;   // shorter sounds are noise
const STEP = RATE * 0.4;         // new voice needed before another partial
const SOFT_CAP = RATE * 5;       // long phrase: a shorter silence is enough
const SHORT_PAUSE = RATE * 0.24;
const HARD_CAP = RATE * 6.8;     // must stay below the model's window (8 s)
const OVERLAP = RATE * 1.2;      // replayed after such a cut, so that the word cut in two is heard whole

export function concat(chunks) {
  const out = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

export function makeSegmenter() {
  let noise = 0.004, seq = 0, before = [], cur = null, cutBefore = false;
  const done = []; // closed phrases, waiting

  function close(paused) {
    const c = cur;
    cur = null;
    before = [];
    cutBefore = !paused;
    if (!paused) {
      let n = 0;
      while (c.chunks.length - before.length > 0 && n < OVERLAP) { before.unshift(c.chunks[c.chunks.length - 1 - before.length]); n += before[0].length; }
    }
    if (c.voiced < MIN_VOICE) return;
    // the last partial already covers all that was said: no need to compute it again
    const reuse = paused && c.sent >= c.voiceEnd;
    const last = done.at(-1);
    if (last && !last.reuse && !reuse && last.final && last.pcm.length + c.size <= HARD_CAP) { // slow device: catch up
      last.pcm = concat([last.pcm, ...c.chunks]);
      last.final = paused;
    } else done.push({ id: c.id, final: paused, closed: true, continued: c.continued, reuse, pcm: reuse ? null : concat(c.chunks) });
  }

  return {
    push(frame) {
      let sum = 0;
      for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
      const rms = Math.sqrt(sum / frame.length), level = Math.max(0.011, Math.min(0.045, noise * 2.5));
      if (!cur) {
        if (rms < level) {
          noise = Math.max(0.002, Math.min(0.02, noise * 0.94 + rms * 0.06));
          before.push(frame);
          while (before.length > 3) before.shift();
          cutBefore = false;
          return;
        }
        cur = { id: ++seq, continued: cutBefore, chunks: before, size: before.reduce((n, c) => n + c.length, 0), voiced: 0, voiceEnd: 0, silence: 0, sent: 0 };
        before = [];
      }
      cur.chunks.push(frame);
      cur.size += frame.length;
      if (rms >= level * 0.72) { cur.voiced += frame.length; cur.voiceEnd = cur.size; cur.silence = 0; }
      else cur.silence += frame.length;
      if (cur.silence >= (cur.size >= SOFT_CAP ? SHORT_PAUSE : PAUSE)) close(true);
      else if (cur.size >= HARD_CAP) close(false);
    },
    // To call when the model is free. final: the phrase ended on a pause. reuse: same words as its last partial.
    next() {
      if (done.length) return done.shift();
      if (!cur || cur.voiced < MIN_VOICE || cur.voiceEnd - cur.sent < STEP) return null;
      cur.sent = cur.size;
      return { id: cur.id, final: false, closed: false, continued: cur.continued, reuse: false, pcm: concat(cur.chunks) };
    },
  };
}
