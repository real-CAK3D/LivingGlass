// How a horse of the arena moves. Its back, neck and head come from the recorded movements of the skeleton in models/beasts.*, but its legs are worked out here,
// so that a hoof that stands on the sand stays exactly where it is: at a walk (four beats), a trot (two beats, from about 1.8 m/s) and while it comes to a stand.
// At a gallop (from about 3.7 m/s) the legs are the recorded ones too, and every hoof is held still for as long as it touches the ground.
// Everything is measured as in the file: metres of an animal 1.25 m high, x forward, y up, z to its right. A bone is nine numbers (where its x, y and z point) and a place.
import { v3, sub, dot, unit, aim, reach, JOINT, END, Feet, TAU, RAD, wrap, smooth, lerp } from './joints.js';
const { sin, cos, min, max, abs, sqrt, exp, floor: whole } = Math;

export const HAIR1 = 37, HAIR2 = 38, BONES = 39;                         // two more bones for the loose hair of the tail
// the legs: [bones from the top down to the hoof, front or not, when each lifts in a walk and in a trot]
const LEGS = [{ b: [22, 23, 24, 25], front: true, walk: .75, trot: .5 }, { b: [26, 27, 28, 29], front: true, walk: .25, trot: 0 }, { b: [3, 4, 5, 6], front: false, walk: 0, trot: 0 }, { b: [7, 8, 9, 10], front: false, walk: .5, trot: .5 }];
const NECK = [30, 32, 33, 34, 35, 36], DOCK = [12, 13, 14, 15], TROT = .36, GALLOP = .74;                 // scene units a second (.2 = 1 m/s)

let rig = null;
const at = (M, o, p) => v3(M[o] * p[0] + M[o + 1] * p[1] + M[o + 2] * p[2] + M[o + 3], M[o + 4] * p[0] + M[o + 5] * p[1] + M[o + 6] * p[2] + M[o + 7], M[o + 8] * p[0] + M[o + 9] * p[1] + M[o + 10] * p[2] + M[o + 11]);
const keep = v => Float64Array.from(v);
/** turns a frame round z, in degrees: a positive angle takes forward to up */
const nod = (m, d) => { const c = cos(d * RAD), s = sin(d * RAD); for (let i = 0; i < 9; i += 3) { const x = m[i], y = m[i + 1]; m[i] = x * c - y * s; m[i + 1] = x * s + y * c; } return m; };
const nodded = (v, d) => { const c = cos(d * RAD), s = sin(d * RAD); return v3(v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]); };
const yaw = (m, a) => { const c = cos(a), s = sin(a); for (let i = 0; i < 9; i += 3) { const x = m[i], z = m[i + 2]; m[i] = x * c + z * s; m[i + 2] = z * c - x * s; } return m; };

/** z: the animal of the file; H: all its moments as plain numbers; hoofs: for each leg the points of the hoof on the resting body that touch the ground */
export function prepareGait(T, z, H, hoofs) {
  const wide = z.bones * 12, rows = z.rows, M = (bone, row) => row * wide + bone * 12;
  /** the point on the resting body where two bones meet: it moves the same with both */
  const joint = (a, b) => {
    const S = [[1e-7, 0, 0], [0, 1e-7, 0], [0, 0, 1e-7]], y = [0, 0, 0]; for (let r = 0; r < rows; r++) for (let e = 0; e < 3; e++) { const p = M(a, r) + e * 4, q = M(b, r) + e * 4, c = [0, 1, 2].map(k => H[p + k] - H[q + k]), d = H[q + 3] - H[p + 3]; for (let i = 0; i < 3; i++) { y[i] += c[i] * d; for (let j = 0; j < 3; j++) S[i][j] += c[i] * c[j]; } }
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = det(S); return [0, 1, 2].map(i => det(S.map((r, k) => r.map((v, j) => j === i ? y[k] : v))) / D);
  };
  const frameOf = b => { const o = M(b, 0); return Float64Array.of(H[o], H[o + 4], H[o + 8], H[o + 1], H[o + 5], H[o + 9], H[o + 2], H[o + 6], H[o + 10]); }, place = (b, p) => keep(at(H, M(b, 0), p)), long = (p, q) => sqrt(dot(sub(p, q), sub(p, q)));
  const legs = LEGS.map((l, i) => {
    const [a, b, c, d] = l.b, top = l.front ? null : joint(2, a), mid = joint(a, b), low = joint(b, c), ankle = joint(c, d), hoof = hoofs[i].map(p => ({ p, q: place(d, p) })), toe = hoof.reduce((u, v) => v.q[0] > u.q[0] ? v : u).p, heel = hoof.reduce((u, v) => v.q[0] < u.q[0] ? v : u).p;
    const Q = { top: top && place(a, top), mid: place(a, mid), low: place(b, low), ankle: place(c, ankle), toe: place(d, toe) };
    const sole = min(...hoof.map(v => v.q[1])); return { ...l, sole, top, mid, low, ankle, toe, heel, Q, A: top ? long(Q.top, Q.mid) : 0, B: long(Q.mid, Q.low), C: long(Q.low, Q.ankle), frames: l.b.map(frameOf), foot: keep(sub(Q.ankle, Q.toe)), shin: keep(sub(Q.low, Q.ankle)) };
  });
  // how high above the ground each hoof stays at its lowest in the recorded gallop
  for (const l of legs) { const c = z.clips.run; l.over = 9; for (let r = c.row; r < c.row + c.steps; r++) l.over = min(l.over, at(H, M(l.b[3], r), l.toe)[1], at(H, M(l.b[3], r), l.heel)[1]); }
  const dock = DOCK.map((b, i) => joint(i ? DOCK[i - 1] : 2, b)), data = new Float32Array(BONES * 12 * 6), tex = new T.DataTexture(data, BONES * 3, 6, T.RGBAFormat, T.FloatType); tex.needsUpdate = true;
  const nape = joint(19, 32); nape[0] = 0;   // both only ever turn about the line across the body, so where on that line it lies is unknown: the middle
  rig = { nape, H, wide, clips: z.clips, legs, dock, data, tex, hair: [null, null] }; return rig;
}
/** where the hair of the tail bends, on the resting body */
export const tailHair = (a, b) => { rig.hair = [a, b]; };

export class Steps {
  /** row: which of the six horses this is */
  constructor(row) {
    Object.assign(this, { row, o: row * BONES * 12, feet: new Feet(LEGS.map(l => l.walk)), homes: LEGS.map(() => [0, 0, 0]), clock: Math.random() * 9, run: 0, go: 0, trot: 0, beat: Math.random(), sag: 0, stream: 0, sway: [0, 0], leg: LEGS.map(() => ({ held: false, x: 0, z: 0, dx: 0, dz: 0, toe: new Float64Array(3), foot: new Float64Array(3), shin: new Float64Array(3), hoof: new Float64Array(9), elbow: new Float64Array(3), upper: new Float64Array(9), stands: false })) });
    this.F = new Float64Array(9); this.pose = new Float64Array(BONES * 12);
  }
  /** he is put down somewhere else */
  fresh() { this.feet.new = true; for (const l of this.leg) { l.held = false; l.dx = l.dz = 0; } }
  /** adds a moment of a recorded movement to the pose */
  mix(clip, phase, k, first) { const { H, wide } = rig, p = this.pose, q = ((phase % 1) + 1) % 1 * clip.steps, i = whole(q) % clip.steps, f = q - whole(q), a = (clip.row + i) * wide, b = (clip.row + (i + 1) % clip.steps) * wide; if (first) for (let e = 0; e < wide; e++) p[e] = 0; if (k > 0) for (let e = 0; e < wide; e++) p[e] += k * (H[a + e] * (1 - f) + H[b + e] * f); }
  /** writes a bone: its frame F, and the point p of the resting body that comes to lie at q */
  bone(b, F, p, q) { const o = b * 12, P = this.pose; for (let e = 0; e < 3; e++) { P[o + e * 4] = F[e]; P[o + e * 4 + 1] = F[3 + e]; P[o + e * 4 + 2] = F[6 + e]; P[o + e * 4 + 3] = q[e] - F[e] * p[0] - F[3 + e] * p[1] - F[6 + e] * p[2]; } }
  read(b, F) { const o = b * 12, P = this.pose; for (let e = 0; e < 3; e++) { F[e] = P[o + e * 4]; F[3 + e] = P[o + e * 4 + 1]; F[6 + e] = P[o + e * 4 + 2]; } return F; }
  /** one moment. The horse stands at x, z in the scene and looks along h; k: scene units for a metre of the file; v: how fast it goes; vx, vz: the same as a direction */
  tick(dt, x, z, h, k, v, vx, vz) {
    const { clips, legs, H, wide } = rig, S = sin(h), C = cos(h), near = (a, b, r) => a + (b - a) * (1 - exp(-dt * r)); this.clock += dt;
    this.go = near(this.go, smooth(.01, .08, v), 7); this.trot = near(this.trot, smooth(TROT - .03, TROT + .03, v), 5); this.run = near(this.run, v > GALLOP ? 1 : 0, 7); if (this.run < .004) this.run = 0; if (this.run > .996) this.run = 1;
    const { go, trot, run } = this, mps = v / .2, duty = lerp(.62, .36, trot), pace = lerp(.42 + .52 * mps, max(1.15, .62 + .30 * mps), trot), feet = this.feet;
    this.beat = (this.beat + v * dt / (clips.run.speed * k * clips.run.seconds)) % 1;
    // the body
    this.mix(clips.stand, 0, (1 - run) * (1 - go * .3), true); this.mix(clips.walk, feet.u, (1 - run) * go * .3); this.mix(clips.run, this.beat, run); const P = this.pose;
    const bob = (1 - run) * go * lerp(.008 * cos(feet.u * 2 * TAU), .024 * cos(feet.u * 2 * TAU + .6), trot);
    // on his feet he breathes, nods and looks about (the recorded way of standing walks to and fro, so only its first moment is used)
    const calm = 1 - run, ct = this.clock, look = calm * (1 - go * .6) * 7 * sin(ct * .37) * sin(ct * .23 + 1), dip = calm * (1.5 * sin(ct * 1.1) + (1 - go) * 5 * sin(ct * .31) ** 3 + go * 3.5 * sin(feet.u * 2 * TAU + 1)); NECK.forEach((b, i) => this.turnRound(b, rig.nape, 19, dip, look, i === 0));
    // where every hoof should be
    LEGS.forEach((l, i) => { const L = legs[i], f = feet.f[i], px = L.Q.toe[0], pz = L.Q.toe[2] * lerp(1, .8, trot); f.shift += wrap((lerp(l.walk, l.trot, trot) - f.shift) * TAU) / TAU * min(1, dt * 4); const o = this.homes[i]; o[0] = x + (S * px - C * pz) * k; o[1] = z + (C * px + S * pz) * k; o[2] = h; });
    feet.step(dt, this.homes, vx, vz, pace, duty, .035 * k, lerp(.075, .11, trot) * k);
    let need = 0;
    for (let i = 0; i < 4; i++) {
      const L = legs[i], f = feet.f[i], l = this.leg[i], hoof = L.b[3], dx = (f.x - x) / k, dz = (f.z - z) / k; let tx = S * dx + C * dz, ty = f.up / k, tz = S * dz - C * dx; const ahead = tx - L.Q.toe[0], q = f.air ? f.q : 0, arc = sin(q * Math.PI);
      let pitch = f.air ? lerp(38, -4, smooth(0, .8, q)) * go + arc * 30 * go : lerp(0, 34, smooth(.62, 1, f.late)) * go, lean = ahead * 34 - (f.air ? arc * (L.front ? 0 : 30) * go : 0) - (f.air ? 0 : 9 * smooth(.7, 1, f.late) * go); let stands = !f.air; ty += (L.Q.toe[1] - L.sole) * max(0, 1 - pitch / 12);
      // the foot from its toe, the long bone above it, and the hoof itself
      for (let e = 0; e < 9; e++) l.hoof[e] = L.frames[3][e]; nod(l.hoof, -pitch); yaw(l.hoof, wrap(f.yaw - h)); keepIn(l.foot, nodded(L.foot, -pitch)); keepIn(l.shin, nodded(L.shin, lean));
      if (run > 0) {
        const { row, steps } = clips.run, w = this.beat * steps, a = whole(w) % steps, g = w - whole(w), R1 = (row + a) * wide, R2 = (row + (a + 1) % steps) * wide, mixAt = (b, p) => { const u = at(H, R1 + b * 12, p), t = at(H, R2 + b * 12, p); return v3(lerp(u[0], t[0], g), lerp(u[1], t[1], g), lerp(u[2], t[2], g)); };
        const toe = mixAt(hoof, L.toe), heel = mixAt(hoof, L.heel), ankle = mixAt(L.b[2], L.ankle), low = mixAt(L.b[2], L.low), lowest = min(toe[1], heel[1]) - L.over; toe[1] -= L.over; if (run > .5) stands = lowest < .022;
        const y = stands ? toe[1] - lowest : max(toe[1], toe[1] - lowest); tx = lerp(tx, toe[0], run); ty = lerp(ty, y, run); tz = lerp(tz, toe[2], run); for (let e = 0; e < 3; e++) { l.foot[e] = lerp(l.foot[e], ankle[e] - toe[e], run); l.shin[e] = lerp(l.shin[e], low[e] - ankle[e], run); }
        const o = hoof * 12, F = this.F; for (let e = 0; e < 3; e++) { F[e] = P[o + e * 4]; F[3 + e] = P[o + e * 4 + 1]; F[6 + e] = P[o + e * 4 + 2]; } for (let e = 0; e < 9; e++) l.hoof[e] = lerp(l.hoof[e], F[e], run);
      }
      // a hoof that touches the sand is held where it came down; afterwards it goes back to its own path
      let wx = x + (S * tx - C * tz) * k, wz = z + (C * tx + S * tz) * k; if (run > 0 || l.held) { if (stands) { if (!l.held) { l.held = true; l.x = wx + l.dx; l.z = wz + l.dz; } l.dx = l.x - wx; l.dz = l.z - wz; } else { l.held = false; const d = exp(-dt * 14); l.dx *= d; l.dz *= d; } } if (run === 0 && stands) l.held = false; if (abs(l.dx) + abs(l.dz) > .4 * k * 3) { l.held = false; l.dx = l.dz = 0; }
      if (run > 0 || !stands) { wx += l.dx; wz += l.dz; } else l.dx = l.dz = 0; const ex = (wx - x) / k, ez = (wz - z) / k; l.toe[0] = S * ex + C * ez; l.toe[1] = ty; l.toe[2] = S * ez - C * ex; l.stands = stands;
      // how far the body must sink for the hoofs on the ground to be reached
      const fx = l.toe[0] + l.foot[0], fy = l.toe[1] + l.foot[1], fz = l.toe[2] + l.foot[2]; let top, long, gx = fx, gy = fy, gz = fz;
      if (L.front) { this.read(L.b[0], l.upper); const e0 = at(P, L.b[0] * 12, L.mid), sh = v3(e0[0] + .13, e0[1] + .29, e0[2]), turn = max(-34, min(34, (l.toe[0] - L.Q.toe[0]) * 80)) * (1 - run); nod(l.upper, turn); const r = nodded(sub(e0, sh), turn); for (let e = 0; e < 3; e++) l.elbow[e] = sh[e] + r[e]; top = l.elbow; long = L.B + L.C; }
      else { top = at(P, 2 * 12, L.top); gx += l.shin[0]; gy += l.shin[1]; gz += l.shin[2]; long = L.A + L.B; }
      if (stands) { const r = long * .996, d2 = (gx - top[0]) ** 2 + (gz - top[2]) ** 2; need = max(need, top[1] + bob - gy - sqrt(max(.01, r * r - d2))); }
    }
    this.sag = min(.09, max(0, this.sag + (need - this.sag) * (need > this.sag ? 1 - exp(-dt * 40) : 1 - exp(-dt * 5)))); const drop = bob - this.sag; for (let b = 0; b < 37; b++) P[b * 12 + 7] += drop;
    // the legs
    for (let i = 0; i < 4; i++) {
      const L = legs[i], l = this.leg[i], [a, b, c, d] = L.b, ankle = keepIn(ANKLE, v3(l.toe[0] + l.foot[0], l.toe[1] + l.foot[1], l.toe[2] + l.foot[2]));
      if (L.front) { l.elbow[1] += drop; this.bone(a, l.upper, L.mid, l.elbow); reach(l.elbow, ankle, L.B, L.C, v3(1, 0, 0)); this.segment(b, L.frames[1], L.mid, L.Q.mid, L.Q.low, l.elbow, JOINT); this.segment(c, L.frames[2], L.low, L.Q.low, L.Q.ankle, JOINT, END); }
      else { const hip = keepIn(HIP, at(P, 2 * 12, L.top)), n = unit(l.shin), hock = keepIn(HOCK, v3(ankle[0] + n[0] * L.C, ankle[1] + n[1] * L.C, ankle[2] + n[2] * L.C)); reach(hip, hock, L.A, L.B, v3(1, .15, 0)); const kx = JOINT[0], ky = JOINT[1], kz = JOINT[2], ex = END[0], ey = END[1], ez = END[2]; this.segment(a, L.frames[0], L.top, L.Q.top, L.Q.mid, hip, v3(kx, ky, kz)); this.segment(b, L.frames[1], L.mid, L.Q.mid, L.Q.low, v3(kx, ky, kz), v3(ex, ey, ez)); this.segment(c, L.frames[2], L.low, L.Q.low, L.Q.ankle, v3(ex, ey, ez), ankle); }
      this.bone(d, l.hoof, L.ankle, ankle);
    }
    // the tail: it streams out behind at speed and swings from side to side; the loose hair follows a little later
    const t = this.clock, lift = -(2 + 34 * smooth(.25, 1.25, v)); this.stream = near(this.stream, lift, 3); const side = 5 * sin(t * 1.3) + 4 * sin(t * 2.9) * go + 5 * run * sin(this.beat * TAU); this.sway[0] = near(this.sway[0], side, 5); this.sway[1] = near(this.sway[1], this.sway[0], 4);
    for (let j = 0; j < 4; j++) { for (let m = j; m < 4; m++) this.turnRound(DOCK[m], rig.dock[j], DOCK[j], this.stream * .3, side * .35, m === j); }
    if (rig.hair[0]) { const last = DOCK[3] * 12; for (const b of [HAIR1, HAIR2]) for (let e = 0; e < 12; e++) P[b * 12 + e] = P[last + e]; const flow = this.stream * .35 + 3 * run * sin(this.beat * TAU + 1); this.turnRound(HAIR1, rig.hair[0], HAIR1, flow, this.sway[0] * .8, true); for (let e = 0; e < 12; e++) P[HAIR2 * 12 + e] = P[HAIR1 * 12 + e]; this.turnRound(HAIR2, rig.hair[1], HAIR2, flow, this.sway[1] * 1.2, true); }
    const D = rig.data, o = this.o; for (let e = 0; e < BONES * 12; e++) D[o + e] = P[e]; rig.tex.needsUpdate = true;
  }
  /** turns bone b round the spot of bone `by` where p of the resting body is: up and down by a, sideways by s, in degrees */
  turnRound(b, p, by, a, s, first) { if (first) keepIn(PIVOT, at(this.pose, by * 12, p)); const P = this.pose, o = b * 12, ca = cos(a * RAD), sa = sin(a * RAD), cs = cos(s * RAD), ss = sin(s * RAD); for (let c = 0; c < 4; c++) { const w = c === 3 ? 1 : 0; let x = P[o + c] - w * PIVOT[0], y = P[o + 4 + c] - w * PIVOT[1], z = P[o + 8 + c] - w * PIVOT[2]; const x1 = x * ca - y * sa, y1 = x * sa + y * ca, y2 = y1 * cs - z * ss, z2 = y1 * ss + z * cs; P[o + c] = x1 + w * PIVOT[0]; P[o + 4 + c] = y2 + w * PIVOT[1]; P[o + 8 + c] = z2 + w * PIVOT[2]; } }
  /** a bone that runs from q0 to q1 on the standing horse now runs from a to b */
  segment(bone, F0, p, q0, q1, a, b) { const F = this.F; for (let e = 0; e < 9; e++) F[e] = F0[e]; aim(F, unit(sub(q1, q0)), unit(sub(b, a))); this.bone(bone, F, p, a); }
  /** where a point of the skin is, for the reins and for measuring: J and W are its four bones and weights */
  skin(J, W, i, p, out) { const P = this.pose; let s = 0; out[0] = out[1] = out[2] = 0; for (let k = 0; k < 4; k++) { const w = W[i * 4 + k]; if (!w) continue; const q = at(P, J[i * 4 + k] * 12, p); s += w; for (let e = 0; e < 3; e++) out[e] += q[e] * w; } for (let e = 0; e < 3; e++) out[e] /= s; return out; }
}
const HIP = new Float64Array(3), HOCK = new Float64Array(3), ANKLE = new Float64Array(3), PIVOT = new Float64Array(3), keepIn = (o, v) => { o[0] = v[0]; o[1] = v[1]; o[2] = v[2]; return o; };
