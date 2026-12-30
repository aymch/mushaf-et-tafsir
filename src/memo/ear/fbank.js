// The sound as the model reads it: 80 bands every 10 ms, computed as Kaldi does (25 ms "povey" window, 16 kHz, no dither,
// frames centred, edges mirrored). The model was trained on these exact numbers: do not change them.
export const RATE = 16000, SHIFT = 160, BANDS = 80;
const LENGTH = 400, FFT = 512, HALF = FFT / 2;

const WINDOW = Float64Array.from({ length: LENGTH }, (_, i) => (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (LENGTH - 1))) ** 0.85);
const mel = f => 1127 * Math.log(1 + f / 700);
const BANKS = (() => { // for each band: its first bin, then its weights
  const low = mel(20), step = (mel(RATE / 2 - 400) - low) / (BANDS + 1);
  return Array.from({ length: BANDS }, (_, b) => {
    const left = low + b * step, center = left + step, right = center + step, weights = [];
    let first = 0;
    for (let i = 0; i < HALF; i++) {
      const m = mel(RATE / FFT * i);
      if (m <= left || m >= right) continue;
      if (!weights.length) first = i;
      weights.push(m <= center ? (m - left) / (center - left) : (right - m) / (right - center));
    }
    return { first, weights };
  });
})();
const COS = Float64Array.from({ length: HALF }, (_, i) => Math.cos(2 * Math.PI * i / FFT)), SIN = Float64Array.from({ length: HALF }, (_, i) => -Math.sin(2 * Math.PI * i / FFT));
const REVERSED = Uint16Array.from({ length: FFT }, (_, i) => { let r = 0; for (let b = 0; b < 9; b++) r |= (i >> b & 1) << (8 - b); return r; });
const re = new Float64Array(FFT), im = new Float64Array(FFT), frame = new Float64Array(LENGTH);
function fft() {
  for (let size = 2; size <= FFT; size *= 2) {
    const half = size / 2, step = FFT / size;
    for (let i = 0; i < FFT; i += size) {
      for (let j = 0, k = 0; j < half; j++, k += step) {
        const a = i + j, b = a + half, x = re[b] * COS[k] - im[b] * SIN[k], y = re[b] * SIN[k] + im[b] * COS[k];
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  }
}
export const framesOf = samples => Math.floor((samples + SHIFT / 2) / SHIFT);
/** Frames `from` to `to` (excluded) of this sound, as `BANDS` numbers each. */
export function fbank(pcm, from = 0, to = framesOf(pcm.length)) {
  const n = pcm.length, out = new Float32Array(Math.max(0, to - from) * BANDS);
  for (let t = from; t < to; t++) {
    let mean = 0;
    for (let i = 0; i < LENGTH; i++) {
      let k = t * SHIFT + SHIFT / 2 - LENGTH / 2 + i;
      if (k < 0) k = -k - 1;
      if (k >= n) k = Math.max(0, 2 * n - 1 - k);
      mean += frame[i] = pcm[k];
    }
    mean /= LENGTH;
    re.fill(0); im.fill(0);
    for (let i = 0, last = frame[0] - mean; i < LENGTH; i++) {
      const v = frame[i] - mean;
      re[REVERSED[i]] = (v - 0.97 * last) * WINDOW[i];
      last = v;
    }
    fft();
    for (let b = 0; b < BANDS; b++) {
      const { first, weights } = BANKS[b];
      let sum = 0;
      for (let i = 0; i < weights.length; i++) { const k = first + i; sum += weights[i] * (re[k] * re[k] + im[k] * im[k]); }
      out[(t - from) * BANDS + b] = Math.log(Math.max(sum, 1.1920929e-7));
    }
  }
  return out;
}
