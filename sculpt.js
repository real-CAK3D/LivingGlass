// Figures in stone and gilt bronze: real bodies in hand-made poses, draped, armed and winged, with horses. The Arc de Triomphe and the bridges of Paris stand full of them.
// A figure is worked in its own space, one unit tall and looking along +x, and then set down where it belongs, in the round or flattened into a relief.
import { Rig, person, pose } from './rig.js';
import { clamp, lerp } from './diorama.js';

const { cos, sin, PI, hypot, max, min, abs } = Math, TAU = PI * 2;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];

/** a lump of clay: triangles with a soft normal at every corner */
export class Clay {
  constructor() { this.p = []; this.n = []; }
  tri(a, b, c, na, nb, nc) { this.p.push(...a, ...b, ...c); this.n.push(...na, ...nb, ...nc); }
  /** a sheet through rows of points. ring: the rows close on themselves. both: seen from both sides */
  sheet(rows, { ring = false, both = false } = {}) {
    const R = rows.length, C = rows[0].length, N = rows.map(r => r.map(() => [0, 0, 0])), cols = ring ? C : C - 1;
    const face = (i, j, k, l, m, n) => { const a = rows[i][j], u = cross(sub(rows[k][l], a), sub(rows[m][n], a)); for (const [p, q] of [[i, j], [k, l], [m, n]]) N[p][q] = add(N[p][q], u); };
    for (let i = 1; i < R; i++) for (let j = 0; j < cols; j++) { const q = (j + 1) % C; face(i - 1, j, i, j, i, q); face(i - 1, j, i, q, i - 1, q); }
    for (const r of N) for (let j = 0; j < C; j++) r[j] = unit(r[j]); const no = a => [-a[0], -a[1], -a[2]];
    for (let i = 1; i < R; i++) for (let j = 0; j < cols; j++) { const q = (j + 1) % C; for (const [a, b, c] of [[[i - 1, j], [i, j], [i, q]], [[i - 1, j], [i, q], [i - 1, q]]]) { const A = [a, b, c].map(([x, y]) => rows[x][y]), B = [a, b, c].map(([x, y]) => N[x][y]); this.tri(...A, ...B); if (both) this.tri(A[2], A[1], A[0], no(B[2]), no(B[1]), no(B[0])); } }
  }
  /** a limb along a path: radii are [across, deep] or one number; flat: which way the second radius goes */
  limb(path, radii, sides = 8, flat = [0, 0, 1]) {
    const n = path.length, rows = path.map((p, i) => { const d = unit(sub(path[min(n - 1, i + 1)], path[max(0, i - 1)])), v = unit(sub(flat, d.map(k => k * (flat[0] * d[0] + flat[1] * d[1] + flat[2] * d[2])))), u = cross(d, v), [a, b] = Array.isArray(radii[i]) ? radii[i] : [radii[i], radii[i]]; return Array.from({ length: sides }, (_, k) => { const t = k / sides * TAU; return add(add(p, u, cos(t) * a), v, sin(t) * b); }); });
    rows.unshift(rows[0].map(() => path[0])); rows.push(rows[0].map(() => path[n - 1])); this.sheet(rows, { ring: true });
  }
  ball([x, y, z], [a, b, c], sides = 10, from = 0, to = PI) { const rows = []; for (let i = 0; i <= 5; i++) { const t = from + (to - from) * i / 5; rows.push(Array.from({ length: sides }, (_, k) => { const f = -k / sides * TAU; return [x + cos(f) * sin(t) * a, y + cos(t) * b, z + sin(f) * sin(t) * c]; })); } this.sheet(rows, { ring: true }); }
}

/** one feather: a long leaf with a raised rib */
function feather(c, root, tip, wide, up) { const d = sub(tip, root), s = unit(cross(d, up)), m = add(root, d, .62), L = add(m, s, wide), R = add(m, s, -wide), rib = add(m, up, wide * .5); c.sheet([[root, root, root], [L, rib, R], [tip, tip, tip]], { both: true }); }
/** a wing from the shoulder. e: 1 right, -1 left. raise: how steeply it goes up */
function wing(c, at, e, long, raise = 60, back = .35) {
  const a = raise * PI / 180, bone = f => { const g = a - f * f * .5; return [at[0] - back * long * .5 * f, at[1] + long * (sin(a) * f * .75 + .1 * sin(f * PI)), at[2] + e * long * (cos(g) * f * .62)]; }, up = [1, .1, -.2 * e];
  c.limb([0, .25, .5, .75, 1].map(bone), [.028, .036, .034, .026, .012].map(v => v * long / .6), 6);
  for (const [n, l0, l1, w, lift] of [[11, .42, .78, .05, 0], [10, .26, .42, .046, .012], [9, .15, .2, .042, .024]]) for (let i = 0; i < n; i++) { const f = .06 + .94 * i / (n - 1), r = bone(f), t = lerp(-95, raise * .62 - 28, f ** 1.3) * PI / 180, l = lerp(l0, l1, f) * long; const root = [r[0] + lift, r[1], r[2]]; feather(c, root, [root[0] - .06 * l, root[1] + sin(t) * l, root[2] + e * (cos(t) * l * .8 + .1 * l)], w * long / .75, up); }
}

/** the bodies, posed once each. how: what one wears and carries */
export class Studio {
  constructor(T, bodies) { this.T = T; this.bodies = bodies; this.rigs = new Map(); }
  body(k) { if (!this.rigs.has(k)) this.rigs.set(k, new Rig(this.T, this.bodies, 'p' + k, null)); return this.rigs.get(k); }
  /** kind: which body. how: { pose, gown: 0..1 how far down the skirt reaches, cloak, helmet, crown, hood, wings, sword, spear, shield, horn, wreath, flag, tablet } */
  figure(kind, { gown = 0, cloak = 0, blow = 0, helmet, crown, hair, wings = 0, raise = 60, sword, spear, shield, horn, wreath, flag, tablet, cuirass, pack, ...how } = {}) {
    const c = new Clay(), r = this.body(kind); person(r, pose(how)); const low = r.low, at = (n, o) => r.point(n, o);
    for (const { g } of r.parts) { const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index.array; for (let i = 0; i < ix.length; i++) { const k = ix[i] * 3, l = hypot(n[k], n[k + 1], n[k + 2]) || 1; c.p.push(p[k], p[k + 1] - low, p[k + 2]); c.n.push(n[k] / l, n[k + 1] / l, n[k + 2] / l); } }
    const hips = at('Hips'), neck = at('Neck'), chest = mix(at('RightArm'), at('LeftArm'), .5), M = r.m[r.id.Spine2], fore = [M[0], M[1], M[2]], up = unit(sub(neck, hips)), right = [M[6], M[7], M[8]], hand = e => at((e > 0 ? 'Right' : 'Left') + 'ForeArm', [0, 0, e * .175]) , head = o => at('Neck', o), grip = e => { const f = at((e > 0 ? 'Right' : 'Left') + 'ForeArm'); return unit(sub(hand(e), f)); };
    if (gown) {                                                          // cloth hangs from the waist round both legs, in folds that deepen towards the hem
      const knees = [at('RightLeg'), at('LeftLeg')], feet = [at('RightFoot'), at('LeftFoot')], rows = [], n = 26, waist = add(hips, up, .075), end = gown * 2;
      for (let q = 0; q <= 7; q++) { const f = q / 7 * end, pick = (a, b, k) => mix(a, b, clamp(k, 0, 1)), legs = [0, 1].map(i => f < 1 ? pick(add(hips, sub(i ? [0, 0, -1] : [0, 0, 1], [0, 0, 0]), .035), knees[i], f) : pick(knees[i], feet[i], f - 1)), y = q ? min(legs[0][1], legs[1][1]) * .5 + max(legs[0][1], legs[1][1]) * .5 : waist[1], mid = q ? mix(legs[0], legs[1], .5) : waist;
        rows.push(Array.from({ length: n }, (_, k) => { const t = -k / n * TAU, X = cos(t), Z = sin(t), reach = q ? max(...legs.map(l => (l[0] - mid[0]) * X + (l[2] - mid[2]) * Z)) + .066 : .078, fold = 1 + (.03 + .1 * f / 2) * sin(t * 8 + q * .35 + kind) * (q ? 1 : .3) + .03 * f * sin(t * 13 + kind * 2), l = reach * fold; const blown = blow * f * f * .06; return [mid[0] + X * l - blown, y - (q ? .012 * f * sin(t * 4 + kind) : 0), mid[2] + Z * l]; })); }
      c.sheet(rows, { ring: true, both: true });
    }
    if (cuirass) { const rows = []; for (let q = 0; q <= 4; q++) { const f = q / 4, m = mix(add(hips, up, .02), add(chest, up, -.01), f), a = lerp(.078, .088, f), b = lerp(.088, .115, f); rows.push(Array.from({ length: 14 }, (_, k) => { const t = -k / 14 * TAU; return add(add(m, fore, cos(t) * a), right, sin(t) * b); })); } rows.reverse(); c.sheet(rows, { ring: true }); for (let i = 0; i < 9; i++) { const t = i / 9 * TAU, m = add(add(hips, fore, cos(t) * .085), right, sin(t) * .095), d = [cos(t) * fore[0] + sin(t) * right[0], 0, cos(t) * fore[2] + sin(t) * right[2]], e = [m[0] + d[0] * .03, m[1] - .13, m[2] + d[2] * .03], s = unit(cross(d, [0, 1, 0])); c.sheet([[add(m, s, .03), add(m, s, -.03)], [add(e, s, .028), add(e, s, -.028)]], { both: true }); } }
    if (cloak) { const rows = [], n = 13, L = cloak; for (let q = 0; q <= 8; q++) { const f = q / 8; rows.push(Array.from({ length: n }, (_, k) => { const s = (k / (n - 1) - .5) * 2, wide = lerp(.115, .19, f), deep = -.055 - .05 * f - blow * f * f * .34 + .045 * abs(s) * (1 - f) + .02 * f * sin(k * 2.1 + kind + q * .3), y = -L * f * (1 - .35 * blow * f) + .025 * (1 - abs(s)) * (1 - f); return add(add(add(chest, right, s * wide + blow * f * f * .1 * sin(q)), [fore[0], 0, fore[2]], deep), [0, 1, 0], y + .02); })); } c.sheet(rows, { both: true }); }
    if (helmet) { const rows = []; for (let i = 0; i <= 4; i++) { const t = i / 4 * PI * .52; rows.push(Array.from({ length: 12 }, (_, k) => { const a = -k / 12 * TAU; return head([.008 + cos(a) * sin(t) * .062, .106 + cos(t) * .066, sin(a) * sin(t) * .052]); })); } c.sheet(rows, { ring: true }); const crest = []; for (let i = 0; i <= 8; i++) { const t = lerp(-.9, 2.5, i / 8), a = [.008 + sin(-t + .35) * .06, .106 + cos(-t + .35) * .066], b = [.008 + sin(-t + .35) * .105, .106 + cos(-t + .35) * .115]; crest.push([head([a[0], a[1], .012]), head([b[0], b[1], .006]), head([b[0], b[1], -.006]), head([a[0], a[1], -.012])]); } c.sheet(crest, { both: true }); }
    if (hair) { const rows = []; for (let i = 0; i <= 4; i++) { const t = i / 4 * PI * .62; rows.push(Array.from({ length: 12 }, (_, k) => { const a = -k / 12 * TAU, w = 1 + .1 * sin(a * 7 + i * 2 + kind), back = cos(a) < .2 ? 1 : .82; return head([-.004 + cos(a) * sin(t) * .062 * w * back, .108 + cos(t) * .062 * w, sin(a) * sin(t) * .054 * w]); })); } c.sheet(rows, { ring: true }); c.ball(head([-.064, .09, 0]), [.026, .026, .026], 8); }
    if (crown) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, p = (t, h, d) => head([.006 + cos(t) * d, h, sin(t) * d * .86]); feather(c, p(a, .13, .058), p(a + .5, .155, .066), .014, [cos(a), .3, sin(a)]); }
    if (wings) for (const e of [1, -1]) wing(c, add(add(chest, fore, -.05), right, e * .03), e, wings, raise);
    const bar = (a, b, w) => c.limb([a, mix(a, b, .5), b], w, 6);
    if (sword) { const e = sword.left ? -1 : 1, h = hand(e), d = unit(sword.to || add(grip(e), [0, 1, 0], .8)); bar(add(h, d, -.05), add(h, d, .02), [.011, .012, .011]); const s = unit(cross(d, [.2, .1, 1])); bar(add(add(h, d, .02), s, -.045), add(add(h, d, .02), s, .045), [.009, .011, .009]); c.limb([add(h, d, .02), add(h, d, .22), add(h, d, .4), add(h, d, .46)], [[.018, .006], [.016, .006], [.013, .005], .002], 6, s); }
    if (spear) { const h = hand(spear.left ? -1 : 1), d = unit(spear.to || [.05, 1, 0]), a = spear.long || 1.1; bar(add(h, d, -a * .55), add(h, d, a * .5), [.01, .01, .009]); c.limb([add(h, d, a * .5), add(h, d, a * .53), add(h, d, a * .62)], [.01, [.026, .007], .001], 6); }
    if (shield) { const e = shield.right ? 1 : -1, f = at((e > 0 ? 'Right' : 'Left') + 'ForeArm', [0, 0, e * .09]), o = unit(shield.to || add([fore[0], .1, fore[2]], right, e * .8)), s = unit(cross(o, [0, 1, 0])), v = cross(s, o), R = shield.size || .2, rows = []; for (let i = 0; i <= 4; i++) { const t = [0, .3, .85, .88, 1][i], d = [.075, .06, .02, .034, .026][i]; rows.push(Array.from({ length: 18 }, (_, k) => { const a = k / 18 * TAU; return add(add(add(f, o, d + .02), s, cos(a) * t * R), v, sin(a) * t * R * (shield.tall || 1)); })); } c.sheet(rows, { ring: true, both: true }); }
    if (horn) { const h = hand(1), m = head([.07, .075, 0]), d = unit(sub(h, m)); c.limb([m, add(m, d, .2), add(m, d, .42), add(m, d, .5), add(m, d, .54)], [.007, .01, .016, .03, .052], 9); }
    if (wreath) { const h = hand(wreath.left ? -1 : 1); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, p = t => [h[0] + cos(t) * .06 + .02, h[1] + .012 * (i % 2 ? 1 : -1), h[2] + sin(t) * .06]; feather(c, p(a), p(a + .55), .014, [cos(a), i % 2 ? .8 : -.8, sin(a)]); } }
    if (flag) { const h = hand(flag.left ? -1 : 1), d = unit(flag.to || [-.15, 1, 0]), L = flag.long || 1, tip = add(h, d, L * .8); bar(add(h, d, -L * .4), tip, [.01, .01, .008]); c.ball(add(tip, d, .02), [.018, .03, .018], 6); const s = flag.way || [-.3, 0, -1], rows = []; for (let i = 0; i <= 6; i++) { const f = i / 6; rows.push(Array.from({ length: 8 }, (_, k) => { const g = k / 7; return add(add(add(h, d, L * (.76 - g * .42)), s, f * .42 * L), [.3, -1, .2], .05 * L * sin(f * 7 + g * 2) * f + .1 * f * f * L); })); } c.sheet(rows, { both: true }); }
    if (tablet) { const h = hand(-1), a = [.25, .95, 0], s = [0, 0, 1]; c.sheet([[-1, 1].map(k => add(add(h, a, .2), s, k * .09)), [-1, 1].map(k => add(add(h, a, -.06), s, k * .09))], { both: true }); }
    if (pack) c.ball(add(add(chest, fore, -.1), up, -.06), [.05, .085, .07], 8);
    return c;
  }
  /** a horse, 1 unit at the withers, looking along +x. how: 'stand', 'walk', 'rear' */
  horse(how = 'walk', turn = 0) {
    const c = new Clay(), rear = how === 'rear', a = rear ? .62 : 0, C = cos(a), S = sin(a), px = -.42, py = .78, lift = p => rear && p[3] !== 1 ? [px + (p[0] - px) * C - (p[1] - py) * S, py + (p[0] - px) * S + (p[1] - py) * C - .1, p[2]] : [p[0], p[1], p[2]], limb = (path, r, n = 9) => c.limb(path.map(lift), r, n), bend = p => [p[0], p[1], p[2] + turn * max(0, p[0] - .4) * .9];
    limb([[-.66, .84, 0], [-.6, .84, 0], [-.42, .82, 0], [-.15, .77, 0], [.15, .76, 0], [.36, .8, 0], [.5, .84, 0], [.56, .86, 0]], [[.06, .05], [.16, .13], [.21, .185], [.2, .19], [.21, .185], [.22, .17], [.15, .11], [.05, .04]], 12);
    limb([[.36, .88, 0], [.5, 1.04, 0], [.62, 1.2, 0], [.7, 1.32, 0]].map(bend), [[.2, .105], [.155, .085], [.12, .07], [.085, .06]], 10);
    limb([[.64, 1.38, 0], [.72, 1.34, 0], [.84, 1.2, 0], [.96, 1.04, 0], [1, .99, 0]].map(bend), [[.05, .045], [.09, .065], [.075, .055], [.05, .042], [.028, .03]], 9);
    for (const e of [-1, 1]) limb([[.665, 1.4, e * .04], [.665, 1.44, e * .045], [.68, 1.5, e * .045]].map(bend), [.02, .022, .003], 5);
    const mane = []; for (let i = 0; i <= 7; i++) { const f = i / 7, x = lerp(.3, .69, f), y = lerp(1.03, 1.43, f); mane.push([[x, y, .015], [x - .05 - .02 * (i % 2), y - .02, .05], [x - .1, y - .14 - .02 * (i % 2), .1]].map(bend).map(lift)); } c.sheet(mane, { both: true });
    limb([[-.64, .92, 0], [-.76, .9, 0], [-.86, .7, .02], [-.88, .42, .02], [-.85, .26, .02]], [.03, .05, .06, .05, .004], 7);
    const s = how === 'walk' ? 1 : 0, fr = (e, k) => rear ? [[.36, .72, e * .1], [.5, .56, e * .1], [.62, .56 - .02 * k, e * .1], [.6, .36, e * .1], [.64, .3, e * .1]] : [[.36, .72, e * .1], [.36 + .1 * k * s, .5, e * .1], [.38 + .22 * k * s, .36 + .06 * max(0, k * s), e * .1], [.36 + .16 * k * s, .1 + .08 * max(0, k * s), e * .1], [.4 + .17 * k * s, .015 + .07 * max(0, k * s), e * .1]], hi = (e, k) => { const q = rear ? 1 : 0; return [[-.44, .74, e * .11, q], [-.4 + .1 * k * s, .54, e * .12, q], [-.54 + .16 * k * s, .36, e * .11, q], [-.48 + .18 * k * s, .1, e * .11, q], [-.44 + .19 * k * s, .015, e * .11, q]]; };
    for (const e of [-1, 1]) { limb(fr(e, e), [[.1, .07], [.062, .05], [.042, .038], [.03, .028], [.045, .042]], 8); limb(hi(e, -e), [[.15, .09], [.1, .07], [.05, .04], [.032, .03], [.046, .044]], 8); } return c;
  }
}

/** sets a lump of clay into a Solid. place: { at: [side, up, out], h, turn (0 looks out, + to the right as you face it), flat: how much of its depth is left; what faces the wall is left out then, box: [from, to, top] keeps it inside a frame } ; map: that space to the glass, spin: the same for directions */
export function cast(solids, clay, { at: [s0, y0, o0], h, turn = 0, flat = 1, lean = 0, back = -9, box = null }, map, spin, col, kind) {
  const c = cos(turn), s = sin(turn), k = cos(lean), q = sin(lean), { p, n } = clay, d = (x, y, z) => { const S = x * s - z * c, Y = y; return [S * k - Y * q, S * q + Y * k, x * c + z * s]; };
  for (let i = 0; i < p.length; i += 3) { if (flat < 1 && i % 9 === 0 && [0, 3, 6].every(j => n[i + j] * c + n[i + j + 2] * s < -.12)) { i += 6; continue; } const a = d(p[i], p[i + 1], p[i + 2]), v = d(n[i], n[i + 1], n[i + 2]), out = max(o0 + a[2] * h * flat, back - .06), S = s0 + a[0] * h, Y = y0 + a[1] * h, w = box ? map(clamp(S, box[0], box[1]), min(Y, box[2]), out) : map(S, Y, out), m = spin(v[0], v[1], v[2]), l = hypot(...m) || 1, dark = .74 + .26 * clamp((a[2] * (flat < 1 ? 1 : .8) + .16) * 3.2, 0, 1), b = (m[1] / l < -.3 ? .84 : 1) * dark; solids.p.push(w[0], w[1], w[2]); solids.n.push(m[0] / l, m[1] / l, m[2] / l); solids.c.push(col[0] * b, col[1] * b, col[2] * b); solids.w.push(.85, .41, kind); }
}
