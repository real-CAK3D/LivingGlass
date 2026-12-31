// What the people of the arena wear and carry. Everything becomes one skin with the body: cloth and armour that lie on the skin are cut from the body itself and lifted a little,
// so that they bend with it; helmets, shields and weapons are fixed to one joint. Measured in body heights (1 = as tall as the man), looking along +z, the left hand at +x.
import { smooth, lerp, random, hex } from './diorama.js';
import { Shape } from './shapes.js';
import { cross, unit, TAU } from './joints.js';

const { sin, cos, PI, max, min, abs, sqrt, hypot, atan2 } = Math, C45 = Math.SQRT1_2;
export const SKIN = 0, CLOTH = 1, METAL = 2, LEATHER = 3, HAIR = 4, SIGN = 5;         // SIGN and up: the painted front of a shield, see flesh in fighters.js
const BRONZE = [.62, .40, .15], IRON = [.42, .43, .45], STEEL = [.66, .67, .69], WOOD = [.23, .12, .055], HIDE = [.20, .095, .04], LINEN = [.68, .60, .46], INK = [.015, .012, .01];
const shade = (c, k) => c.map(v => v * k);
// Shape.geometry also turns every face to its light side; only that part is wanted here
const STUB = { BufferGeometry: class { setAttribute() {} setIndex() {} }, Float32BufferAttribute: class {} };

/** builds one skin out of the body, things that lie on it, and things fixed to one joint */
export class Outfit {
  constructor(body) { Object.assign(this, { b: body, p: [], n: [], c: [], s: [], m: [], j: [], w: [], i: [], swell: () => 0 }); }
  point(p, n, c, s, j, w, u = 9, v = 9) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.s.push(s); this.m.push(u, v); this.j.push(j[0], j[1], j[2], j[3]); this.w.push(w[0], w[1], w[2], w[3]); return this.s.length - 1; }
  /** the bare body. tone: its colour; swell(x, y, z) makes it thicker */
  body(tone, swell = () => 0) {
    const b = this.b, k = this.s.length;
    for (let i = 0; i < b.n; i++) { const a = i * 3, q = i * 4, P = [b.pos[a], b.pos[a + 1], b.pos[a + 2]], N = [b.nor[a], b.nor[a + 1], b.nor[a + 2]], f = swell(...P); this.point(P.map((v, e) => v + N[e] * f), N, tone.map((v, e) => v * (.3 + .7 * b.col[a + e])), SKIN, b.joint.subarray(q, q + 4), b.weight.subarray(q, q + 4)); }
    for (const t of b.index) this.i.push(k + t); this.swell = swell; return this;
  }
  /** something worn close to the skin: everywhere where(q) is above 0, lifted by thick(q), cut off clean at 0. q: { p, h (the arm as it hangs), bone, e (side) } */
  worn(where, thick, col, stuff, loose = false) {
    const b = this.b, seen = b.seen ||= Array.from({ length: b.n }, (_, i) => { const p = [b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]], n = [b.nor[i * 3], b.nor[i * 3 + 1], b.nor[i * 3 + 2]], e = p[0] < 0 ? -1 : 1, dx = abs(p[0]) - .108, dy = p[1] - .806; let best = 0; for (let k = 1; k < 4; k++) if (b.weight[i * 4 + k] > b.weight[i * 4 + best]) best = k; return { p, n, e, h: [.108 + C45 * (dx + dy), .806 + C45 * (dy - dx), p[2]], bone: b.bones[b.joint[i * 4 + best]], i }; });
    const val = seen.map(where), put = new Map(), full = (i, k, o) => { for (let q = 0; q < 4; q++) o[b.joint[i * 4 + q]] = (o[b.joint[i * 4 + q]] || 0) + b.weight[i * 4 + q] * k; };
    const slack = loose && this.slack();
    const corner = (i, j, k) => {
      const key = j < 0 ? i : min(i, j) * 65536 + max(i, j) + 1e6; if (put.has(key)) return put.get(key);
      const a = seen[i], c = seen[j < 0 ? i : j], mix = (u, v) => u.map((q, e) => lerp(q, v[e], k)), S = slack && [0, 1, 2, 3].map(e => lerp(slack[a.i * 4 + e], slack[c.i * 4 + e], k)), q = { ...a, p: mix(a.p, c.p), h: mix(a.h, c.h), n: S ? S.slice(0, 3) : mix(a.n, c.n) }, l = hypot(...q.n) || 1, N = q.n.map(v => v / l), up = thick(q) * (j < 0 ? 1 : slack ? .92 : .55) + (S ? S[3] : this.swell(...q.p)), sum = {};
      full(a.i, 1 - k, sum); if (j >= 0) full(c.i, k, sum); const top = Object.entries(sum).sort((u, v) => v[1] - u[1]).slice(0, 4); while (top.length < 4) top.push([0, 0]); const all = top.reduce((s, t) => s + t[1], 0);
      const r = this.point(q.p.map((v, e) => v + N[e] * up), N, typeof col === 'function' ? col(q) : col, stuff, top.map(t => +t[0]), top.map(t => t[1] / all)); put.set(key, r); return r;
    };
    for (let t = 0; t < b.index.length; t += 3) { const T = [b.index[t], b.index[t + 1], b.index[t + 2]], on = T.map(i => val[i] > 0); if (!on.some(Boolean)) continue; const out = []; for (let k = 0; k < 3; k++) { const a = T[k], c = T[(k + 1) % 3]; if (on[k]) out.push(corner(a, -1, 0)); if (on[k] !== on[(k + 1) % 3]) out.push(corner(a, c, val[a] / (val[a] - val[c]))); } for (let k = 1; k < out.length - 1; k++) this.i.push(out[0], out[k], out[k + 1]); }
    return this;
  }
  /** for loose cloth: at every point the way it faces and how far it stands off the skin */
  slack() {
    const b = this.b; if (b.slack) return b.slack; const n = b.n, near = Array.from({ length: n }, () => new Set()), key = new Map(), one = Array.from({ length: n }, (_, i) => { const k = [0, 1, 2].map(e => Math.round(b.pos[i * 3 + e] * 4e3)).join(); if (!key.has(k)) key.set(k, i); return key.get(k); });
    for (let t = 0; t < b.index.length; t += 3) for (let k = 0; k < 3; k++) { const p = one[b.index[t + k]], q = one[b.index[t + (k + 1) % 3]]; near[p].add(q); near[q].add(p); }
    let P = Float32Array.from(b.pos), N = Float32Array.from(b.nor); for (let round = 0; round < 26; round++) { const Q = P.slice(), M = N.slice(); for (let i = 0; i < n; i++) { if (one[i] !== i) continue; for (let e = 0; e < 3; e++) { let s = 0, m = 0; for (const q of near[i]) { s += P[q * 3 + e]; m += N[q * 3 + e]; } const c = near[i].size || 1; Q[i * 3 + e] = lerp(P[i * 3 + e], s / c, .6); M[i * 3 + e] = lerp(N[i * 3 + e], m / c, .6); } } P = Q; N = M; }
    const out = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const o = one[i] * 3, l = hypot(N[o], N[o + 1], N[o + 2]) || 1; let up = 0; for (let e = 0; e < 3; e++) { out[i * 4 + e] = N[o + e] / l; up += (P[o + e] - b.pos[o + e]) * N[o + e] / l; } out[i * 4 + 3] = min(.026, max(0, up + .002)); } return b.slack = out;
  }
  /** a shape fixed to one joint, already where it belongs on the sculpted body */
  fixed(shape, bone, stuff) { shape.geometry(STUB); const k = this.s.length, j = [this.b.id[bone], 0, 0, 0], w = [1, 0, 0, 0]; for (let i = 0; i < shape.size; i++) this.point(shape.p.slice(i * 3, i * 3 + 3), shape.n.slice(i * 3, i * 3 + 3), shape.c.slice(i * 3, i * 3 + 3), shape.sign && shape.sign[i * 2] < 9 ? shape.look : stuff, j, w, shape.sign?.[i * 2], shape.sign?.[i * 2 + 1]); for (const t of shape.i) this.i.push(k + t); return this; }
  /** a shape held in a hand (e: 1 left, -1 right), drawn round the middle of the grip: z along the thumb, the knuckles at -y */
  held(shape, e, stuff) { const G = [-.006 * e, -.3785, .004], T = (x, y, z) => [.108 * e + C45 * x - e * C45 * y, .806 + e * C45 * x + C45 * y, -.006 + z], P = [], N = []; for (let i = 0; i < shape.size; i++) { const a = i * 3; P.push(...T(shape.p[a] + G[0], shape.p[a + 1] + G[1], shape.p[a + 2] + G[2])); N.push(C45 * shape.n[a] - e * C45 * shape.n[a + 1], e * C45 * shape.n[a] + C45 * shape.n[a + 1], shape.n[a + 2]); } shape.p = P; shape.n = N; return this.fixed(shape, e > 0 ? 'handL' : 'handR', stuff); }
  /** a shape that moves with the skin under it, or as pull(x, y, z) says: [joints, weights] */
  sewn(shape, stuff, pull) {
    shape.geometry(STUB); const b = this.b, k = this.s.length;
    for (let i = 0; i < shape.size; i++) { const [x, y, z] = shape.p.slice(i * 3, i * 3 + 3); let J, W; if (pull) [J, W] = pull(x, y, z); else { let best = 9, at = 0; for (let q = 0; q < b.n; q++) { const d = (b.pos[q * 3] - x) ** 2 + (b.pos[q * 3 + 1] - y) ** 2 + (b.pos[q * 3 + 2] - z) ** 2; if (d < best) { best = d; at = q; } } J = b.joint.subarray(at * 4, at * 4 + 4); W = b.weight.subarray(at * 4, at * 4 + 4); } this.point([x, y, z], shape.n.slice(i * 3, i * 3 + 3), shape.c.slice(i * 3, i * 3 + 3), stuff, J, W); }
    for (const t of shape.i) this.i.push(k + t); return this;
  }
  geometry(T) { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['stuff', this.s, 1], ['sign_', this.m, 2], ['skinWeight', this.w, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); g.setAttribute('skinIndex', new T.Uint8BufferAttribute(this.j, 4)); g.setIndex(this.i); return g; }
}

// ---------- shapes ----------
/** a turned shape round the y axis: rows of [height, radius]; from..to in turns (0 = in front), sx and sz stretch it */
function turned(s, [x, y, z], rows, col, { from = 0, to = 1, sides = 24, sx = 1, sz = 1 } = {}) {
  const k = s.size;
  rows.forEach(([h, r], j) => { const a = rows[max(0, j - 1)], b = rows[min(rows.length - 1, j + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; let nr = (b[0] - a[0]) / l, ny = -(b[1] - a[1]) / l; if (nr < -.02) { nr = -nr; ny = -ny; } for (let i = 0; i <= sides; i++) { const t = lerp(from, to, i / sides) * TAU, X = sin(t), Z = cos(t); s.point([x + X * r * sx, y + h, z + Z * r * sz], [X * nr, ny, Z * nr], typeof col === 'function' ? col(j / (rows.length - 1), t) : col); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < sides; i++) { const a = k + j * (sides + 1) + i; s.i.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1); } return s;
}
/** a thin plate: at(u, v) gives points for u and v from 0 to 1; it gets a front and a back */
function plate(s, nu, nv, at, col, thick, back = null) {
  for (const f of [1, 0]) {
    if (!f) { nu = min(nu, 14); nv = min(nv, 12); } const k = s.size;                 // the back needs no fine points
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, w = j / nv, p = at(u, w), a = at(min(1, u + .01), w), b = at(max(0, u - .01), w), c = at(u, min(1, w + .01)), e = at(u, max(0, w - .01)), n = Array.from(unit(cross(a.map((v, q) => v - b[q]), c.map((v, q) => v - e[q])))); s.point(f ? p : p.map((v, q) => v - n[q] * thick), f ? n : n.map(v => -v), f || !back ? (typeof col === 'function' ? col(u, w) : col) : back); s.sign?.push(f ? u - .5 : 9, f ? w - .5 : 9); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = k + i * (nv + 1) + j; s.i.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2); }
  } return s;
}
const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

// ---------- helmets, round the head as it was sculpted ----------
const HEAD = [0, .945, -.008];
function crest(o, col, high) {                                            // feathers from the forehead to the neck, on a low bronze ridge
  const s = new Shape(), n = 26, r = random(4); for (let i = 0; i < n; i++) { const a = lerp(-.55, 2.25, i / (n - 1)), y = HEAD[1] + cos(a) * .066, z = HEAD[2] - sin(a) * .073, L = high * (.75 + .3 * sin(i / (n - 1) * PI)), k = .8 + r() * .4; for (const e of [-1, 1]) s.limb([[e * .003, y, z], [e * .006, y + cos(a) * L * .6, z - sin(a) * L * .6 - .004], [e * .004, y + cos(a) * L - .003, z - sin(a) * L - .012]], [.0055, .0075, .002], shade(col, k), { sides: 5 }); } o.fixed(s, 'head', CLOTH);
  const m = new Shape(); m.limb(line(12, f => { const a = lerp(-.6, 2.3, f); return [0, HEAD[1] + cos(a) * .0635, HEAD[2] - sin(a) * .07]; }), .006, BRONZE, { sides: 6 }); o.fixed(m, 'head', METAL);
}
export const HELMETS = {
  /** the big helmet of the murmillo and his kind: bowl, wide brim, a grating over the face */
  brim(o, col, { high = .05, feathers = false, metal = BRONZE } = {}) {
    const s = new Shape(), [x, y, z] = HEAD, d = shade(metal, .72); turned(s, [x, y, z], [[.062, .001], [.0595, .02], [.05, .038], [.032, .0505], [.01, .0555], [-.006, .0565]], metal, { sz: 1.17, sides: 26 });
    turned(s, [x, y - .006, z], [[0, .056], [.003, .072], [-.001, .09], [-.009, .1], [-.0105, .1], [-.004, .088], [-.002, .056]], metal, { sz: 1.12, sides: 26 }); turned(s, [x, y + .004, z], [[0, .0562], [.004, .0595], [.008, .0558]], d, { sz: 1.17, sides: 26 });
    turned(s, [x, y, z], [[-.008, .056], [-.03, .056], [-.052, .053], [-.066, .06], [-.069, .075]], metal, { from: .2, to: .8, sz: 1.1, sides: 18 });      // the back, with a guard for the neck
    turned(s, [x, y, z], line(18, f => { const h = -.008 - .072 * f; return [h, h > -.03 ? .058 : h > -.055 ? lerp(.0595, .056, (-.03 - h) / .025) : lerp(.056, .04, ((-.055 - h) / .025) ** 1.3)]; }), (f, a) => f > .06 && f < .62 && abs(sin(a)) < .82 && sin(a * 26) > -.1 && sin(f * 60) > -.75 ? INK : metal, { from: -.215, to: .215, sz: 1.14, sides: 60 });
    s.limb([[0, y - .008, z + .067], [0, y - .045, z + .068], [0, y - .078, z + .05]], .0035, d, { sides: 6 }); for (const e of [-1, 1]) s.ball([e * .058, y - .016, z + .005], [.004, .008, .008], d, { w: 10, h: 6 }); o.fixed(s, 'head', METAL); if (high) crest(o, col, high);
    if (feathers) { const f = new Shape(); for (const e of [-1, 1]) for (const q of [-1, 0, 1]) plate(f, 2, 7, (u, w) => [e * (.057 + .012 * sin(w * 2) + .012 * w), y + .012 + .098 * w * (1 - .12 * q * q), z + q * .008 * (1 + w) - .025 * w * w + (u - .5) * .018 * sqrt(max(0, sin(min(1, w * 1.15) * PI)))], shade([.8, .75, .62], q ? .85 : 1), .0012); o.fixed(f, 'head', CLOTH); }
  },
  /** the pursuer's helmet: smooth as an egg, so that a net slides off, with two small round holes */
  egg(o) {
    const s = new Shape(), [x, y, z] = HEAD, d = shade(IRON, .62); turned(s, [x, y, z], [[.066, .001], [.062, .02], [.051, .038], [.032, .051], [.008, .0565], [-.02, .0565], [-.05, .052], [-.07, .044], [-.078, .046]], (f, a) => abs(sin(a)) > .97 && f > .3 ? d : IRON, { sz: 1.2, sides: 34 }); turned(s, [x, y - .068, z], [[.012, .047], [0, .062], [-.004, .084], [-.007, .084], [-.004, .06]], IRON, { from: .18, to: .82, sz: 1.1, sides: 20 });
    s.limb(line(18, f => { const a = lerp(-1.05, 1.9, f); return [0, y + cos(a) * .071, z - sin(a) * .073]; }), line(18, f => .003 + .0055 * sin(f * PI)), IRON, { sides: 6 }); for (const e of [-1, 1]) { s.limb(line(12, f => [e * .0205 + cos(f * TAU) * .0098, y - .0105 + sin(f * TAU) * .0098, z + .0635 - abs(e * .0205 + cos(f * TAU) * .0098) * .16]), .0024, d, { sides: 5 }); s.ball([e * .0205, y - .0105, z + .0602], [.0088, .0088, .005], INK, { w: 12, h: 7 }); s.ball([e * .0565, y - .012, z], [.004, .006, .006], d, { w: 9, h: 6 }); } o.fixed(s, 'head', METAL);
  },
  /** the driver's round leather cap with straps under the chin */
  cap(o, col) { const s = new Shape(), [x, y, z] = HEAD; turned(s, [x, y, z], [[.061, .001], [.0585, .02], [.049, .037], [.031, .0495], [.012, .0535], [.004, .055]], (f, a) => abs(sin(a * 3)) < .12 ? shade(HIDE, .6) : shade(HIDE, 1.25), { sz: 1.16, sides: 30 }); turned(s, [x, y + .004, z], [[0, .0545], [.005, .0575], [.012, .0575], [.016, .0545]], col, { sz: 1.16, sides: 26 }); for (const e of [-1, 1]) s.limb([[e * .052, y + .006, z + .012], [e * .046, y - .035, z + .02], [e * .02, y - .068, z + .036], [0, y - .071, z + .04]], .0028, HIDE, { sides: 5 }); o.fixed(s, 'head', LEATHER); },
};

// ---------- weapons and shields, round the grip ----------
const knob = (s, z, col = BRONZE) => s.ball([0, 0, z], [.0095, .0095, .0095], col, { w: 10, h: 7 });
/** a blade from z0 on, with a ridge along the middle; bend curves it towards +y */
const blade = (s, z0, long, wide, col = STEEL, bend = 0) => { const n = 9, k = s.size; for (let i = 0; i <= n; i++) { const f = i / n, w = wide * (f < .72 ? 1 - .12 * sin(f / .72 * PI) : 1 - ((f - .72) / .28) ** 1.6), y = bend * f * f; for (const [e, t, nx, ny] of [[-1, 0, -.75, .65], [0, .0032, 0, 1], [1, 0, .75, .65], [1, 0, .75, -.65], [0, -.0032, 0, -1], [-1, 0, -.75, -.65]]) s.point([t * 1.1, y + e * w, z0 + long * f], [ny, nx, 0], e ? shade(col, 1.12) : col); } for (let i = 0; i < n; i++) for (const j of [0, 1, 3, 4]) { const a = k + i * 6 + j; s.i.push(a, a + 1, a + 6, a + 1, a + 7, a + 6); } return s; };
const pole = (o, e, back, front, head, r = .0082) => { const w = new Shape(); w.limb([[0, 0, -back], [0, 0, 0], [0, 0, front]], [r * .85, r, r * .85], WOOD, { sides: 8 }); o.held(w, e, LEATHER); const s = new Shape(); head(s, front); s.limb([[0, 0, -back - .02], [0, 0, -back], [0, 0, -back + .02]], [.002, r * 1.1, r], IRON, { sides: 7 }); return o.held(s, e, METAL); };
/** a shield is drawn with x to the bearer's left, y up and z outwards, and then laid into the hand */
const shield = (o, make, stuff) => { const s = new Shape(); make(s); for (const a of [s.p, s.n]) for (let i = 0; i < a.length; i += 3) { const [x, y, z] = [a[i], a[i + 1], a[i + 2]]; a[i] = y; a[i + 1] = -z; a[i + 2] = -x; } return o.held(s, 1, stuff); };
export const ARMS = {
  sword(o, e) { const s = new Shape(); blade(s, .034, .29, .0145); s.limb([[0, -.026, .031], [0, .026, .031]], .0068, BRONZE, { sides: 8 }); knob(s, -.036); o.held(s, e, METAL); const h = new Shape(); h.limb([[0, 0, -.03], [0, 0, 0], [0, 0, .03]], [.0068, .0078, .0068], [.55, .5, .4], { sides: 8 }); return o.held(h, e, LEATHER); },
  sica(o, e) { const s = new Shape(); blade(s, .034, .24, .0125, STEEL, .085); s.limb([[0, -.022, .031], [0, .022, .031]], .0064, BRONZE, { sides: 8 }); knob(s, -.036); o.held(s, e, METAL); const h = new Shape(); h.limb([[0, 0, -.03], [0, 0, .03]], .0072, HIDE, { sides: 8 }); return o.held(h, e, LEATHER); },
  spear: (o, e) => pole(o, e, .52, .70, (s, z) => { s.limb([[0, 0, z - .03], [0, 0, z + .02]], [.0095, .007], IRON, { sides: 8 }); blade(s, z + .01, .13, .017); }),
  boar: (o, e) => pole(o, e, .56, .70, (s, z) => { s.limb([[0, 0, z - .03], [0, 0, z + .02]], [.0105, .008], IRON, { sides: 8 }); blade(s, z + .01, .16, .022); s.limb([[0, -.045, z - .01], [0, .045, z - .01]], [.005, .005], IRON, { sides: 6 }); }),
  trident: (o, e) => pole(o, e, .50, .56, (s, z) => { s.limb(line(8, f => { const a = (f - .5) * PI; return [0, sin(a) * .045, z + .035 - cos(a) * .03]; }), .0058, IRON, { sides: 6 }); for (const y of [-.045, 0, .045]) { s.limb([[0, y, z + (y ? .03 : 0)], [0, y, z + .115]], .0052, IRON, { sides: 6 }); s.limb([[0, y, z + .105], [0, y, z + .118], [0, y, z + .15]], [.005, .0105, .0006], STEEL, { sides: 4 }); } }),
  staff(o, e) { const w = new Shape(); w.limb([[0, 0, -.42], [0, 0, 0], [0, 0, .42]], [.0066, .0075, .0062], [.36, .22, .1], { sides: 8 }); knob(w, .425); return o.held(w, e, LEATHER); },
  club(o, e) { const w = new Shape(), n = 14; w.limb(line(n, f => [.004 * sin(f * 9), .005 * sin(f * 7), lerp(-.07, .47, f)]), line(n, f => .012 + .028 * smooth(.3, .9, f) + (f > .97 ? -.02 : 0) + .002 * sin(f * 40)), WOOD, { sides: 12 }); w.ball([0, 0, -.075], [.017, .017, .013], shade(WOOD, .8), { w: 10, h: 7 }); o.held(w, e, LEATHER); const s = new Shape(); for (let i = 0; i < 17; i++) { const a = i * 2.4, z = .25 + (i % 6) * .038, r = .012 + .028 * smooth(.3, .9, (z + .07) / .54); s.limb([[cos(a) * r * .9, sin(a) * r * .9, z], [cos(a) * (r + .017), sin(a) * (r + .017), z]], [.0062, .0006], IRON, { sides: 6 }); } for (const z of [.22, .455]) s.limb([[0, 0, z - .006], [0, 0, z + .006]], z < .3 ? .0275 : .0375, IRON, { sides: 14 }); return o.held(s, e, METAL); },
  whip(o, e) { const s = new Shape(); s.limb([[0, 0, -.04], [0, 0, .12], [0, 0, .34]], [.007, .006, .0025], HIDE, { sides: 6 }); s.limb(line(14, f => [.03 * sin(f * 5), -.10 * f * f + .02 * sin(f * 8), .34 + .20 * f * (1 - f * .3)]), line(14, f => .0022 - .0014 * f), HIDE, { sides: 4 }); return o.held(s, e, LEATHER); },
  /** the long curved shield: 1.05 m by .65 */
  tall(o, col, trim = [.72, .55, .2]) {
    const R = .21, W = .19, H = .30, at = (u, w) => { const a = (u - .5) * 2 * W / R; return [sin(a) * R, (w - .5) * 2 * H, .045 + (cos(a) - .82) * R]; };
    shield(o, s => { s.sign = []; s.look = trim[2] > .4 ? SIGN + 1 : SIGN; plate(s, 16, 12, at, col, .008, shade(WOOD, 1.2)); }, CLOTH);
    return shield(o, s => { const n0 = s.size; turned(s, [0, 0, 0], [[.0, .058], [.004, .05], [.022, .042], [.036, .022], [.04, .001]], BRONZE, { sides: 20 }); for (let i = n0; i < s.size; i++) { const k = i * 3, y = s.p[k + 1], z = s.p[k + 2], ny = s.n[k + 1], nz = s.n[k + 2]; s.p[k + 1] = z; s.p[k + 2] = y + .08; s.n[k + 1] = nz; s.n[k + 2] = ny; } for (const w of [0, 1]) s.limb(line(12, f => at(f, w)), .0058, BRONZE, { sides: 6 }); for (const u of [0, 1]) s.limb(line(6, f => at(u, f)), .0052, BRONZE, { sides: 6 }); s.limb([[-.05, 0, .006], [0, 0, -.001], [.05, 0, .006]], .006, IRON, { sides: 6 }); }, METAL);
  },
  /** the small square one of the Thracian, .56 m */
  small(o, col) {
    const R = .19, W = .16, H = .16, at = (u, w) => { const a = (u - .5) * 2 * W / R; return [sin(a) * R, (w - .5) * 2 * H, .04 + (cos(a) - .84) * R]; };
    shield(o, s => { s.sign = []; s.look = SIGN + 2; plate(s, 14, 10, at, col, .008, shade(WOOD, 1.2)); }, CLOTH);
    return shield(o, s => { s.ball([0, 0, .066], [.034, .034, .02], BRONZE, { w: 16, h: 9 }); for (const w of [0, 1]) s.limb(line(10, f => at(f, w)), .0055, BRONZE, { sides: 6 }); for (const u of [0, 1]) s.limb(line(5, f => at(u, f)), .005, BRONZE, { sides: 6 }); s.limb([[-.05, 0, .006], [.05, 0, .006]], .006, IRON, { sides: 6 }); }, METAL);
  },
  /** the little round bronze one of the spearman, .5 m */
  round(o, col) { return shield(o, s => { const r = .145; for (const [f, z0] of [[1, .035], [-1, .029]]) { const b = s.size; for (let j = 0; j <= 9; j++) for (let i = 0; i <= 28; i++) { const q = j / 9 * r, a = i / 28 * TAU, z = z0 + .034 * (1 - (q / r) ** 2) + (j === 9 ? .004 : 0); s.point([cos(a) * q, sin(a) * q, z], [cos(a) * q * 3.2 * f, sin(a) * q * 3.2 * f, f], f > 0 ? abs(j - 6) < 1 ? col : j > 8 ? shade(BRONZE, .75) : BRONZE : shade(WOOD, 1.2)); } for (let j = 0; j < 9; j++) for (let i = 0; i < 28; i++) { const a = b + j * 29 + i; s.i.push(a, a + 1, a + 29, a + 1, a + 30, a + 29); } } s.limb([[-.05, 0, .03], [-.03, 0, .003], [.03, 0, .003], [.05, 0, .03]], .006, IRON, { sides: 6 }); }, METAL); },
  /** the throwing net, gathered in folds: .9 m long as it hangs, and more than 3 m across when it is spread */
  net(o) {
    const s = new Shape(), rope = [.60, .52, .36], n = 16, long = .50, wide = f => .014 + .118 * sin(min(1, f * 1.12) * 1.45), at = (a, f) => { const r = wide(f) * (1 + .20 * sin(a * 4) * f); return [cos(a) * r, .02 - long * f + .018 * sin(a * 3) * f, sin(a) * r * .72]; };
    for (const q of [1, -1]) for (let i = 0; i < n; i++) s.limb(line(9, f => at(i / n * TAU + q * f * 1.35, f)), .0021, shade(rope, .72 + .3 * (i % 3) / 2), { sides: 4 });
    for (let i = 0; i < 7; i++) { const a = i * 2.4, L = .10 + .02 * (i % 4); s.limb(line(8, f => { const t = f * PI, r = .016 + .034 * sin(t); return [cos(a) * r, .03 - L * (.5 - .5 * cos(t * 2)) * .9, sin(a) * r * .8]; }), .0021, shade(rope, .8), { sides: 4 }); }      // loops over his hand
    for (let i = 0; i < n; i++) { const [x, y, z] = at(i / n * TAU + 1.35, 1); s.ball([x, y - .006, z], [.0055, .008, .0055], [.2, .2, .21], { w: 7, h: 5 }); } return o.held(s, 1, CLOTH);
  },
};

// ---------- clothes ----------
/** how far everything that is already worn round the trunk stands out at a height: a function of the angle (0 in front) */
function girth(o, y, half) {
  const n = 48, R = new Float64Array(n), b = o.b, arm = b.bones.map(k => /^(arm|fore|hand)/.test(k)); for (let i = 0; i < o.s.length; i++) { const p = i * 3, x = o.p[p], z = o.p[p + 2]; if (abs(o.p[p + 1] - y) > half + .008) continue; let k = 0; for (let e = 1; e < 4; e++) if (o.w[i * 4 + e] > o.w[i * 4 + k]) k = e; if (arm[o.j[i * 4 + k]]) continue; const q = Math.floor((atan2(x, z) / TAU + 1) * n) % n; R[q] = max(R[q], hypot(x, z)); }
  for (let round = 0; round < 3; round++) for (let i = 0; i < n; i++) if (!R[i]) R[i] = max(R[(i + 1) % n], R[(i + n - 1) % n]); const S = Array.from(R, (_, i) => { let m = 0; for (let e = -4; e <= 4; e++) m += R[(i + e + n) % n] * (5 - abs(e)); return max(m / 25, R[i] - .003); });
  return a => { const f = ((a / TAU - .5 / n) % 1 + 1) % 1 * n, i = Math.floor(f) % n; return lerp(S[i], S[(i + 1) % n], f % 1); };
}
/** a strap that lies flat round the trunk with clean edges; col(f): its colour from the lower edge (-1) to the upper one (1) */
function hoop(o, y, half, thick, col, stuff) {
  const r = girth(o, y, half), s = new Shape(), n = 48, rows = [[-1, -.004], [-1, .6], [-.55, 1], [.55, 1], [1, .6], [1, -.004]]; for (const [f, up] of rows) for (let i = 0; i <= n; i++) { const a = i / n * TAU, l = r(a) + (up < 0 ? up : up * thick); s.point([sin(a) * l, y + f * half, cos(a) * l], [sin(a), f * .5, cos(a)], col(f)); }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; s.i.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } return o.sewn(s, stuff);
}
const band = (a, b, x) => min(x - a, b - x), ARM = /^(arm|fore|hand)/;
const hairline = q => q.p[1] - (.905 + .060 * smooth(-.028, .036, q.p[2]) + (q.p[2] > .01 ? .008 * smooth(.03, 0, abs(q.p[0])) : 0) - .012 * smooth(-.02, -.05, q.p[2]));
const curls = q => .0035 + .0045 * (.5 + .5 * sin(q.p[0] * 310 + sin(q.p[1] * 240) * 2) * sin(q.p[1] * 280 + q.p[2] * 260));
/** cloth below the hips follows the legs more the lower it hangs */
const hangs = (x, y) => { const f = smooth(.57, .41, y) * .9, l = smooth(-.075, .075, x); return [[0, 13, 16, 0], [1 - f, f * (1 - l), f * l, 0]]; };
export const WEAR = {
  /** a folded cloth round the hips, with an end hanging in front and behind */
  loin(o, col, long = 1) {
    const fold = q => sin(q.p[1] * 330 + abs(q.p[0]) * 120 + q.p[2] * 60); o.worn(q => ARM.test(q.bone) ? -1 : band(.462 - .10 * max(0, .055 - abs(q.p[0])) + .12 * max(0, abs(q.p[0]) - .06), .588, q.p[1]), q => .0065 + .0035 * fold(q), q => shade(col, .93 + .11 * fold(q)), CLOTH);
    for (const e of [1, -1]) { const s = new Shape(), bottom = lerp(.575, e > 0 ? .385 : .41, long); plate(s, 9, 9, (u, w) => [(u - .5) * (.105 - .022 * w) * e, lerp(.575, bottom, w) - .014 * (1 - abs(u - .5) * 2) * w, e * (e > 0 ? .066 - .006 * w + .006 * sin(w * 3) : .083 - .012 * w) + .0045 * sin(u * 19) * w], (u, w) => shade(col, (w > .9 ? .62 : 1) * (.85 + .2 * sin(u * 19))), .0025); o.sewn(s, CLOTH, hangs); }
  },
  belt(o, col = BRONZE, wide = .05) { const m = .588; hoop(o, m, wide / 2, .006, f => shade(col, abs(f) > .7 ? .62 : 1), col === HIDE ? LEATHER : METAL); if (col !== HIDE) { const s = new Shape(), r = girth(o, m, .012); for (let i = 0; i < 9; i++) { const a = (i - 4) * .27, l = r(a); s.ball([sin(a) * l, m, cos(a) * l], [.006, .006, .004], shade(col, 1.25), { w: 8, h: 5 }); } o.sewn(s, METAL); } },
  /** the padded guard of an arm, with straps */
  sleeve(o, e = -1, from = .79) { o.worn(q => q.e !== e || !ARM.test(q.bone) || /hand/.test(q.bone) ? -1 : band(.484, from, q.h[1]), q => .0055 + .0035 * abs(sin(q.h[1] * 150)), shade(LINEN, .88), CLOTH); },
  greaves(o, sides, top = .33, col = BRONZE) { for (const e of sides) { o.worn(q => q.e !== e || ARM.test(q.bone) ? -1 : min(band(.062, top, q.p[1]), q.p[2] + .030 - .012 * smooth(.25, .1, q.p[1])), q => .0098 + (q.p[1] > .27 && q.p[1] < .305 ? .003 : 0), q => shade(col, abs(q.p[1] - .262) < .006 || q.p[1] > top - .012 || abs(abs(q.p[0]) - .0565) < .0035 && q.p[1] < .25 ? 1.35 : .95), METAL); o.worn(q => q.e !== e || ARM.test(q.bone) ? -1 : band(.052, .10, q.p[1]), q => .0045 + .002 * abs(sin(q.p[1] * 260)), LINEN, CLOTH); } },
  /** quilted bindings under tall greaves */
  quilt(o, col = LINEN) { o.worn(q => ARM.test(q.bone) ? -1 : band(.06, .452, q.p[1]), q => .0032 + .0022 * abs(sin(q.p[1] * 120)), q => shade(col, .84 + .1 * abs(sin(q.p[1] * 120))), CLOTH); },
  /** strips of linen or leather round the shins */
  wraps(o, col, top = .24) { o.worn(q => ARM.test(q.bone) ? -1 : band(.07, top, q.p[1]), q => .004 + .002 * abs(sin(q.p[1] * 180)), q => shade(col, .8 + .25 * abs(sin(q.p[1] * 180))), CLOTH); },
  sandals(o) { o.worn(q => /foot/.test(q.bone) ? .011 - q.p[1] : -1, () => .0035, shade(HIDE, .7), LEATHER); for (const [y, w] of [[.05, .005], [.075, .004]]) o.worn(q => ARM.test(q.bone) || q.p[1] > .12 ? -1 : w - abs(q.p[1] - y - q.p[2] * (y < .06 ? .22 : 0)), () => .0035, HIDE, LEATHER); o.worn(q => /foot/.test(q.bone) && q.p[1] > .008 ? .006 - abs(q.p[2] - .056) : -1, () => .0035, HIDE, LEATHER); },
  /** a belted tunic with short sleeves. bands: two stripes from the shoulders down; trim: a border woven along the hem; laced: the driver's leather straps round the ribs */
  tunic(o, col, { bands = null, trim = null, hem = .33, laced = false } = {}) {
    const wave = q => sin(q.p[0] * 95 + sin(q.p[1] * 30) * 1.5) * sin(q.p[1] * 26 + q.p[2] * 30), paint = q => shade(col, .92 + .08 * wave(q)); o.worn(q => ARM.test(q.bone) ? /arm/.test(q.bone) ? q.h[1] - .685 : -1 : min(q.p[1] - .56, .870 - 1.25 * max(0, .066 - abs(q.p[0])) * (q.p[2] > 0 ? 1 : .45) - q.p[1]), q => .0115 + .003 * wave(q) + .004 * smooth(.72, .60, q.p[1]) + (ARM.test(q.bone) ? .004 * smooth(.76, .69, q.h[1]) - .004 * smooth(.72, .78, q.h[1]) : 0), paint, CLOTH, true);
    const s = new Shape(), n = 54, rows = [0, .125, .25, .375, .5, .625, .75, .875, ...(trim ? [.90, .902, .95, .952] : []), 1], m = rows.length - 1; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const f = rows[j], a = i / n * TAU, fold = sin(a * 11 + sin(a * 3)), pleat = 1 + (.055 * fold + .03 * sin(a * 19)) * f, X = sin(a), Z = cos(a); s.point([X * lerp(.096, .140, f ** .6) * pleat, lerp(.592, hem, f) + .006 * sin(a * 5) * f, Z * lerp(.076, .128, f ** .55) * pleat - .004 + .006 * f], [X, .2, Z], trim && f > .901 && f < .951 ? shade(trim, .85 + .2 * smooth(-1, 1, fold)) : bands && abs(abs(a > PI ? a - TAU : a) - .52) < .075 ? bands : shade(col, (.8 + .24 * smooth(-1, 1, fold) * f) * (j === m ? .75 : 1))); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; s.i.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } o.sewn(s, CLOTH, hangs);
    if (laced) for (let i = 0; i < 7; i++) hoop(o, .612 + i * .0205, .0098, .0055, f => shade(HIDE, (i % 2 ? .95 : 1.2) * (1 - .35 * f * f)), LEATHER); hoop(o, .592, .011, .006, f => shade(HIDE, 1.1 - .35 * f * f), LEATHER);
  },
  hair(o, col, beard = 0) { o.worn(q => /head|neck/.test(q.bone) ? hairline(q) - (abs(q.p[0]) > .0435 && q.p[2] > -.026 && q.p[2] < .008 && q.p[1] < .947 ? 1 : 0) : -1, q => curls(q) * smooth(0, .012, hairline(q)) + .001, q => shade(col, .75 + 60 * (curls(q) - .0035)), HAIR); if (beard) o.worn(q => /head|neck/.test(q.bone) ? min(q.p[2] + .004, min(.906 + .012 * smooth(.02, .036, abs(q.p[0])) - q.p[1], q.p[1] - .862)) - (abs(q.p[0]) < .0125 && abs(q.p[1] - .8965) < .0052 ? 1 : 0) : -1, q => (.002 + curls(q) * beard) * smooth(.91, .89, q.p[1]), q => shade(col, .8 + 50 * (curls(q) - .0035)), HAIR); },
  /** the high bronze plate on the net man's left shoulder */
  shoulder(o) { WEAR.sleeve(o, 1); const s = new Shape(); plate(s, 10, 8, (u, w) => { const a = (u - .5) * 2.5, r = .062 - .008 * w; return [.140 + cos(a) * r * .72, .745 + .135 * w, -.004 + sin(a) * r * 1.02]; }, (u, w) => w > .88 || u < .06 || u > .94 ? shade(BRONZE, 1.3) : BRONZE, .004, shade(BRONZE, .6)); o.fixed(s, 'clavL', METAL); },
  /** a shaggy skin round the shoulders */
  fur(o, col) {
    const over = q => /hand|fore/.test(q.bone) ? -1 : /arm/.test(q.bone) ? q.h[1] - .735 : min(q.p[1] - (.775 - .05 * smooth(.02, -.05, q.p[2])), .862 - q.p[1]); o.worn(over, q => .010 * smooth(-.004, .02, over(q)) + .002 * sin(q.p[0] * 210) * sin(q.p[1] * 190), q => shade(col, .55 + .2 * sin(q.p[0] * 160 + q.p[1] * 120)), HAIR);
    const r = random(6), s = new Shape(), spots = o.b.seen.filter(q => over(q) > -.004); for (let i = 0; i < 620; i++) {
      const q = spots[r() * spots.length | 0], arm = /arm/.test(q.bone), D = arm ? [q.e * C45, -C45, 0] : [0, -1, 0], L = .030 + .034 * r(), side = (r() - .5) * .022, lift = .006 + .014 * r(), at = (f, up, w) => q.p.map((v, e) => v + q.n[e] * up + D[e] * L * f + (e === 2 ? side * w * abs(q.n[0]) : e === 0 ? side * w * abs(q.n[2]) : 0));
      s.limb([at(0, .004, 0), at(.4, .008 + lift, .5), at(1, .010 + lift * .5, 1.3)], [.0062, .0050, .0004], shade(col, .55 + r() * r() * 1.3), { sides: 3 }); }
    o.sewn(s, HAIR);
  },
  cuffs(o) { o.worn(q => !ARM.test(q.bone) ? -1 : band(.49, .56, q.h[1]), () => .006, HIDE, LEATHER); },
};

export const TONES = [[.62, .36, .22], [.50, .27, .15], [.34, .17, .09], [.17, .085, .045], [.70, .44, .30]], LOCKS = [[.035, .022, .015], [.10, .05, .022], [.02, .015, .012], [.22, .12, .05]];
/** who is who: what each kind of person wears, what his left hand does and how he stands ready */
const UNDER = (x, y) => abs(x) < .17 ? -.016 * smooth(.35, .42, y) * smooth(.60, .55, y) : 0;                     // legs under a skirt are drawn thinner, so that a bent knee never comes through
export const KINDS = {
  murmillo: { left: 'shield', guard: 'guard', dress(o, c) { WEAR.loin(o, c); WEAR.belt(o); WEAR.sleeve(o); WEAR.greaves(o, [1], .27); WEAR.sandals(o); HELMETS.brim(o, c); ARMS.sword(o, -1); ARMS.tall(o, c); } },
  secutor: { left: 'shield', guard: 'guard', dress(o, c) { WEAR.loin(o, c); WEAR.belt(o); WEAR.sleeve(o); WEAR.greaves(o, [1], .27, IRON); WEAR.sandals(o); HELMETS.egg(o); ARMS.sword(o, -1); ARMS.tall(o, c, [.75, .72, .62]); } },
  thraex: { left: 'shield', guard: 'low', dress(o, c) { WEAR.quilt(o); WEAR.loin(o, c, .8); WEAR.belt(o); WEAR.sleeve(o); WEAR.greaves(o, [1, -1], .345); WEAR.sandals(o); HELMETS.brim(o, c, { high: .062, feathers: true }); ARMS.sica(o, -1); ARMS.small(o, c); } },
  hoplo: { left: 'shield', guard: 'spear', dress(o, c) { WEAR.quilt(o, [.55, .5, .42]); WEAR.loin(o, c, .8); WEAR.belt(o); WEAR.sleeve(o); WEAR.greaves(o, [1, -1], .345); WEAR.sandals(o); HELMETS.brim(o, c, { high: .045, feathers: true }); ARMS.spear(o, -1); ARMS.round(o, c); } },
  net: { left: 'grip', guard: 'net', net: .50, dress(o, c, h) { WEAR.hair(o, h, .5); WEAR.loin(o, c); WEAR.belt(o); WEAR.shoulder(o); WEAR.sandals(o); ARMS.trident(o, -1); ARMS.net(o); } },
  hunter: { left: 'both', guard: 'boar', dress(o, c, h) { WEAR.tunic(o, c, { trim: LINEN }); WEAR.hair(o, h, .7); WEAR.sandals(o); WEAR.wraps(o, LINEN); ARMS.boar(o, -1); }, swell: UNDER },
  judge: { left: 'grip', guard: 'staff', dress(o, c, h) { WEAR.tunic(o, c, { bands: hex(0x5e1d38), hem: .27 }); WEAR.hair(o, h, 0); WEAR.sandals(o); ARMS.staff(o, -1); }, swell: UNDER },
  driver: { left: 'grip', guard: 'drive', dress(o, c) { WEAR.tunic(o, c, { laced: true, hem: .36 }); HELMETS.cap(o, c); WEAR.wraps(o, HIDE, .26); WEAR.sandals(o); ARMS.whip(o, -1); }, swell: UNDER },
  giant: { left: 'grip', guard: 'loom', dress(o, c, h) { WEAR.loin(o, c, 1.05); WEAR.belt(o, HIDE, .07); WEAR.hair(o, h, 2.1); WEAR.fur(o, [.16, .085, .04]); WEAR.sandals(o); WEAR.cuffs(o); ARMS.club(o, -1); }, swell: (x, y, z) => .006 + .012 * smooth(.56, .62, y) * smooth(.74, .62, y) * smooth(-.02, .04, z) + (y < .5 ? .004 : 0) },
};
