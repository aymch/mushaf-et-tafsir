// On-device Quranic speech recognition using Tarteel's fine-tuned Whisper base model (ONNX q8).
// Model: Mustanad/whisper-base-ar-quran-onnx (Apache 2.0, based on tarteel-ai/whisper-base-ar-quran).
// Loaded dynamically on first click (~102 MB downloaded once and cached by the browser/WebView).
// Near-real-time mode: records rolling ~3.2 s self-contained audio chunks on one live mic stream
// and serializes local WASM transcription so words uncover green/red while you recite.
// Server cost: 0 EUR/month — runs 100% locally.

const MODEL_ID = 'Mustanad/whisper-base-ar-quran-onnx';
const TARGET_SR = 16000;
const CHUNK_MS = 3200;

let asrPipeline = null;
let loadingPromise = null;
let session = null;

export const isWhisperLoaded = () => Boolean(asrPipeline);
export const isWhisperRecording = () => Boolean(session?.active);

async function loadModel(onProgress) {
  if (asrPipeline) return asrPipeline;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    const { pipeline, env } = await import('@huggingface/transformers');
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    const progress = {};
    const pipe = await pipeline('automatic-speech-recognition', MODEL_ID, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: info => {
        if (!info?.file || !info.total) return;
        progress[info.file] = [info.loaded || 0, info.total];
        const vals = Object.values(progress);
        const loaded = vals.reduce((s, x) => s + x[0], 0);
        const total = vals.reduce((s, x) => s + x[1], 0);
        if (total > 0) onProgress?.(Math.min(100, Math.round((loaded / total) * 100)));
      },
    });
    asrPipeline = pipe;
    return pipe;
  })().catch(e => {
    loadingPromise = null;
    throw e;
  });
  return loadingPromise;
}

export async function preloadWhisper(onProgress) {
  return loadModel(onProgress);
}

async function decodeTo16kMono(blob) {
  const buf = await blob.arrayBuffer();
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  try {
    const decoded = await ctx.decodeAudioData(buf);
    const length = Math.ceil(decoded.duration * TARGET_SR);
    const off = new OfflineAudioContext(1, Math.max(1, length), TARGET_SR);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start(0);
    const rendered = await off.startRendering();
    return rendered.getChannelData(0);
  } finally {
    ctx.close().catch(() => {});
  }
}

export function stopWhisperRecording() {
  if (!session) return;
  session.active = false;
  clearTimeout(session.timer);
  try {
    if (session.recorder && session.recorder.state !== 'inactive') {
      session.recorder.stop();
    } else {
      session.stream?.getTracks().forEach(t => t.stop());
      session = null;
    }
  } catch {
    session.stream?.getTracks().forEach(t => t.stop());
    session = null;
  }
}

export async function runWhisperTurn({ onStatus, onWords, onError }) {
  // Tapping while active stops the rolling loop cleanly.
  if (session?.active) {
    stopWhisperRecording();
    onStatus('idle');
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    return onError('unavailable');
  }

  let pipe;
  try {
    if (!asrPipeline) onStatus('loading', 0);
    pipe = await loadModel(pct => onStatus('loading', pct));
  } catch (e) {
    console.warn('whisper load failed', e);
    return onError('model', e?.message || '');
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    return onError('denied', e?.name || e?.message || '');
  }

  const st = { active: true, stream, recorder: null, timer: 0, queue: Promise.resolve(), stoppedOnce: false };
  session = st;

  const enqueueChunk = blob => {
    st.queue = st.queue.then(async () => {
      if (!blob || blob.size < 1000) return;
      try {
        const pcm = await decodeTo16kMono(blob);
        // Skip near-silent chunks to save battery and avoid hallucinated text.
        let peak = 0;
        for (let i = 0; i < pcm.length; i += 8) {
          const v = Math.abs(pcm[i]);
          if (v > peak) peak = v;
        }
        if (peak < 0.015) return;
        const out = await pipe(pcm);
        const text = (out?.text || '').trim();
        const words = text ? text.split(/\s+/).filter(Boolean) : [];
        if (words.length) {
          onWords(words, text);
          onStatus(st.active ? 'recording' : 'idle', text);
        }
      } catch (e) {
        console.warn('whisper chunk infer failed', e);
      }
    });
  };

  const recordNext = () => {
    if (!st.active) {
      if (!st.stoppedOnce) {
        st.stoppedOnce = true;
        st.stream.getTracks().forEach(t => t.stop());
        if (session === st) session = null;
        onStatus('idle');
      }
      return;
    }

    const chunks = [];
    let rec;
    try {
      rec = new MediaRecorder(st.stream);
    } catch (e) {
      st.active = false;
      st.stream.getTracks().forEach(t => t.stop());
      if (session === st) session = null;
      return onError('error', e?.message || '');
    }
    st.recorder = rec;
    rec.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    rec.onerror = () => {
      clearTimeout(st.timer);
      st.active = false;
      st.stream.getTracks().forEach(t => t.stop());
      if (session === st) session = null;
      onError('error');
    };
    rec.onstop = () => {
      clearTimeout(st.timer);
      const mime = rec.mimeType || 'audio/webm';
      const blob = chunks.length ? new Blob(chunks, { type: mime }) : null;
      // Immediately start the next chunk before transcribing so no recitation words are lost.
      if (st.active) recordNext();
      else if (!st.stoppedOnce) {
        st.stoppedOnce = true;
        st.stream.getTracks().forEach(t => t.stop());
        if (session === st) session = null;
        onStatus('idle');
      }
      if (blob) enqueueChunk(blob);
    };

    try {
      rec.start();
      st.timer = setTimeout(() => {
        try { if (rec.state !== 'inactive') rec.stop(); } catch {}
      }, CHUNK_MS);
    } catch (e) {
      st.active = false;
      st.stream.getTracks().forEach(t => t.stop());
      if (session === st) session = null;
      onError('error', e?.message || '');
    }
  };

  onStatus('recording');
  recordNext();
}
