// Mosques nearby, from two sources put together (merge.js): the list kept in the app (scripts/build_mosques.py) and
// OpenStreetMap, asked through the Overpass API. Only when the user opens the "Mosques" tab.
import { mergeMosques } from './merge.js';

const TILES = import.meta.glob('./data/mosques/*.json', { import: 'default' });
const TILE = 5; // degrees, as in build_mosques.py
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

/** sharp: false when the place of the user is only known to a kilometre or two; then whole kilometres, no more than what is known. */
export function formatDist(km, sharp = true) {
  if (!sharp) return km < 1 ? '< 1 km' : `${Math.round(km)} km`;
  if (km < 1) return `${Math.max(50, Math.round(km * 100) * 10)} m`;
  return `${km.toFixed(1).replace('.', ',')} km`;
}

/** Those of the app, found without a connection. */
async function known(lat, lng, radius) {
  const dLat = radius / 111, dLng = radius / (111 * Math.max(.1, Math.cos(lat * Math.PI / 180))), names = new Set();
  for (const y of [lat - dLat, lat + dLat]) for (const x of [lng - dLng, lng + dLng]) names.add(`./data/mosques/${Math.floor(y / TILE)}_${Math.floor(x / TILE)}.json`);
  const rows = (await Promise.all([...names].filter(n => TILES[n]).map(n => TILES[n]()))).flat();
  return rows.map(r => {
    const [name, y, x, address] = r.split('|');
    return { name, lat: y / 1e4, lng: x / 1e4, address, guess: !address.includes(',') };
  }).filter(m => Math.abs(m.lat - lat) <= dLat && Math.abs(m.lng - lng) <= dLng);
}

function buildAddress(tags) {
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ').trim();
  const city = [tags['addr:postcode'], tags['addr:city'] || tags['addr:town'] || tags['addr:village']].filter(Boolean).join(' ').trim();
  return [street, city].filter(Boolean).join(', ');
}
// The first service is most often the only one asked; the next one, when it fails or is slow: nobody waits for a service that is down.
function ask(query) {
  const all = new AbortController(), wake = [], over = setTimeout(() => all.abort(), 30000);
  return Promise.any(ENDPOINTS.map(async (url, i) => {
    if (i) await new Promise(go => { wake[i] = go; setTimeout(go, i * 7000); });
    if (all.signal.aborted) throw new Error('too late');
    try {
      const answer = await fetch(url, {
        method: 'POST', signal: all.signal,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: 'data=' + encodeURIComponent(query),
      });
      if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
      return await answer.json();
    } catch (e) { wake[i + 1]?.(); throw e; }
  })).finally(() => { clearTimeout(over); all.abort(); });
}
async function openStreetMap(lat, lng, radius) {
  // the exact place stays on the phone: it is sent to a kilometre or so, and the circle is wider by as much
  const around = `(around:${(radius + 1) * 1000},${lat.toFixed(2)},${lng.toFixed(2)})`;
  // no small limit: the answer is not sorted by distance, the nearest ones could be left out
  const query = `[out:json][timeout:20];(nwr["amenity"="place_of_worship"]["religion"="muslim"]${around};nwr["building"="mosque"]${around};);out center tags 3000;`;
  const { elements = [] } = await ask(query);
  return elements.map(({ tags = {}, ...x }) => ({
    name: tags.name || tags['name:fr'] || tags['name:ar'] || tags['name:en'] || '', address: buildAddress(tags), lat: x.lat ?? x.center?.lat, lng: x.lon ?? x.center?.lon,
  })).filter(m => typeof m.lat === 'number' && typeof m.lng === 'number').sort((a, b) => !a.name - !b.name);
}

/** paint(list, state) is called twice: with the list of the app ('wait'), then with both ('done'), or 'offline' if OpenStreetMap did not answer. */
export async function findMosques(lat, lng, radius, paint) {
  const mine = await known(lat, lng, radius).catch(e => { console.warn(e); return []; });
  const list = mergeMosques([mine], lat, lng, radius);
  paint(list, 'wait');
  try { paint(mergeMosques([await openStreetMap(lat, lng, radius), mine], lat, lng, radius), 'done'); } catch (e) { console.warn(e); paint(list, 'offline'); }
}
