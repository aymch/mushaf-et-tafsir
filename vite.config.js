import { defineConfig } from 'vite';

// Two editions from the same code: the full one, and "coran" (vite build --mode coran) without the "Plus" sections.
// The latter does not contain them at all: their blocks are taken out of index.html, and src/more.js is not bundled.
const coranOnly = {
  name: 'coran-only',
  transformIndexHtml: { order: 'pre', handler: html => html.replace(/<!-- plus -->[\s\S]*?<!-- \/plus -->\n?/g, '') },
};

// relative paths: the app is opened from files bundled inside Android and iOS
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'coran' ? [coranOnly] : [],
  build: { target: 'es2022' },
}));
