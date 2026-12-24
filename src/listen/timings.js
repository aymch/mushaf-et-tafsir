// Where each verse starts in the recordings that have one file for the whole surah.
// timings/*.json comes from mp3quran.net through scripts/build_timings.mjs: never edited by hand.
const files = import.meta.glob('./timings/*.json', { import: 'default' }), known = {};

export async function loadTimings(r) {
  const file = files[`./timings/${r.id}.json`];
  if (file) known[r.id] ??= await file();
}
// milliseconds: the start of each verse, then the end of the last one; null if unknown or not loaded yet
export const timingsOf = (r, s) => known[r.id]?.[s] || null;
