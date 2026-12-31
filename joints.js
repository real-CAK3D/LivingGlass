// Bodies with joints that are worked out from where the feet and hands have to be: shared by fighters.js (people) and lions.js.
// A frame is nine numbers: where the x, y and z of a bone point. Nothing here leaves rubbish behind while it runs.
import { smooth, lerp } from './diorama.js';
const { sin, cos, PI, min, max, sqrt, hypot, atan2, abs } = Math;
export const TAU = PI * 2, RAD = PI / 180;

const ring = Array.from({ length: 1024 }, () => new Float64Array(3)); let turnOf = 0;
/** a short-lived vector: good for the sum at hand, not for keeping */
export const v3 = (x, y, z) => { const o = ring[turnOf = (turnOf + 1) & 1023]; o[0] = x; o[1] = y; o[2] = z; return o; };
export const add = (a, b, k = 1) => v3(a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k), sub = (a, b) => v3(a[0] - b[0], a[1] - b[1], a[2] - b[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => v3(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]), unit = a => { const l = sqrt(dot(a, a)) || 1; return v3(a[0] / l, a[1] / l, a[2] / l); }, off = (a, n) => add(a, n, -dot(a, n));
export const frame = () => Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1), IDENT = frame(), copy = (o, m) => { for (let i = 0; i < 9; i++) o[i] = m[i]; return o; };
export const go = (m, v) => v3(m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]);
export const axes = (o, x, y, z) => { for (let i = 0; i < 3; i++) { o[i] = x[i]; o[3 + i] = y[i]; o[6 + i] = z[i]; } return o; };
const spin = (m, a, b, r) => { const c = cos(r), s = sin(r); for (let i = 0; i < 3; i++) { const p = m[a + i], q = m[b + i]; m[a + i] = p * c + q * s; m[b + i] = q * c - p * s; } return m; };
/** turns a frame round its own x (nodding forward), y (to its left) or z, in degrees */
export const rx = (m, d) => spin(m, 3, 6, d * RAD), ry = (m, d) => spin(m, 6, 0, d * RAD), rz = (m, d) => spin(m, 0, 3, d * RAD);
/** a part of the way from one frame to another */
export const between = (o, a, b, k) => { const y = unit(v3(lerp(a[3], b[3], k), lerp(a[4], b[4], k), lerp(a[5], b[5], k))), z = unit(off(v3(lerp(a[6], b[6], k), lerp(a[7], b[7], k), lerp(a[8], b[8], k)), y)); return axes(o, cross(y, z), y, z); };
/** turns a frame by the shortest way that takes direction a to direction b (both of length 1) */
export function aim(m, a, b) { const x = cross(a, b), c = dot(a, b), k = 1 / max(.02, 1 + c); for (let i = 0; i < 9; i += 3) { const p = v3(m[i], m[i + 1], m[i + 2]), d = dot(x, p) * k, q = cross(x, p); for (let e = 0; e < 3; e++) m[i + e] = p[e] * c + q[e] + x[e] * d; } return m; }
export const wrap = a => atan2(sin(a), cos(a));

/** the middle joint (JOINT) and the end (END) of two bones of length a and b from p towards q, bending towards pole. Returns how far short they fall */
export const JOINT = new Float64Array(3), END = new Float64Array(3);
export function reach(p, q, a, b, pole) { const d = sub(q, p), l0 = sqrt(dot(d, d)) || 1e-6, l = max(abs(a - b) * 1.02, min(l0, (a + b) * .9985)), u = v3(d[0] / l0, d[1] / l0, d[2] / l0), m = (a * a - b * b + l * l) / (2 * l), h = sqrt(max(0, a * a - m * m)), w = unit(off(pole, u)); for (let i = 0; i < 3; i++) { JOINT[i] = p[i] + u[i] * m + w[i] * h; END[i] = p[i] + u[i] * l; } return l0 - l; }

/** a body with joints that is drawn in one go. at: where each joint is on the resting body */
export class Puppet {
  constructor(T, at, geometry, material) {
    Object.assign(this, { at, n: at.length, R: at.map(frame), P: at.map(() => new Float64Array(3)) }); const bones = at.map(() => ({ matrixWorld: new T.Matrix4() }));
    this.skeleton = new T.Skeleton(bones, at.map(p => new T.Matrix4().makeTranslation(-p[0], -p[1], -p[2]))); this.mesh = new T.SkinnedMesh(geometry, material); this.mesh.bindMode = 'detached'; this.mesh.bind(this.skeleton, new T.Matrix4()); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false;
  }
  /** joint i goes where its parent p carries it */
  hang(i, p) { const o = go(this.R[p], sub(this.at[i], this.at[p])); for (let k = 0; k < 3; k++) this.P[i][k] = this.P[p][k] + o[k]; return this.P[i]; }
  put(i, p) { for (let k = 0; k < 3; k++) this.P[i][k] = p[k]; }
  /** puts the finished pose into the world: standing at x, y, z, looking along h, s times as big */
  place(x, y, z, h, s) { const c = cos(h) * s, q = sin(h) * s; for (let i = 0; i < this.n; i++) { const e = this.skeleton.bones[i].matrixWorld.elements, R = this.R[i], P = this.P[i]; for (let k = 0; k < 3; k++) { const a = R[k * 3], b = R[k * 3 + 1], d = R[k * 3 + 2]; e[k * 4] = a * c + d * q; e[k * 4 + 1] = b * s; e[k * 4 + 2] = d * c - a * q; e[k * 4 + 3] = 0; } e[12] = x + P[0] * c + P[2] * q; e[13] = y + P[1] * s; e[14] = z + P[2] * c - P[0] * q; e[15] = 1; } this.mesh.visible = true; }
}

/** feet that stay where they stand. Each one lifts when its turn comes, if the body has moved on, and comes down ahead of it */
export class Feet {
  constructor(shift) { this.f = shift.map(o => ({ shift: o, x: 0, z: 0, x0: 0, z0: 0, up: 0, q: 0, air: false, late: 0, yaw: 0, y0: 0, was: false })); this.u = Math.random(); this.new = true; }
  /** homes: [x, z, yaw] for each foot in the world; vx, vz: how fast the body goes; pace: turns a second; duty: how much of a turn a foot stands; slack: how far it may be from home; high: how high it lifts */
  step(dt, homes, vx, vz, pace, duty, slack, high) {
    this.u = (this.u + dt * pace) % 1; const stand = duty / pace, v = hypot(vx, vz);
    this.f.forEach((f, i) => {
      const [hx, hz, yaw] = homes[i]; if (this.new) { f.x = hx; f.z = hz; f.yaw = yaw; f.up = 0; f.air = false; return; }
      const p = (this.u + f.shift + 1) % 1, swing = p >= duty, ex = hx - f.x, ez = hz - f.z;
      if (!f.air && swing && !f.was && (hypot(ex, ez) > slack || abs(wrap(yaw - f.yaw)) > .3 || v > slack * 3)) { f.air = true; f.x0 = f.x; f.z0 = f.z; f.y0 = f.yaw; } f.was = swing;
      if (f.air) { const q = swing ? (p - duty) / (1 - duty) : 1, e = q * q * (3 - 2 * q), left = (1 - q) * (1 - duty) / pace + stand / 2, tx = hx + vx * left, tz = hz + vz * left; f.q = q; f.x = lerp(f.x0, tx, e); f.z = lerp(f.z0, tz, e); f.yaw = f.y0 + wrap(yaw - f.y0) * e; f.up = high * sin(q * PI) * min(1, .35 + hypot(tx - f.x0, tz - f.z0) / (slack * 6)); f.late = 0; if (!swing || q > .985) { f.air = false; f.up = 0; } }
      else { f.q = 0; f.late = swing ? 0 : p / duty; if (hypot(ex, ez) > slack * 40) { f.x = hx; f.z = hz; } }
    }); this.new = false;
  }
}
export { smooth, lerp };
