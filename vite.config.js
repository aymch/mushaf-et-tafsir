import { defineConfig } from 'vite';

// Two editions from the same code: the full one, and "coran" (vite build --mode coran) without the "Plus" sections.
// The latter does not contain them at all: their blocks are taken out of index.html, and src/more.js is not bundled.
const coranOnly = {
  name: 'coran-only',
  transformIndexHtml: { order: 'pre', handler: html => html.replace(/<!-- plus -->[\s\S]*?<!-- \/plus -->\n?/g, '') },
};

// The web version ("vite build --mode web", .github/workflows/pages.yml) is public: the book on the names of Allah is taken out of it. The
// agreement is for the app; whether it covers this version too was asked (docs/EMAILS_DROITS.md, 9). The names then show the explanations they had before, as in Arabic.
const withoutBook = {
  name: 'without-book',
  transformIndexHtml: { order: 'pre', handler: html => html.replace(/<!-- livre -->[\s\S]*?<!-- \/livre -->\n?/g, '') },
  load: id => id.endsWith('/src/library/book.js') ? 'export const fromBook = async () => null;' : null,
};

// relative paths: the app is opened from files bundled inside Android and iOS
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'coran' ? [coranOnly] : mode === 'web' ? [withoutBook] : [],
  build: { target: 'es2022' },
}));
