// Mountains worn by water: thousands of drops run down a slope, cut gullies where they speed up and leave what they carried where they slow down.
import { W, D, clamp, lerp, random, noise } from './diorama.js';
/** sharp-crested noise, 0 to 1: the creases become ridges */
export const ridged = (x, y, n = 5) => { let s = 0, a = .5, w = 1, t = 0; for (; n--; a *= .5) { let v = 1 - Math.abs(noise(x, y) * 2 - 1); v *= v * w; w = clamp(v * 1.8, 0, 1); s += v * a; t += a; x = x * 2.07 + 11.3; y = y * 2.07 + 7.9; } return s / t; };
/** f(x, z): the height before. where(x, z): 0 keeps a spot as it is, 1 lets the water work. Gives the height after, and .gully(x, z): above 0 in hollows, below 0 on ribs. */
export function erode(f, { where = () => 1, drops = 42000, seed = 5, force = 1, step = .025, over = .2 } = {}) {
  const X = Math.round((W + over * 2) / step) + 1, Z = Math.round((D + over * 2) / step) + 1, h = new Float32Array(X * Z), can = new Float32Array(X * Z), rnd = random(seed), wx = i => i * step - W / 2 - over, wz = j => j * step - D / 2 - over;
  for (let j = 0; j < Z; j++) for (let i = 0; i < X; i++) { h[j * X + i] = f(wx(i), wz(j)) / step; can[j * X + i] = clamp(where(wx(i), wz(j)), 0, 1); }
  const first = h.slice(), brush = []; let sum = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const w = Math.max(0, 2.3 - Math.hypot(a, b)); if (w) { brush.push([a, b, w]); sum += w; } } brush.forEach(q => { q[2] /= sum; });
  for (let n = 0; n < drops; n++) {
    let x = 3 + rnd() * (X - 7), y = 3 + rnd() * (Z - 7), dx = 0, dy = 0, v = 1, water = 1, load = 0;
    for (let life = 0; life < 56; life++) {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, k = j * X + i, a = h[k], b = h[k + 1], c = h[k + X], d = h[k + X + 1], gx = (b - a) * (1 - w) + (d - c) * w, gy = (c - a) * (1 - u) + (d - b) * u, was = lerp(lerp(a, b, u), lerp(c, d, u), w);
      dx = dx * .12 - gx * .88; dy = dy * .12 - gy * .88; const l = Math.hypot(dx, dy); if (l < 1e-5) break; dx /= l; dy /= l; x += dx; y += dy; if (x < 3 || y < 3 || x > X - 4 || y > Z - 4) break;
      const I = Math.floor(x), J = Math.floor(y), U = x - I, V = y - J, q = J * X + I, now = lerp(lerp(h[q], h[q + 1], U), lerp(h[q + X], h[q + X + 1], U), V), fall = now - was, room = Math.max(-fall * v * water * .55 * force, .004);
      if (load > room || fall > 0) { const put = fall > 0 ? Math.min(fall, load) : (load - room) * .25; load -= put; h[k] += put * (1 - u) * (1 - w) * can[k]; h[k + 1] += put * u * (1 - w) * can[k + 1]; h[k + X] += put * (1 - u) * w * can[k + X]; h[k + X + 1] += put * u * w * can[k + X + 1]; }
      else { const take = Math.min((room - load) * .3, -fall * .5); for (const [p, r, e] of brush) { const m = (j + r) * X + i + p; h[m] -= take * e * can[m]; } load += take; }
      v = Math.min(3, Math.sqrt(Math.max(0, v * v - fall * .8))); water *= .975;
    }
  }
  const cup = new Float32Array(X * Z); for (let j = 3; j < Z - 3; j++) for (let i = 3; i < X - 3; i++) { const k = j * X + i; cup[k] = (h[k - 3] + h[k + 3] + h[k - 3 * X] + h[k + 3 * X] + h[k - 2 - 2 * X] + h[k + 2 + 2 * X] + h[k + 2 - 2 * X] + h[k - 2 + 2 * X]) / 8 - h[k]; }
  const read = (g, s) => (x, z) => { const a = clamp((x + W / 2 + over) / step, 0, X - 1.001), b = clamp((z + D / 2 + over) / step, 0, Z - 1.001), i = Math.floor(a), j = Math.floor(b), k = j * X + i; return lerp(lerp(g[k], g[k + 1], a - i), lerp(g[k + X], g[k + X + 1], a - i), b - j) * s; };
  return Object.assign(read(h, step), { gully: read(cup, 1), worn: (() => { for (let k = 0; k < h.length; k++) first[k] = h[k] - first[k]; return read(first, step); })() });
}
