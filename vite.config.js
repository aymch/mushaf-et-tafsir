import { defineConfig } from 'vite';

// relative paths: the app is opened from files bundled inside Android and iOS
// onnxruntime: the plain CPU build is about twice as small and faster than the GPU one asked by transformers.js
export default defineConfig({
  base: './',
  resolve: { alias: { 'onnxruntime-web/webgpu': 'onnxruntime-web/wasm' } },
  build: { target: 'es2022' },
});
