// Zebra crossings: people wait at the kerb, cars stop for them, and nobody sets foot on the road before the way is clear.
import { within } from './road.js';
const OPEN = 0, STOP = 1, WALK = 2;
const boxed = (o, c) => ({ x: o.x, z: o.z, turn: Math.atan2(-o.dz, o.dx), w: c.hl * 2, d: c.hw * 2 });
/** the pieces of a closed loop l where the car c touches one of the places: [number of the place, where it begins, how long it is]. A place has a middle x, z and a box rect */
function passes(l, c, places, step = .02) {
  const out = [], n = Math.floor(l.L / step), at = Array.from({ length: n }, (_, k) => { const o = {}; l.pose(k * step, o); return boxed(o, c); });
  places.forEach((q, i) => {
    const far = c.hl + Math.hypot(q.rect.w, q.rect.d) / 2 + .02, hit = at.map(b => Math.abs(b.x - q.x) < far && Math.abs(b.z - q.z) < far && within(b, q.rect) > 0); if (!hit.includes(true)) return; const first = hit.indexOf(false); let from = -1;
    for (let k = 0; k <= n; k++) { const j = (first + k) % n; if (hit[j] && from < 0) from = k; if ((!hit[j] || k === n) && from >= 0) { out.push([i, ((first + from) % n) * step, (k - from) * step]); from = -1; } }
  }); return out;
}

/** a line of points with every corner rounded off; closed */
export const rounded = (pts, r, n = 5) => {
  const out = []; pts.forEach((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(r, la * .45, lb * .45), A = [p[0] + (a[0] - p[0]) / la * k, p[1] + (a[1] - p[1]) / la * k], B = [p[0] + (b[0] - p[0]) / lb * k, p[1] + (b[1] - p[1]) / lb * k];
    for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; out.push([A[0] * u * u + 2 * p[0] * u * t + B[0] * t * t, A[1] * u * u + 2 * p[1] * u * t + B[1] * t * t]); }
  }); out.push(out[0]); return out;
};
/** the way round two blocks and over the street between them: out on one half of the crossing, back on the other, so that nobody meets anybody.
 * a, b: [x0, z0, x1, z1] of the two blocks, side by side or one behind the other; in: how far from the middle of the street people walk; gap: between the two halves */
export const pairWay = (a, b, inset, gap = .042) => {
  const flip = a[0] === b[0], f = q => flip ? [q[1], q[0], q[3], q[2]] : q, [A, B] = [f(a), f(b)], T = A[1] + inset, D = A[3] - inset, l = A[0] + inset, r = A[2] - inset, L = B[0] + inset, R = B[2] - inset, t = T + gap;
  const p = rounded([[r, t], [L, t], [L, D], [R, D], [R, T], [l, T], [l, D], [r, D]], .03), way = flip ? p.map(q => [q[1], q[0]]) : p, x = A[2], z = T + gap / 2;
  return { way, spot: flip ? { x: z, z: x, along: 1 } : { x, z, along: 0 } };
};

export class Crossings {
  /** spots: { x, z, along: 0 when people cross in x, 1 in z }; road: half its width; wide: half the width of the crossing */
  constructor(spots, road, wide) { this.half = road; this.list = spots.map(s => ({ ...s, state: OPEN, t: 9, want: false, on: 0, late: new Set(), rect: { x: s.x, z: s.z, turn: 0, w: s.along ? wide * 2 : road * 2, d: s.along ? road * 2 : wide * 2 } })); }
  /** where each loop of cars passes over each crossing. car: { hl, hw }, at(s) gives [x, z, dx, dz] */
  loop(l, c, pose) {
    const key = c.hl.toFixed(3); l.zebra ||= {}; l.pose ||= pose; if (!l.zebra[key]) l.zebra[key] = passes(l, c, this.list);
  }
  /** how far this car may go: up to a crossing that is closed to cars. Cars that cannot stop any more go on */
  cap(c) {
    let cap = 1e9; const L = c.l.L; for (const [i, s0, long] of c.l.zebra[c.hl.toFixed(3)]) { const q = this.list[i]; if (q.state === OPEN || q.late.has(c)) continue; const to = (s0 - c.s + L) % L; if (L - to < long) continue; cap = Math.min(cap, Math.max(0, to - .012)); } return cap < 1.2 ? cap : 1e9;
  }
  /** is this car on the crossing, or too close to stop? */
  bound(c, i) { const L = c.l.L; return c.on && c.l.zebra[c.hl.toFixed(3)].some(([k, s0, long]) => { if (k !== i) return false; const to = (s0 - c.s + L) % L; return L - to < long || to < (c.turn ? 1 : 0) * .5 || to < c.v * c.v / (2 * c.brake) * 1.3 + .02; }); }
  /** may somebody step onto the road here? */
  ask(i) { const q = this.list[i]; if (q.state === WALK && q.t < 2.5) return true; q.want = true; return false; }
  tick(dt, cars) {
    this.list.forEach((q, i) => {
      q.t += dt; if (q.state === OPEN) { if (q.on) { q.state = WALK; q.t = 9; } else if (q.want && q.t > (q.due ? 20 : 9)) { q.state = STOP; q.t = 0; q.late.clear(); for (const c of cars) if (this.bound(c, i)) q.late.add(c); } }
      else if (q.state === STOP) { for (const c of q.late) if (!this.bound(c, i)) q.late.delete(c); if (!q.late.size) { q.state = WALK; q.t = 0; } else if (q.t > 9) { q.state = OPEN; q.t = 0; q.late.clear(); } }
      else if (!q.on && q.t > 1) { q.state = OPEN; q.t = 0; }
      q.want = q.due = false; q.on = 0;
    });
  }
}

/** Corners without lights: a car drives in only when nobody else's way through it crosses its own, and when there is room to leave again. So nobody ever gets stuck in the middle, and nobody has to be taken away */
export class Junctions {
  /** spots: [x, z, half the size of the corner] */
  constructor(spots, zebra) { this.patience = 8; this.zebra = zebra; this.list = spots.map(([x, z, r]) => ({ x, z, rect: { x, z, turn: 0, w: r * 2, d: r * 2 }, inside: new Map() })); this.meets = new Map(); this.p = {}; }
  loop(l, c) {
    const key = c.hl.toFixed(3); l.turns ||= {}; if (l.turns[key]) return; const L = l.L, zebra = l.zebra[key];
    // whoever waits for a corner waits in front of the crossing before it, if there is one; and a crossing right behind the corner belongs to the way through
    l.turns[key] = passes(l, c, this.list).map(([i, s0, long]) => { const q = { i, s0, long, key: `${i}/${s0.toFixed(2)}/${key}/${l.L.toFixed(3)}`, before: 0, behind: [], l, hl: c.hl, hw: c.hw }; for (const [k, z0, zl] of zebra) { const lead = (s0 - z0 + L) % L, after = (z0 - s0 + L) % L; if (lead < .6 && lead > 0 && zl > lead - .08) q.before = Math.max(q.before, lead); else if (after < long + .08) { q.behind.push(k); q.long = Math.max(q.long, after + zl); } } return q; });
  }
  /** do two ways through the same corner touch? With c, the car that is on way b already: does it still have a part of that before it? Once its tail is past the other way, that way is free */
  cross(a, b, c) {
    if (a.l === b.l && a.s0 === b.s0) return false; const first = a.key < b.key, key = first ? a.key + '|' + b.key : b.key + '|' + a.key; let v = this.meets.get(key);
    if (v === undefined) {
      const sweep = q => { const out = []; for (let s = 0; s <= q.long; s += .03) { const o = {}; q.l.pose((q.s0 + s) % q.l.L, o); out.push(boxed(o, { hl: q.hl + .03, hw: q.hw + .01 })); } return out; }, A = sweep(a), B = sweep(b), last = [-1, -1];
      A.forEach((p, i) => B.forEach((o, j) => { if ((i > last[0] || j > last[1]) && Math.hypot(p.x - o.x, p.z - o.z) < a.hl + b.hl + .1 && within(p, o) > 0) { last[0] = Math.max(last[0], i); last[1] = Math.max(last[1], j); } })); v = last[0] < 0 ? false : (first ? last : last.reverse()).map(k => (k + 1) * .03); this.meets.set(key, v);
    }
    if (!v || !c) return !!v; const L = c.l.L, into = (c.s - b.s0 + L) % L; return into > b.long || into <= v[first ? 1 : 0];   // not in it yet, or not past it yet
  }
  ways(c) { return c.way_ ||= c.l.turns[c.hl.toFixed(3)]; }
  /** the corner a car is in, or the next one and how far it still is to the line */
  next(c) { const L = c.l.L; let best = null, far = 1e9; for (const q of this.ways(c)) { const into = (c.s - q.s0 + L) % L; if (into < q.long) return [q, 0, true]; const to = (q.s0 - q.before - c.s + L) % L; if (to < far) { far = to; best = q; } else if (L - to < q.before && (q.s0 - c.s + L) % L < q.before) return [q, 0, false]; } return [best, far, false]; }
  /** a long bus is in the next corner before it has left this one: then it needs both at once */
  after(c, q) { if (q.next === undefined) { const L = c.l.L; q.next = null; for (const p of this.ways(c)) { const to = (p.s0 - q.s0 + L) % L; if (p !== q && to > 0 && to < q.long) q.next = p; } } return q.next; }
  /** is there room behind the corner? A car that stands there leaves none */
  room(c, q, cars) { const p = this.p, L = c.l.L; for (const f of [.04, .5]) { c.l.pose((q.s0 + q.long + f * c.hl) % L, p); const b = boxed(p, { hl: c.hl + .03, hw: c.hw }); for (const o of cars) if (o !== c && o.on && o.v < .35 * o.top && Math.abs(o.x - b.x) < 1 && Math.abs(o.z - b.z) < 1 && within(b, boxed(o, o)) > 0) return false; } return q.behind.every(k => { const z = this.zebra.list[k]; return z.state === OPEN && !(z.want && z.t > (z.due ? 19 : 8)); }); }
  tick(cars, dt = .016) {
    for (const c of cars) { c.hold = 1e9; if (!c.on) { if (c.turn) { this.list[c.turn.i].inside.delete(c); c.turn = null; } if (c.then) { this.list[c.then.i].inside.delete(c); c.then = null; } continue; } const [q, far, inside] = this.next(c); c.near_ = q; c.far_ = far; if (c.turn && c.turn !== q) { this.list[c.turn.i].inside.delete(c); c.turn = null; } if (c.then && c.then === q && !c.turn) { c.turn = q; c.then = null; } if (inside && !c.turn) { c.turn = q; this.list[q.i].inside.set(c, q); } }
    // first come, first served; whoever has waited long keeps the later ones out
    for (const J of this.list) J.claim = null;
    for (const c of [...cars].sort((a, b) => (b.queue || 0) - (a.queue || 0))) {
      if (!c.on || c.turn) { c.queue = 0; continue; } const q = c.near_, far = c.far_, need = c.v * c.v / (2 * c.brake) * 1.4 + .09; if (far > need) { c.queue = 0; c.hold = far - .012; continue; } c.queue = (c.queue || 0) + dt;
      const J = this.list[q.i]; const next = this.after(c, q); let free = true; for (const [o, w] of J.inside) if (this.cross(q, w, o)) { free = false; break; } if (free && next) for (const [o, w] of this.list[next.i].inside) if (this.cross(next, w, o)) { free = false; break; } if (free && J.claim && this.cross(q, J.claim)) free = false; const long = c.queue > this.patience; if (long) for (const k of q.behind) this.zebra.list[k].due = true; if (free && this.room(c, next || q, cars)) { c.turn = q; J.inside.set(c, q); if (next) { c.then = next; this.list[next.i].inside.set(c, next); } c.queue = 0; } else { c.hold = Math.max(0, far - .012); if (long) J.claim ||= q; }
    }
  }
  cap(c) { return c.hold < 1.2 ? c.hold : 1e9; }
}
