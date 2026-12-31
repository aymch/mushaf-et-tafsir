// Static data: pages and their fonts, translations, transliteration, tafsirs.
import { bytes, isOnline, part, unzip } from './reader/online.js';
import { prefs } from './state.js';

export let core;
export async function loadCore() {
  const c = await json('data/core.json');
  let n = 0;
  c.offsets = c.surahs.map(s => { const o = n; n += s[3]; return o; });
  core = c;
  await Promise.all([once('font1', async () => addFont('qpc1', await raw('data/q/1.woff2'))), addFont('surahnames', c.names)]);
}
export const clearCache = () => cache.clear();
const cache = new Map();
function once(key, make) {
  if (!cache.has(key)) cache.set(key, make().catch(e => { cache.delete(key); throw e; }));
  return cache.get(key);
}
const json = url => once(url, async () => { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); return r.json(); });
const raw = async url => { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); return r.arrayBuffer(); };
/** The font of the words of page p. */
export const pageFont = p => 'qpc' + core.pf[p - 1];
export async function addFont(name, b64) { const f = new FontFace(name, typeof b64 === 'string' ? bytes(b64) : b64); await f.load(); document.fonts.add(f); }

export const getPage = p => once('page' + p, async () => {
  const list = await json(`data/p/${Math.floor((p - 1) / core.perChunk)}.json`);
  const d = list.find(x => x.n === p);
  await once('font' + core.pf[p - 1], async () => addFont(pageFont(p), await raw(`data/q/${core.pf[p - 1]}.woff2`)));
  return d;
});
export const verseIndex = (s, a) => core.offsets[s - 1] + a - 1;
export const getTr = (id = prefs.tr) => json(`data/t/${id}.json`);
export const getTrNotes = id => json(`data/t/${id}.notes.json`);
export const getPh = () => json('data/ph.json');
export async function getTafsir(id, s, a) {
  const meta = core.tf.find(t => t.id === id), key = s * 1000 + a;
  let n = 0;
  while (n + 1 < meta.starts.length && meta.starts[n + 1] <= key) n++;
  const list = await once(`tf-${id}-${n}`, async () => {
    if (isOnline(id)) return part(id, n, meta.starts[n]);
    const list = await json(`data/f/${id}/${n}.json`);
    return Array.isArray(list) ? list : unzip(bytes(list.z)); // plain in the Android app (scripts/pack.mjs)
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
// g: every glyph of the verse; words: the same without the verse-number ornament; t: the text of each; tj: its letters in the coloured font
export function pageVerses(d) {
  const out = [], map = new Map();
  for (const [s, a, g, t, tj] of pageWords(d)) {
    const k = s + ':' + a;
    if (!map.has(k)) { const v = { s, a, k, g: [], words: [], t: [], tj: [] }; map.set(k, v); out.push(v); }
    const v = map.get(k), cut = wordCut(g, t);
    v.g.push(g); v.t.push(t); v.tj.push(tj);
    if (cut) v.words.push(g.slice(0, cut));
  }
  return out;
}
