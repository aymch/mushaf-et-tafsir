// The model that hears the recitation, away from the page so that it stays fluid. Everything is done on the phone: the
// sound goes nowhere and is not kept. Model: public/ear/model.int8.onnx (docs/DROITS.md).
import { InferenceSession, Tensor, env } from 'onnxruntime-web/wasm';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { BANDS, RATE } from './fbank.js';
import { makeFollower } from './follow.js';

let session = null, follower = null, ending = null, run = 0, busy = false;

async function load(url) {
  env.wasm.wasmPaths = { wasm }; // the engine ships with the app
  if (typeof SharedArrayBuffer === 'undefined') env.wasm.numThreads = 1;
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`model ${answer.status}`);
  session = await InferenceSession.create(new Uint8Array(await answer.arrayBuffer()));
  postMessage({ type: 'ready' });
  work();
}
async function work() {
  if (busy || !session) return;
  busy = true;
  try {
    for (let job; follower && (job = follower.next());) {
      const mine = follower, began = performance.now();
      const x = new Tensor('float32', job.x, [1, job.frames, BANDS]), length = new Tensor('int64', BigInt64Array.of(BigInt(job.frames)), [1]);
      const { log_probs: heard } = await session.run({ x, x_lens: length });
      const took = performance.now() - began;
      mine.pace(took);
      if (mine !== follower) continue; // started again in the meantime
      const { said, at } = mine.answer(job, heard.data);
      if (at !== undefined) postMessage({ type: 'read', run, said, at, took });
    }
  } catch (e) { postMessage({ type: 'error', message: String(e?.message || e) }); }
  busy = false;
  if (follower && follower === ending) { follower = ending = null; postMessage({ type: 'end', run }); }
}
function to16k(input, rate) {
  if (rate === RATE) return input;
  const ratio = rate / RATE, out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) { // the mean of what each sample stands for
    const a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = a; j < b; j++) sum += input[j];
    out[i] = sum / (b - a);
  }
  return out;
}
onmessage = ({ data: m }) => {
  if (m.type === 'load') return load(m.url).catch(e => postMessage({ type: 'error', message: String(e?.message || e) }));
  if (m.type === 'start') {
    const mine = follower = makeFollower();
    // what is recited while the model gets ready waits here
    m.sound.onmessage = e => { if (mine === follower && mine !== ending) { mine.push(to16k(e.data, m.rate)); work(); } };
  }
  if (!follower) return;
  if (m.type === 'stop') { ending = follower; follower.finish(); work(); } else { follower[m.goOn ? 'goOn' : 'follow'](m.words, m.at); run = m.run; }
};
