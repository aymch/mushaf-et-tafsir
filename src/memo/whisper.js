// On-device Quranic speech recognition using Tarteel's fine-tuned Whisper base model (ONNX q8).
// Model: Mustanad/whisper-base-ar-quran-onnx (Apache 2.0, based on tarteel-ai/whisper-base-ar-quran).
// Loaded dynamically on first click (~102 MB downloaded once and cached by the browser/WebView).
// Server cost: 0 EUR/month — runs 100% locally in WebAssembly.

const MODEL_ID = 'Mustanad/whisper-base-ar-quran-onnx';
const TARGET_SR = 16000;
const MAX_RECORD_MS = 20000;

let asrPipeline = null;
let loadingPromise = null;
let recording = null;

export const isWhisperLoaded = () => Boolean(asrPipeline);
export const isWhisperRecording = () => Boolean(recording);

export async function preloadWhisper(onProgress) {
  return loadModel(onProgress);
}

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
  if (!recording) return;
  clearTimeout(recording.timer);
  try { recording.recorder.stop(); } catch {}
}

export async function runWhisperTurn({ onStatus, onWords, onError }) {
  // If already recording, stop and transcribe now
  if (recording) {
    stopWhisperRecording();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    return onError('unavailable');
  }
  // 1. Ensure model is loaded (first time downloads ~102 MB with progress)
  let pipe;
  try {
    if (!asrPipeline) onStatus('loading', 0);
    pipe = await loadModel(pct => onStatus('loading', pct));
  } catch (e) {
    console.warn('whisper load failed', e);
    return onError('model');
  }
  // 2. Capture microphone audio
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    return onError('denied', e?.name || e?.message || '');
  }
  const chunks = [];
  const recorder = new MediaRecorder(stream);
  const cleanup = () => stream.getTracks().forEach(t => t.stop());

  recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
  recorder.onerror = () => {
    clearTimeout(recording?.timer);
    recording = null;
    cleanup();
    onError('error');
  };
  recorder.onstop = async () => {
    clearTimeout(recording?.timer);
    recording = null;
    cleanup();
    if (!chunks.length) return onStatus('idle');
    onStatus('thinking');
    try {
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      const pcm = await decodeTo16kMono(blob);
      const out = await pipe(pcm);
      const text = (out?.text || '').trim();
      const words = text ? text.split(/\s+/).filter(Boolean) : [];
      onStatus('idle', text);
      if (words.length) onWords(words, text);
    } catch (e) {
      console.warn('whisper infer failed', e);
      onError('error');
    }
  };

  const timer = setTimeout(() => stopWhisperRecording(), MAX_RECORD_MS);
  recording = { recorder, timer };
  onStatus('recording');
  recorder.start();
}
