// The towns of the world, kept in the app (scripts/build_places.py): to name a position, and to find the town the user writes.
import { CITIES, distanceKm } from './cities.js';

let places = null;
export const loadTowns = () => (places ||= import('./data/places.json').then(m => readTowns(m.default)));
export const readTowns = data => Object.entries(data).flatMap(([cc, list]) => list.map((x, rank) => {
  const [name, lat, lng, region = '', other = ''] = x.split('|');
  return { cc, name, lat: lat / 100, lng: lng / 100, region, rank, names: other ? [name, ...other.split(';')] : [name] };
}));

// as people write: without accents, hyphens or apostrophes, « st » for « saint », and the usual spellings of Arabic letters
export const fold = s => s.toLowerCase().normalize('NFD').replace(/[\p{M}\u0640]/gu, '').replace(/[’'‘ʿʾʻ`´.()-]/g, ' ').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ı/g, 'i')
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte').replace(/\s+/g, ' ').trim();

// The whole name, then its beginning, then the beginning of one of its words. -1: not this one.
const SCORES = [(n, q) => n === q, (n, q) => n.startsWith(q), (n, q) => n.includes(' ' + q)];
/** The towns whose name matches what is written, the best first: { cc, id } for a city of the app's own list, else { cc, name, lat, lng, region }. */
export function findTowns(text, all, most = 40) {
  const q = fold(text), found = [];
  if (q.length < 2) return [];
  const match = names => {
    let best = null;
    for (const [i, n] of names.entries()) { const s = SCORES.findIndex(f => f(n, q)); if (s >= 0 && (!best || s < best.s)) best = { s, i }; }
    return best;
  };
  const own = CITIES.map(c => ({ c, names: [c.fr, c.en, c.ar].map(fold) }));
  for (const { c, names } of own) { const m = match(names); if (m) found.push({ s: m.s, rank: -1, town: { cc: c.cc, id: c.id } }); }
  for (const x of all) {
    x.folded ||= x.names.map(fold);
    const m = match(x.folded);
    if (!m || own.some(o => o.c.cc === x.cc && distanceKm(o.c.lat, o.c.lng, x.lat, x.lng) <= 8 && o.names.some(n => x.folded.includes(n)))) continue;
    found.push({ s: m.s, rank: x.rank, town: { cc: x.cc, name: x.names[m.i], lat: x.lat, lng: x.lng, region: x.region } });
  }
  return found.sort((a, b) => a.s - b.s || a.rank - b.rank).slice(0, most).map(x => x.town);
}
