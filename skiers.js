// Skiers and snowboarders, made joint by joint: jackets, helmets, goggles, boots and poles, with the feet held on the skis and the body worked out from them.
// Every movement is worked out once and kept in a picture that the graphics card reads, so hundreds can each be at their own moment of a turn.
import { clamp, lerp } from './diorama.js';
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const RAD = Math.PI / 180, sin = Math.sin, cos = Math.cos, spinY = (v, a) => [v[0] * cos(a) - v[2] * sin(a), v[1], v[0] * sin(a) + v[2] * cos(a)];   // positive turns from x towards z, the right
/** the middle joint of an arm or a leg: a and b are its ends, toward says which way it bends */
function bend(a, b, l1, l2, toward) { const d = sub(b, a), l = clamp(len(d), .05, (l1 + l2) * .998), u = unit(d), x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), w = unit(sub(toward, u.map(v => v * dot(toward, u)))); return add(add(a, u, x), w, h); }
export const JACKET = 0, PANTS = 1, HELMET = 2, DARK = 3, SKIN = 4, LENS = 5, SKI = 6, METAL = 7, TRIM = 8;

/** collects rounded pieces; the same calls in the same order always give the same points, so poses can be blended */
export class Body {
  constructor() { this.p = []; this.part = []; this.t = []; this.ix = []; this.low = Body.low; }
  /** a skin over rings: [centre, across, up, radius across, radius up, how far along] */
  skin(rings, n, part, caps = true) {
    if (this.low) { rings = rings.filter((_, i) => i === 0 || i === rings.length - 1 || i % 2 === 0); n = Math.max(4, Math.ceil(n * .55)); }
    const at = this.p.length / 3, first = this.ix.length; for (const [c, u, v, a, b, k] of rings) for (let i = 0; i < n; i++) { const q = i / n * 6.28319; this.p.push(...add(add(c, u, cos(q) * a), v, sin(q) * b)); this.part.push(part); this.t.push(k ?? 0); }
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = at + r * n + i, b = at + r * n + (i + 1) % n, c = a + n, d = b + n; this.ix.push(a, c, b, b, c, d); }
    if (caps) for (const r of [0, rings.length - 1]) { const o = at + r * n; for (let i = 1; i < n - 1; i++) r ? this.ix.push(o, o + i + 1, o + i) : this.ix.push(o, o + i, o + i + 1); }
    let vol = 0; const P = this.p, o = at * 3, q = k => [P[k * 3] - P[o], P[k * 3 + 1] - P[o + 1], P[k * 3 + 2] - P[o + 2]]; for (let i = first; i < this.ix.length; i += 3) vol += dot(q(this.ix[i]), cross(q(this.ix[i + 1]), q(this.ix[i + 2]))); if (vol < 0) for (let i = first; i < this.ix.length; i += 3) [this.ix[i + 1], this.ix[i + 2]] = [this.ix[i + 2], this.ix[i + 1]];   // faces look outwards
  }
  /** an arm or leg through three joints, with cloth that bunches at the bend */
  limb(a, b, c, r, part, ref, n = 8) {
    const pts = [[a, r[0]], [mix(a, b, .5), r[1]], [mix(a, b, .88), r[2] * 1.02], [mix(b, mix(a, c, .5), .06), r[2] * 1.06], [mix(b, c, .14), r[2]], [mix(b, c, .55), r[3]], [mix(b, c, .92), r[4] * 1.08], [c, r[4]]];
    this.skin(pts.map(([p, q], i) => { const d = unit(sub(pts[Math.min(i + 1, 7)][0], pts[Math.max(i - 1, 0)][0])), v = unit(sub(ref, d.map(k => k * dot(ref, d)))), u = cross(v, d); return [p, u, v, q, q, i / 7]; }), n, part);
  }
  ball(c, x, y, z, [a, b, d], part, n = 8, rows = 5, from = 0, to = 1) { const rings = []; for (let i = 0; i <= rows; i++) { const q = lerp(from, to, i / rows) * Math.PI; rings.push([add(c, y, cos(q) * b), z, x, Math.max(.002, sin(q)) * d, Math.max(.002, sin(q)) * a, i / rows]); } this.skin(rings, n, part); }
}

/** A skier in metres, looking along +x with the right hand towards +z, standing on y = 0.
 *  c: how far into the turn, -1 left to 1 right; edge: how hard, in degrees; wedge: snowplough angle; plant: which pole is reaching, -1 to 1 */
export function skier({ c = 0, edge = 30, low = 0, wedge = 0, wide = .17, plant = 0, stand = 0, breath = 0, sit = 0, fall = 0, tuck = 0 } = {}) {
  const B = new Body(), Y = [0, 1, 0], roll = c * edge * RAD, inside = c * edge / 45, up = 1 - Math.abs(c), hipY = lerp(.86 - .16 * Math.abs(c) * (edge / 40) + .05 * up - low * .12 - wedge * .003, .97, stand) - tuck * .24 + breath * .006;
  let hip = [-.1 - low * .05 - tuck * .08 + stand * .06, hipY, inside * .4]; const lean = lerp(30 + 6 * Math.abs(c) + tuck * 34, 9, stand) * RAD, over = -c * edge * .22 * RAD, twist = -c * edge * .5 * RAD;
  if (sit) hip = [-.02, .02, 0]; if (fall) hip = [-.28, .16, .3];
  const feet = [-1, 1].map(e => { const lead = c * e * .07, yaw = (wedge ? -e * wedge : 0) * RAD, r = wedge ? e * -9 * RAD + roll * .5 : roll; let p = [.02 + lead, 0, e * (wide + (wedge ? .13 : 0)) + inside * .02]; if (sit) p = [.47, -.52, e * .15]; if (fall) p = [.42 + e * .1, .04, e * .24 + .1]; return { e, p, yaw: fall ? (e * 16 + 24) * RAD : yaw, r: fall ? .3 * e : r, tip: sit ? -8 * RAD : 0 }; });
  const spine = sit ? 8 * RAD : fall ? -28 * RAD : lean, dir = unit([sin(spine), cos(spine), fall ? .25 : sin(over - roll * .28 + (inside * .12))]), chest = add(hip, dir, .4), neck = add(hip, dir, .56), hz = unit([0, 0, 1]), sh = spinY(hz, sit || fall ? 0 : twist), front = unit(cross(sh, dir)).map(v => -v);
  // skis, boots and legs
  for (const f of feet) {
    const fx = unit(spinY([cos(f.tip), sin(f.tip), 0], f.yaw)), s0 = unit(cross(fx, Y)), fz = unit(add(s0.map(v => v * cos(f.r)), Y, -sin(f.r))), fy = unit(cross(fz, fx)), low1 = f.p[1] + Math.abs(sin(f.r)) * .045, at = [f.p[0], low1, f.p[2]], P = (x, y, z) => add(add(add(at, fx, x), fy, y), fz, z);
    B.skin([[-.8, .036], [-.62, .05], [-.2, .037], [.15, .037], [.5, .046], [.72, .054], [.84, .045], [.93, .012]].map(([x, w], i) => [P(x, .012 + [.012, 0, 0, 0, 0, .012, .042, .085][i], 0), fz, fy, w, .009, i / 7]), 6, SKI);
    B.skin([[-.17, .05, .04], [-.15, .055, .05], [.03, .056, .06], [.12, .056, .04], [.18, .046, .032]].map(([x, w, h], i) => [P(x, .03 + h, 0), fz, fy, w, h, i / 4]), 8, DARK);
    const ankle = P(-.05, .12, 0), cuff = P(.0, .34, 0), knee = bend([hip[0], hip[1] - .02, hip[2] + f.e * .1], ankle, .44, .42, unit([1, .25, inside * .8 + (wedge ? -f.e * .3 : 0)])), H = [hip[0], hip[1] - .02, hip[2] + f.e * .095], shin = mix(ankle, knee, .55);
    B.skin([[ankle, .06, .068], [mix(ankle, knee, .3), .062, .072], [shin, .068, .078]].map(([p, a, b], i) => [p, fz, fx, a, b, i / 2]), 8, DARK); void cuff;
    B.limb(H, knee, mix(ankle, knee, .3), [.105, .098, .083, .078, .082], PANTS, [1, 0, 0]);
  }
  // jacket: hem, waist, chest, shoulders, collar
  B.skin([[-.13, .172, .135], [-.05, .186, .15], [.08, .172, .138], [.22, .188, .148], [.36, .205, .15], [.46, .196, .132], [.53, .128, .1], [.57, .078, .078], [.62, .074, .076]].map(([k, a, b], i) => { const q = i / 8, side = unit(mix(hz, sh, clamp(q * 1.5, 0, 1))); return [add(hip, dir, k), side, unit(cross(dir, side)).map(v => -v), a, b, q]; }), 12, JACKET);
  B.skin([[.40, .1, .05], [.48, .13, .075], [.55, .115, .07], [.6, .07, .04]].map(([k, a, b], i) => [add(add(hip, dir, k), front, -.1), sh, front, a, b, i / 3]), 8, TRIM);   // the hood
  // head: always looking where they are going
  const gaze = unit([1, sit ? -.12 : fall ? .1 : -.16 + tuck * .1, clamp(c * .35, -.4, .4)]), side = unit(cross(gaze, Y)), top = unit(cross(side, gaze)), head = add(add(neck, dir, .1), top, .075), q = unit(add(top, gaze, -.22)), qf = unit(cross(side, q)).map(v => -v);
  B.ball(add(head, top, -.015), gaze, top, side, [.096, .118, .083], SKIN, 9, 6); B.skin([[-.13, .07, .075], [-.09, .082, .094], [-.05, .08, .09]].map(([y, a, b], i) => [add(head, top, y), side, gaze, a, b, i / 2]), 9, TRIM);   // face, and a neck warmer over the chin
  B.ball(add(head, top, .022), qf, q, side, [.132, .125, .115], HELMET, 11, 6, 0, .58); B.skin([[.075, .118], [.1, .124], [.12, .104]].map(([x, a], i) => [add(add(head, top, .058), gaze, x - .07 * 0), side, top, a * .82, [.012, .012, .006][i], 1]), 8, HELMET);   // shell and its peak
  B.skin([-1, -.66, -.33, 0, .33, .66, 1].map((k, i) => { const a = k * 78 * RAD, d = add(gaze.map(v => v * cos(a)), side, sin(a)), t = add(gaze.map(v => -v * sin(a)), side, cos(a)); void t; return [add(add(head, top, .018), d, .098 + .016 * cos(a)), top, d, .036 - .006 * Math.abs(k), .012, i / 6]; }), 8, LENS);
  // arms, gloves and poles
  for (const e of [-1, 1]) {
    const S = add(add(add(hip, dir, .47), sh, e * .185), front, -.01), reach = Math.max(0, plant * e), rest = stand; let hand = add(add(add(S, front, lerp(.36 + reach * .13, .27, rest)), sh, e * lerp(.17 - reach * .06, .1, rest)), dir, lerp(-.27 + reach * .05, -.36, rest)); if (tuck) hand = add(add(add(S, front, .42), sh, -e * .08), dir, -.1); if (sit) hand = [.33, .3, e * .17]; if (fall) hand = e > 0 ? [-.5, .07, .55] : [.02, .38, -.02];
    const elbow = bend(S, hand, .29, .27, unit([-.35, -.9, e * .55])); B.limb(add(add(S, sh, -e * .045), dir, -.02), elbow, hand, [.06, .074, .064, .06, .05], JACKET, front); const palm = add(hand, unit(sub(hand, elbow)), .045); B.ball(palm, front, dir, sh, [.055, .06, .045], DARK, 7, 4);
    const down = unit(sit ? [.75, -.5, e * .1] : fall ? [.8, -.05, e * .5] : tuck ? [-.95, -.1, e * .06] : rest > .5 ? [.12, -1, e * .1] : [lerp(-.62, .1, reach), -.8, e * .12]), tall = rest > .5 ? Math.max(.7, palm[1] / -down[1]) : 1.12, low2 = sit || fall ? -9 : -(palm[1] - .02) / tall; if (down[1] < low2) { const l = Math.hypot(down[0], down[2]) || 1, w = Math.sqrt(1 - low2 * low2) / l; down[0] *= w; down[2] *= w; down[1] = low2; } const a = unit(cross(down, [0, 0, 1])), b = cross(down, a);
    B.skin([[-.1, .017], [.02, .015], [.04, .008], [tall - .08, .006], [tall, .003]].map(([k, r], i) => [add(palm, down, k), a, b, r, r, i / 4]), 5, METAL); B.skin([[tall - .09, .01], [tall - .08, .045], [tall - .07, .01]].map(([k, r], i) => [add(palm, down, k), a, b, r, r, i / 2]), 7, DARK);
  }
  return B;
}
/** A snowboarder riding along +x, left foot first, chest towards +z. c: -1 on the heels to 1 on the toes */
export function boarder({ c = 0, edge = 30, low = 0, stand = 0, breath = 0, sit = 0, fall = 0, arms = 0 } = {}) {
  const B = new Body(), Y = [0, 1, 0], roll = c * edge * RAD, k = Math.abs(c) * edge / 45, side = c * edge / 45; let hip = [-.03, .8 - .15 * k - low * .1 + stand * .1 + breath * .006, side > 0 ? side * .36 : side * .56 - .04]; if (fall) hip = [0, .13, -.52]; if (sit) hip = [0, .02, 0];
  const fx = [1, 0, 0], fz = [0, -sin(roll) * 1, cos(roll)], fy = [0, cos(roll), sin(roll)], tilt = fall ? .5 : sit ? 0 : 0, P0 = [0, Math.abs(sin(roll)) * .125 + (fall ? .05 : 0), fall ? .12 : 0], bx = sit ? unit([.25, -.12, 1]) : fx, bz = sit ? unit(cross(bx, Y)) : fz, by = sit ? unit(cross(bz, bx)) : tilt ? unit([0, .82, .55]) : fy, base = sit ? [-.13, -.56, .62] : P0, P = (x, y, z) => add(add(add(base, bx, x), by, y), bz, z);
  B.skin([[-.8, .03, .07], [-.74, .115, .035], [-.6, .148, .004], [-.3, .128, 0], [0, .122, 0], [.3, .128, 0], [.6, .148, .004], [.74, .115, .035], [.8, .03, .07]].map(([x, w, y], i) => [P(x, .012 + y, 0), bz, by, w, .009, i / 8]), 8, SKI);
  const spine = (sit ? 6 : fall ? -24 : lerp(20 + side * 14, 5, stand)) * RAD, dir = unit([sit ? 0 : .06 + low * .05, cos(spine), sin(spine) - (side < 0 ? side * .25 : side * .18)]), face = (sit ? 12 : fall ? 10 : lerp(38 - 16 * c, 14, stand)) * RAD, chestF = unit([sin(face), 0, cos(face)]), sh = unit(sub(cross(Y, chestF), dir.map(v => v * dot(cross(Y, chestF), dir)))), front = unit(cross(dir, sh)).map(v => -v), hs = [1, 0, 0];   // sh points to the leading (left) shoulder
  for (const e of [1, -1]) {
    const free = sit && e < 0, turn = (e > 0 ? 17 : -8) * RAD, toe = free ? unit([-.1, -.2, 1]) : unit(add(bz.map(v => v * cos(turn)), bx, sin(turn))), across = unit(cross(toe, by)), foot = free ? [-.2, -.5, .42] : sit ? P(.0, .03, 0) : P(e * .27, .03, 0), F = (x, y, z) => add(add(add(foot, toe, x), by, y), across, z);
    B.skin([[-.14, .045, .04], [-.11, .055, .058], [.02, .056, .058], [.1, .056, .044], [.17, .044, .03]].map(([x, w, h], i) => [F(x, .02 + h, 0), across, by, w, h, i / 4]), 8, DARK);
    const ankle = F(-.05, .12, 0), H = [hip[0] + e * .1, hip[1] - .02, hip[2]], knee = bend(H, ankle, .44, .42, unit([e * .35, .15, 1])); B.skin([[ankle, .062, .07], [mix(ankle, knee, .3), .064, .074], [mix(ankle, knee, .5), .068, .076]].map(([p, a, b], i) => [p, across, toe, a, b, i / 2]), 8, DARK); B.limb(H, knee, mix(ankle, knee, .3), [.112, .108, .094, .09, .092], PANTS, [0, 0, 1]);
  }
  B.skin([[-.16, .178, .142], [-.06, .19, .155], [.08, .178, .144], [.22, .19, .15], [.36, .208, .152], [.46, .198, .134], [.53, .13, .1], [.57, .08, .08], [.62, .076, .078]].map(([k, a, b], i) => { const q = i / 8, s = unit(mix(hs, sh, clamp(q * 1.4, 0, 1))); return [add(hip, dir, k), s, unit(cross(dir, s)).map(v => -v), a, b, q]; }), 12, JACKET);
  B.skin([[.40, .1, .05], [.48, .13, .075], [.55, .115, .07], [.6, .07, .04]].map(([k, a, b], i) => [add(add(hip, dir, k), front, -.1), sh, front, a, b, i / 3]), 8, TRIM);
  const gaze = unit(sit ? [.3, -.1, 1] : stand > .5 ? [.6, -.08, .8] : [1, -.14, .12 + c * .16]), sd = unit(cross(gaze, Y)), top = unit(cross(sd, gaze)), head = add(add(add(hip, dir, .66), top, .075), gaze, .01), q = unit(add(top, gaze, -.22)), qf = unit(cross(sd, q)).map(v => -v);
  B.ball(add(head, top, -.015), gaze, top, sd, [.096, .118, .083], SKIN, 9, 6); B.skin([[-.13, .07, .075], [-.09, .082, .094], [-.05, .08, .09]].map(([y, a, b], i) => [add(head, top, y), sd, gaze, a, b, i / 2]), 9, TRIM); B.ball(add(head, top, .022), qf, q, sd, [.132, .125, .115], HELMET, 11, 6, 0, .58); B.skin([[.075, .118], [.1, .124], [.12, .104]].map(([x, a], i) => [add(add(head, top, .058), gaze, x), sd, top, a * .82, [.012, .012, .006][i], 1]), 8, HELMET);
  B.skin([-1, -.66, -.33, 0, .33, .66, 1].map((k, i) => { const a = k * 78 * RAD, d = add(gaze.map(v => v * cos(a)), sd, sin(a)); return [add(add(head, top, .018), d, .098 + .016 * cos(a)), top, d, .036 - .006 * Math.abs(k), .012, i / 6]; }), 8, LENS);
  for (const e of [1, -1]) { const S = add(add(hip, dir, .47), sh, e * .185); let hand = e > 0 ? add(add(add(S, sh, .3), front, .14 + c * .06), dir, -.24 + arms * .12) : add(add(add(S, sh, -.24), front, .2 - c * .05), dir, -.2 + arms * .2 + k * .08); if (stand > .5) hand = add(add(add(S, sh, e * .07), front, .1), dir, -.46); if (sit) hand = [e * .16, .28, .32]; if (fall) hand = e > 0 ? [.42, .06, -.72] : [-.4, .06, -.75];
    const elbow = bend(S, hand, .29, .27, unit(add([0, -.8, 0], front, -.45))); B.limb(add(add(S, sh, -e * .045), dir, -.02), elbow, hand, [.062, .078, .068, .064, .053], JACKET, front); B.ball(add(hand, unit(sub(hand, elbow)), .045), front, dir, sh, [.055, .06, .045], DARK, 7, 4); }
  return B;
}

const wave = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2));
/** what each row of the picture shows */
export const CLIPS = {
  ski: { carve: [0, 20], mild: [20, 20], wedge: [40, 12], stand: [52, 4], fall: [56, 1], sit: [57, 1], tuck: [58, 1] },
  board: { carve: [0, 20], mild: [20, 20], wedge: [20, 20], stand: [40, 4], fall: [44, 1], sit: [45, 1], tuck: [46, 1] },
};
const turnOf = (a, sharp) => { const s = sin(a); return Math.sign(s) * Math.abs(s) ** sharp; };
const FILM = {
  ski: () => [...wave(20, a => skier({ c: turnOf(a, .72), edge: 46, low: .5 * Math.abs(sin(a)), plant: Math.max(0, cos(a * 1)) ** 3 - Math.max(0, -cos(a)) ** 3 })), ...wave(20, a => skier({ c: turnOf(a, .9), edge: 26, plant: .8 * (Math.max(0, cos(a)) ** 3 - Math.max(0, -cos(a)) ** 3) })), ...wave(12, a => skier({ c: sin(a) * .5, edge: 22, wedge: 13 })), ...wave(4, a => skier({ stand: 1, breath: sin(a) })), skier({ fall: 1 }), skier({ sit: 1 }), skier({ tuck: 1, low: .6 })],
  board: () => [...wave(20, a => boarder({ c: turnOf(a, .72), edge: 44, low: .5 * Math.abs(sin(a)), arms: .5 * Math.abs(sin(a)) })), ...wave(20, a => boarder({ c: turnOf(a, .9), edge: 24, arms: .2 })), ...wave(4, a => boarder({ stand: 1, breath: sin(a) })), boarder({ fall: 1 }), boarder({ sit: 1 }), boarder({ low: 1.2 })],
};
/** adds a creature: its poses, and which rows belong to which movement */
export const teach = (kind, frames, clips) => { FILM[kind] = frames; CLIPS[kind] = clips; };
const made = {};
/** all poses of one kind as a geometry and a picture of positions and normals */
function film(T, kind, low) {
  const key = kind + (low ? '-far' : ''); if (made[key]) return made[key]; Body.low = low; const list = FILM[kind](); Body.low = false; const n = list[0].p.length / 3, rows = list.length, data = new Float32Array(n * rows * 2 * 4), g = new T.BufferGeometry(); g.setIndex(list[0].ix);
  list.forEach((b, r) => { g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.computeVertexNormals(); const N = g.attributes.normal.array; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { data[(r * 2 * n + i) * 4 + k] = b.p[i * 3 + k]; data[((r * 2 + 1) * n + i) * 4 + k] = N[i * 3 + k]; } });
  g.setAttribute('position', new T.Float32BufferAttribute(list[0].p, 3)); g.setAttribute('part', new T.Float32BufferAttribute(list[0].part, 1)); g.setAttribute('along', new T.Float32BufferAttribute(list[0].t, 1)); g.setAttribute('vid', new T.Float32BufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1));
  return made[key] = { g, data, n, rows };
}
const READ = 'attribute float vid; attribute vec3 film; uniform sampler2D filmTex;\nvec3 frameOf(float up) { ivec2 a = ivec2(int(vid), int(film.x) * 2 + int(up)), b = ivec2(int(vid), int(film.y) * 2 + int(up)); return mix(texelFetch(filmTex, a, 0).xyz, texelFetch(filmTex, b, 0).xyz, film.z); }\n';
export const COATS = ['#c8281e', '#1d5fae', '#e08a12', '#1f8a5b', '#24262b', '#e9e4d8', '#6b2f8f', '#17a0b5', '#d8c21f', '#8c1f3c', '#40566b', '#e2569a'], TROUSERS = ['#1b1d22', '#2b3440', '#4a4d52', '#22304f', '#5a4a36', '#d9d6cc', '#17181b', '#35502f'];
/** a crowd of one kind: set(i, matrix, row a, row b, blend), dress(i, jacket, trousers, helmet, trim, ski) */
export function crowd(T, kind, count, group, low = false, look = null) {
  const f = film(T, kind, low), g = new T.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'part', 'along', 'vid']) g.setAttribute(k, f.g.attributes[k]); g.setIndex(f.g.index); const tex = new T.DataTexture(f.data, f.n, f.rows * 2, T.RGBAFormat, T.FloatType); tex.needsUpdate = true;
  const frame = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3), dyes = ['dyeA', 'dyeB', 'dyeC', 'dyeD', 'dyeE'].map(() => new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)); frame.setUsage(T.DynamicDrawUsage ?? 35048); g.setAttribute('film', frame); dyes.forEach((d, i) => g.setAttribute('dye' + 'ABCDE'[i], d));
  const pose = s => { s.uniforms.filmTex = { value: tex }; s.vertexShader = READ + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = frameOf(0.);'); }, mat = new T.MeshStandardMaterial({ roughness: .7 });
  mat.onBeforeCompile = s => { s.uniforms.filmTex = { value: tex }; s.vertexShader = READ + 'attribute float part, along; attribute vec3 dyeA, dyeB, dyeC, dyeD, dyeE; varying vec3 vDye; varying vec2 vCloth; varying vec3 vBody;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(frameOf(1.));').replace('#include <begin_vertex>', `vec3 transformed = frameOf(0.);\n vBody = position; vCloth = vec2(part, along); vDye = part < .5 ? dyeA : part < 1.5 ? dyeB : part < 2.5 ? dyeC : part < 3.5 ? vec3(.022, .023, .027) : part < 4.5 ? vec3(.62, .36, .25) : part < 5.5 ? vec3(.05, .035, .02) : part < 6.5 ? dyeE : part < 7.5 ? vec3(.3, .31, .33) : dyeD;`);
    s.fragmentShader = 'varying vec3 vDye; varying vec2 vCloth; varying vec3 vBody;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n vec3 dye = vDye; if (vCloth.x < .5) { float seam = abs(fract(vCloth.y * 7.) - .5); dye *= mix(.66, 1., smoothstep(.0, .12, seam)) * (.92 + .16 * seam); } else if (vCloth.x < 1.5) dye *= .9 + .2 * fract(sin(floor(vCloth.y * 9.) * 12.9) * 43.7); ${look || ''} diffuseColor.rgb = dye;`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n if (${look ? 'true' : 'false'}) roughnessFactor = .85; else if (vCloth.x > 4.5 && vCloth.x < 5.5) roughnessFactor = .08; else if (vCloth.x > 1.5 && vCloth.x < 2.5) roughnessFactor = .32; else if (vCloth.x > 5.5) roughnessFactor = .35;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n if (${look ? 'false' : 'true'} && vCloth.x > 4.5 && vCloth.x < 5.5) totalEmissiveRadiance += vec3(.9, .42, .1) * .12 * pow(1. - abs(dot(normal, normalize(vViewPosition))), 1.5) * 1.;`); };
  mat.customProgramCacheKey = () => look ? 'beast-' + kind : 'skier'; const m = new T.InstancedMesh(g, mat, count), depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); depth.onBeforeCompile = pose; depth.customProgramCacheKey = () => 'skier-depth'; m.customDepthMaterial = depth; if (!look) m.renderOrder = 2;   /* on top of the painted trails */  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = (look ? 'beasts-' : 'skiers-') + kind; group.add(m);
  const col = new T.Color(), put = (a, i, c) => { col.set(c); a.setXYZ(i, col.r, col.g, col.b); }, none = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < count; i++) m.setMatrixAt(i, none);
  return { mesh: m, frame, dyes, clips: CLIPS[kind], dress: (i, ...c) => c.forEach((v, k) => { put(dyes[k], i, v); dyes[k].needsUpdate = true; }), any(i, r = Math.random) { const one = l => l[Math.floor(r() * l.length)]; this.dress(i, one(COATS), one(TROUSERS), one([...COATS.slice(0, 6), '#111216', '#e8e8ea']), one(['#1a1b1f', '#3a3d44', '#7a1f1f', '#e5dfd0', '#1f4b6b']), one(COATS)); },
    /** clip a at moment t (0 to 1), blended towards clip b */
    pose(i, a, t, b, k = 0) { const [s, n] = this.clips[a], x = ((t % 1) + 1) % 1 * n, j = Math.floor(x); if (b && k > .001) frame.setXYZ(i, s + Math.round(x) % n, this.clips[b][0], Math.min(1, k)); else frame.setXYZ(i, s + j, s + (j + 1) % n, x - j); }, done() { m.instanceMatrix.needsUpdate = frame.needsUpdate = true; } };
}

/** skiers far off are drawn simply; the few next to you in full */
export function party(T, kind, count, close, group) {
  const far = crowd(T, kind, count, group, true), near = crowd(T, kind, close, group), none = new T.Matrix4().makeScale(0, 0, 0); let used = 0;
  return { far, near, any: (i, r) => far.any(i, r), dress: (i, ...c) => far.dress(i, ...c), begin() { used = 0; },
    put(i, matrix, by, a, t, b, k) { if (by && used < close) { const j = used++; near.mesh.setMatrixAt(j, matrix); near.pose(j, a, t, b, k); far.dyes.forEach((d, n) => near.dyes[n].setXYZ(j, d.getX(i), d.getY(i), d.getZ(i))); far.mesh.setMatrixAt(i, none); } else { far.mesh.setMatrixAt(i, matrix); far.pose(i, a, t, b, k); } },
    hide(i) { far.mesh.setMatrixAt(i, none); }, done() { near.mesh.count = used; far.done(); near.done(); if (used) near.dyes.forEach(d => { d.needsUpdate = true; }); } };
}

/** A fir you can stand next to: whorls of drooping, needled branches with snow lying on them */
export function nearFir(T) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), R = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); g.lineCap = 'round';
  const twig = (x, y, a, l, w) => { const X = x + cos(a) * l, Y = y + sin(a) * l; g.strokeStyle = '#33402f'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); for (let i = 0; i < l * 1.5; i++) { const t = i / (l * 1.5), px = lerp(x, X, t), py = lerp(y, Y, t), e = i % 2 ? 1 : -1, b = a + e * (.75 + R() * .35), n = 9 + R() * 7, v = 26 + R() * 34; g.strokeStyle = `rgb(${v * .55 | 0},${v * 1.15 | 0},${v * .72 | 0})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, py); g.lineTo(px + cos(b) * n, py + sin(b) * n); g.stroke(); } };
  twig(128, 506, -Math.PI / 2, 480, 5); for (let i = 0; i < 17; i++) { const y = 480 - i * 27, l = 112 * Math.sin(Math.min(1, (i + 2.5) / 8) * 1.57) * (1 - Math.max(0, i - 7) / 12.5); for (const e of [-1, 1]) twig(128, y - e * 6, -Math.PI / 2 + e * (1.02 - i * .018), l, 2.6); }
  for (let i = 0; i < 520; i++) { const y = 20 + R() * 460, half = 100 * Math.min(1, (y - 10) / 150), x = 128 + (R() - .5) * 2 * half * R(), d = g.getImageData(clamp(x | 0, 0, 255), y | 0, 1, 1).data; if (d[3] < 90) continue; g.fillStyle = `rgba(${228 + R() * 20 | 0},${235 + R() * 16 | 0},250,.95)`; g.beginPath(); g.ellipse(x, y, 4 + R() * 9, 3 + R() * 4, R() * 3, 0, 7); g.fill(); }
  const tex = new T.CanvasTexture(c); tex.colorSpace = 'srgb'; tex.anisotropy = 8; const P = [], U = [], N = [], ix = [], quad = (rows, w, nrm) => { const o = P.length / 3; rows.forEach(([p, s, k, t]) => { for (const e of [-1, 1]) { P.push(...add(p, s, e * w * k)); U.push(.5 + e * .5, t); N.push(...unit(nrm)); } }); for (let i = 0; i < rows.length - 1; i++) { const q = o + i * 2; ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } };
  for (let l = 0; l < 13; l++) { const y = .07 + l * .069, r = .27 * (1 - l / 13.6) ** .9, n = l < 9 ? 8 : 6; for (let i = 0; i < n; i++) { const a = l * 1.3 + i / n * 6.283 + (R() - .5) * .3, d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)], q = r * (.85 + R() * .3), rows = [0, .35, .7, 1].map(t => [[d[0] * q * t, y + .035 - q * (.16 * t + .42 * t * t) + (t > .9 ? q * .05 : 0), d[2] * q * t], s, [.55, 1, .95, .5][Math.round(t * 3)], t]); quad(rows, q * .42, [d[0] * .5, .85, d[2] * .5]); } }
  for (const a of [0, 1.05, 2.1]) quad([[[0, .8, 0], [cos(a), 0, sin(a)], 1, .45], [[0, 1.02, 0], [cos(a), 0, sin(a)], .45, 1]], .06, [0, 1, 0]);
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); geo.setIndex(ix); const trunk = new Body(); trunk.skin([[0, .022], [.5, .012], [.86, .002]].map(([y, r]) => [[0, y, 0], [1, 0, 0], [0, 0, 1], r, r, y]), 6, 0); const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(trunk.p, 3)); tg.setIndex(trunk.ix); tg.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({ map: tex, alphaTest: .35, side: T.DoubleSide, roughness: .9 }), depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tex, alphaTest: .35, side: T.DoubleSide });
  return { parts: [[geo, mat, depth], [tg, new T.MeshStandardMaterial({ color: 0x3a2c22, roughness: .95 }), null]] };
}
