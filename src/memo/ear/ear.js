// "Réciter": the microphone, and the words heard in it (worker.js). The sound is analysed on the phone and never kept.
import { RATE } from './fbank.js';
import micUrl from './mic.js?url&no-inline';

let worker = null, ready = false;
let mic = null; // { on, asked, stream, context } while it is open, or being opened
let last = null; // who is told what is heard: still the same one, for a moment, once the microphone is closed
let run = 0; // answers about words asked before are not for the page any more

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  const fail = message => { console.warn('ear', message); const on = last; dropEar(); on?.error('failed'); };
  worker.onmessage = ({ data: m }) => {
    if (m.type === 'ready') { ready = true; mic?.on.state('open'); }
    else if (m.type === 'error') fail(m.message);
    else if (m.run !== run) return;
    else if (m.type === 'read') last?.read(m);
    else if (!mic) last?.end();
  };
  worker.onerror = e => fail(e?.message || 'worker');
  worker.postMessage({ type: 'load', url: new URL('ear/model.int8.onnx', document.baseURI).href });
  return worker;
}
/** Gets the model ready, about a second or two, before the microphone is asked for. */
export const warmEar = () => { getWorker(); };
/** Is the microphone open? */
export const isListening = () => Boolean(mic);

// noise suppression is made for speech: it can take the long vowels of a recitation for noise
const WANTED = [{ channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true }, true];
/**
 * words: [{ id, ar, first, opens }] (follow.js), from the one numbered `at`. on: { state('loading' | 'open' | 'closed'), read({ said, at }),
 * error('denied' | 'unavailable' | 'failed'), end() } (end: closed, and everything that was said has been read).
 */
export async function openEar(words, at, on) {
  if (mic) return;
  const Context = window.AudioContext || window.webkitAudioContext, mine = mic = { on, asked: { words, at } };
  const give = kind => { if (mic === mine) closeEar(); on.error(kind); };
  if (!navigator.mediaDevices?.getUserMedia || !Context || !window.AudioWorkletNode) return give('unavailable');
  let refused = null;
  for (const audio of WANTED) { try { mine.stream = await navigator.mediaDevices.getUserMedia({ audio }); break; } catch (e) { refused = e; } }
  if (mic !== mine) return release(mine); // closed in the meantime
  if (!mine.stream) { console.warn('microphone', refused); return give(refused?.name === 'NotFoundError' ? 'unavailable' : 'denied'); }
  mine.stream.getAudioTracks()[0].onended = () => { if (mic === mine) closeEar(); }; // taken by a call
  try {
    try { mine.context = new Context({ sampleRate: RATE }); } catch { mine.context = new Context(); }
    const { context, stream } = mine;
    await context.audioWorklet.addModule(micUrl);
    if (context.state === 'suspended') await context.resume();
    if (mic !== mine) return release(mine);
    const tap = new AudioWorkletNode(context, 'mic', { numberOfOutputs: 1 }), { port1, port2 } = new MessageChannel();
    tap.port.postMessage(port1, [port1]);
    getWorker().postMessage({ type: 'start', ...mine.asked, run: ++run, sound: port2, rate: context.sampleRate }, [port2]);
    last = on; mine.started = true;
    mine.source = context.createMediaStreamSource(stream); // held here: a source nobody refers to falls silent
    mine.source.connect(tap).connect(context.destination); // the output is silent, it only keeps the sound coming
    on.state(ready ? 'open' : 'loading');
  } catch (e) { console.warn('microphone', e); if (mic === mine) give('failed'); }
}
function release({ stream, context }) {
  stream?.getTracks().forEach(t => t.stop());
  context?.close().catch(() => {});
}
/** Other words, from now on; or, goOn, the same recitation with the words of the next page. */
export function follow(words, at, goOn = false) {
  if (!goOn) run++; // it goes on: the answers on their way still count
  if (mic?.started) worker?.postMessage({ type: 'words', words, at, goOn, run });
  else if (mic) mic.asked = { words, at }; // the page was turned while the phone was asking for the permission
}
/** What was said last is still read, then on.end(). */
export function closeEar() {
  if (!mic) return;
  const mine = mic;
  mic = null;
  release(mine);
  mine.on.state('closed');
  if (mine.started) worker?.postMessage({ type: 'stop' });
}
/** Gives back the memory of the model. */
export function dropEar() {
  worker?.terminate(); worker = null; ready = false;
  closeEar(); last = null;
}
