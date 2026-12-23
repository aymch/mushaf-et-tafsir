// Dedicated Web Worker for local Quranic speech recognition (mishkat-whisper-tiny-ar-quran-onnx).
// Running ONNX WASM off the main thread keeps the UI completely fluid (0 ms freeze on Android & Web).
import { env, pipeline } from '@huggingface/transformers';

const MODEL_ID = 'emadjumaah/mishkat-whisper-tiny-ar-quran-onnx';

let asrPipeline = null;
let loadingPromise = null;

async function ensureModel() {
  if (asrPipeline) return asrPipeline;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    if (typeof SharedArrayBuffer === 'undefined' && env.backends?.onnx?.wasm) {
      env.backends.onnx.wasm.numThreads = 1;
    }
    const progress = {};
    const pipe = await pipeline('automatic-speech-recognition', MODEL_ID, {
      dtype: 'int8',
      device: 'wasm',
      progress_callback: info => {
        if (!info?.file || !info.total) return;
        progress[info.file] = [info.loaded || 0, info.total];
        const vals = Object.values(progress);
        const loaded = vals.reduce((s, x) => s + x[0], 0);
        const total = vals.reduce((s, x) => s + x[1], 0);
        if (total > 0) {
          self.postMessage({ type: 'progress', pct: Math.min(100, Math.round((loaded / total) * 100)) });
        }
      },
    });
    asrPipeline = pipe;
    return pipe;
  })().catch(err => {
    loadingPromise = null;
    throw err;
  });
  return loadingPromise;
}

self.onmessage = async ev => {
  const msg = ev.data || {};
  if (msg.type === 'load') {
    try {
      await ensureModel();
      self.postMessage({ type: 'loaded' });
    } catch (e) {
      self.postMessage({ type: 'load-error', message: String(e?.message || e || '') });
    }
    return;
  }

  if (msg.type === 'transcribe') {
    const { id, pcm } = msg;
    try {
      const pipe = await ensureModel();
      const out = await pipe(pcm, {
        language: 'arabic',
        task: 'transcribe',
        max_new_tokens: 28,
        return_timestamps: false,
      });
      const text = String(out?.text || '').trim();
      self.postMessage({ type: 'result', id, text });
    } catch (e) {
      self.postMessage({ type: 'infer-error', id, message: String(e?.message || e || '') });
    }
  }
};
