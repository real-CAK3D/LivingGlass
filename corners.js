// What people on the pavement do where another street begins: they turn the corner and stay on the pavement, or they walk straight over to the other side.
// Nobody turns round in the middle of a street, and nobody walks along on one.
import { clamp } from './diorama.js';

const STEP = 1.5;                                                       // metres between two looks at the ground
export class Corners {
  /** st: { walks, desc: { unit, roads }, along(way, s), taken(way, side) } */
  constructor(st, rnd) {
    this.st = st; this.rnd = rnd; const m = this.m = st.desc.unit, byPts = new Map(st.walks.map(w => [w.pts, w])); this.step = STEP * m; this.near = Math.min(11 * m, (st.H || 1) * 3.4); this.paths = st.walks.filter(w => w.c === 'path');
    this.roads = (st.desc.roads || []).filter(r => r.w && r.pts?.length > 1 && !/rail|path/.test(r.c || '')).map(r => { const xs = r.pts.map(p => p[0]), zs = r.pts.map(p => p[1]), k = r.w / 2 - .3 * m; return { pts: r.pts, w: r.w, k, walk: byPts.get(r.pts) || null, x0: Math.min(...xs) - k, x1: Math.max(...xs) + k, z0: Math.min(...zs) - k, z1: Math.max(...zs) + k }; });
  }
  /** where somebody on this side of a way walks */
  spot(w, s, side) { const q = this.st.along(w, s), e = w.c === 'path' ? 0 : side * (w.w * .5 + 1.2 * this.m); return [q[0] - q[3] * e, q[1] + q[2] * e]; }
  /** which other street the pavement on this side lies on, at every step of the way: -1 for none */
  map(w, side) {
    const known = w.over_ ||= {}; if (known[side]) return known[side]; const n = Math.max(1, Math.ceil(w.len / this.step)), out = new Int16Array(n + 1).fill(-1), near = this.roads.filter(r => r.pts !== w.pts);
    for (let i = 0; i <= n; i++) { const [x, z] = this.spot(w, i / n * w.len, side); if (Math.abs(x) > 6 || Math.abs(z) > 4) continue; for (const r of near) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && this.reach(r.pts, x, z) < r.k) { out[i] = this.roads.indexOf(r); break; } }
    return known[side] = out;
  }
  reach(pts, x, z) { let m = 9; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], X = pts[i][0] - a[0], Z = pts[i][1] - a[1], f = clamp(((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z || 1), 0, 1), l = Math.hypot(a[0] + X * f - x, a[1] + Z * f - z); if (l < m) m = l; } return m; }
  on(w, s, side) { const l = this.map(w, side), n = l.length - 1; return l[clamp(Math.round(s / w.len * n), 0, n)]; }
  /** the place on a way nearest to a spot: { s, side } */
  foot(w, x, z) { let best = 9, out = null; for (let i = 1; i < w.pts.length; i++) { const a = w.pts[i - 1], X = w.pts[i][0] - a[0], Z = w.pts[i][1] - a[1], f = clamp(((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z || 1), 0, 1), u = x - a[0] - X * f, v = z - a[1] - Z * f, l = Math.hypot(u, v); if (l < best) { best = l; out = { s: w.s[i - 1] + f * (w.s[i] - w.s[i - 1]), side: X * v - Z * u < 0 ? -1 : 1 }; } } return out; }
  inside([x, z]) { return Math.abs(x) < 5.65 && Math.abs(z) < 3.65; }
  /** how far on from s the pavement begins again; null when that is further than far. ended: the way itself ends first */
  free(w, s, dir, side, far) { for (let go = 0; go <= far; go += this.step) { const at = s + dir * go; if (at < 0 || at > w.len) return { go, ended: true }; if (this.on(w, at, side) < 0) return this.inside(this.spot(w, at, side)) ? { go } : null; } return null; }
  /** the way that carries on straight where this one ends, on the same pavement */
  onward(w, dir, side, far) {
    const e = dir > 0 ? w.pts.at(-1) : w.pts[0], q = this.st.along(w, dir > 0 ? w.len : 0); let best = null, most = .75;
    for (const o of this.st.walks) if (o !== w) for (const d of [1, -1]) { const b = d > 0 ? o.pts[0] : o.pts.at(-1); if (Math.hypot(b[0] - e[0], b[1] - e[1]) > Math.min(4 * this.m, this.near)) continue; const r = this.st.along(o, d > 0 ? 0 : o.len), dot = (q[2] * r[2] + q[3] * r[3]) * dir * d, to = side * dir * d; if (dot > most && !this.st.taken(o, to)) { const f = this.free(o, d > 0 ? 0 : o.len, d, to, far); if (f && !f.ended) { most = dot; best = { w: o, s: d > 0 ? .001 : o.len - .001, dir: d, side: to }; } } }
    return best;
  }
  /** can somebody walk straight over from here? */
  across(w, s, dir, side, wide) { const far = wide * 1.5 + 5 * this.m, f = this.free(w, s, dir, side, far); return f && (!f.ended || this.onward(w, dir, side, far - f.go)) ? {} : null; }
  /** round the corner, onto the pavement of street r, away from the way they came along */
  round(p, r) {
    const t = r.walk, { m, step } = this; if (!t) return null; const [x, z] = this.spot(p.w, p.s, p.side), f = this.foot(t, x, z); if (!f || this.st.taken(t, f.side)) return null; const q = this.st.along(p.w, p.s), a = this.st.along(t, f.s), out = p.w.c === 'path' ? this.rnd() - .5 : (-q[3] * a[2] + q[2] * a[3]) * p.side, dir = out < 0 ? -1 : 1;
    for (let k = 0; k < 5; k++) { const s = f.s + dir * k * step, on = s + dir * 3 * step; if (s < 0 || s > t.len || on < 0 || on > t.len) return null; if (this.on(t, s, f.side) < 0 && this.on(t, on, f.side) < 0) { const at = this.spot(t, s, f.side); return Math.hypot(at[0] - x, at[1] - z) < this.near ? { w: t, s, dir, side: f.side } : null; } } return null;
  }
  /** into a footpath that leaves street r on this side */
  into(p, r) {
    const [x, z] = this.spot(p.w, p.s, p.side), t = r.walk && this.foot(r.walk, x, z), { m, step } = this; if (!t) return null;
    for (const o of this.paths) if (o !== p.w) for (const d of [1, -1]) { const e = d > 0 ? o.pts[0] : o.pts.at(-1); if (Math.hypot(e[0] - x, e[1] - z) > 14 * m) continue; const s0 = d > 0 ? 0 : o.len, f = this.free(o, s0, d, 1, r.w + 4 * m); if (!f || f.ended || f.go + 4 * step > o.len) continue; const s = s0 + d * f.go, at = this.spot(o, s, 1); if (Math.hypot(at[0] - x, at[1] - z) < this.near && this.foot(r.walk, ...at).side === t.side) return { w: o, s, dir: d, side: p.side }; } return null;
  }
  /** after every step: what p, who is at s on way w, does next. other() gives another way that joins at the end, or null */
  mind(p, other) {
    const { m, rnd } = this;
    if (p.s < 0 || p.s > p.w.len) {
      let n = p.over ? this.onward(p.w, p.dir, p.side, 40 * m) : null; if (!n && !p.over) for (let k = 0; k < 5 && !n; k++) { const o = other(); if (!o) break; const side = p.side * p.dir * o.dir; const a = this.spot(p.w, clamp(p.s, 0, p.w.len), p.side), b = this.spot(o.w, o.s, side); if (!this.st.taken(o.w, side) && this.on(o.w, o.s, side) < 0 && Math.hypot(a[0] - b[0], a[1] - b[1]) < this.near) n = { ...o, side }; }
      if (n) Object.assign(p, n); else { p.dir = -p.dir; p.s = clamp(p.s, 0, p.w.len); } return;
    }
    const i = this.on(p.w, p.s, p.side); if (i < 0) { p.over = false; return; } if (p.over) return;
    const r = this.roads[i], over = this.across(p.w, p.s, p.dir, p.side, r.w), path = rnd() < .3 && this.into(p, r), turn = path || ((!over || rnd() < .5) && this.round(p, r));
    if (turn) Object.assign(p, turn); else if (over) p.over = true; else { p.dir = -p.dir; p.s = clamp(p.s + p.dir * this.step, 0, p.w.len); }
  }
  /** a start on the pavement, not on a crossing */
  start(p) { for (let k = 0; k < 30 && this.on(p.w, p.s, p.side) >= 0; k++) p.s = this.rnd() * p.w.len; p.over = this.on(p.w, p.s, p.side) >= 0; }
}
