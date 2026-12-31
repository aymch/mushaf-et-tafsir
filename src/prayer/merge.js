// Puts together the mosques of several sources, each one once. No interface; tested by tests/logic.mjs.
const RAD = Math.PI / 180;
export function kmBetween(lat1, lng1, lat2, lng2) {
  const a = Math.sin((lat2 - lat1) * RAD / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin((lng2 - lng1) * RAD / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}
// what names one mosque among others: without these words
const COMMON = new Set('mosquee mosque masjid mesquita mezquita moschee moskee moschea cami camii grande grand great central centrale centre center centro islamique islamic islamico association associations culturelle cultuelle cultural musulmane musulmans muslim muslims community jami jamia jame the des les del von and'.split(' '));
const words = name => (name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2 && !COMMON.has(w));

/**
 * The mosques within `radius` km of a point, the nearest first. lists: the most reliable source first, its place and its name are kept.
 * The same one: within 100 m, or within 400 m with a word of its name in common (the sources do not put it on the same spot).
 * Also further away, with the same name, if its place is a guess (`guess`: in the list of the app, an address that is only a town):
 * the Great Mosque of Paris was shown twice, 5 km apart.
 */
export function mergeMosques(lists, lat, lng, radius) {
  const out = [];
  for (const m of lists.flat()) {
    const km = kmBetween(lat, lng, m.lat, m.lng);
    const own = words(m.name), guess = m.guess && own.length > 0;
    const same = out.find(x => { const d = kmBetween(x.lat, x.lng, m.lat, m.lng); return d <= .1 || (d <= .4 && own.some(w => x.words.includes(w))) || (guess && !x.guess && d <= 6 && own.every(w => x.words.includes(w))); });
    if (!same) { out.push({ ...m, km, words: own }); continue; }
    if (!same.name) { same.name = m.name; same.words = own; }
    same.address ||= m.address;
  }
  return out.filter(m => m.km <= radius).sort((a, b) => a.km - b.km).map(({ name, address, lat: y, lng: x, km }) => ({ name, address, lat: y, lng: x, km }));
}
