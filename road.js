// One shared idea of who is where on the roads of a scene. Every vehicle, whoever draws it, registers its footprint here.
// Before it moves it looks along its own path: it keeps its distance, lets whoever reaches a crossing point first go first,
// stops for people and never drives into anything. If a ring of vehicles ever waits for each other, one of them leaves and the jam dissolves.
// Footprints are true ones: half length (hl) and half width (hw) in scene units.
import { clamp } from './diorama.js';
import { look } from './look.js';

const FAR = 10;                                                       // how many half lengths a driver looks ahead
const MIN = .02;

/** how deep box a sits in box b, 0 when they are apart. A box is { x, z, dx, dz } with half sizes; more widens the first one */
function deep(a, ahl, ahw, b, bhl, bhw) {
  const X = b.x - a.x, Z = b.z - a.z, far = ahl + ahw + bhl + bhw; if (X > far || X < -far || Z > far || Z < -far) return 0; const c = Math.abs(a.dx * b.dx + a.dz * b.dz), s = Math.abs(a.dx * b.dz - a.dz * b.dx);
  const p = ahl + bhl * c + bhw * s - Math.abs(X * a.dx + Z * a.dz); if (p <= 0) return 0;
  const q = ahw + bhl * s + bhw * c - Math.abs(X * a.dz - Z * a.dx); if (q <= 0) return 0;
  const r = bhl + ahl * c + ahw * s - Math.abs(X * b.dx + Z * b.dz); if (r <= 0) return 0;
  const t = bhw + ahl * s + ahw * c - Math.abs(X * b.dz - Z * b.dx); if (t <= 0) return 0;
  return Math.min(p, q, r, t);
}

/** units per metre for vehicles: the scale the scene draws its people in (desc.metre, where it is larger than the map scale), but never so large that a bus of 2.55 m no longer fits the narrowest lane */
export const carMetre = (desc, roads) => { const u = desc.unit; if (!(desc.metre > u)) return u; const lane = Math.min(...roads.filter(r => r.w).map(r => r.w / 2)); return Math.max(u, Math.min(desc.metre, lane / 2.7)); };

/** stand a vehicle on its four wheels: its middle at (x, z), heading (dx, dz), the axles a in front and behind, the wheels b to each side. over(x, z) is the ground; up lifts it a little.
 * Sets the place of o and how it leans, forwards and sideways */
export const settle = (o, over, x, z, dx, dz, a, b, up = 0) => {
  const fl = over(x + dx * a + dz * b, z + dz * a - dx * b), fr = over(x + dx * a - dz * b, z + dz * a + dx * b), bl = over(x - dx * a + dz * b, z - dz * a - dx * b), br = over(x - dx * a - dz * b, z - dz * a + dx * b), twist = Math.abs(fl - fr - bl + br) / 4, mid = (fl + fr + bl + br) / 4;
  const pitch = Math.atan2(fl + fr - bl - br, 4 * a), roll = Math.atan2(fr + br - fl - bl, 4 * b); o.position.set(x, mid + twist * .6 + up, z); o.rotation.set(-roll, Math.atan2(-dz, dx), pitch, 'YZX'); return o;
};

/** how deep two boxes { x, z, turn, w, d } on the ground are in each other. turn is a model's own turn */
const A = {}, B = {}, boxed = (o, q) => { o.x = q.x; o.z = q.z; o.dx = Math.cos(q.turn); o.dz = -Math.sin(q.turn); return o; };
export const within = (p, q) => deep(boxed(A, p), p.w / 2, p.d / 2, boxed(B, q), q.w / 2, q.d / 2);

/** the road book of one scene: the same for everything that drives there */
export const roadOf = d => d.road && d.road.group === d.group ? d.road : (d.road = new Road(d));

export class Road {
  constructor(d) { this.d = d; this.group = d.group; this.unit = d.desc?.unit || .05; this.list = []; this.stars = []; this.pose = { x: 0, z: 0, dx: 1, dz: 0 }; this.count = 0; d.tickers.push(dt => this.mind(dt)); }
  /** the walkers of world.js follow their own paths: they wait at the kerb while something is coming */
  mind(dt) {
    if (!this.list.length) return; const all = this.d.ctx.folks || [];
    for (let i = 0; i < all.length; i++) for (const q of all[i].list) {
      if (q.stay && !q.p && !q.up) {                                     // those who stand about keep off the road, also on their little strolls
        if (!q.curb) { q.curb = 1; if (this.off(q.x, q.z, q.tall * .3)) { q.x = this.pose.x; q.z = this.pose.z; if (q.hx !== undefined) { q.hx = q.x; q.hz = q.z; } } }
        if (q.go && this.off(q.tx, q.tz, q.tall * .3)) { q.go = 0; q.rest = 1.5; }
      }
      if (!q.w?.p || q.dx === undefined || q.gone || q.size < .3 || q.busy && !q.kerb) continue; const l = Math.hypot(q.dx, q.dz) || 1, far = q.dir * q.v * .3 / l, stop = !this.may(q.x, q.z, q.x + q.dx * far, q.z + q.dz * far, q.tall * .16, q.kerb || 0);
      if (stop) { q.kerb = (q.kerb || 0) + dt; q.busy = .01; if (q.kerb > 14) { q.kerb = .01; q.dir = -q.dir; } } else if (q.kerb) { q.kerb = 0; if (!q.act) q.busy = 0; }
    }
  }

  /** is this spot on a road (or nearer to it than room)? Then pose is the nearest spot beside it */
  off(x, z, room) {
    this.ways ||= (this.d.desc?.roads || []).filter(r => r.pts && r.w && (r.cars || this.d.desc.ownTraffic) && !/rail|path/.test(r.c || ''));
    for (const { pts, w } of this.ways) for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], X = b[0] - a[0], Z = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z || 1))), dx = x - a[0] - X * t, dz = z - a[1] - Z * t, l = Math.hypot(dx, dz), need = w / 2 + room;
      if (l < need) { const L = Math.hypot(X, Z) || 1, nx = l > 1e-4 ? dx / l : -Z / L, nz = l > 1e-4 ? dz / l : X / L; this.pose.x = x + nx * (need - l); this.pose.z = z + nz * (need - l); return true; }
    } return false;
  }

  /** b: { hl, hw, top, ahead(distance, out) } where ahead fills in the pose that much further along its path */
  add(b) {
    Object.assign(b, { on: true, x: 0, z: 0, dx: 1, dz: 0, v: 0, room: 0, reach: 0, curve: 1, wait: 0, by: null, near: [], n: 0, path: [], ...b, id: this.list.length });
    b.gap = b.gap ?? .9 * this.unit; b.brake = b.top * b.top / (b.hl * 9); b.pull = b.brake * .4;
    for (let k = 0; k <= FAR; k++) b.path.push({ x: 0, z: 0, dx: 1, dz: 0 });
    this.list.push(b); b.ahead(0, b); return b;
  }

  /** is there room for b at a pose, with a margin? */
  clear(b, p, more = 0) { for (const o of this.list) if (o !== b && o.on && deep(p, b.hl + more, b.hw, o, o.hl, o.hw) > 0) return false; return true; }

  /** look along the path: how far is it free, and because of whom not */
  scan(b, cap) {
    const step = b.hl, most = (FAR + 2) * step, U = this.unit, side = b.side ?? .16 * U; let room = FAR * step, by = null; b.near.length = 0; b.n = FAR;
    for (let k = 0; k <= FAR; k++) b.ahead(k * step, b.path[k]);
    let x0 = b.x, x1 = b.x, z0 = b.z, z1 = b.z; for (const p of b.path) { if (p.x < x0) x0 = p.x; else if (p.x > x1) x1 = p.x; if (p.z < z0) z0 = p.z; else if (p.z > z1) z1 = p.z; }   // the ground it will cover: what lies well outside needs no closer look
    const long = Math.hypot(b.hl, b.hw + side), sx = Math.abs(b.dx) > .999 && z1 - z0 < 1e-4 ? b.hw + side : long, sz = Math.abs(b.dz) > .999 && x1 - x0 < 1e-4 ? b.hw + side : long;
    b.x0 = x0 - long; b.x1 = x1 + long; b.z0 = z0 - long; b.z1 = z1 + long;   // the same with its own size round it: ways whose grounds do not touch cannot cross
    { const p = b.path[1], q = b.path[3]; b.curve = clamp(.3 + .7 * (p.dx * b.dx + p.dz * b.dz) * (q.dx * p.dx + q.dz * p.dz), .3, 1); }
    for (const o of this.list) {
      if (o === b || !o.on) continue; const far = Math.hypot(o.x - b.x, o.z - b.z); if (far > most + (o.n + 1) * o.hl) continue; if (far < most + o.hl) b.near.push(o);
      // someone's body in the way
      let mine = -1; const w = o.hl + o.hw; if (o.x > x0 - long - w && o.x < x1 + long + w && o.z > z0 - sx - w && o.z < z1 + sx + w && (sz === long || o.x > x0 - sz - w && o.x < x1 + sz + w)) for (let k = 0; k <= FAR; k++) if (deep(b.path[k], b.hl, b.hw + side, o, o.hl, o.hw) > 0) { mine = k; break; }
      if (mine === 0) { const ahead = (o.x - b.x) * b.dx + (o.z - b.z) * b.dz, me = (b.x - o.x) * o.dx + (b.z - o.z) * o.dz; if (deep(b, b.hl, b.hw, o, o.hl, o.hw) > 0 ? ahead > 0 && (me <= 0 || b.id > o.id) : ahead > 0 && deep(b.path[1], b.hl, b.hw, o, o.hl, o.hw) > 0) { room = 0; by = o; } continue; }
      if (mine > 0) { let lo = (mine - 1) * step, hi = mine * step; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; b.ahead(m, this.pose); if (deep(this.pose, b.hl, b.hw + side, o, o.hl, o.hw) > 0) hi = m; else lo = m; } if (lo < room) { room = lo; by = o; } continue; }
      // our ways cross further on: whoever gets there first goes first
      if (o.fixed || o.reach < MIN * o.hl || o.x0 > b.x1 || o.x1 < b.x0 || o.z0 > b.z1 || o.z1 < b.z0) continue; let a = -1, c = -1; const last = Math.min(o.n, Math.ceil(o.reach / o.hl)), upto = Math.min(FAR, Math.ceil(room / step));
      for (let k = 0; k <= upto && a < 0; k++) if (b.path[k].x > o.x0 - long && b.path[k].x < o.x1 + long && b.path[k].z > o.z0 - long && b.path[k].z < o.z1 + long) for (let j = 1; j <= last; j++) if (deep(b.path[k], b.hl, b.hw + side, o.path[j], o.hl, o.hw) > 0) { a = k; break; }
      if (a < 1) continue; for (let j = 1; j <= last && c < 0; j++) for (let k = a; k <= upto; k++) if (deep(b.path[k], b.hl, b.hw + side, o.path[j], o.hl, o.hw) > 0) { c = j; break; }
      const mineAt = (a - 1) * step, itsAt = Math.max(0, c - 1) * o.hl, tMe = mineAt / Math.max(b.v, b.top * .35), tIt = itsAt / Math.max(o.v, o.top * .35), late = b.v * b.v / (2 * b.brake) > mineAt + b.gap, itsLate = o.v * o.v / (2 * o.brake) > itsAt + o.gap;
      const yieldNow = late !== itsLate ? itsLate : tMe === tIt ? b.id > o.id : tMe > tIt; if (yieldNow && mineAt < room) { room = mineAt; by = o; }
    }
    // people in the way
    for (let i = -1, all = this.d.ctx.folks || []; i < all.length; i++) for (const q of i < 0 ? this.stars : all[i].list) {
      if (q.gone || q.size <= .3 || q.up) continue; const r = q.tall * (b.wait > 5 ? -.03 : .13); if (q.x < x0 - sz - r || q.x > x1 + sz + r || q.z < z0 - sx - r || q.z > z1 + sx + r) continue;   // whoever only stands beside the car does not hold it up for ever
      for (let k = 0; k <= FAR; k++) { const p = b.path[k], x = q.x - p.x, z = q.z - p.z, f = x * p.dx + z * p.dz, g = Math.abs(x * p.dz - z * p.dx); if (g > b.hw + r || Math.abs(f) > b.hl + r) continue; if (k === 0 && f < b.hl * .7) break; if (q.y !== undefined && b.y !== undefined && Math.abs(q.y - b.y) > q.tall) break; const free = Math.max(0, k * step + f - b.hl - r); if (free < room) { room = free; by = q; } break; }
    }
    b.room = room; b.by = by; b.reach = Math.max(0, Math.min(room, cap) - b.gap); b.fresh = 0;
  }

  /** one step for b. cap: how far the lights or a planned stop let it go; slow: 0..1 of its speed. Returns the distance it moved */
  go(b, dt, cap = 1e9, slow = 1) {
    if (!b.on || !dt) return 0; b.fresh = (b.fresh ?? b.id % 3) + 1; const held = cap <= b.gap && b.v === 0;   // it stands at a red light: no need to look far
    if (b.fresh > (held ? 12 : 2) || !held && b.room <= b.gap && b.fresh > 1) this.scan(b, cap);
    const free = Math.min(b.room, cap === 1e9 ? cap : cap + b.gap) - b.gap, want = Math.min(b.top * slow * b.curve, Math.sqrt(2 * b.brake * Math.max(0, free))); b.v += clamp(want - b.v, -b.brake * 3 * dt, b.pull * dt); if (free <= .0005 * b.hl) b.v = 0;
    let move = Math.min(Math.max(0, b.v * dt), Math.max(0, free)); const p = this.pose;
    if (move > 0) { b.ahead(move, p); for (const o of b.near) { if (!o.on) continue; const k = deep(p, b.hl, b.hw, o, o.hl, o.hw); if (k > 0 && k > deep(b, b.hl, b.hw, o, o.hl, o.hw) + 1e-6 && ((o.x - b.x) * b.dx + (o.z - b.z) * b.dz > 0 || b.v > o.v)) { move = 0; b.v = 0; b.by = o; b.room = 0; break; } } }
    b.room -= move; b.reach = Math.max(0, b.reach - move);
    if (b.v < .03 * b.top && slow > .05 && cap > b.gap) b.wait += dt; else b.wait = 0;
    if (b.wait > 7 && this.ring(b)) { b.lost = true; this.count++; } return move;
  }
  /** is b part of a ring of vehicles that all wait for each other? Only the last one in the book leaves */
  ring(b) { let o = b.by, top = b.id; for (let i = 0; i < 14 && o; i++) { if (o === b) return top === b.id; if (!o.ahead) return b.wait > 40; if (!(o.wait > 3)) return false; top = Math.max(top, o.id); o = o.by; } return b.wait > 40; }
  place(b, x, z, dx, dz) { b.x = x; b.z = z; b.dx = dx; b.dz = dz; }

  /** may someone on foot step from (x0, z0) to (x, z)? Not into a vehicle, and not right in front of one. The longer they waited, the braver */
  may(x0, z0, x, z, r, waited = 0) {
    const soon = waited > 6 ? .3 : 1; if (waited > 3) r *= .4; for (const b of this.list) {
      if (!b.on) continue; const X = x - b.x, Z = z - b.z, reach = b.hl + r + b.v * soon; if (Math.abs(X) > reach + b.hw || Math.abs(Z) > reach + b.hw) continue;
      const f = X * b.dx + Z * b.dz, g = Math.abs(X * b.dz - Z * b.dx); if (g > b.hw + r || f < -b.hl - r || f > reach) continue; const f0 = (x0 - b.x) * b.dx + (z0 - b.z) * b.dz, g0 = Math.abs((x0 - b.x) * b.dz - (z0 - b.z) * b.dx);
      if (g0 <= b.hw + r && f0 >= -b.hl - r && f0 <= reach && (g >= g0 || f0 > b.hl + r && f >= f0)) continue; this.blocker = b; return false;
    } return true;
  }
  /** is there a vehicle at (x, z), or closer to it than r? */
  over(x, z, r) { for (const b of this.list) { if (!b.on) continue; const X = x - b.x, Z = z - b.z; if (Math.abs(X * b.dx + Z * b.dz) < b.hl + r && Math.abs(X * b.dz - Z * b.dx) < b.hw + r) return true; } return false; }
  /** someone who cannot go on because of a vehicle that stands there steps aside, out of its way */
  aside(q, far) { const b = this.blocker; if (!b || b.v > .1 * b.top) return false; const s = (q.x - b.x) * b.dz - (q.z - b.z) * b.dx < 0 ? -far : far; q.x += b.dz * s; q.z -= b.dx * s; return true; }
}

/** A path made of the scene's own roads: right-hand lanes, rounded turns onto the next road, a turn round at a dead end, and in again from the edge of the glass. */
export class Route {
  /** ways: roads with pts, s (running length), len and w. next(way, end point) gives { w, s, dir } of a road that goes on from there, or null */
  constructor(ways, rnd, hl, hw, next) { Object.assign(this, { ways, rnd, hl, hw, next, X: [], Z: [], S: [], W: [], s: 0, i: 0, open: true, look: hl * (FAR + 2), p: [0, 0], q: [0, 0] }); }
  lane(w) { return Math.min(Math.max(w.w * .23, this.hw * 1.12), Math.max(w.w * .5 - this.hw * .7, w.w * .16)); }
  push(x, z, w, seg) { const n = this.X.length, l = n ? Math.hypot(x - this.X[n - 1], z - this.Z[n - 1]) : 0; if (n && l < 1e-5) return; this.X.push(x); this.Z.push(z); this.S.push(n ? this.S[n - 1] + l : 0); this.W.push(w, seg); }
  /** follow road w from s in direction dir to its end, on the right-hand side */
  follow(w, s, dir) {
    const n = w.pts.length, off = this.lane(w), at = []; let j = 1; while (j < n - 1 && w.s[j] < s) j++; const f = clamp((s - w.s[j - 1]) / (w.s[j] - w.s[j - 1] || 1), 0, 1), a = w.pts[j - 1], b = w.pts[j];
    at.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, j - 1]); if (dir > 0) for (let i = j; i < n; i++) at.push([...w.pts[i], Math.max(0, i - 1)]); else for (let i = j - 1; i >= 0; i--) at.push([...w.pts[i], i]);
    const line = at.filter((p, i) => !i || Math.hypot(p[0] - at[i - 1][0], p[1] - at[i - 1][1]) > 1e-5), out = []; if (line.length < 2) return false;
    line.forEach((p, i) => { const u = line[Math.max(0, i - 1)], v = line[Math.min(line.length - 1, i + 1)], pre = i ? [p[0] - u[0], p[1] - u[1]] : [v[0] - p[0], v[1] - p[1]], post = i < line.length - 1 ? [v[0] - p[0], v[1] - p[1]] : pre, a1 = Math.hypot(...pre) || 1, a2 = Math.hypot(...post) || 1, dx = pre[0] / a1 + post[0] / a2, dz = pre[1] / a1 + post[1] / a2, l = Math.hypot(dx, dz) || 1, k = off / Math.max(.6, l / 2); out.push([p[0] - dz / l * k, p[1] + dx / l * k, p[2]]); });
    this.join(out, w); this.w = w; this.dir = dir; return true;
  }
  /** add a line of points; from the end of what is there, a round turn leads into it */
  join(out, w) {
    const n = this.X.length; if (n > 1) {
      let ux = this.X[n - 1] - this.X[n - 2], uz = this.Z[n - 1] - this.Z[n - 2]; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; let vx = out[1][0] - out[0][0], vz = out[1][1] - out[0][1]; const m = Math.hypot(vx, vz) || 1; vx /= m; vz /= m; const dot = ux * vx + uz * vz, back = dot < -.75;
      if (!back) {                                                    // cut the corner on both sides
        const r = Math.min(this.hl * (1.1 - dot * .6), 1); let cut = this.S[n - 1] - Math.max(this.s + this.hl * 1.2, this.S[n - 1] - r); if (cut > 0) { while (this.X.length > 2 && this.S[this.S.length - 2] > this.S.at(-1) - cut) { const e = this.S.at(-1) - this.S.at(-2); if (e >= cut) break; cut -= e; this.X.pop(); this.Z.pop(); this.S.pop(); this.W.length -= 2; } const k = this.X.length - 1, e = this.S[k] - this.S[k - 1], f = clamp(1 - cut / (e || 1), .001, 1); this.X[k] = this.X[k - 1] + (this.X[k] - this.X[k - 1]) * f; this.Z[k] = this.Z[k - 1] + (this.Z[k] - this.Z[k - 1]) * f; this.S[k] = this.S[k - 1] + e * f; }
        let go = r; while (out.length > 2) { const e = Math.hypot(out[1][0] - out[0][0], out[1][1] - out[0][1]); if (e >= go) break; go -= e; out.shift(); } const e = Math.hypot(out[1][0] - out[0][0], out[1][1] - out[0][1]), f = Math.min(.9, go / (e || 1)); out[0] = [out[0][0] + (out[1][0] - out[0][0]) * f, out[0][1] + (out[1][1] - out[0][1]) * f, out[0][2]];
      }
      const k = this.X.length - 1, x0 = this.X[k], z0 = this.Z[k], [x1, z1] = out[0], far = Math.hypot(x1 - x0, z1 - z0), h = back ? Math.max(far * .8, this.hl * .9) : far * (.36 + .1 * (1 - dot)); for (let i = 1; i < 8; i++) { const t = i / 8, a = (1 - t) ** 3, b = 3 * t * (1 - t) ** 2, c = 3 * t * t * (1 - t), e = t ** 3; this.push(a * x0 + b * (x0 + ux * h) + c * (x1 - vx * h) + e * x1, a * z0 + b * (z0 + uz * h) + c * (z1 - vz * h) + e * z1, w, out[0][2]); }
    }
    for (const [x, z, seg] of out) this.push(x, z, w, seg);
  }
  /** keep the path longer than a driver can see */
  grow() {
    for (let i = 0; i < 6 && this.open && this.S.at(-1) - this.s < this.look; i++) { const e = this.dir > 0 ? this.w.pts.at(-1) : this.w.pts[0]; if (Math.abs(e[0]) > 5.9 || Math.abs(e[1]) > 3.9) { this.open = false; break; } const n = this.next(this.w, e); if (!(n && this.follow(n.w, n.s, n.dir)) && !this.follow(this.w, this.dir > 0 ? this.w.len : 0, -this.dir)) this.open = false; }
    if (this.i > 40) { const cut = this.i - 8; for (const l of [this.X, this.Z, this.S]) l.splice(0, cut); this.W.splice(0, cut * 2); this.i -= cut; }
  }
  /** start somewhere: anywhere on the roads, or at the edge of the glass */
  enter(anywhere) {
    const { ways, rnd } = this; let w, s, dir; if (anywhere) { let k = rnd() * ways.reduce((n, r) => n + r.len, 0); w = ways[0]; for (const r of ways) if ((k -= r.len) < 0) { w = r; break; } s = rnd() * w.len; dir = rnd() < .5 ? 1 : -1; }
    else { const out = p => Math.abs(p[0]) > 5.9 || Math.abs(p[1]) > 3.9, gates = this.gates ||= ways.flatMap(r => [out(r.pts[0]) && [r, 1], out(r.pts.at(-1)) && [r, -1]].filter(Boolean)); if (gates.length) [w, dir] = gates[Math.floor(rnd() * gates.length)]; else { w = ways[Math.floor(rnd() * ways.length)]; dir = rnd() < .5 ? 1 : -1; } s = dir > 0 ? 0 : w.len; }
    this.X.length = this.Z.length = this.S.length = this.W.length = 0; this.s = this.i = 0; this.open = true; if (!this.follow(w, s, dir)) return false; this.s = Math.min(this.hl * .7, this.S.at(-1)); this.grow(); return true;
  }
  get done() { return !this.open && this.s > this.S.at(-1) - this.hl * .2; }
  point(s, o) { const { S, X, Z } = this, n = S.length - 1; let i = clamp(this.i, 1, n); while (i < n && S[i] < s) i++; while (i > 1 && S[i - 1] > s) i--; const f = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); o[0] = X[i - 1] + (X[i] - X[i - 1]) * f; o[1] = Z[i - 1] + (Z[i] - Z[i - 1]) * f; return i; }
  /** the pose with both axles on the path */
  ahead(far, o) { const { p, q } = this, e = this.hl * .6; this.point(this.s + far - e, p); this.point(this.s + far + e, q); let dx = q[0] - p[0], dz = q[1] - p[1]; const l = Math.hypot(dx, dz) || 1; o.x = (p[0] + q[0]) / 2; o.z = (p[1] + q[1]) / 2; o.dx = dx / l; o.dz = dz / l; return o; }
  move(far) { this.s += far; const n = this.S.length - 1; while (this.i < n && this.S[this.i] < this.s) this.i++; this.grow(); }
  /** how fast the real traffic moves on this piece of road, 0..1, or null */
  get flow() { const w = this.W[this.i * 2]; return w?.pts.flow?.[this.W[this.i * 2 + 1]] ?? null; }
}

/** A vehicle that wanders over the roads. rest(b) is called when it has to start again */
export class Wanderer {
  constructor(d, ways, rnd, { hl, hw, top, name }, next) {
    this.road = roadOf(d); const r = this.route = new Route(ways, rnd, hl, hw, next); let ok = false; const b = { hl, hw, top, name, ahead: (far, o) => r.ahead(far, o), on: false }; r.enter(true);
    this.b = this.road.add(b); for (let i = 0; i < 30 && !ok; i++) { r.enter(true); r.ahead(0, this.b); ok = this.road.clear(this.b, this.b, hl * .4); } this.b.on = ok; this.size = ok ? 1 : 0; this.pause = ok ? 0 : 1 + rnd() * 3; this.rnd = rnd;
  }
  update(dt, cap, slow = 1) {
    const { b, route: r } = this; if (!b.on) { if ((this.pause -= dt) > 0) return false; this.pause = .6 + this.rnd(); r.enter(false); r.ahead(0, b); if (!this.road.clear(b, b, b.hl * .8)) return false; b.on = true; b.v = b.top * .5; b.wait = 0; b.lost = false; b.room = 0; b.reach = 0; this.size = r.gates?.length ? 1 : 0; }
    if (b.lost) { this.size -= dt * 1.4; if (this.size <= 0) { this.size = 0; b.on = false; b.lost = false; this.pause = 2; return false; } } else this.size = Math.min(1, this.size + dt * 1.4);
    const f = look.traffic ? r.flow : null, far = this.road.go(b, dt, cap, slow * (f == null ? 1 : clamp(f, .07, 1))); if (far) r.move(far); r.ahead(0, b); if (r.done) { b.on = false; this.pause = .2 + this.rnd() * 1.5; return false; } return true;
  }
}
