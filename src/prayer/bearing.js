// Directions, for the Qibla: angles, the compass of the phone and the sun. No interface; tested by tests/logic.mjs.
const RAD = Math.PI / 180;
export const round = deg => ((deg % 360) + 360) % 360;
/** From one direction to another, by the short way: to the right if positive, -180 to 180. */
export const turn = (from, to) => round(to - from + 180) - 180;

/**
 * Where the phone points. up: the top of the screen, back: what is behind it, both as [east, north] parts of a length of 1.
 * Held flat, the top of the screen counts; held upright, as for a photo, what is in front of the reader.
 */
export function pointing(up, back, upright = false) {
  const now = Math.hypot(...up) < (upright ? .6 : .45), [east, north] = now ? back : up;
  return { heading: round(Math.atan2(east, north) / RAD), upright: now };
}
/** The same two directions from the angles given by a browser; side: how the screen is turned, 0, 90, 180 or 270. */
export function fromAngles(alpha, beta, gamma, side = 0) {
  const [ca, cb, cg] = [alpha, beta, gamma].map(x => Math.cos(x * RAD)), [sa, sb, sg] = [alpha, beta, gamma].map(x => Math.sin(x * RAD));
  const x = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg], y = [-sa * cb, ca * cb], c = Math.cos(side * RAD), s = Math.sin(side * RAD);
  return { up: [0, 1].map(i => y[i] * c + x[i] * s), back: [-ca * sg - sa * sb * cg, -sa * sg + ca * sb * cg] };
}

/** One step towards a new heading: small shakes are smoothed out, a real turn is followed at once. ms: since the last step. */
export function follow(shown, heading, ms) {
  const gap = turn(shown, heading), slow = Math.abs(gap) > 12 ? 60 : 60 + 240 * (1 - Math.abs(gap) / 12);
  return round(shown + gap * (1 - Math.exp(-ms / slow)));
}

/**
 * How far the compass can be trusted: 'good', 'fair', 'bad' (to calibrate), 'metal' (a magnet or metal nearby), or null if the phone does not say.
 * status: 0 to 3, given by Android; error: degrees, given by the phone; strength: of the field measured, and expected here (microteslas).
 */
export function trust({ status = null, error = null, strength = null }, expected) {
  const off = strength ? Math.abs(strength - expected) / expected : 0;
  if (off > .4) return 'metal';
  if ((status !== null && status < 2) || error > 25) return 'bad';
  if (status === null && error === null) return null;
  return status === 2 || error > 12 || off > .25 ? 'fair' : 'good';
}

/** Where the sun is: { azimuth: degrees from the true north, height: degrees above the horizon }. Right to a tenth of a degree. */
export function sunAt(date, lat, lng) {
  const d = date / 864e5 - 10957.5, mean = (357.529 + .98560028 * d) * RAD, l = 280.459 + .98564736 * d;
  const long = (l + 1.915 * Math.sin(mean) + .02 * Math.sin(2 * mean)) * RAD, tilt = (23.439 - 36e-8 * d) * RAD;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(long), Math.cos(long)), dec = Math.asin(Math.sin(tilt) * Math.sin(long));
  const hour = (280.46061837 + 360.98564736629 * d + lng) * RAD - ra, phi = lat * RAD;
  return {
    azimuth: round(Math.atan2(-Math.sin(hour) * Math.cos(dec), Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.cos(hour) * Math.sin(phi)) / RAD),
    height: Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hour)) / RAD,
  };
}
