// A finger on the glass. It works out where the finger touches the glass and which spot inside lies under it; the animals decide what to do about it.
import { clamp } from './diorama.js';
const HOLD = 7;                                                        // seconds they stay interested after the finger lifts
export class Finger {
  /** floor(x, z) gives the height of the ground inside; sea is the water level, or null */
  constructor(ctx, pane) { Object.assign(this, { ctx, pane, down: false, age: 99, at: [0, 2, 4], spot: [0, 0, 2], taps: 0, knocks: [], floor: null, sea: null }); ctx.finger = this; }
  get on() { return this.down || this.age < HOLD; }
  /** where a line of sight meets the glass, and the ground or water behind that point; null when it misses the box */
  read(ray) {
    const h = this.pane?._wipeTarget?.(ray); if (!h) return null; const o = ray.origin, d = ray.direction, point = t => [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t]; let p = point(h.t), q = p; const at = p, wet = this.sea !== null && p[1] < this.sea;
    if (wet) { q = point(h.t + .5); q[1] = Math.max(q[1], this.floor(q[0], q[2]) + .1); } else for (let t = h.t; t < h.t + 22; t += .07) { p = point(t); if (Math.abs(p[0]) > 6 || Math.abs(p[2]) > 4) { if (t > h.t + .3) break; continue; } q = p; if (p[1] <= Math.max(this.floor(p[0], p[2]), this.sea ?? -99)) break; }
    return { distance: h.t, line: [[o.x, o.y, o.z], [d.x, d.y, d.z]], at, spot: [clamp(q[0], -5.7, 5.7), q[1], clamp(q[2], -3.7, 3.7)] };
  }
  press(hit) { this.down = true; this.age = 0; this.began = performance.now(); this.move(hit); }
  move(hit) { if (hit) { this.at = hit.at; this.spot = hit.spot; this.line = hit.line; } }
  /** true when it was a tap; three quick ones count as banging on the glass */
  lift() { this.down = false; this.age = 0; const now = performance.now(); if (now - this.began > 450) return false; this.taps++; this.knocks = [...this.knocks.filter(t => now - t < 1700), now]; return true; }
  get banging() { if (this.knocks.length < 3) return false; this.knocks = []; return true; }
  drop() { this.down = false; this.age = 99; this.knocks = []; }
  update(dt) { if (!this.down) this.age += dt; }
}
/** For things that swim or fly a set course: leads one away from its course to circle the finger, and back again. shift is how far off course it is. */
export class Lure {
  constructor({ near = 3, speed = .6, round = .3, open = () => true }) { Object.assign(this, { near, speed, round, open, shift: [0, 0, 0], v: [0, 0, 0], a: Math.random() * 6, keen: false }); }
  update(dt, finger, x, y, z) {
    const s = this.shift, px = x + s[0], pz = z + s[2], f = finger?.on && finger.spot, d = f ? Math.hypot(f[0] - px, f[2] - pz) : 99; this.keen = d < (this.keen ? this.near * 1.6 : this.near) && this.open(f[0], f[2]); this.a += dt * this.speed / this.round * .8; let to = [0, 0, 0]; if (this.keen) to = [f[0] + Math.cos(this.a) * this.round - x, f[1] - y, f[2] + Math.sin(this.a) * this.round - z];
    const w = [to[0] - s[0], to[1] - s[1], to[2] - s[2]], l = Math.hypot(...w), top = this.speed * (this.keen ? 1 : .7) * Math.min(1, l / .12), k = Math.min(1, dt * 3.5); for (let i = 0; i < 3; i++) this.v[i] += ((l > 1e-4 ? w[i] / l * top : 0) - this.v[i]) * k; if (!this.keen && l < .01) { s.fill(0); this.v.fill(0); return s; }
    const nx = s[0] + this.v[0] * dt, nz = s[2] + this.v[2] * dt; if (this.open(x + nx, z + nz) || !this.keen && Math.hypot(nx, nz) < Math.hypot(s[0], s[2])) { s[0] = nx; s[2] = nz; } else if (this.open(x + nx, pz)) { s[0] = nx; this.v[2] = 0; } else if (this.open(px, z + nz)) { s[2] = nz; this.v[0] = 0; } else this.v[0] = this.v[2] = 0; s[1] += this.v[1] * dt; return s;
  }
}
