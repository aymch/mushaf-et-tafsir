// Where is the user? Asked once from the phone, then followed; the name of the town is found on the device.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { CITIES, distanceKm } from './cities.js';
import { loadTowns } from './towns.js';
import { HERE, blur } from './blur.js';

/** The nearest town: { cc, name } or { cc, id } for a city of the app's own list, which has its name in each language. Null far from everything. */
export async function townNear(lat, lng) {
  const near = list => {
    let best = null, d = Infinity; const w = Math.cos(lat * Math.PI / 180);
    for (const x of list) { const n = (x.lat - lat) ** 2 + ((x.lng - lng) * w) ** 2; if (n < d) { d = n; best = x; } }
    return best;
  };
  const town = near(await loadTowns()), city = near(CITIES);
  if (distanceKm(lat, lng, city.lat, city.lng) <= 3 || (town && distanceKm(town.lat, town.lng, city.lat, city.lng) <= 2)) return { cc: city.cc, id: city.id };
  return town && distanceKm(lat, lng, town.lat, town.lng) <= 40 ? { cc: town.cc, name: town.name } : null;
}

const Place = registerPlugin('Place'); // PlacePlugin.java
const onAndroid = () => Capacitor.getPlatform() === 'android';
/** The position to 30 m (blur.js), { lat, lng, accuracy } in metres, known for `minutes` at most. exact: worth waiting a few seconds more for a sharper one,
 * if the user allowed it. Fails with a code: 'DENIED', 'OFF' (location switched off on the phone, Android only) or 'TIMEOUT'. */
export async function locate(minutes = 30, exact = false) {
  const found = await find(minutes, exact);
  return { ...blur(found, HERE), accuracy: found.accuracy };
}
const find = (minutes, exact) => onAndroid() ? Place.find({ minutes, exact }) : new Promise((done, fail) => {
  const say = code => fail(Object.assign(new Error('no position'), { code }));
  if (!navigator.geolocation) { say('DENIED'); return; }
  navigator.geolocation.getCurrentPosition(p => done({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }), e => say(e.code === 1 ? 'DENIED' : 'TIMEOUT'), { enableHighAccuracy: exact, timeout: 15000, maximumAge: Math.min(10, minutes) * 60000 });
});
/** Opens the settings of the phone where this can be put right; false where the app cannot. */
export const openPlaceSettings = why => onAndroid() && (Place.settings({ why }).catch(e => console.warn(e)), true);
