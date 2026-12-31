// The beach hut on the island: one plank room with a veranda on round posts, under a palm thatch. Everything here is in metres from the middle of the floor: x along the ridge, z toward the front.
import { random, hex } from './diorama.js';
import { Build, fabric, TIMBER, GOODS, METAL, PAINT, COVERED, INDOORS, OPEN } from './fabric.js';
import { board } from './crooked.js';
import { lamplight, hung } from './lamps.js';
import { lay, Stone } from './ashlar.js';
import { thatch } from './thatch.js';

const LONG = 6.4, DEEP = 5, FLOOR = .62;                               // the floor, and how far it clears the highest ground under it
const ROOM = { x0: -2.7, x1: 2.7, z0: -2.2, z1: .7, high: 2.35 };      // the walls; in front of z1 is the veranda
const DOOR = { at: -1.1, wide: .92, high: 2.05 }, PANE = { at: 1.15, wide: 1.2, low: .95, high: 1.85 };
const EAVE = 2.5, RIDGE = 4.35, OVER = .75;
const PLANK = hex(0x8f7a5c), POST = hex(0x6b5640), DECK = hex(0x9a8767), PALE = hex(0xb39b72), BLUE = hex(0x3f7f86), ROPE = hex(0xb9a27a);
const shade = (c, k) => c.map(v => v * k);

/** m: glass units to the metre; ground(x, z): height of the bare ground. Returns the floor's height and the ground that must stay free of plants */
export function hutPlan(x, z, m, ground) {
  let top = -9; for (let a = -1; a <= 1; a += .25) for (let b = -1; b <= 1.3; b += .25) top = Math.max(top, ground(x + a * LONG / 2 * m, z + b * DEEP / 2 * m));
  return { x, z, m, y: top + FLOOR * m, ring: [[-1, -1], [1, -1], [1, 1.3], [-1, 1.3]].map(([a, b]) => [x + a * (LONG / 2 + .3) * m, z + b * (DEEP / 2 + .2) * m]), h: 2.6 * m };
}

export function buildHut(d, group, plan) {
  const { x: X, z: Z, m, y: Y } = plan, S = new Build(random(41)), rnd = random(42);
  const at = (x, y, z) => [X + x * m, Y + y * m, Z + z * m], under = (x, z) => (d.height(X + x * m, Z + z * m) - Y) / m;
  // three ways to lay a board: on a wall that faces front, on a wall that faces sideways, and flat on the floor
  const front = z => (a, v, k = 0) => at(a, v, z + k), side = (x, e) => (a, v, k = 0) => at(x + k * e, v, a), flat = y => (a, v, k = 0) => at(a, y + k, v);
  const plank = (F, u0, v0, u1, v1, wide, k0, k1, col, kind = TIMBER, cover = OPEN) => {
    const G = (a, v, k) => F(a / m, v / m, k / m); board(S, G, u0 * m, v0 * m, u1 * m, v1 * m, wide * m, k0 * m, k1 * m, col, kind, cover);
  };
  const pole = (a, b, r, col = POST, r2 = r) => S.as(TIMBER).limb([at(...a), at(...a.map((v, i) => (v + b[i]) / 2)), at(...b)], [r * m, (r + r2) / 2 * m, r2 * m], col, { sides: 9 });

  // posts: every one goes from half a metre under the ground it stands on up to the plate that carries the roof
  const PX = [-3.05, -1.75, 1.75, 3.05], feet = [];
  for (const x of PX) for (const z of [-2.35, 2.3]) { const g = under(x, z); feet.push([x, z, g]); pole([x, g - .5, z], [x, EAVE, z], .095, shade(POST, .85 + rnd() * .3), .08); }
  for (const x of PX) { const g = under(x, .6); pole([x, g - .5, .6], [x, -.2, .6], .1, shade(POST, .8 + rnd() * .3)); }
  for (const x of [-3.05, 3.05]) { pole([x, Math.max(under(x, -2.35), -1.6) + .12, -2.35], [x, -.2, .5], .04); }
  // beams, joists and the deck, with a finger's gap between its boards
  for (const z of [-2.35, .6, 2.3]) plank(front(z), -LONG / 2, -.19, LONG / 2, -.19, .16, -.05, .05, shade(POST, .9));
  for (let x = -3; x <= 3.01; x += .6) plank(side(x, 1), -DEEP / 2, -.075, DEEP / 2, -.075, .09, -.03, .03, shade(POST, .8));
  for (let i = 0; i < 27; i++) { const z = -DEEP / 2 + (i + .5) * DEEP / 27, half = LONG / 2 + (rnd() - .5) * .05; plank(flat(-.03), -half, z, half, z, DEEP / 27 - .014, 0, .03, shade(DECK, .8 + rnd() * .35), TIMBER, z < .7 ? COVERED : OPEN); }

  // walls of upright boards. holes: [from, to, low, high]
  const { x0, x1, z0, z1, high } = ROOM, wall = (F, a0, a1, holes, col) => {
    const n = Math.round((a1 - a0) / .155), w = (a1 - a0) / n;
    for (let i = 0; i < n; i++) {
      const u = a0 + (i + .5) * w, c = shade(col, .78 + rnd() * .4), hole = holes.find(h => u > h[0] && u < h[1]), parts = hole ? [[0, hole[2]], [hole[3], high]] : [[0, high]];
      for (const [lo, hi] of parts) if (hi - lo > .03) plank(F, u, lo + rnd() * .012, u, hi, w - .008, 0, .024 + rnd() * .006, c, TIMBER, COVERED);
    }
  };
  const door = [DOOR.at - DOOR.wide / 2, DOOR.at + DOOR.wide / 2, 0, DOOR.high], pane = [PANE.at - PANE.wide / 2, PANE.at + PANE.wide / 2, PANE.low, PANE.high], little = [-1.35, -.45, 1.05, 1.8];
  wall(front(z1), x0, x1, [door, pane], PLANK); wall((a, v, k) => at(a, v, z0 - k), x0, x1, [], PLANK); for (const e of [-1, 1]) wall(side(e > 0 ? x1 : x0, e), z0, z1, [little], PLANK);
  for (const x of [x0, x1]) for (const z of [z0, z1]) pole([x, 0, z], [x, high + .15, z], .07);
  // frames round the openings
  const frame = (F, [a, b, lo, hi], sill) => { for (const u of [a, b]) plank(F, u, lo, u, hi, .08, .02, .06, PALE, TIMBER, COVERED); plank(F, a - .08, hi + .02, b + .08, hi + .02, .09, .02, .065, PALE, TIMBER, COVERED); if (sill) plank(F, a - .08, lo - .02, b + .08, lo - .02, .06, .02, .12, PALE, TIMBER, COVERED); };
  frame(front(z1), door); frame(front(z1), pane, true); for (const e of [-1, 1]) frame(side(e > 0 ? x1 : x0, e), little, true);
  // the room behind them: boards on every side, a floor mat, a bed, a shelf and a lamp, lit after dark
  { const q = shade(PLANK, .55), a = x0 + .03, b = x1 - .03, c = z0 + .03, e = z1 - .012, h = high + .1, far = (x, y, z) => at(x, y, z);
    S.as(TIMBER, INDOORS); S.face(at(a, 0, c), at(b, 0, c), at(b, h, c), at(a, h, c), far(0, 1, -20), q);
    for (const [x, o] of [[a, -20], [b, 20]]) for (const [lo, hi, p, r] of [[0, little[2], c, e], [little[3], h, c, e], [little[2], little[3], c, little[0]], [little[2], little[3], little[1], e]]) S.face(at(x, lo, p), at(x, lo, r), at(x, hi, r), at(x, hi, p), far(o, 1, -1), q);
    S.face(at(a, h, c), at(b, h, c), at(b, h, e), at(a, h, e), far(0, 20, -1), shade(q, .7));
    S.as(GOODS, INDOORS); const box = (x, y, z, w, t, l, col, o) => S.block(...at(x, y, z), w * m, t * m, l * m, col, o);
    box(-.95, .005, -.6, 1.4, .012, 1.9, hex(0x7d5a44)); box(1.55, .28, -1.55, 1.95, .12, .95, hex(0x6b5038)); box(1.55, .4, -1.55, 1.85, .14, .88, hex(0xd9d0bb)); box(1.3, .5, -1.55, 1.35, .07, .92, BLUE); box(2.3, .54, -1.55, .34, .1, .6, hex(0xe8e2d2));
    box(-1.7, 1.35, -2.03, 1.3, .03, .24, hex(0x6b5038)); for (let i = 0; i < 9; i++) { const t = .1 + rnd() * .16; box(-2.2 + i * .125, 1.38, -2.03, .07 + rnd() * .035, t, .12, [hex(0x2f6f73), hex(0xb5552f), hex(0xc9a24a), hex(0x5a7a45)][i % 4]); }
    S.as(TIMBER, INDOORS); box(-1.9, .72, -1.55, 1, .04, .6, hex(0x7d6242)); for (const u of [-1, 1]) for (const v of [-1, 1]) box(-1.9 + u * .44, 0, -1.55 + v * .25, .05, .72, .05, hex(0x5f4a33)); }
  // the door stands open against the wall, the window's shutter is propped up with a stick
  { const L = DOOR.wide - .04, hx = door[0] - .05, F = (a, v, k = 0) => at(hx - a * .985, v, z1 + .07 + a * .17 + k); for (let i = 0; i < 6; i++) plank(F, (i + .5) * L / 6, .03, (i + .5) * L / 6, DOOR.high - .03, L / 6 - .006, 0, .03, shade(BLUE, .85 + rnd() * .3), TIMBER, COVERED); for (const v of [.35, 1.7]) plank(F, .04, v, L - .04, v, .1, .03, .05, shade(BLUE, .8), TIMBER, COVERED); S.as(METAL, COVERED).ball(F(L - .09, 1, .06), [.03 * m, .03 * m, .03 * m], [.4, .3, .15], { w: 8, h: 6 }); }
  { const tall = PANE.high - PANE.low, lean = .95, F = (a, v, k = 0) => at(a, PANE.high + .06 - v * Math.cos(lean) + k * Math.sin(lean), z1 + .07 + v * Math.sin(lean) + k * Math.cos(lean)); for (let i = 0; i < 8; i++) { const u = pane[0] + (i + .5) * PANE.wide / 8; plank(F, u, 0, u, tall, PANE.wide / 8 - .006, 0, .025, shade(BLUE, .85 + rnd() * .3), TIMBER, COVERED); } for (const v of [.15, tall - .15]) plank(F, pane[0] + .03, v, pane[1] - .03, v, .08, -.03, 0, shade(BLUE, .75), TIMBER, COVERED); pole([pane[1] - .1, PANE.low, z1 + .1], [pane[1] - .1, PANE.high + .02 - tall * Math.cos(lean), z1 + .04 + tall * Math.sin(lean)], .014); }

  // the railing, open where the steps come up
  const gate = [DOOR.at - .6, DOOR.at + .6], rail = (F, a, b) => { plank(F, a, .92, b, .92, .07, -.045, .045, PALE); plank(F, a, .14, b, .14, .06, -.02, .02, PALE); const n = Math.round((b - a) / .16); for (let i = 1; i < n; i++) { const u = a + (b - a) * i / n; plank(F, u, .16, u, .9, .03, -.015, .015, shade(PALE, .85 + rnd() * .2)); } };
  rail(front(2.3), -3.05, gate[0]); rail(front(2.3), gate[1], 3.05); for (const e of [-1, 1]) rail(side(e * 3.05, e), .75, 2.3); for (const g of gate) pole([g, -.2, 2.3], [g, 1, 2.3], .05);
  // the steps, as many as it takes to reach the ground in front
  { let n = 2; for (let k = 0; k < 4; k++) { const drop = -under(DOOR.at, 2.5 + n * .27); n = Math.max(1, Math.round(drop / .19)); } const drop = -under(DOOR.at, 2.5 + n * .27), rise = drop / n;
    for (let i = 1; i < n; i++) plank(flat(-i * rise - .035), DOOR.at - .55, 2.5 + (i - .5) * .27, DOOR.at + .55, 2.5 + (i - .5) * .27, .25, 0, .04, shade(DECK, .85 + rnd() * .25));
    for (const e of [-1, 1]) { const F = side(DOOR.at + e * .5, e), zEnd = 2.5 + n * .27; plank(F, 2.42, -.14, zEnd, -drop - .16, .2, -.025, .025, shade(POST, .95)); } }

  // the roof's timbers, seen from under the eaves
  const rx = LONG / 2 + .35, dz = DEEP / 2 + OVER, pitch = (RIDGE - EAVE) / (DEEP / 2 - .1), low = EAVE + .05 - (dz - 2.35) * pitch;
  for (const z of [-2.35, 2.3]) pole([-rx, EAVE + .02, z], [rx, EAVE + .02, z], .07); pole([-rx, RIDGE - .06, 0], [rx, RIDGE - .06, 0], .07);
  for (let i = 0; i <= 10; i++) { const x = -rx + .1 + i * (rx * 2 - .2) / 10; for (const e of [-1, 1]) pole([x, low + .02, e * (dz - .05)], [x, RIDGE - .02, 0], .04, shade(POST, .8 + rnd() * .3)); }
  for (const e of [-1, 1]) for (let i = 1; i < 6; i++) { const f = i / 6, y = low + (RIDGE - low) * (1 - f) + .05, z = e * dz * f; pole([-rx, y, z], [rx, y, z], .022, ROPE); }
  { S.as(TIMBER, COVERED); const c = hex(0x6b5633), up = .13; for (const e of [-1, 1]) for (const [k, o] of [[0, -30], [-.03, 30]]) S.face(at(-rx, low + up + k, e * dz), at(rx, low + up + k, e * dz), at(rx, RIDGE + up + k, 0), at(-rx, RIDGE + up + k, 0), at(0, o, e * o * .4), c); }
  // gable ends closed with upright boards, cut to the slope
  for (const e of [-1, 1]) { const F = side(e * (x1 - .02), e), a0 = -2.35, n = 30; for (let i = 0; i < n; i++) { const u = a0 + (i + .5) * 4.7 / n, top = RIDGE - .1 - Math.abs(u) * pitch, from = u > z1 ? EAVE - .02 : high; if (top > from + .05) plank(F, u, from, u, top, 4.7 / n - .006, 0, .025, shade(PLANK, .75 + rnd() * .35), TIMBER, COVERED); } plank(F, -2.35, high, 2.3, high, .1, .02, .06, POST, TIMBER, COVERED); }

  // a hammock across the veranda's right end, a water barrel, a basket of coconuts, a surfboard against the wall
  { const n = 16, A = [.95, 1.62, 1.75], B = [3.0, 1.62, 1.75], P = (f, w) => { const s = Math.sin(f * Math.PI); return at(A[0] + (B[0] - A[0]) * f, 1.62 - 1.02 * s ** .8 + .16 * (w * 2) ** 2 * s, 1.75 + w * .95 * Math.min(1, s * 1.7)); }; pole([.95, 0, 1.75], [.95, EAVE + .1, 1.75], .05); pole([3.05, 0, 1.75], [3.05, EAVE + .1, 1.75], .05); S.as(GOODS, COVERED);
    for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const a = i / n, b = (i + 1) / n, u = j / 8 - .5, v = (j + 1) / 8 - .5, c = j % 2 ? hex(0xd8cba8) : hex(0xb5552f), q = [P(a, u), P(b, u), P(b, v), P(a, v)]; S.face(...q, at(2, -9, 1.75), c); S.face(...q, at(2, 9, 1.75), shade(c, .7)); } }
  { const bx = -2.75, bz = 1.05, R = [.25, .29, .3, .29, .25]; S.as(TIMBER, COVERED).limb(R.map((r, i) => at(bx, i * .2, bz)), R.map(r => r * m), hex(0x7a5a3a), { sides: 18 }); S.limb([at(bx, .8, bz), at(bx, .81, bz)], [.25 * m, .002 * m], hex(0x5f4630), { sides: 18 }); S.as(METAL, COVERED); for (const h of [.12, .68]) S.limb([at(bx, h, bz), at(bx, h + .05, bz)], .295 * m, [.08, .07, .06], { sides: 18 }); }
  { S.as(GOODS, OPEN); const bx = .35, bz = 2.02; S.limb([at(bx, .0, bz), at(bx, .2, bz), at(bx, .26, bz)], [.17 * m, .23 * m, .24 * m], hex(0x8d6c3c), { sides: 14 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; S.ball(at(bx + (i ? .13 * Math.cos(a) : 0), i ? .28 : .38, bz + (i ? .13 * Math.sin(a) : 0)), [.095 * m, .11 * m, .095 * m], i % 3 ? hex(0x5a3f24) : hex(0x6c7a34), { w: 10, h: 8 }); } }
  { const F = (y, a, k) => at(.12 + a, .02 + y, z1 + .42 - y * .15 + k), n = 14, half = y => .25 * Math.sqrt(Math.max(0, 1 - (y / 2.1 * 2 - 1) ** 4)) * (1 - .28 * (y / 2.1)); S.as(PAINT, COVERED); for (let i = 0; i < n; i++) { const a = i / n * 2.1, b = (i + 1) / n * 2.1; for (const [k, o] of [[.03, 9], [-.03, -9]]) for (const [u, v, c] of [[-1, -.12, hex(0xe9e3d3)], [-.12, .12, hex(0xb5552f)], [.12, 1, hex(0xe9e3d3)]]) S.face(F(a, u * half(a), k), F(a, v * half(a), k), F(b, v * half(b), k), F(b, u * half(b), k), F(1, 0, -o), c); for (const e of [-1, 1]) S.face(F(a, e * half(a), -.03), F(b, e * half(b), -.03), F(b, e * half(b), .03), F(a, e * half(a), .03), F(1, -e * 9, 0), hex(0xc9bfa6)); } }

  thatch(d, group, { x: X, z: Z, low: Y + (low + .11) * m, high: Y + (RIDGE + .15) * m, w: (rx + .2) * 2 * m, deep: (dz + .1) * 2 * m, rows: 17, blade: .32 });
  const lamps = [[-1.9, EAVE - .05, 2.3], [1.75, EAVE - .05, 2.3]], P = lamps.map(q => at(...q)), light = lamplight(d, [...P.map(p => [p[0], p[1] - .3 * m, p[2] + .15 * m, .55]), [...at(DOOR.at, 1.2, z1 + .3), .3], [...at(PANE.at, 1.2, z1 + .3), .3]], { scale: .2 / m });
  const o = lay(d, group, S, light(fabric(d, { scale: .2 / m }))); o.name = 'hut'; hung(group, d, P.map(p => [...p, .42 * m]), Stone);
  return { feet, light };
}
