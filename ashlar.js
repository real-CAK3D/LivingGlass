// Cut stone: battered blocks, stairs and pillars that join into one mesh, skinned by crust() with its courses.
import { Shape } from './shapes.js';
import { crust } from './crust.js';
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => a.map((v, i) => v - b[i]);
export class Stone extends Shape {
  constructor(rnd = Math.random) { super(); this.rnd = rnd; }
  /** four corners in order; out: a point the face looks away from */
  face(a, b, c, d, out, col) { let n = cross(sub(b, a), sub(c, a)); if (Math.hypot(...n) < 1e-12) n = cross(sub(c, a), sub(d, a)); const l = Math.hypot(...n) || 1, m = [0, 1, 2].map(i => (a[i] + b[i] + c[i] + d[i]) / 4 - out[i]), f = n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? -1 : 1, q = this.size; n = n.map(v => v / l * f); for (const p of [a, b, c, d]) this.point(p, n, col); f > 0 ? this.i.push(q, q + 1, q + 2, q, q + 2, q + 3) : this.i.push(q, q + 2, q + 1, q, q + 3, q + 2); }
  /** a block standing on y. slope: how far each side leans in at the top; rough: how crooked the corners are; under: seen from below too */
  block(x, y, z, w, h, d, col, { turn = 0, slope = 0, rough = 0, tilt = 0, under = false } = {}) { const c = Math.cos(turn), s = Math.sin(turn), r = () => (this.rnd() - .5) * 2 * rough, P = []; for (const [t, e] of [[0, 0], [1, slope]]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = i * (w / 2 - e) + r(), v = j * (d / 2 - e) + r(), k = t * h + (t ? r() + tilt * i * w / 2 : 0); P.push([x + u * c - v * s, y + k, z + u * s + v * c]); } const m = [x, y + h / 2, z]; for (const [a, b, g, k] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]) this.face(P[a], P[b], P[g], P[k], m, col); if (under) this.face(P[0], P[1], P[2], P[3], m, col); return this; }
  /** stairs that climb from (x, z) towards the angle turn */
  stairs(x, y, z, wide, run, rise, n, col, turn) { const c = Math.cos(turn), s = Math.sin(turn); for (let i = 0; i < n; i++) { const a = (i + .5) / n * run, h = (i + 1) / n * rise; this.block(x + c * a, y, z + s * a, run / n, h, wide, col, { turn }); } return this; }
  /** a leaning slab beside stairs */
  rail(x, y, z, thick, run, rise, up, col, turn) { const c = Math.cos(turn), s = Math.sin(turn), at = (a, b, h) => [x + c * a - s * b, y + h, z + s * a + c * b], b = thick / 2, m = at(run / 2, 0, rise * .3); const A = e => [at(-up, e, 0), at(run, e, 0), at(run, e, rise + up), at(0, e, up)]; const p = A(-b), q = A(b); this.face(...p, m, col); this.face(...[...q].reverse(), m, col); this.face(p[3], p[2], q[2], q[3], m, col); this.face(p[0], p[3], q[3], q[0], m, col); this.face(p[1], p[2], q[2], q[1], m, col); return this; }
  drum(x, y, z, r, h, col, sides = 12, top = r) { this.limb([[x, y, z], [x, y + h * .5, z], [x, y + h, z], [x, y + h + .0005, z]], [r, (r + top) / 2, top, .0005], col, { sides }); return this; }
}
export const stoneSkin = (T, { scale = 26, bump = .5, blotch = .5, rough = .92, ...more } = {}) => crust(new T.MeshStandardMaterial({ vertexColors: true, roughness: rough }), scale, bump, blotch, more);
export const lay = (d, group, s, mat) => { const o = new d.T.Mesh(s.geometry(d.T), mat); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); return o; };
