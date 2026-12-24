// On-device Quranic speech recognition using Tarteel's fine-tuned Whisper tiny model (ONNX int8).
// Runs off the main UI thread in whisper.worker.js. The phrase being recited is transcribed again and
// again while it grows (segment.js), so words are uncovered as they are said, without waiting for a pause.
import { makeSegmenter } from './segment.js';

const TARGET_SR = 16000;

let worker = null;
let modelLoaded = false;
let loadPromise = null;
let loadResolve = null;
let loadReject = null;
const progressListeners = new Set();
const pendingCalls = new Map();
let callSeq = 0;
let turnSeq = 0;
let session = null;

export const isWhisperLoaded = () => modelLoaded;
export const isWhisperRecording = () => Boolean(session?.active);

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./whisper.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ev => {
    const msg = ev.data || {};
    if (msg.type === 'progress') {
      for (const cb of progressListeners) {
        try { cb(msg.pct); } catch {}
      }
    } else if (msg.type === 'loaded') {
      modelLoaded = true;
      loadResolve?.(true);
      loadResolve = loadReject = loadPromise = null;
    } else if (msg.type === 'load-error') {
      const err = new Error(msg.message || 'Whisper model load error');
      loadReject?.(err);
      loadResolve = loadReject = loadPromise = null;
    } else if (msg.type === 'result') {
      const waiter = pendingCalls.get(msg.id);
      if (waiter) {
        pendingCalls.delete(msg.id);
        waiter.resolve(msg.text || '');
      }
    } else if (msg.type === 'infer-error') {
      const waiter = pendingCalls.get(msg.id);
      if (waiter) {
        pendingCalls.delete(msg.id);
        waiter.reject(new Error(msg.message || 'Whisper inference failed'));
      }
    }
  };
  worker.onerror = err => {
    const e = new Error(err?.message || 'Whisper worker error');
    loadReject?.(e);
    loadResolve = loadReject = loadPromise = null;
    for (const [, waiter] of pendingCalls) waiter.reject(e);
    pendingCalls.clear();
  };
  return worker;
}

export async function preloadWhisper(onProgress) {
  if (modelLoaded) return true;
  if (onProgress) progressListeners.add(onProgress);
  try {
    if (!loadPromise) {
      loadPromise = new Promise((resolve, reject) => {
        loadResolve = resolve;
        loadReject = reject;
        getWorker().postMessage({ type: 'load' });
      });
    }
    return await loadPromise;
  } finally {
    if (onProgress) progressListeners.delete(onProgress);
  }
}

function transcribePcm(pcm) {
  return new Promise((resolve, reject) => {
    const id = ++callSeq;
    pendingCalls.set(id, { resolve, reject });
    getWorker().postMessage({ type: 'transcribe', id, pcm }, [pcm.buffer]);
  });
}

// Anti-aliased box-average downsampler to 16 kHz mono (preserves Arabic sibilants س/ص/ث/ش).
function downsampleTo16k(input, inRate) {
  if (!input?.length) return new Float32Array(0);
  if (inRate === TARGET_SR) return new Float32Array(input);
  const ratio = inRate / TARGET_SR;
  const outLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = sum / (end - start);
  }
  return out;
}

function normalizeGain(pcm) {
  let peak = 0;
  for (let i = 0; i < pcm.length; i += 4) {
    const v = Math.abs(pcm[i]);
    if (v > peak) peak = v;
  }
  if (peak < 0.012) return null;
  if (peak < 0.35) {
    const gain = Math.min(3.0, 0.5 / peak);
    const scaled = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) scaled[i] = Math.max(-1, Math.min(1, pcm[i] * gain));
    return scaled;
  }
  return pcm;
}

export function stopWhisperRecording() {
  if (!session) return;
  const st = session;
  session = null;
  st.active = false;
  try { st.proc?.disconnect(); } catch {}
  try { st.src?.disconnect(); } catch {}
  try { st.mute?.disconnect(); } catch {}
  try { st.stream?.getTracks().forEach(t => t.stop()); } catch {}
  try { st.ctx?.close().catch(() => {}); } catch {}
}

export async function runWhisperTurn({ onStatus, onWords, onError }) {
  if (session?.active) {
    stopWhisperRecording();
    onStatus('idle');
    return;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!navigator.mediaDevices?.getUserMedia || !AudioCtx) {
    return onError('unavailable');
  }

  try {
    if (!modelLoaded) onStatus('loading', 0);
    await preloadWhisper(pct => onStatus('loading', pct));
  } catch (e) {
    console.warn('whisper load failed', e);
    return onError('model', e?.message || '');
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      // noise suppression is made for speech: it can take the long vowels of a recitation for noise
      audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
    });
  } catch {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      return onError('denied', e?.name || e?.message || '');
    }
  }

  let ctx;
  try {
    try { ctx = new AudioCtx({ sampleRate: TARGET_SR }); }
    catch { ctx = new AudioCtx(); }
    if (ctx.state === 'suspended') await ctx.resume();
  } catch (e) {
    stream.getTracks().forEach(t => t.stop());
    return onError('error', e?.message || '');
  }

  const bufSize = ctx.sampleRate > 24000 ? 4096 : 2048;
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(bufSize, 1, 1);
  const mute = ctx.createGain();
  mute.gain.value = 0;
  src.connect(proc);
  proc.connect(mute);
  mute.connect(ctx.destination);

  const st = {
    active: true,
    stream,
    ctx,
    src,
    proc,
    mute,
    busy: false,
  };
  session = st;

  const turn = ++turnSeq, segmenter = makeSegmenter();
  let heard = { id: 0, words: [] }; // last transcription, to close a phrase without computing it twice

  const work = async () => {
    if (st.busy) return;
    st.busy = true;
    try {
      for (let job; st.active && (job = segmenter.next());) {
        if (job.reuse) {
          if (heard.id === job.id && heard.words.length) onWords(heard.words, `q:${turn}:${job.id}`, job);
          continue;
        }
        const prepared = normalizeGain(job.pcm);
        if (!prepared) continue;
        try {
          const text = await transcribePcm(prepared);
          if (!st.active) return;
          heard = { id: job.id, words: text.split(/\s+/).filter(Boolean) };
          if (!heard.words.length) continue;
          onWords(heard.words, `q:${turn}:${job.id}`, job);
        } catch (e) {
          console.warn('whisper chunk infer failed', e);
        }
      }
    } finally {
      st.busy = false;
    }
  };

  proc.onaudioprocess = ev => {
    if (!st.active) return;
    const frame = downsampleTo16k(ev.inputBuffer.getChannelData(0), ctx.sampleRate);
    if (!frame.length) return;
    segmenter.push(frame);
    work();
  };

  onStatus('recording');
}
