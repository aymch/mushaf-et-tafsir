// Tajweed colours: the letters of the page, from a font that carries the colours (King Fahd Complex, V4, given by Quran Foundation).
// Same drawing and same widths as the font of the page. It is fetched the first time a page is shown in colour, then kept on the device.
import { addFont } from '../data.js';
import { t } from '../i18n.js';
import { toast } from '../ui/elements.js';

const PAGES = 604, url = p => `https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p${p}.woff2`;

let db = null;
const open = () => (db ||= new Promise((done, fail) => {
  const r = indexedDB.open('tajweed-fonts', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('v4');
  r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error);
}));
async function store(mode, run) {
  const s = (await open()).transaction('v4', mode).objectStore('v4');
  return new Promise((done, fail) => { const r = run(s); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
}
const kept = p => store('readonly', s => s.get(p)).catch(() => null);
async function fetchFont(p) {
  const r = await fetch(url(p), { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = await r.arrayBuffer();
  await store('readwrite', s => s.put(data, p)).catch(e => console.warn('not kept', e)); // storage full or refused: shown all the same
  return data;
}

// ordinary letters take the ink of the theme; the other colours are those of the font, for a light or a dark page
let sheet = null;
function palettes(p) {
  sheet ||= document.head.appendChild(document.createElement('style')).sheet;
  for (const [name, base, ink] of [['--tj-light', 0, '#15211b'], ['--tj-dark', 1, '#e9e4d2']]) {
    try { sheet.insertRule(`@font-palette-values ${name}{font-family:qtj${p};base-palette:${base};override-colors:0 ${ink},14 ${ink}}`); } catch (e) { console.warn(e); }
  }
}

const ready = new Map();
/** Loads the coloured letters of page p. False if they cannot be had: the page is then shown without colours. */
export function tajweedFont(p, quiet = false) {
  if (!ready.has(p)) ready.set(p, (async () => {
    try { await addFont('qtj' + p, await kept(p) || await fetchFont(p)); palettes(p); return true; } catch (e) { console.warn(e); ready.delete(p); return false; }
  })());
  return ready.get(p).then(ok => { if (!ok && !quiet) toast(t('tjOffline')); return ok; });
}

export const keptPages = () => store('readonly', s => s.count()).catch(() => PAGES);
let keeping = null;
/** Fetches the pages still missing, to read in colour without a connection. */
export function keepAll(progress) {
  return keeping ||= (async () => {
    const have = new Set(await store('readonly', s => s.getAllKeys())), left = [];
    for (let p = 1; p <= PAGES; p++) if (!have.has(p)) left.push(p);
    let n = have.size, failed = null;
    await Promise.all([1, 2, 3, 4].map(async () => {
      while (left.length && !failed) { try { await fetchFont(left.shift()); progress(++n, PAGES); } catch (e) { failed = e; } }
    }));
    if (failed) throw failed;
  })().finally(() => { keeping = null; });
}

// what each colour means: [class that gives the colour, name, explanation]
export const LEGEND = [
  ['ghunnah', 'tjGhunnah', 'tjGhunnahInfo'],
  ['qalqalah', 'tjQalqalah', 'tjQalqalahInfo'],
  ['heavy', 'tjHeavy', 'tjHeavyInfo'],
  ['madd-2', 'tjMadd', 'tjMaddInfo'],
  ['madd-stop', 'tjMaddStop', 'tjMaddStopInfo'],
  ['madd-long', 'tjMaddLong', 'tjMaddLongInfo'],
  ['madd-must', 'tjMaddMust', 'tjMaddMustInfo'],
  ['silent', 'tjSilent', 'tjSilentInfo'],
  ['stop', 'tjStop', 'tjStopInfo'], // a frame or an oval drawn in the font, only before a pause sign
];
