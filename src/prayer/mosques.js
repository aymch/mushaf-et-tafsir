// Nearby mosques lookup via OpenStreetMap Overpass API (0 EUR/month, no API key required).
// Only invoked when the user explicitly opens the Mosques tab or taps Search.
import { distanceKm } from './cities.js';

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

export function formatDist(km) {
  if (km < 1) return `${Math.max(50, Math.round(km * 100) * 10)} m`;
  return `${km.toFixed(1).replace('.', ',')} km`;
}

function buildAddress(tags = {}) {
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ').trim();
  const city = [tags['addr:postcode'], tags['addr:city'] || tags['addr:town'] || tags['addr:village']].filter(Boolean).join(' ').trim();
  return [street, city].filter(Boolean).join(', ');
}

function distExactKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export async function findMosques(lat, lng, radiusKm = 5) {
  const around = Math.round(radiusKm * 1000);
  const query = `[out:json][timeout:15];(node["amenity"="place_of_worship"]["religion"="muslim"](around:${around},${lat},${lng});way["amenity"="place_of_worship"]["religion"="muslim"](around:${around},${lat},${lng});relation["amenity"="place_of_worship"]["religion"="muslim"](around:${around},${lat},${lng}););out center tags 80;`;

  let data = null;
  let lastErr = null;
  for (const url of ENDPOINTS) {
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: 'data=' + encodeURIComponent(query),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      data = await resp.json();
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!data) throw lastErr || new Error('Overpass unavailable');

  const seen = new Set();
  const list = [];
  for (const el of data.elements || []) {
    const mLat = el.lat ?? el.center?.lat;
    const mLng = el.lon ?? el.center?.lon;
    if (typeof mLat !== 'number' || typeof mLng !== 'number') continue;
    const tags = el.tags || {};
    const name = tags['name:fr'] && tags.name ? tags.name : (tags.name || tags['name:fr'] || tags['name:ar'] || tags['name:en'] || '');
    const key = `${Math.round(mLat * 10000)}:${Math.round(mLng * 10000)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const km = distExactKm(lat, lng, mLat, mLng);
    if (km > radiusKm + 0.5) continue;
    list.push({
      id: `${el.type}:${el.id}`,
      name,
      nameAr: tags['name:ar'] || '',
      address: buildAddress(tags),
      lat: mLat,
      lng: mLng,
      km,
      kmRound: distanceKm(lat, lng, mLat, mLng),
      mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${mLat},${mLng}`,
    });
  }
  return list.sort((a, b) => a.km - b.km);
}
