// Where a weapon has to stop. A fighter or a lion is described by a few round bars (capsules) along its bones, and a shield by its curved front.
// A weapon that points at them is followed from the hand to the tip; what comes back is how much of it is free.
// Everything is measured from the man who holds the weapon, in his body heights, so that fighters.js can use the answer as it is. Nothing here leaves rubbish behind.
const { sqrt, hypot, sin, cos, min, max, abs } = Math;

// joints of fighters.js: hips 0, chest 2, neck 3, head 4, arms 6 7 8 and 10 11 12, legs 13 14 15 and 16 17 18
const MAN = [[0, 2, .082], [6, 10, .066], [13, 16, .078], [3, 4, .06], [4, 4, .078], [6, 7, .036], [7, 8, .034], [10, 11, .036], [11, 12, .034], [13, 14, .058], [14, 15, .042], [16, 17, .058], [17, 18, .042]];
/** the shields as outfits.js draws them: half the width, half the height, and how far the front stands off the hand at x, y (with the boss in the middle) */
const SHIELD = {
  murmillo: { w: .19, h: .30, out: x => .045 + (sqrt(max(0, 1 - (x / .21) ** 2)) - .82) * .21, boss: .121, r: .055 },
  thraex: { w: .16, h: .16, out: x => .04 + (sqrt(max(0, 1 - (x / .19) ** 2)) - .84) * .19, boss: .087, r: .03 },
  hoplo: { w: .145, h: .145, round: true, out: (x, y) => .035 + .034 * (1 - (x * x + y * y) / .021), boss: 0, r: 0 },
};
SHIELD.secutor = SHIELD.murmillo;
export const shieldOf = kind => SHIELD[kind];

/** what each kind holds in his right hand: how far it reaches in front of the grip and behind it, and how thick it is */
export const WEAPON = { murmillo: [.326, .046, .014], secutor: [.326, .046, .014], thraex: [.278, .046, .03], hoplo: [.842, .54, .017], net: [.712, .52, .05], hunter: [.872, .58, .026], judge: [.43, .42, .012], giant: [.475, .09, .042] };
const BAR = 7, bars = new Float64Array(BAR * 160), faces = Array.from({ length: 6 }, () => ({ o: new Float64Array(3), up: new Float64Array(3), out: new Float64Array(3), side: new Float64Array(3), shape: null, big: 1 }));
let many = 0, plates = 0;

/** gathers all that is in the way of `me`: the others within reach */
export function around(me, others, far) {
  many = plates = 0; const T = me.tall, c = cos(me.h), s = sin(me.h);
  for (const o of others) {
    if (o === me || !o.on || !o.puppet.mesh.visible || o.riding || hypot(o.x - me.x, o.z - me.z) > far * T + .3 || many > 140) continue;
    const { P } = o.puppet, size = o.beast ? o.m : o.tall, C = cos(o.h), S = sin(o.h), dx = o.x - me.x, dz = o.z - me.z, dy = o.beast ? o.y : 0;
    // from the other one's own measure to mine
    const put = (p, at) => { const x = dx + (p[0] * C + p[2] * S) * size, z = dz + (p[2] * C - p[0] * S) * size; bars[at] = (x * c - z * s) / T; bars[at + 1] = (p[1] * size + dy) / T; bars[at + 2] = (x * s + z * c) / T; };
    for (const [a, b, r] of o.beast ? o.b.hull ||= beast(o.b) : MAN) { const at = many++ * BAR; put(P[a], at); put(b < 0 ? o.nose : P[b], at + 3); bars[at + 6] = r * size / T; }
    if (!o.beast) plate(o, C, S, c, s, size, T, put);
  }
  // his own shield too: a sword goes past its edge, never through it
  if (me.hand) plate(me, 1, 0, 1, 0, T, T, (p, at) => { for (let k = 0; k < 3; k++) bars[at + k] = p[k]; });
  return many + plates;
}
/** notes the shield of o: C, S turn it into the world and c, s from there into the measure of the one who asks */
function plate(o, C, S, c, s, size, T, put) {
  const shape = SHIELD[o.kind]; if (!shape || plates >= faces.length) return;
  const f = faces[plates++], h = o.hand[1], turn = (v, i, q) => { const x = h[i] * C + h[i + 2] * S, z = h[i + 2] * C - h[i] * S; v[0] = (x * c - z * s) * q; v[1] = h[i + 1] * q; v[2] = (x * s + z * c) * q; };
  const at = many * BAR; put(o.gripL, at); for (let i = 0; i < 3; i++) f.o[i] = bars[at + i]; turn(f.up, 0, 1); turn(f.out, 3, -1); turn(f.side, 6, -1); f.shape = shape; f.big = size / T;
}
const beast = b => { const d = b.id, mane = !d.jaw; return [[d.hips, d.chest, .20], [d.chest, d.neck2, mane ? .42 : .17], [d.neck2, d.head, mane ? .40 : .15], [d.head, -1, mane ? .20 : .145], ...b.legs.flatMap(l => [[l.a, l.l, .085], [l.l, l.m < 0 ? l.w : l.m, .06], ...(l.m < 0 ? [] : [[l.m, l.w, .05]])])]; };

/** is the point inside anything? */
function struck(x, y, z, r) {
  for (let i = 0; i < many; i++) {
    const k = i * BAR, ax = bars[k], ay = bars[k + 1], az = bars[k + 2], ux = bars[k + 3] - ax, uy = bars[k + 4] - ay, uz = bars[k + 5] - az, l = ux * ux + uy * uy + uz * uz, t = l > 1e-9 ? min(1, max(0, ((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / l)) : 0, q = bars[k + 6] + r;
    if ((x - ax - ux * t) ** 2 + (y - ay - uy * t) ** 2 + (z - az - uz * t) ** 2 < q * q) return true;
  }
  return false;
}
/** how far the point is in front of shield f (below 0: behind it), or 9 beside it */
function before(f, x, y, z) {
  const k = 1 / f.big, X = (x - f.o[0]) * k, Y = (y - f.o[1]) * k, Z = (z - f.o[2]) * k, u = X * f.side[0] + Y * f.side[1] + Z * f.side[2], v = X * f.up[0] + Y * f.up[1] + Z * f.up[2], w = X * f.out[0] + Y * f.out[1] + Z * f.out[2], S = f.shape;
  if (S.round ? u * u + v * v > (S.w + .01) ** 2 : abs(u) > S.w + .008 || abs(v) > S.h + .008) return 9;
  return w - max(S.out(S.round ? u : min(S.w, abs(u)), v), hypot(u, v) < S.r ? S.boss : 0);
}
/** the free length from g along d, up to `long`; r: how thick the weapon is */
export function free(gx, gy, gz, d, long, r) {
  const n = max(6, Math.ceil(long / .022)), step = long / n;
  for (let i = 0; i <= n; i++) {
    const t = i * step, x = gx + d[0] * t, y = gy + d[1] * t, z = gz + d[2] * t; let hit = t > .05 && struck(x, y, z, r);
    for (let p = 0; p < plates && !hit; p++) { const w = before(faces[p], x, y, z) - r * .35; if (w < 0 && w > -.06 * faces[p].big) hit = true; }
    if (hit) { let a = max(0, t - step), b = t; for (let k = 0; k < 5; k++) { const m = (a + b) / 2, X = gx + d[0] * m, Y = gy + d[1] * m, Z = gz + d[2] * m; let q = struck(X, Y, Z, r); for (let p = 0; p < plates && !q; p++) { const w = before(faces[p], X, Y, Z) - r * .35; if (w < 0 && w > -.06 * faces[p].big) q = true; } if (q) b = m; else a = m; } return a; }
  }
  return long;
}
