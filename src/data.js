// Static data: pages and their fonts, translations, transliteration, tafsirs.
import { prefs } from './state.js';

export let core;
export async function loadCore() {
  const c = await json('data/core.json');
  let n = 0;
  c.offsets = c.surahs.map(s => { const o = n; n += s[3]; return o; });
  await Promise.all([addFont('bsml', c.bsml), addFont('surahnames', c.names)]);
  core = c;
}
export const clearCache = () => cache.clear();
const cache = new Map();
function once(key, make) {
  if (!cache.has(key)) cache.set(key, make().catch(e => { cache.delete(key); throw e; }));
  return cache.get(key);
}
const json = url => once(url, async () => { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); return r.json(); });
const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
async function addFont(name, b64) { const f = new FontFace(name, bytes(b64)); await f.load(); document.fonts.add(f); }

export const getPage = p => once('page' + p, async () => {
  const list = await json(`data/p/${Math.floor((p - 1) / core.perChunk)}.json`);
  const d = list.find(x => x.n === p);
  await addFont('qpc' + p, d.f);
  return d;
});
export const verseIndex = (s, a) => core.offsets[s - 1] + a - 1;
export const getTr = () => json(`data/t/${prefs.tr}.json`);
export const getTrNotes = id => json(`data/t/${id}.notes.json`);
export const getPh = () => json('data/ph.json');
export const getTajweed = () => once('tajweed', async () => {
  const { z } = await json('data/tajweed.json');
  const stream = new Blob([bytes(z)]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
});

export async function getTafsir(id, s, a) {
  const meta = core.tf.find(t => t.id === id), key = s * 1000 + a;
  let n = 0;
  while (n + 1 < meta.starts.length && meta.starts[n + 1] <= key) n++;
  const list = await once(`tf-${id}-${n}`, async () => {
    const { z } = await json(`data/f/${id}/${n}.json`);
    const stream = new Blob([bytes(z)]).stream().pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(stream).text());
  });
  let before = null;
  for (const e of list) {
    if (e[0] === s && e[1] <= a && a <= e[2]) return { hit: e };
    if (e[0] === s && e[2] < a) before = e;
  }
  return { hit: null, before };
}

/* ---------- helpers ---------- */
export const surah = s => core.surahs[s - 1];
export const surahName = s => (prefs.lang === 'ar' ? core.surahs[s - 1][0] : core.surahs[s - 1][1]);
export const juzOf = (s, a) => { let j = 0; core.juz.forEach(([js, ja], i) => { if (s > js || (s === js && a >= ja)) j = i; }); return j + 1; };
const pageWords = d => d.l.filter(l => l[0] === 't').flatMap(l => l[1]);
// how many glyphs of a word are the word itself: the rest is the verse-number ornament
export function wordCut(glyphs, text) {
  if (/^[٠-٩\s]+$/.test(text)) return 0;
  return /[٠-٩]\s*$/.test(text) && glyphs.length > 1 ? glyphs.length - 1 : glyphs.length;
}
// g: every glyph of the verse; words: the same without the verse-number ornament; t: the text of each
export function pageVerses(d) {
  const out = [], map = new Map();
  for (const [s, a, g, t] of pageWords(d)) {
    const k = s + ':' + a;
    if (!map.has(k)) { const v = { s, a, k, g: [], words: [], t: [] }; map.set(k, v); out.push(v); }
    const v = map.get(k), cut = wordCut(g, t);
    v.g.push(g); v.t.push(t);
    if (cut) v.words.push(g.slice(0, cut));
  }
  return out;
}
