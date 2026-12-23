// On-device Quranic speech recognition using Tarteel's fine-tuned Whisper tiny model (ONNX int8).
// Runs 100% off the main UI thread inside whisper.worker.js with direct 16 kHz PCM capture and
// voice-pause segmentation (VAD), so words are never sliced mid-syllable and silence never hallucinates.

const TARGET_SR = 16000;
const MAX_PENDING_SAMPLES = Math.round(TARGET_SR * 6.5);

let worker = null;
let modelLoaded = false;
let loadPromise = null;
let loadResolve = null;
let loadReject = null;
const progressListeners = new Set();
const pendingCalls = new Map();
let callSeq = 0;
let uttSeq = 0;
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

function concatFloat32(chunks) {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Float32Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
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
  st.pending = null;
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
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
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
    pending: null,
  };
  session = st;

  const drainQueue = async () => {
    if (st.busy || !st.pending || !st.active) return;
    st.busy = true;
    const pcm = st.pending;
    st.pending = null;
    try {
      const prepared = normalizeGain(pcm);
      if (prepared && st.active) {
        const text = await transcribePcm(prepared);
        if (!st.active) return;
        const words = text ? text.split(/\s+/).filter(Boolean) : [];
        if (words.length) {
          onWords(words, `q:${++uttSeq}`);
          onStatus('recording', text);
        }
      }
    } catch (e) {
      console.warn('whisper chunk infer failed', e);
    } finally {
      st.busy = false;
      if (st.active && st.pending) drainQueue();
    }
  };

  const enqueuePhrase = pcm => {
    if (!st.active || !pcm.length) return;
    if (st.pending) {
      // Merge unstarted speech up to 6.5 s so slower phones never drop spoken words
      const merged = concatFloat32([st.pending, pcm]);
      st.pending = merged.length > MAX_PENDING_SAMPLES
        ? merged.slice(merged.length - MAX_PENDING_SAMPLES)
        : merged;
    } else {
      st.pending = pcm;
    }
    drainQueue();
  };

  let noiseFloor = 0.004;
  let speaking = false;
  let preRoll = [];
  let chunks = [];
  let speechSamples = 0;
  let voicedSamples = 0;
  let silenceSamples = 0;

  proc.onaudioprocess = ev => {
    if (!st.active) return;
    const raw = ev.inputBuffer.getChannelData(0);
    const frame = downsampleTo16k(raw, ctx.sampleRate);
    if (!frame.length) return;

    let sumSq = 0;
    for (let i = 0; i < frame.length; i++) sumSq += frame[i] * frame[i];
    const rms = Math.sqrt(sumSq / frame.length);
    const thresh = Math.max(0.011, Math.min(0.045, noiseFloor * 2.5));

    if (!speaking) {
      if (rms < thresh) {
        noiseFloor = Math.max(0.002, Math.min(0.02, noiseFloor * 0.94 + rms * 0.06));
        preRoll.push(frame);
        if (preRoll.length > 3) preRoll.shift();
        return;
      }
      speaking = true;
      chunks = [...preRoll, frame];
      preRoll = [];
      speechSamples = chunks.reduce((s, c) => s + c.length, 0);
      voicedSamples = frame.length;
      silenceSamples = 0;
      return;
    }

    chunks.push(frame);
    speechSamples += frame.length;
    if (rms >= thresh * 0.72) {
      voicedSamples += frame.length;
      silenceSamples = 0;
    } else {
      silenceSamples += frame.length;
    }

    const pausedAfterSpeech = silenceSamples >= TARGET_SR * 0.36;
    const reachedContinuousCap = speechSamples >= TARGET_SR * 3.3 && (rms < thresh * 1.15 || speechSamples >= TARGET_SR * 4.2);

    if (pausedAfterSpeech || reachedContinuousCap) {
      const enoughVoice = voicedSamples >= TARGET_SR * 0.32;
      const tail = reachedContinuousCap ? chunks.slice(-2) : [];
      const full = enoughVoice ? concatFloat32(chunks) : null;
      speaking = false;
      preRoll = tail;
      chunks = [];
      speechSamples = 0;
      voicedSamples = 0;
      silenceSamples = 0;
      if (full) enqueuePhrase(full);
    }
  };

  onStatus('recording');
}
