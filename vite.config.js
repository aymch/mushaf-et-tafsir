import { defineConfig } from 'vite';

// Two editions from the same code: the full one, and "coran" (vite build --mode coran) without the "Plus" sections.
// The latter does not contain them at all: their blocks are taken out of index.html, and src/more.js is not bundled.
const coranOnly = {
  name: 'coran-only',
  transformIndexHtml: { order: 'pre', handler: html => html.replace(/<!-- plus -->[\s\S]*?<!-- \/plus -->\n?/g, '') },
};

// relative paths: the app is opened from files bundled inside Android and iOS
// onnxruntime: the plain CPU build is about twice as small and faster than the GPU one asked by transformers.js
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'coran' ? [coranOnly] : [],
  resolve: { alias: { 'onnxruntime-web/webgpu': 'onnxruntime-web/wasm' } },
  build: { target: 'es2022' },
}));
