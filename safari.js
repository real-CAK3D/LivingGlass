// The open safari truck on the Serengeti: 5.2 m long, 2.0 m wide, 2.6 m high, with a driver, a guide and four guests who watch the animals and take pictures of them.
// Everything is drawn in metres: x forward, y up, z to the right, tyres on y = 0. The whole truck is then scaled to the scene.
import { Solid, clamp, hex } from './diorama.js';
import { Throng, POSES } from './throng.js';
import { outdoors } from './wild.js';
import { pride } from './pride.js';

const { sin, cos, PI, hypot, abs, atan2, max, min } = Math, TAU = PI * 2, DEG = 180 / PI, FLAT = [0, 0, 0];
const FRONT = 1.65, REAR = -1.55, TRACK = .82, R = .41;                       // axles, half the distance between the wheels, tyre radius
const PAINT = hex(0x7b7a5c), DARK = hex(0x4a5038), BLACK = hex(0x17181a), STEEL = hex(0x7d8084), RUBBER = hex(0x24221f), DUST = hex(0x35302a), CANVAS = hex(0xd8cba6), INSIDE = hex(0xa8997a), SEAT = hex(0x8a6d48), LAMP = hex(0xfff2d0), RED = hex(0xc8201a), AMBER = hex(0xd8841c), CHROME = hex(0xb9bcbe);
const CUSHION = .445;                                                         // top of a seat above the floor in front of it: where someone's hips come to rest with their feet flat
const ROWS = [{ x: .26, floor: .7 }, { x: -.74, floor: .86 }, { x: -1.7, floor: 1 }];

// ---------- drawing ----------
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** a four-cornered face that looks away from a point */
function away(s, a, b, c, d, from, col, kind = 0) {
  const n = cross(minus(b, a), minus(c, a)), w = [0, 0, kind];
  dot(n, minus(a, from)) < 0 ? s.quad(d, c, b, a, col, w, w, w, w) : s.quad(a, b, c, d, col, w, w, w, w);
}
/** a flat shape seen from the side ([x, y] points), as thick as z0 to z1 */
function plate(s, ring, z0, z1, col) {
  const V = Solid.T.Vector2; let area = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) ring = [...ring].reverse();
  for (const f of Solid.T.ShapeUtils.triangulateShape(ring.map(p => new V(...p)), [])) {
    let [a, b, c] = f.map(i => ring[i]); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) [b, c] = [c, b];
    s.tri([...a, z1], [...b, z1], [...c, z1], col); s.tri([...a, z0], [...c, z0], [...b, z0], col);
  }
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; s.quad([...p, z1], [...p, z0], [...q, z0], [...q, z1], col, FLAT, FLAT, FLAT, FLAT); });
}
/** a round bar */
function rod(s, a, b, r, col, sides = 7, kind = 0) {
  const d = minus(b, a), l = hypot(...d) || 1, u = d.map(v => v / l), v = cross(u, abs(u[1]) > .9 ? [1, 0, 0] : [0, 1, 0]), k = hypot(...v), e = v.map(q => q / k), f = cross(u, e), P = (o, t) => o.map((q, i) => q + (e[i] * cos(t) + f[i] * sin(t)) * r), w = [0, 0, kind];
  for (let i = 0; i < sides; i++) { const t = i / sides * TAU, n = (i + 1) / sides * TAU, m = a.map((q, j) => (q + b[j]) / 2); away(s, P(a, t), P(a, n), P(b, n), P(b, t), m, col, kind); s.tri(P(b, t), P(b, n), b, col, w); s.tri(P(a, n), P(a, t), a, col, w); }
}
const arc = (x, r, from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [x + cos(a) * r, R + sin(a) * r]; });
/** a ring between two radii round an axle, seen from the side: the lip of a wheel arch */
const lip = (x, r0, r1, a0, a1) => [...arc(x, r1, a0, a1, 16), ...arc(x, r0, a1, a0, 16)];

/** one wheel, standing up, axle along z: a tyre with blocks of tread, a dished steel rim with holes, a hub and nuts */
function wheel() {
  const s = new Solid(), N = 32, tyre = [[.235, .1], [.3, .128], [.37, .125], [.398, .1], [.4, .05]], P = (r, z, t) => [cos(t) * r, sin(t) * r, z];
  const turn = (list, col, inner) => { for (let i = 0; i < N; i++) { const t = i / N * TAU, n = (i + 1) / N * TAU, m = (t + n) / 2; for (let j = 1; j < list.length; j++) { const [r0, z0] = list[j - 1], [r1, z1] = list[j]; away(s, P(r0, z0, t), P(r0, z0, n), P(r1, z1, n), P(r1, z1, t), inner(m), col); } } };
  const full = [...tyre, ...tyre.map(([r, z]) => [r, -z]).reverse()]; turn(full, RUBBER, m => P(.32, 0, m));
  for (let i = 0; i < 26; i++) for (const e of [-1, 1]) {                       // the tread: two rows of blocks that lean, and shoulders you can see from the side
    const t = (i + (e > 0 ? .5 : 0)) / 26 * TAU, w = .075, k = .05 * e, up = R + .001, lo = .385, A = (r, z, q) => P(r, z, t + q + k * z * 8), mid = P(.36, e * .06, t), z0 = e * .012, z1 = e * .122;
    away(s, A(up, z0, -w), A(up, z0, w), A(up - .008, z1, w), A(up - .008, z1, -w), mid, i % 3 ? RUBBER : DUST); away(s, A(lo, z0, -w), A(up, z0, -w), A(up - .008, z1, -w), A(lo, z1, -w), mid, BLACK); away(s, A(lo, z0, w), A(up, z0, w), A(up - .008, z1, w), A(lo, z1, w), mid, BLACK); away(s, A(up - .008, z1, -w), A(up - .008, z1, w), A(.35, z1 + e * .006, w), A(.35, z1 + e * .006, -w), mid, RUBBER);
  }
  for (const e of [-1, 1]) turn([[.235, e * .1], [.222, e * .108], [.205, e * .06], [.14, e * .035], [.09, e * .06], [.001, e * .066]], CHROME, () => [0, 0, 0]);
  for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, m = P(.172, 0, t); for (const e of [-1, 1]) rod(s, [m[0], m[1], e * .04], [m[0], m[1], e * .053], .02, BLACK, 8); }
  for (let i = 0; i < 5; i++) { const m = P(.075, 0, i / 5 * TAU); for (const e of [-1, 1]) rod(s, [m[0], m[1], e * .06], [m[0], m[1], e * .078], .011, STEEL, 6); }
  for (const e of [-1, 1]) rod(s, [0, 0, 0], [0, 0, e * .095], .04, DARK, 12);
  return s.geometry();
}

/** the body and everything fixed to it. hands: where the driver holds the wheel */
function body(hands) {
  const s = new Solid(), low = .58, A = .53, a = Math.asin((low - R) / A), waist = 1.26, back = 1.42;
  // the sides, cut away round the wheels
  const side = [[2.37, .7], [2.39, 1.1], [2.33, 1.17], [1.02, 1.24], [.98, waist], [-.96, waist], [-1.06, back], [-2.32, back], [-2.36, 1.38], [-2.36, low + .06], ...arc(REAR, A, PI - a, a, 14), ...arc(FRONT, A, PI - a, a, 14)];
  for (const e of [-1, 1]) {
    plate(s, side, min(e * .9, e * .95), max(e * .9, e * .95), PAINT);
    for (const x of [FRONT, REAR]) { plate(s, arc(x, A, 0, PI, 12), min(e * .6, e * .625), max(e * .6, e * .625), BLACK); plate(s, lip(x, A - .02, A + .035, -.1, PI + .1), min(e * .9, e), max(e * .9, e), BLACK); const q = arc(x, A, -.05, PI + .05, 12); for (let i = 1; i < q.length; i++) away(s, [...q[i - 1], e * .62], [...q[i], e * .62], [...q[i], e * .9], [...q[i - 1], e * .9], [q[i][0] * 3 - x * 2, q[i][1] * 3 - R * 2, e * .76], BLACK); }
    // two doors: the gaps round them, hinges and handles; then a rail along the top of the side, and the step
    const out = e * .952, gap = (x0, y0, x1, y1) => s.box((x0 + x1) / 2, min(y0, y1), out, max(abs(x1 - x0), .012), max(abs(y1 - y0), .012), .008, BLACK);
    gap(.93, low, .93, waist); gap(.02, low, .02, waist); gap(.02, low + .02, .93, low + .02); gap(-.1, low, -.1, waist); gap(-.98, .93, -.98, waist); gap(-.1, low + .02, -1, low + .02);
    for (const [x, y] of [[.13, 1.1], [-.88, 1.1]]) { s.box(x, y, e * .966, .13, .03, .03, BLACK); s.box(x, y - .02, e * .953, .17, .07, .008, DARK); }
    for (const x of [.93, -.1]) for (const y of [.74, 1.12]) s.box(x - .03, y, e * .96, .09, .035, .02, DARK);
    rod(s, [.96, waist + .015, e * .925], [-.96, waist + .015, e * .925], .022, BLACK); rod(s, [-1.06, back + .015, e * .925], [-2.3, back + .015, e * .925], .022, BLACK);
    s.box(.05, .45, e * .93, 2.1, .035, .13, BLACK); for (const x of [-.8, 0, .9]) rod(s, [x, .46, e * .88], [x, .6, e * .7], .018, BLACK);
    for (const [x, y] of [[1.02, .28], [-2.13, .3]]) s.box(x, y, e * .82, .02, .32, .27, BLACK);                                   // mud flaps
    // lamps at the back, and the little ones on the wings
    s.box(-2.37, .98, e * .83, .03, .12, .1, RED, 0, -2); s.box(-2.37, .88, e * .83, .03, .08, .1, AMBER); s.box(-2.37, .82, e * .83, .03, .05, .1, hex(0xe8e6e0)); s.box(2.2, 1.0, e * .957, .1, .05, .02, AMBER);
    // the mirrors
    rod(s, [.9, 1.42, e * .92], [.93, 1.47, e * 1.02], .012, BLACK, 6); s.box(.93, 1.4, e * 1.06, .04, .24, .15, BLACK); s.box(.908, 1.42, e * 1.06, .006, .2, .12, hex(0x9fb0b8));
  }
  // the bonnet: domed, with a raised middle, and its two shut lines
  const top = (x, z) => 1.245 - (x - 1) * .055 + .06 * (1 - abs(z / .95) ** 3) + (abs(z) < .34 ? .03 : 0) - max(0, x - 2.22) ** 2 * 2.2, Z = [-.95, -.86, -.7, -.5, -.36, -.33, 0, .33, .36, .5, .7, .86, .95], X = [1, 1.3, 1.7, 2.1, 2.24, 2.32, 2.38];
  for (let i = 1; i < X.length; i++) for (let j = 1; j < Z.length; j++) away(s, [X[i - 1], top(X[i - 1], Z[j - 1]), Z[j - 1]], [X[i], top(X[i], Z[j - 1]), Z[j - 1]], [X[i], top(X[i], Z[j]), Z[j]], [X[i - 1], top(X[i - 1], Z[j]), Z[j]], [1.7, 0, 0], PAINT);
  for (const e of [-1, 1]) for (let i = 1; i < X.length; i++) rod(s, [X[i - 1], top(X[i - 1], .86) + .001, e * .86], [X[i], top(X[i], .86) + .001, e * .86], .006, BLACK, 5);
  for (const e of [-1, 1]) s.box(1.25, top(1.25, .2) - .004, e * .16, .3, .014, .16, BLACK);                                          // vents
  rod(s, [1.5, 1.3, .8], [1.05, 1.34, .92], .035, BLACK, 8); rod(s, [1.05, 1.32, .97], [.86, 2.3, .97], .035, BLACK, 8); s.box(.87, 2.28, .97, .15, .13, .1, BLACK);   // the high air intake, for crossing rivers
  // the front: grille between the lamps, bumper, bull bar, winch
  s.box(2.3, .66, 0, .14, .5, 1.86, PAINT); s.box(2.375, .74, 0, .02, .36, .96, BLACK); for (let i = 0; i < 6; i++) s.box(2.39, .765 + i * .056, 0, .02, .022, .94, STEEL); for (const z of [-.3, 0, .3]) s.box(2.392, .74, z, .02, .36, .025, STEEL);
  for (const e of [-1, 1]) { rod(s, [2.34, .94, e * .7], [2.4, .94, e * .7], .15, BLACK, 20); rod(s, [2.36, .94, e * .7], [2.415, .94, e * .7], .115, LAMP, 20, -2); s.box(2.375, .7, e * .72, .02, .06, .2, AMBER); }
  s.box(2.5, .5, 0, .15, .19, 1.9, BLACK); s.box(2.58, .55, 0, .015, .1, .42, hex(0xe6e2d2)); for (const e of [-1, 1]) { s.box(2.5, .42, e * .5, .1, .1, .06, STEEL); rod(s, [2.5, .68, e * .42], [2.53, 1.2, e * .4], .03, BLACK, 8); rod(s, [2.52, 1.05, e * .4], [2.46, .8, e * .9], .026, BLACK, 8); rod(s, [2.46, .8, e * .9], [2.47, .66, e * .9], .026, BLACK, 8); rod(s, [2.5, 1.3, e * .22], [2.56, 1.3, e * .22], .085, BLACK, 16); rod(s, [2.52, 1.3, e * .22], [2.57, 1.3, e * .22], .07, LAMP, 16, -2); }
  rod(s, [2.53, 1.2, -.42], [2.53, 1.2, .42], .03, BLACK, 8); rod(s, [2.52, .92, -.41], [2.52, .92, .41], .024, BLACK, 8);
  // underneath: rails, axles, gearbox, tank
  for (const e of [-1, 1]) s.box(.02, .5, e * .45, 4.8, .12, .08, BLACK); for (const x of [FRONT, REAR]) { rod(s, [x, R, -.7], [x, R, .7], .045, BLACK, 8); s.box(x, .3, x > 0 ? .2 : 0, .24, .24, .26, BLACK); for (const e of [-1, 1]) { rod(s, [x - .5, .5, e * .5], [x, .34, e * .5], .018, STEEL, 5); rod(s, [x, .34, e * .5], [x + .5, .5, e * .5], .018, STEEL, 5); } } rod(s, [FRONT, .42, .15], [REAR, .42, 0], .03, STEEL, 7); s.box(.2, .4, 0, .7, .24, .3, BLACK); s.box(1.68, .5, 0, 1.3, .55, 1.2, BLACK); rod(s, [.3, .38, -.55], [-2.3, .42, -.55], .025, STEEL, 6);
  // floors, each row a step higher than the one in front, the wall behind the engine, and the back
  s.box(.48, .6, 0, 1.06, .1, 1.8, INSIDE); s.box(-.53, .6, 0, .98, .26, 1.8, INSIDE); s.box(-1.06, .75, 0, .08, .11, 1.8, INSIDE); s.box(-1.7, .6, 0, 1.24, .34, 1.2, BLACK); s.box(-1.7, .94, 0, 1.24, .02, 1.8, BLACK); s.box(-1.7, .96, 0, 1.24, .04, 1.8, INSIDE); s.box(.985, .66, 0, .04, .6, 1.8, PAINT); s.box(-2.33, low + .06, 0, .05, back - low - .06, 1.86, PAINT); s.box(-2.36, .5, 0, .1, .13, 1.7, BLACK);
  s.box(.9, 1.06, 0, .17, .2, 1.76, BLACK); s.box(.812, 1.12, .43, .012, .09, .26, hex(0x2c3a3c)); for (const z of [.36, .5]) rod(s, [.82, 1.165, z], [.8, 1.165, z], .036, hex(0xe6e0cc), 14); s.box(.806, 1.1, -.4, .012, .09, .34, DARK);
  // seats: frame, cushion, back that leans, head rest
  ROWS.forEach(({ x, floor }, r) => { for (const z of [-.44, .44]) {
    const y = floor, S = y + CUSHION; s.box(x + .02, y, z, .4, .3, .5, BLACK); plate(s, [[x - .24, S - .15], [x + .32, S - .15], [x + .35, S - .06], [x + .32, S - .004], [x + .2, S + .006], [x - .24, S - .012]], z - .28, z + .28, SEAT);
    plate(s, [[x - .16, S - .06], [x - .15, S + .1], [x - .25, S + .6], [x - .28, S + .63], [x - .35, S + .62], [x - .36, S + .58], [x - .27, S + .02], [x - .26, S - .06]], z - .27, z + .27, SEAT); plate(s, [[x - .31, S + .69], [x - .33, S + .87], [x - .4, S + .87], [x - .4, S + .69]], z - .13, z + .13, SEAT); for (const e of [-.07, .07]) rod(s, [x - .345, S + .6, z + e], [x - .36, S + .7, z + e], .009, STEEL, 5);
    if (r < 2) rod(s, [x - .4, S + .56, z - .2], [x - .4, S + .56, z + .2], .014, BLACK, 6); } });
  // steering wheel, at the driver's hands, and its column
  { const [x, y, z, r] = hands, n = [cos(.62), -sin(.62), 0], u = [-n[1], n[0], 0], P = (t, k = r) => [x + u[0] * sin(t) * k, y + u[1] * sin(t) * k, z + cos(t) * k]; for (let i = 0; i < 20; i++) rod(s, P(i / 20 * TAU), P((i + 1) / 20 * TAU), .014, BLACK, 6); for (const t of [0, PI, -PI / 2]) rod(s, P(t), [x, y, z], .012, BLACK, 5); rod(s, [x - .012, y + .008, z], [x + n[0] * .34, y + n[1] * .34, z], .032, BLACK, 8); }
  // a frame of steel tube holds up a canvas roof, slack between the hoops
  const eave = 2.47, crown = z => eave + .125 * (1 - (z / .97) ** 2), hoops = [.8, -.14, -1.1, -2.3], sag = x => { const i = hoops.findIndex((h, k) => k && x >= h) || 1, k = i < 1 ? 1 : i, f = (x - hoops[k]) / (hoops[k - 1] - hoops[k]); return .022 * 4 * f * (1 - f); };
  for (const e of [-1, 1]) { rod(s, [1.0, waist - .02, e * .91], [.8, eave, e * .93], .026, BLACK); rod(s, [-.14, waist, e * .925], [-.14, eave, e * .93], .024, BLACK); rod(s, [-1.1, back, e * .925], [-1.1, eave, e * .93], .024, BLACK); rod(s, [-2.3, back, e * .925], [-2.3, eave, e * .93], .024, BLACK); rod(s, [.8, eave - .035, e * .93], [-2.3, eave - .035, e * .93], .022, BLACK); }
  for (const x of hoops) for (let i = 0; i < 8; i++) { const z = -.93 + i * .2325, q = z + .2325; rod(s, [x, crown(z) - .03, z], [x, crown(q) - .03, q], .018, BLACK, 5); }
  const n = 24, m = 12, xs = Array.from({ length: n + 1 }, (_, i) => .92 - i / n * 3.3), zs = Array.from({ length: m + 1 }, (_, i) => -.97 + i / m * 1.94), Y = (x, z) => crown(z) - (x < .8 && x > -2.3 ? sag(x) * cos(z / .97 * 1.57) : 0);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [[xs[i], zs[j]], [xs[i + 1], zs[j]], [xs[i + 1], zs[j + 1]], [xs[i], zs[j + 1]]]; away(s, ...q.map(([x, z]) => [x, Y(x, z), z]), [0, 0, 0], CANVAS); away(s, ...q.map(([x, z]) => [x, Y(x, z) - .008, z]), [0, 9, 0], INSIDE); }
  const hem = (a, b, from, deep, next = deep) => { const u = [a[0], a[1] - deep, a[2]], v = [b[0], b[1] - next, b[2]]; away(s, a, b, v, u, from, CANVAS); away(s, a, b, v, u, [a[0] * 3 - from[0], a[1], a[2] * 3 - from[2]], INSIDE); };
  for (const e of [-1, 1]) for (let i = 0; i < n * 3; i++) { const x = .92 - i / n * 1.1, q = x - 1.1 / n, w = k => .075 + .035 * abs(sin(k / 6 * PI)), y = Y(x, e * .97); hem([x, y, e * .972], [q, Y(q, e * .97), e * .972], [x, y, 0], w(i), w(i + 1)); }
  for (const x of [xs[0], xs[n]]) for (let j = 0; j < m; j++) hem([x, crown(zs[j]), zs[j]], [x, crown(zs[j + 1]), zs[j + 1]], [0, 2, zs[j]], .08);
  // windscreen frame and wipers
  rod(s, [.99, 1.28, -.9], [.99, 1.28, .9], .022, BLACK); rod(s, [.852, 2.2, -.92], [.852, 2.2, .92], .02, BLACK); rod(s, [.99, 1.29, 0], [.852, 2.2, 0], .014, BLACK); for (const z of [-.2, .55]) rod(s, [1.0, 1.29, z], [.955, 1.6, z - .3], .008, BLACK, 5);
  // the back: carrier for the spare wheel, two fuel cans, a ladder up to the roof, a tow hook, and a long aerial
  rod(s, [-2.35, 1.02, .34], [-2.46, 1.02, .34], .06, BLACK, 10); for (const z of [-.28, -.52]) { s.box(-2.45, .72, z, .16, .42, .2, hex(0x5a5f3c)); s.box(-2.45, 1.14, z, .1, .025, .05, BLACK); s.box(-2.535, .8, z, .008, .24, .11, DARK); } s.box(-2.45, .68, -.4, .2, .04, .48, BLACK); s.box(-2.55, .8, -.4, .012, .03, .48, BLACK);
  for (const z of [-.86, -.66]) rod(s, [-2.4, .75, z], [-2.36, 2.44, z], .013, STEEL, 6); for (let i = 0; i < 7; i++) rod(s, [-2.398 + i * .006, .9 + i * .24, -.86], [-2.398 + i * .006, .9 + i * .24, -.66], .011, STEEL, 5);
  s.box(-2.46, .5, 0, .12, .05, .1, STEEL); rod(s, [2.1, 1.16, -.88], [1.95, 2.35, -.9], .006, BLACK, 4);
  return s.geometry();
}

// ---------- the people ----------
const bend = (p, twist, look, nod) => { p.fill(0); p[3] = -9; p[4] = twist; p[5] = nod; p[6] = look; for (const i of [15, 19]) { p[i] = 84; p[i + 1] = 78; p[i + 2] = -6; p[i + 3] = 3; } }, arms = (p, f, o, e, a) => { for (const i of [7, 11]) { p[i] = f; p[i + 1] = o; p[i + 2] = e; p[i + 3] = a; } };
const CREW = [
  { row: 0, z: .44, kind: 4, dress: 'b8a878/8a7a52/5a5a44/0/7a6a48', drives: true }, { row: 0, z: -.44, kind: 11, dress: 'b8a878/8a7a52/6a5a40/0/b09a68', guide: true },
  { row: 1, z: .44, kind: 2, dress: 'e8e2d0/c0b8a0/9a8a68/0/d8cca8' }, { row: 1, z: -.44, kind: 11, dress: '7a98a8/e8e4da/a89a78/0' }, { row: 2, z: .44, kind: 4, dress: 'c87a4a/efe8d8/8a8268/0' }, { row: 2, z: -.44, kind: 2, dress: '8aa07a/e8e4d4/b0a07c/0/efe6cc' }];

/** the truck, driving up and down the trail. way(q): the point q along it; m: glass units for each metre; animals(): what there is to see */
export function safari(d, group, { way, m, inside }) {
  pride(d, group, { m, way });
  const T = d.T, truck = new T.Group(), pos = truck.position; truck.name = 'safari truck'; truck.scale.setScalar(m); group.add(truck);
  const e = { angle: CREW.map(() => 0), snap: CREW.map(() => 0) }, tall = 1.75, list = CREW.map((c, i) => {
    const act = 'safari' + i;
    POSES[act] = (p, t, a) => { const g = e.angle[i], idle = sin(t * .4 + a);
      if (c.drives) { bend(p, 0, clamp(g, -60, 60) * .55 + 4 * idle, 2); arms(p, 43 + sin(t * 1.3 + a), 7, 47, 0); }
      else if (e.snap[i] > .5) { const w = clamp(g * .85, -52, 52); bend(p, w, clamp(g - w, -14, 14), 1); arms(p, 56, 14, 110, 17); }
      else if (c.guide && sin(t * .5 + a) > .1 && g < -12) { const w = clamp(g * .5, -34, 0); bend(p, w, clamp(g - w, -55, 0), 0); arms(p, 16, 8, 66, 28); p[11] = 82; p[12] = 8; p[13] = 5; p[14] = clamp(g - w, -30, 0); }   // points things out, on the open side: the driver sits on the other
      else { const w = clamp(g * .45, -32, 32); bend(p, w, clamp(g - w, -58, 58), 3 + 2 * idle); arms(p, 16 + 2 * idle, 8, 66, 28); } };
    const row = ROWS[c.row]; return { kind: c.kind, x: row.x, z: c.z, y: row.floor + CUSHION - .4455, turn: PI / 2, tall, act, seed: 700 + i * 37, dress: c.dress };
  });
  truck.userData.crew = e; const crew = new Throng(truck, d, list, { seed: 12, bare: true });
  // where somebody's two hands are, in the truck's own metres
  const heads = i => crew.at[i][0].heads, spot = (i, j, x, y, z, out) => { const k = i * 54 * 4 + j * 12, D = crew.data; for (let r = 0; r < 3; r++) out[r] = (D[k + r * 4] * x + D[k + r * 4 + 1] * y + D[k + r * 4 + 2] * z + D[k + r * 4 + 3]) * tall; out[0] += list[i].x; out[1] += list[i].y; out[2] += list[i].z; return out; }, right = [0, 0, 0], left = [0, 0, 0], grip = i => { const h = heads(i); spot(i, 6, h[6][0], h[6][1], h[6][2] + .19, right); spot(i, 9, h[9][0], h[9][1], h[9][2] - .19, left); };
  let hands = [.67, 1.52, .44, .19]; if (crew.ok) { crew.tick(0); grip(0); hands = [(right[0] + left[0]) / 2, (right[1] + left[1]) / 2, (right[2] + left[2]) / 2, max(.15, min(.21, hypot(right[2] - left[2], right[0] - left[0]) / 2))]; }
  const add = (g, mat) => { const o = new T.Mesh(g, mat); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; truck.add(o); return o; }; add(body(hands), d.solid);
  const wheels = new T.InstancedMesh(wheel(), d.solid, 5); wheels.castShadow = wheels.receiveShadow = true; wheels.frustumCulled = false; truck.add(wheels);
  { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([.99, 1.29, -.9, .99, 1.29, .9, .852, 2.2, .9, .852, 2.2, -.9], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); const pane = new T.Mesh(g, outdoors(d.ctx)(new T.MeshPhysicalMaterial({ color: 0x9fb4b4, roughness: .06, transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false }))); pane.frustumCulled = false; pane.renderOrder = 3; truck.add(pane); }
  // a camera for each guest: at the eye while taking a picture, in the lap between times
  const shooters = CREW.map((c, i) => i).filter(i => i > 1); let kit = null; if (crew.ok) { const s = new Solid(); s.box(0, -.045, 0, .06, .09, .14, BLACK); s.box(-.005, .045, 0, .05, .025, .05, BLACK); rod(s, [.03, 0, 0], [.17, 0, 0], .036, hex(0x26272a), 10); rod(s, [.17, 0, 0], [.18, 0, 0], .042, hex(0x3a3c40), 10); kit = new T.InstancedMesh(s.geometry(), d.solid, shooters.length); kit.castShadow = true; kit.frustumCulled = false; truck.add(kit); }
  // the pool of light in front of the lamps: a sheet that lies on the ground, only there after dark
  const NX = 9, NZ = 7, night = d.ctx.uniforms.uNight, beam = (() => { const g = new T.BufferGeometry(), uv = [], idx = []; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { uv.push(i / NX, j / NZ * 2 - 1); if (i && j) { const k = i * (NZ + 1) + j; idx.push(k, k - 1, k - NZ - 2, k, k - NZ - 2, k - NZ - 1); } } g.setAttribute('position', new T.BufferAttribute(new Float32Array(uv.length / 2 * 3), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const o = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { uNight: night }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uNight; varying vec2 vU; void main() { float a = 0.; for (int i = -1; i < 2; i += 2) { float z = vU.y * (.35 + vU.x) - float(i) * .22; a += exp(-z * z * 9.); } a *= smoothstep(0., .06, vU.x) * pow(1. - vU.x, 1.6) * smoothstep(1., .75, abs(vU.y)); gl_FragColor = vec4(vec3(1., .86, .6) * a * .16 * uNight, 1.); }', transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); o.frustumCulled = false; o.renderOrder = 2; o.visible = false; group.add(o); return o; })();

  const M = new T.Matrix4(), W = new T.Matrix4(), Q = new T.Quaternion(), F = new T.Vector3(), U = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(0, 0, 0, 'YXZ'), P = new T.Vector3(), ONE = new T.Vector3(1, 1, 1), eye = d.ctx.camera?.position, y = (x, z) => d.height(clamp(x, -5.95, 5.95), clamp(z, -3.95, 3.95));
  let q = 3, v = 0, roll = 0, rest = 0, since = 20, clock = 0, look = 0, stale = 9, herd = null, known = -1, was = null; const target = CREW.map(() => null), corners = [[FRONT, TRACK], [FRONT, -TRACK], [REAR, TRACK], [REAR, -TRACK]], lift = [0, 0, 0, 0];
  M.makeRotationFromEuler(E.set(0, PI / 2, 0)); M.setPosition(-2.36 - .13, 1.02, .34); wheels.setMatrixAt(4, M);
  /** what each of them is looking at: one of the nearest animals, not all the same one */
  const choose = () => { if (known !== d.cars.length) { known = d.cars.length; herd = d.cars.filter(a => a.h !== undefined && a.pos && a.pos !== pos); } const near = herd.map(a => [hypot(a.x - pos.x, a.z - pos.z), a]).filter(a => a[0] < 3.4).sort((a, b) => a[0] - b[0]); CREW.forEach((c, i) => { target[i] = near[min(near.length - 1, Math.floor(Math.random() * min(4, near.length)))]?.[1] || null; e.snap[i] = i > 1 && target[i] && near[0][0] < 2.6 && Math.random() < (v < .05 ? .72 : .25) && night.value < .5 ? 1 : 0; }); return near[0]?.[0] ?? 9; };
  let close = 9;
  const drive = dt => {
    dt = min(dt, .1); clock += dt; since += dt; if ((look -= dt) < 0) { look = 3.5 + Math.random() * 3; close = choose(); }
    // they stop for a while when there is something near to look at
    if (rest > 0) rest -= dt; else if (since > 14 && close < 1.75 && abs(pos.x) < 4.6 && Math.random() < dt * .8) { rest = 9 + Math.random() * 7; since = -rest; }
    const go = rest > 0 || d.ctx.life?.halt > .5 ? 0 : .3; v += clamp(go - v, -dt * .22, dt * .14); q += v * dt;
    const a = way(q - .19), ax = a[0], az = a[1], b = way(q + .19), dx = b[0] - ax, dz = b[1] - az, l = hypot(dx, dz) || 1, X = (ax + b[0]) / 2, Z = (az + b[1]) / 2; truck.visible = inside(X, Z); beam.visible = truck.visible && night.value > .05; pos.set(X, y(X, Z), Z); if (!truck.visible) { was = null; return; }
    // the body lies on the four places where the tyres touch, and each wheel follows its own
    const c = dx / l, s = dz / l, Y = corners.map(([k, w], i) => lift[i] = y(X + (c * k - s * w) * m, Z + (s * k + c * w) * m)), front = (Y[0] + Y[1]) / 2, rear = (Y[2] + Y[3]) / 2, mid = (front + rear) / 2, along = (front - rear) / ((FRONT - REAR) * m), over = ((Y[0] + Y[2]) - (Y[1] + Y[3])) / (4 * TRACK * m), bump = v > .02 ? sin(clock * 9) * .006 * v / .3 : 0;
    F.set(c, along, s).normalize(); U.set(-c * along + s * over, 1, -s * along - c * over).normalize(); S.crossVectors(F, U).normalize(); U.crossVectors(S, F); M.makeBasis(F, U, S); truck.quaternion.setFromRotationMatrix(M); pos.set(X, mid - along * (FRONT + REAR) / 2 * m, Z);
    if (was) roll += hypot(X - was[0], Z - was[1]) / (R * m); (was ||= [0, 0])[0] = X; was[1] = Z; roll %= TAU;
    const f = way(q + .5), bendTo = atan2(f[1] - b[1], f[0] - b[0]) - atan2(dz, dx), steer = clamp(atan2(sin(bendTo), cos(bendTo)), -.12, .12);
    corners.forEach(([k, w], i) => { const flat = mid + ((i < 2 ? front : rear) - mid) + (w > 0 ? 1 : -1) * over * TRACK * m; M.makeRotationFromEuler(E.set(0, i < 2 ? -steer : 0, 0)); W.makeRotationZ(-roll); M.multiply(W); M.setPosition(k, R + clamp((lift[i] - flat) / m, -.05, .05), w); wheels.setMatrixAt(i, M); }); wheels.instanceMatrix.needsUpdate = true;
    truck.children[truck.children.indexOf(wheels) - 1].position.y = bump;
    if (v > .02) { const h = atan2(dz, dx); d.prints?.wheels('jeep', X, Z, h, m, TRACK * 2, .26); if (Math.random() < v * 3) for (const w of [-TRACK, TRACK]) d.prints?.puff(X + (c * -2 - s * w) * m, Z + (s * -2 + c * w) * m, 1, h + PI, .14, .045, .5); }
    // the people: heads and cameras follow the animals. From far away they are too small to need it every time
    const far = eye ? eye.distanceTo(pos) : 0; stale += dt; if (crew.ok && (far < 3 || stale > .2)) {
      CREW.forEach((_, i) => { const o = target[i]; let g = 0; if (o) { const ox = (o.x - X) / m, oz = (o.z - Z) / m, x = ox * c + oz * s - list[i].x, z = oz * c - ox * s - list[i].z; g = atan2(z, x) * DEG; if (abs(g) > 118) { g = 0; e.snap[i] = 0; } else if (abs(g) > 66) e.snap[i] = 0; } e.angle[i] = g; }); crew.tick(min(stale, .1)); stale = 0;
      shooters.forEach((i, k) => { grip(i); const o = i * 54 * 4 + 2 * 12, D = crew.data, held = e.snap[i] > .5, h = atan2(D[o + 8], D[o]); P.set((right[0] + left[0]) / 2 + cos(h) * .03, (right[1] + left[1]) / 2 + .02, (right[2] + left[2]) / 2 + sin(h) * .03); Q.setFromEuler(E.set(0, -h, held ? 0 : -.5)); M.compose(P, Q, ONE); kit.setMatrixAt(k, M); }); kit.instanceMatrix.needsUpdate = true;
    }
    if (beam.visible) { const A = beam.geometry.attributes.position, p = A.array; for (let i = 0, k = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++, k += 3) { const x = (2.4 + i / NX * 11) * m, z = (j / NZ * 2 - 1) * (1 + i / NX * 3.2) * m, wx = X + c * x - s * z, wz = Z + s * x + c * z; p[k] = clamp(wx, -5.9, 5.9); p[k + 2] = clamp(wz, -3.9, 3.9); p[k + 1] = y(wx, wz) + .012; } A.needsUpdate = true; }
  };
  d.tickers.push(drive);
  d.cars = [...(d.cars || []), { live: true, car: true, big: 1, pos, name: 'Safari truck', fact: 'It stays on the track so the grass can recover.' }];
  return { pos, truck };
}
