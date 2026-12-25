// Where is the user? Asked once from the phone, then followed; the name of the town is found on the device.
import { CITIES, distanceKm } from './cities.js';

let places = null;
const load = () => (places ||= import('./data/places.json').then(m => Object.entries(m.default).flatMap(([cc, list]) => list.map(x => {
  const [name, lat, lng] = x.split('|');
  return { cc, name, lat: lat / 100, lng: lng / 100 };
}))));
/** The nearest town: { cc, name } or { cc, id } for a city of the app's own list, which has its name in each language. Null far from everything. */
export async function townNear(lat, lng) {
  const near = list => {
    let best = null, d = Infinity; const w = Math.cos(lat * Math.PI / 180);
    for (const x of list) { const n = (x.lat - lat) ** 2 + ((x.lng - lng) * w) ** 2; if (n < d) { d = n; best = x; } }
    return best;
  };
  const town = near(await load()), city = near(CITIES);
  if (distanceKm(lat, lng, city.lat, city.lng) <= 3 || (town && distanceKm(town.lat, town.lng, city.lat, city.lng) <= 2)) return { cc: city.cc, id: city.id };
  return town && distanceKm(lat, lng, town.lat, town.lng) <= 40 ? { cc: town.cc, name: town.name } : null;
}

export const locate = () => new Promise((done, fail) => {
  if (!navigator.geolocation) { fail(new Error('no geolocation')); return; }
  navigator.geolocation.getCurrentPosition(p => done({ lat: p.coords.latitude, lng: p.coords.longitude }), fail, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
});
