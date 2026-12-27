// When each verse starts in the recordings that have one file for the whole surah, as published by mp3quran.net.
// Run by hand (node scripts/build_timings.mjs, or with the ids of some reciters), then read `git diff`: src/listen/timings/<reciter>.json is never edited by hand.
// One list per surah: the start of each verse in milliseconds, then the end of the last one.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { RECITERS } from '../src/listen/reciters.js';

const API = 'https://www.mp3quran.net/api/v3/ayat_timing';
const core = JSON.parse(readFileSync('public/data/core.json', 'utf8'));
const get = async url => {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return await r.json(); }
    catch (e) { if (i === 3) throw e; await new Promise(f => setTimeout(f, 1000 * (i + 1))); }
  }
};
mkdirSync('src/listen/timings', { recursive: true });
const reads = await get(`${API}/reads`);
for (const r of RECITERS.filter(x => x.surahServer && (process.argv.length < 3 || process.argv.includes(x.id)))) {
  const read = reads.find(x => x.folder_url === r.surahServer);
  if (!read) { console.log(`${r.name}: no timings`); continue; }
  const out = {}, bad = [], todo = r.surahs ? [...r.surahs] : Array.from({ length: 114 }, (_, i) => i + 1);
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (todo.length) {
      const s = todo.shift(), n = core.surahs[s - 1][3];
      const list = (await get(`${API}?surah=${s}&read=${read.id}`)).filter(x => x.ayah > 0).sort((a, b) => a.ayah - b.ayah);
      const times = [...list.map(x => x.start_time), list.at(-1)?.end_time];
      // every verse, once, in order: otherwise the surah is left without timings
      if (list.length === n && list.every((x, i) => x.ayah === i + 1) && times.every((t, i) => Number.isInteger(t) && (!i || t > times[i - 1]))) out[s] = times;
      else bad.push(`${s} (${list.length}/${n})`);
    }
  }));
  const file = `src/listen/timings/${r.id}.json`;
  writeFileSync(file, '{\n' + Object.keys(out).map(s => `"${s}":${JSON.stringify(out[s])}`).join(',\n') + '\n}\n');
  console.log(`${r.name}: ${Object.keys(out).length} surahs${bad.length ? `, refused: ${bad.join(', ')}` : ''}`);
}
