// Simple pieces for things drawn in metres: faces, blocks, flat shapes with a thickness and round bars. kind says how the scene's material treats them (see FACADE in diorama.js).
import { Solid } from './diorama.js';
const { sin, cos, PI, hypot } = Math, TAU = PI * 2;
export const flat = kind => [0, 0, kind];
export const face = (s, a, b, c, d, col, kind = 0) => { const w = flat(kind); s.quad(a, b, c, d, col, w, w, w, w); };
export const box = (s, x, y, z, w, h, d, col, kind = 0) => { const [x0, x1, y0, y1, z0, z1] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2], P = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0]; for (const [a, b, c, e] of [[[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]]) face(s, P(...a), P(...b), P(...c), P(...e), col, kind); };
/** a flat shape seen from the side, [x, y] points, as thick as z0 to z1 */
export function plate(s, ring, z0, z1, col, kind = 0) {
  const V = Solid.T.Vector2, w = flat(kind); let area = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) ring = [...ring].reverse();
  for (const f of Solid.T.ShapeUtils.triangulateShape(ring.map(p => new V(...p)), [])) { const [a, b, c] = f.map(i => ring[i]); s.tri([...a, z1], [...b, z1], [...c, z1], col, w); s.tri([...a, z0], [...c, z0], [...b, z0], col, w); }
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; face(s, [...p, z1], [...p, z0], [...q, z0], [...q, z1], col, kind); });
}
/** a round bar from a to b */
export function rod(s, a, b, r, col, sides = 8, kind = 0, r1 = r) {
  const d = b.map((v, i) => v - a[i]), l = hypot(...d) || 1, u = d.map(v => v / l), t = Math.abs(u[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]], k = hypot(...x); for (let i = 0; i < 3; i++) x[i] /= k;
  const y = [u[1] * x[2] - u[2] * x[1], u[2] * x[0] - u[0] * x[2], u[0] * x[1] - u[1] * x[0]], P = (p, q, e) => p.map((v, i) => v + (x[i] * cos(q) + y[i] * sin(q)) * e), w = flat(kind);
  for (let i = 0; i < sides; i++) { const p = i / sides * TAU, q = (i + 1) / sides * TAU; face(s, P(a, p, r), P(a, q, r), P(b, q, r1), P(b, p, r1), col, kind); s.tri(a, P(a, q, r), P(a, p, r), col, w); s.tri(b, P(b, p, r1), P(b, q, r1), col, w); }
}
