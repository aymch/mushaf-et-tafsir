// Dedicated Web Worker for local Quranic speech recognition (mishkat-whisper-tiny-ar-quran-onnx).
// Running ONNX WASM off the main thread keeps the UI completely fluid (0 ms freeze on Android & Web).
import { env, pipeline } from '@huggingface/transformers';
import { InferenceSession } from 'onnxruntime-web/webgpu'; // the CPU build: see the alias in vite.config.js
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { shrinkEncoder } from './shrink.js';

const MODEL_ID = 'emadjumaah/mishkat-whisper-tiny-ar-quran-onnx';
const WINDOW_ROWS = 400; // 20 ms each: 8 s instead of 30 s

const create = InferenceSession.create.bind(InferenceSession);
InferenceSession.create = (model, ...rest) => create(model instanceof Uint8Array ? shrinkEncoder(model, WINDOW_ROWS) : model, ...rest);

let asrPipeline = null;
let loadingPromise = null;

async function ensureModel() {
  if (asrPipeline) return asrPipeline;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    env.useWasmCache = false; // the engine ships with the app, nothing to fetch from a CDN
    env.backends.onnx.wasm.wasmPaths = { wasm: wasmUrl };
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
    pipe.processor.feature_extractor.config.n_samples = WINDOW_ROWS * 320;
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
        max_new_tokens: 10 + Math.ceil(pcm.length / 1000), // 16 a second: enough for a fast reciter, short for noise
        return_timestamps: false,
      });
      const text = String(out?.text || '').trim();
      self.postMessage({ type: 'result', id, text });
    } catch (e) {
      self.postMessage({ type: 'infer-error', id, message: String(e?.message || e || '') });
    }
  }
};
