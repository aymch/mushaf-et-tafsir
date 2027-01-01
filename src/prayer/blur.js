// The address of the user is nobody's business, not even the app's. No interface; tested by tests/logic.mjs.
export const HERE = 30; // metres: what the app itself works with, enough to tell how far a mosque is
export const AWAY = 1300; // what is kept on the phone, and sent to find the mosques: an area of more than 3 km², what Google Play calls approximate

/** The place, moved by `metres` at most: to the nearest crossing of a grid, always the same one (moved at random, several readings would give the real one away). */
export function blur({ lat, lng }, metres) {
  const step = metres * Math.SQRT2 / 111195, y = Math.round(lat / step) * step, across = step / Math.max(.01, Math.cos(y * Math.PI / 180));
  return { lat: y, lng: Math.round(lng / across) * across };
}
