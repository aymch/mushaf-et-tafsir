// World Magnetic Model WMM2025 (NOAA and British Geological Survey, public domain, docs/DROITS.md): how far the north of a compass is from
// the true north, anywhere on Earth. Good from 2025 to 2030: then take the coefficients of the next one, from
// https://www.ncei.noaa.gov/products/world-magnetic-model
const EPOCH = 2025, DEGREE = 12;
// g, h and what they change by in a year, for n = 1 to 12 and m = 0 to n
const FIELD = [
  [-29351.8, 0, 12, 0], [-1410.8, 4545.4, 9.7, -21.5], [-2556.6, 0, -11.6, 0], [2951.1, -3133.6, -5.2, -27.7], [1649.3, -815.1, -8, -12.1],
  [1361, 0, -1.3, 0], [-2404.1, -56.6, -4.2, 4], [1243.8, 237.5, 0.4, -0.3], [453.6, -549.5, -15.6, -4.1], [895, 0, -1.6, 0],
  [799.5, 278.6, -2.4, -1.1], [55.7, -133.9, -6, 4.1], [-281.1, 212, 5.6, 1.6], [12.1, -375.6, -7, -4.4], [-233.2, 0, 0.6, 0],
  [368.9, 45.4, 1.4, -0.5], [187.2, 220.2, 0, 2.2], [-138.7, -122.9, 0.6, 0.4], [-142, 43, 2.2, 1.7], [20.9, 106.1, 0.9, 1.9], [64.4, 0, -0.2, 0],
  [63.8, -18.4, -0.4, 0.3], [76.9, 16.8, 0.9, -1.6], [-115.7, 48.8, 1.2, -0.4], [-40.9, -59.8, -0.9, 0.9], [14.9, 10.9, 0.3, 0.7],
  [-60.7, 72.7, 0.9, 0.9], [79.5, 0, 0, 0], [-77, -48.9, -0.1, 0.6], [-8.8, -14.4, -0.1, 0.5], [59.3, -1, 0.5, -0.8], [15.8, 23.4, -0.1, 0],
  [2.5, -7.4, -0.8, -1], [-11.1, -25.1, -0.8, 0.6], [14.2, -2.3, 0.8, -0.2], [23.2, 0, -0.1, 0], [10.8, 7.1, 0.2, -0.2], [-17.5, -12.6, 0, 0.5],
  [2, 11.4, 0.5, -0.4], [-21.7, -9.7, -0.1, 0.4], [16.9, 12.7, 0.3, -0.5], [15, 0.7, 0.2, -0.6], [-16.8, -5.2, 0, 0.3], [0.9, 3.9, 0.2, 0.2],
  [4.6, 0, 0, 0], [7.8, -24.8, -0.1, -0.3], [3, 12.2, 0.1, 0.3], [-0.2, 8.3, 0.3, -0.3], [-2.5, -3.3, -0.3, 0.3], [-13.1, -5.2, 0, 0.2],
  [2.4, 7.2, 0.3, -0.1], [8.6, -0.6, -0.1, -0.2], [-8.7, 0.8, 0.1, 0.4], [-12.9, 10, -0.1, 0.1], [-1.3, 0, 0.1, 0], [-6.4, 3.3, 0, 0],
  [0.2, 0, 0.1, 0], [2, 2.4, 0.1, -0.2], [-1, 5.3, 0, 0.1], [-0.6, -9.1, -0.3, -0.1], [-0.9, 0.4, 0, 0.1], [1.5, -4.2, -0.1, 0],
  [0.9, -3.8, -0.1, -0.1], [-2.7, 0.9, 0, 0.2], [-3.9, -9.1, 0, 0], [2.9, 0, 0, 0], [-1.5, 0, 0, 0], [-2.5, 2.9, 0, 0.1], [2.4, -0.6, 0, 0],
  [-0.6, 0.2, 0, 0.1], [-0.1, 0.5, -0.1, 0], [-0.6, -0.3, 0, 0], [-0.1, -1.2, 0, 0.1], [1.1, -1.7, -0.1, 0], [-1, -2.9, -0.1, 0],
  [-0.2, -1.8, -0.1, 0], [2.6, -2.3, -0.1, 0], [-2, 0, 0, 0], [-0.2, -1.3, 0, 0], [0.3, 0.7, 0, 0], [1.2, 1, 0, -0.1], [-1.3, -1.4, 0, 0.1],
  [0.6, 0, 0, 0], [0.6, 0.6, 0.1, 0], [0.5, -0.1, 0, 0], [-0.1, 0.8, 0, 0], [-0.4, 0.1, 0, 0], [-0.2, -1, -0.1, 0], [-1.3, 0.1, 0, 0],
  [-0.7, 0.2, -0.1, -0.1],
];
const RAD = Math.PI / 180;

/** { declination, strength }: degrees, east of the true north if positive, and microteslas; height in km. */
export function magnetism(lat, lng, date = new Date(), height = 0) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1), years = date.getUTCFullYear() + (date - start) / (Date.UTC(date.getUTCFullYear() + 1, 0, 1) - start) - EPOCH;
  // from the ellipsoid of the maps (WGS 84) to the centre of the Earth
  const phi = lat * RAD, lambda = lng * RAD, e2 = .00669437999014, rc = 6378.137 / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const p = (rc + height) * Math.cos(phi), z = (rc * (1 - e2) + height) * Math.sin(phi), r = Math.hypot(p, z), low = Math.asin(z / r);
  const sin = Math.sin(low), cos = Math.max(1e-10, Math.cos(low)), P = [[1]], dP = [[0]];
  let x = 0, y = 0, down = 0;
  for (let n = 1, i = 0; n <= DEGREE; n++) {
    P[n] = []; dP[n] = [];
    const far = (6371.2 / r) ** (n + 2);
    for (let m = 0; m <= n; m++, i++) {
      // Legendre functions, Schmidt's way, and their slope towards the north
      if (m === n) {
        const k = n === 1 ? 1 : Math.sqrt(1 - 1 / (2 * n));
        P[n][m] = k * cos * P[n - 1][m - 1]; dP[n][m] = k * (cos * dP[n - 1][m - 1] - sin * P[n - 1][m - 1]);
      } else {
        const k = Math.sqrt(n * n - m * m), a = (2 * n - 1) / k, b = Math.sqrt((n - 1) ** 2 - m * m) / k;
        P[n][m] = a * sin * P[n - 1][m] - b * (P[n - 2]?.[m] ?? 0); dP[n][m] = a * (sin * dP[n - 1][m] + cos * P[n - 1][m]) - b * (dP[n - 2]?.[m] ?? 0);
      }
      const [g0, h0, dg, dh] = FIELD[i], g = g0 + years * dg, h = h0 + years * dh, c = Math.cos(m * lambda), s = Math.sin(m * lambda);
      x -= far * (g * c + h * s) * dP[n][m];
      y += far * m * (g * s - h * c) * P[n][m] / cos;
      down -= far * (n + 1) * (g * c + h * s) * P[n][m];
    }
  }
  const tilt = low - phi, north = x * Math.cos(tilt) - down * Math.sin(tilt);
  return { declination: Math.atan2(y, north) / RAD, strength: Math.hypot(x, y, down) / 1000 };
}
