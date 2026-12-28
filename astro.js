// Where things in the sky really are: sun, moon, planets, stars and satellites, seen from one spot at one moment. All worked out on the device.
const R = Math.PI / 180, S = d => Math.sin(d * R), C = d => Math.cos(d * R), turn = d => (d % 360 + 360) % 360, J2000 = 946728000000;   // ms at 2000-01-01 12:00
const cy = ms => (ms - J2000) / 864e5 / 36525;
export const siderealTime = ms => turn(280.46061837 + 360.98564736629 * (ms - J2000) / 864e5);

/** Right ascension and declination (of date, degrees) to [altitude, compass bearing] for a spot { lat, lon }. */
export function look([ra, dec], ms, at) {
  const h = siderealTime(ms) + at.lon - ra, y = S(dec) * S(at.lat) + C(dec) * C(at.lat) * C(h);
  return [Math.asin(Math.max(-1, Math.min(1, y))) / R, turn(Math.atan2(-C(dec) * S(h), S(dec) * C(at.lat) - C(dec) * C(h) * S(at.lat)) / R)];
}
/** Altitude and bearing to a direction in the glass: x east, y up, z south. */
export const aim = ([alt, az]) => [C(alt) * S(az), S(alt), -C(alt) * C(az)];
const equator = (lon, lat, T) => { const e = 23.4393 - .013 * T; return [turn(Math.atan2(S(lon) * C(e) - Math.tan(lat * R) * S(e), C(lon)) / R), Math.asin(S(lat) * C(e) + C(lat) * S(e) * S(lon)) / R]; };
/** Star positions are listed for the year 2000; this moves them to the current date. */
export function toDate([ra, dec], ms) { const y = cy(ms) * 100; return [ra + y * (46.124 + 20.043 * S(ra) * Math.tan(dec * R)) / 3600, dec + y * 20.043 * C(ra) / 3600]; }

export function sun(ms) { const T = cy(ms), g = 357.529 + 35999.05 * T, lon = 280.459 + 36000.77 * T + 1.915 * S(g) + .02 * S(2 * g); return { lon: turn(lon), at: equator(lon, 0, T) }; }
export function moon(ms) {
  const T = cy(ms), a = 135 + 477198.87 * T, b = 259.3 - 413335.36 * T, c = 235.7 + 890534.22 * T, d = 269.9 + 954397.74 * T;
  const lon = turn(218.32 + 481267.881 * T + 6.29 * S(a) - 1.27 * S(b) + .66 * S(c) + .21 * S(d) - .19 * S(357.5 + 35999.05 * T) - .11 * S(186.5 + 966404.03 * T));
  const lat = 5.13 * S(93.3 + 483202.02 * T) + .28 * S(228.2 + 960400.89 * T) - .28 * S(318.3 + 6003.15 * T) - .17 * S(217.6 - 407332.21 * T);
  const wide = .9508 + .0518 * C(a) + .0095 * C(b) + .0078 * C(c) + .0028 * C(d), age = turn(lon - sun(ms).lon);   // age: 0 new, 90 first quarter, 180 full
  return { at: equator(lon, lat, T), wide, age, lit: (1 - C(age) * C(lat)) / 2, name: ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'][Math.floor(turn(age + 22.5) / 45)] };
}
export const lowered = ([alt, az], wide) => [alt - wide * C(alt), az];   // the moon is close enough to look lower than it would from the middle of the Earth

// Orbits of the planets (Standish, JPL): size, eccentricity, tilt, longitude, perihelion, node, each with its change per century.
const ORBITS = {
  Mercury: [.38709927, .20563593, .00001906, 7.00497902, -.00594749, 252.2503235, 149472.67411175, 77.45779628, .16047689, 48.33076593, -.12534081, -.2],
  Venus: [.72333566, .00677672, -.00004107, 3.39467605, -.0007889, 181.9790995, 58517.81538729, 131.60246718, .00268329, 76.67984255, -.27769418, -4.2],
  Earth: [1.00000261, .01671123, -.00004392, -.00001531, -.01294668, 100.46457166, 35999.37244981, 102.93768193, .32327364, 0, 0, 0],
  Mars: [1.52371034, .0933941, .00007882, 1.84969142, -.00813131, -4.55343205, 19140.30268499, -23.94362959, .44441088, 49.55953891, -.29257343, 0],
  Jupiter: [5.202887, .04838624, -.00013253, 1.30439695, -.00183714, 34.39644051, 3034.74612775, 14.72847983, .21252668, 100.47390909, .20469106, -2.3],
  Saturn: [9.53667594, .05386179, -.00050991, 2.48599187, .00193609, 49.95424423, 1222.49362201, 92.59887831, -.41897216, 113.66242448, -.28867794, .7],
};
function around([a, e0, e1, i0, i1, l0, l1, w0, w1, n0, n1], T) {
  const e = e0 + e1 * T, i = i0 + i1 * T, w = w0 + w1 * T, n = n0 + n1 * T, M = turn(l0 + l1 * T - w) * R; let E = M; for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), p = w - n;
  return [(C(p) * C(n) - S(p) * S(n) * C(i)) * x + (-S(p) * C(n) - C(p) * S(n) * C(i)) * y, (C(p) * S(n) + S(p) * C(n) * C(i)) * x + (-S(p) * S(n) + C(p) * C(n) * C(i)) * y, S(p) * S(i) * x + C(p) * S(i) * y];
}
export function planets(ms) {
  const T = cy(ms), home = around(ORBITS.Earth, T);
  return Object.keys(ORBITS).filter(k => k !== 'Earth').map(name => {
    const p = around(ORBITS[name], T), v = p.map((q, k) => q - home[k]), r = Math.hypot(...p), d = Math.hypot(...v), e = 23.43928, y = v[1] * C(e) - v[2] * S(e), z = v[1] * S(e) + v[2] * C(e);
    const mag = name === 'Mars' ? -1.52 + 5 * Math.log10(r * d) + .016 * Math.acos(Math.max(-1, Math.min(1, (r * r + d * d - 1) / (2 * r * d)))) / R : ORBITS[name][11];
    return { name, at: toDate([turn(Math.atan2(y, v[0]) / R), Math.asin(z / d) / R], ms), mag };
  });
}

// ---------- satellites ----------
const KE = .07436691613, J2 = 1.08262668e-3, K2 = J2 / 2, RE = 6378.137, TAU = Math.PI * 2;
/** One orbit from the public list: name, id, epoch, turns a day, eccentricity, tilt, node, perigee, anomaly, drag. */
export function orbit([name, id, epoch, turns, e, i, node, peri, anomaly, drag]) {
  const n0 = turns * TAU / 1440, c = C(i), s = S(i), q = 1.5 * K2 * (3 * c * c - 1) / (1 - e * e) ** 1.5, a1 = (KE / n0) ** (2 / 3), d1 = q / a1 ** 2, a0 = a1 * (1 - d1 / 3 - d1 * d1 - 134 / 81 * d1 ** 3), n = n0 / (1 + q / a0 ** 2), a = (KE / n) ** (2 / 3), p = a * (1 - e * e), f = 1.5 * J2 / p ** 2 * n;
  return { name, id, turns, t0: Date.parse(epoch + 'Z'), n0, a, e, c, s, i: i * R, node: node * R, peri: peri * R, m: anomaly * R, dNode: -f * c, dPeri: f / 2 * (5 * c * c - 1), drag: drag * TAU / 1440 / 1440 };
}
/** Position in km, in the frame of the stars. Follows the standard satellite model's main terms; good to about 10 km for a fresh orbit. */
export function fly(o, ms) {
  const t = (ms - o.t0) / 6e4, e = o.e, M = (o.m + o.n0 * t + o.drag * t * t) % TAU, w = o.peri + o.dPeri * t; let E = M; for (let k = 0; k < (e > .05 ? 8 : 3); k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const a = o.a * (o.n0 / (o.n0 + 2 * o.drag * t)) ** (2 / 3), r0 = a * (1 - e * Math.cos(E)), v = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(E), Math.cos(E) - e), u0 = v + w, p = a * (1 - e * e), g = K2 / p, h = g / p, s2 = Math.sin(2 * u0), c2 = Math.cos(2 * u0), cc = o.c * o.c;
  const r = (r0 * (1 - 1.5 * h * Math.sqrt(1 - e * e) * (3 * cc - 1)) + .5 * g * (1 - cc) * c2) * RE, u = u0 - .25 * h * (7 * cc - 1) * s2, N = o.node + o.dNode * t + 1.5 * h * o.c * s2, I = o.i + 1.5 * h * o.c * o.s * c2, cu = Math.cos(u), su = Math.sin(u), cn = Math.cos(N), sn = Math.sin(N), ci = Math.cos(I);
  return [r * (cn * cu - sn * su * ci), r * (sn * cu + cn * su * ci), r * su * Math.sin(I)];
}
/** A watcher on the ground, ready to look at many satellites at one moment. */
export function watcher(ms, at) {
  const th = siderealTime(ms) + at.lon, f = 1 / 298.257, q = 1 / Math.sqrt(C(at.lat) ** 2 + (1 - f) ** 2 * S(at.lat) ** 2), x = RE * q * C(at.lat), z = RE * (1 - f) ** 2 * q * S(at.lat), P = [x * C(th), x * S(th), z];
  const up = [C(at.lat) * C(th), C(at.lat) * S(th), S(at.lat)], east = [-S(th), C(th), 0], north = [-S(at.lat) * C(th), -S(at.lat) * S(th), C(at.lat)], [ra, dec] = sun(ms).at, L = [C(dec) * C(ra), C(dec) * S(ra), S(dec)];
  return p => { const v = [p[0] - P[0], p[1] - P[1], p[2] - P[2]], d = Math.hypot(...v), dot = k => (v[0] * k[0] + v[1] * k[1] + v[2] * k[2]) / d, y = dot(up), along = p[0] * L[0] + p[1] * L[1] + p[2] * L[2]; return { dir: [dot(east), y, -dot(north)], alt: Math.asin(y) / R, far: d, sunlit: along > 0 || Math.hypot(p[0] - along * L[0], p[1] - along * L[1], p[2] - along * L[2]) > 6390 }; };
}
export const height = p => Math.hypot(...p) - 6371;
export const compass = az => ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(turn(az) / 45) % 8];
export const bearing = ([x, , z]) => turn(Math.atan2(x, -z) / R);
