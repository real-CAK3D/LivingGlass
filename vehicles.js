// Working vehicles drawn part by part: a school bus, an ice cream truck, a snow plow and a line crew's bucket truck.
// Everything is in metres: x forward, y up, z to the right, tyres on y = 0.
import { Solid, hex } from './diorama.js';
import { flat, face, box, plate, rod } from './parts.js';

const PAINT = -5, GLASS = -4, GLOW = -2;                               // how the scene's own material treats a face: shiny paint, window glass, a lamp
const { sin, cos, PI } = Math, TAU = PI * 2;
const BLACK = hex(0x141517), RUBBER = hex(0x1b1a19), STEEL = hex(0x9a9da0), RIM = hex(0xc4c6c8), PANE = hex(0x18242b), FRAME = hex(0x1d1f22), WHITE = hex(0xeceae4), LAMP = hex(0xfff2d0), RED = hex(0xc01810), AMBER = hex(0xe08a1a), DARK = hex(0x2a2c2f);
/** a tyre with a rim, a hub and wheel nuts, seen from the outside: side is +1 or -1 */
function wheel(s, x, z, r, wide, side) {
  const N = 20, turn = [[.52, .34], [.62, .46], [.9, .5], [1, .4], [1, -.4], [.9, -.5]], P = (a, q, o) => [x + cos(a) * q * r, r + sin(a) * q * r, z + side * o * wide];
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, b = (i + 1) / N * TAU; for (let k = 1; k < turn.length; k++) face(s, P(a, ...turn[k - 1]), P(b, ...turn[k - 1]), P(b, ...turn[k]), P(a, ...turn[k]), RUBBER);
    face(s, P(a, .56, .38), P(b, .56, .38), P(b, .5, .2), P(a, .5, .2), RIM, PAINT); face(s, P(a, .5, .2), P(b, .5, .2), P(b, .2, .26), P(a, .2, .26), i % 4 === 0 ? DARK : RIM, PAINT); face(s, P(a, .2, .26), P(b, .2, .26), P(b, .14, .44), P(a, .14, .44), STEEL, PAINT); s.tri(P(a, .14, .44), P(b, .14, .44), [x, r, z + side * .46 * wide], STEEL, flat(PAINT));
  }
}
const axle = (s, x, half, r, wide = .3, twin = false) => { for (const e of [-1, 1]) { wheel(s, x, e * (half - wide / 2 - .03), r, wide, e); if (twin) wheel(s, x, e * (half - wide * 1.6 - .03), r, wide, e); } rod(s, [x, r, -half + .3], [x, r, half - .3], .07, BLACK, 6); };
/** the side of a body: along the bottom with a round arch over every wheel, then over the top points */
function sill(x0, x1, y0, top, axles, r) {
  const out = [[x1, y0]], R = r * 1.2; for (const x of [...axles].sort((a, b) => b - a)) { const a0 = Math.asin((y0 - r) / R); for (let i = 0; i <= 10; i++) { const a = a0 + (PI - 2 * a0) * i / 10; out.push([x + cos(a) * R, r + sin(a) * R]); } } return [...out, [x0, y0], ...top];
}
/** a body with a rounded roof, from x0 to x1 and from y0 to y1; the ends lean in at the top */
function hull(s, x0, x1, y0, y1, half, col, { round = .28, front = 0, back = 0, roof = col } = {}) {
  const ring = [[half, y0], [half, y1 - round]]; for (let i = 1; i <= 5; i++) { const a = i / 5 * PI / 2; ring.push([half - round * 1.3 * (1 - cos(a)), y1 - round + round * sin(a)]); } const all = [...ring, ...[...ring].reverse().map(([z, y]) => [-z, y])], X = (e, y) => e > 0 ? x1 - front * (y - y0) / (y1 - y0) : x0 + back * (y - y0) / (y1 - y0), w = flat(PAINT);
  for (let i = 0; i < all.length; i++) { const [z, y] = all[i], [Z, Y] = all[(i + 1) % all.length]; if (i === all.length - 1) break; face(s, [X(-1, y), y, z], [X(1, y), y, z], [X(1, Y), Y, Z], [X(-1, Y), Y, Z], y > y1 - round * .9 && Y > y1 - round * .9 ? roof : col, PAINT); }
  for (const e of [-1, 1]) { const m = [X(e, (y0 + y1) / 2), (y0 + y1) / 2, 0]; for (let i = 0; i < all.length; i++) { const [z, y] = all[i], [Z, Y] = all[(i + 1) % all.length]; s.tri(m, [X(e, y), y, z], [X(e, Y), Y, Z], col, w); } }
}
/** a window in the side wall, on both sides: a rubber frame and a pane; slide draws the bar of a sliding window */
function pane(s, x0, x1, y0, y1, half, { slant = 0, slide = 0, sides = [-1, 1], frame = FRAME } = {}) {
  for (const e of sides) { const f = (g, o, c, k) => face(s, [x0 - g, y0 - g, e * (half + o)], [x1 + g, y0 - g, e * (half + o)], [x1 + g - slant, y1 + g, e * (half + o)], [x0 - g, y1 + g, e * (half + o)], c, k); f(.035, .006, frame, 0); f(0, .012, PANE, GLASS); if (slide) box(s, (x0 + x1) / 2, y0 + (y1 - y0) * slide, e * (half + .014), x1 - x0, .03, .01, frame); }
}
/** glass across the front (or back) of a leaning wall: it runs from (x0, y0) up to (x1, y1) */
const screen = (s, x0, y0, x1, y1, half, dir = 1, col = PANE) => { for (const [g, o, c, k] of [[.05, .008, FRAME, 0], [0, .016, col, GLASS]]) face(s, [x0 + o * dir, y0 - g, -half - g], [x0 + o * dir, y0 - g, half + g], [x1 + o * dir, y1 + g, half + g], [x1 + o * dir, y1 + g, -half - g], c, k); };
const disc = (s, x, y, z, r, dir, col, kind = GLOW, sides = 12) => { for (let i = 0; i < sides; i++) { const a = i / sides * TAU, b = (i + 1) / sides * TAU; s.tri([x + dir * .03, y, z], [x, y + sin(a) * r, z + cos(a) * r], [x, y + sin(b) * r, z + cos(b) * r], col, flat(kind)); } };
const mirror = (s, x, y, half, out = .28) => { for (const e of [-1, 1]) { rod(s, [x, y - .15, e * (half - .05)], [x + .12, y, e * (half + out)], .018, BLACK, 5); rod(s, [x, y + .25, e * (half - .05)], [x + .12, y + .2, e * (half + out)], .018, BLACK, 5); box(s, x + .14, y - .12, e * (half + out), .07, .42, .2, BLACK); face(s, [x + .1, y - .09, e * (half + out) - .08], [x + .1, y - .09, e * (half + out) + .08], [x + .1, y + .27, e * (half + out) + .08], [x + .1, y + .27, e * (half + out) - .08], STEEL, GLASS); } };
/** letters of five by seven dots, laid as strips. dir: which way the wall looks: 'l', 'r' (the sides), 'f' or 'b' */
const FONT = { A: '0e11111f111111', B: '1e11111e11111e', C: '0e11101010110e', E: '1f10101e10101f', H: '1111111f111111', I: '0e04040404040e', L: '1010101010101f', M: '111b1515111111', O: '0e11111111110e', P: '1e11111e101010', R: '1e11111e141211', S: '0f10100e01011e', T: '1f040404040404', U: '1111111111110e' };
function words(s, text, x, y, z, high, dir, col) {
  const u = high / 7, wide = text.length * 6 * u - u, at = { f: (a, b) => [x, y + b, z + wide / 2 - a], b: (a, b) => [x, y + b, z - wide / 2 + a], r: (a, b) => [x - wide / 2 + a, y + b, z], l: (a, b) => [x + wide / 2 - a, y + b, z] }[dir];
  [...text].forEach((c, i) => { const f = FONT[c]; if (!f) return; for (let r = 0; r < 7; r++) { const bits = parseInt(f.slice(r * 2, r * 2 + 2), 16); for (let k = 0; k < 5; k++) { if (!(bits >> (4 - k) & 1)) continue; let e = k; while (e < 4 && bits >> (3 - e) & 1) e++; const a0 = (i * 6 + k) * u, a1 = (i * 6 + e + 1) * u, b0 = (6 - r) * u; face(s, at(a0, b0), at(a1, b0), at(a1, b0 + u), at(a0, b0 + u), col); k = e; } } });
}
const bumper = (s, x, y, half, col = STEEL, thick = .16) => { box(s, x, y, 0, thick, .26, half * 2, col, PAINT); };
const plateNo = (s, x, y, dir) => face(s, [x + dir * .012, y, -.16], [x + dir * .012, y, .16], [x + dir * .012, y + .15, .16], [x + dir * .012, y + .15, -.16], WHITE);
/** the front of a truck with a hood: grille, headlights, indicators */
function nose(s, x, y0, y1, half, col) {
  box(s, x + .005, y0, 0, .03, y1 - y0, half * 1.05, BLACK); for (let i = 1; i < 6; i++) box(s, x + .025, y0 + (y1 - y0) * i / 6 - .012, 0, .02, .026, half * 1.02, RIM, PAINT);
  for (const e of [-1, 1]) { box(s, x + .01, y0 + .05, e * half * .77, .04, .3, half * .36, FRAME); disc(s, x + .032, y0 + .21, e * half * .76, .115, 1, LAMP); box(s, x - .02, y0 + .1, e * (half - .015), .1, .14, .04, AMBER); } void col;
}
/** the cab of a working truck, from the back wall at x0 to the bumper at x1. Returns nothing; the frame under it is drawn too */
function cab(s, x0, x1, half, col, { hood = 1.62, roof = 2.6, r = .48, front }) {
  const wind = x1 - 1.45, brow = wind - .42; plate(s, sill(x0, x1, .55, [[x0, hood], [wind + .02, hood], [x1 - .12, hood - .13], [x1, hood - .34]], [front], r), -half, half, col, PAINT);
  hull(s, x0, wind, hood, roof, half - .03, col, { round: .14, front: wind - brow }); screen(s, wind, hood + .07, wind - .32, roof - .17, half - .2);
  pane(s, x0 + .2, brow + .12, hood + .05, roof - .22, half - .03, { slant: .12 }); for (const e of [-1, 1]) { box(s, x0 + .16, .8, e * (half + .003), .02, hood - .8, .008, DARK); box(s, wind - .05, .8, e * (half + .003), .02, hood - .8, .008, DARK); box(s, x0 + .3, hood - .2, e * (half + .02), .16, .04, .03, BLACK); box(s, (x0 + wind) / 2, .46, e * (half - .08), 1, .08, .3, DARK); }
  nose(s, x1, .78, hood - .38, half, col); bumper(s, x1 + .1, .46, half); plateNo(s, x1 + .185, .52, 1); mirror(s, brow + .1, hood + .3, half);
}
const tail = (s, x, y, half) => { for (const e of [-1, 1]) { box(s, x, y, e * (half - .16), .05, .13, .26, RED, GLOW); box(s, x, y + .16, e * (half - .16), .05, .1, .26, AMBER); } plateNo(s, x - .02, y, -1); };
const rails = (s, x0, x1) => { for (const e of [-.42, .42]) box(s, (x0 + x1) / 2, .62, e, x1 - x0, .2, .1, BLACK); };
const beacon = (s, x, y, z) => { s.tube(x, y, z, .1, .1, .05, BLACK, 8); s.tube(x, y + .05, z, .085, .06, .15, hex(0xffa020), 10, GLOW); };

/** eleven metres long: hood, folding door, eleven windows a side, black rub rails, warning lamps and a stop arm */
export function schoolBus() {
  const s = new Solid(), Y = hex(0xf0a80c), H = 1.22, r = .5, A = [-3.1, 4.15]; rails(s, -5.4, 5);
  plate(s, sill(-5.45, 5.35, .55, [[-5.45, 1.35], [3.95, 1.35], [3.95, 1.62], [5.2, 1.5], [5.35, 1.25]], A, r), -H, H, Y, PAINT); hull(s, -5.45, 3.95, 1.34, 3.12, H, Y, { round: .34, front: .2, back: .04, roof: hex(0xf3efe2) });
  for (let i = 0; i < 11; i++) pane(s, -5.1 + i * .74, -4.5 + i * .74, 1.85, 2.5, H, { slide: .5 }); pane(s, 3.12, 3.58, 1.85, 2.5, H, { sides: [-1] });
  for (const e of [-1, 1]) for (const [y, h] of [[.92, .08], [1.36, .08], [1.68, .06]]) box(s, -.85, y, e * (H + .012), 9.2, h, .03, BLACK);
  for (const x of [3.06, 3.42]) pane(s, x, x + .3, .75, 2.5, H, { sides: [1] });   // the folding door
  screen(s, 3.9, 1.72, 3.82, 2.58, 1.02); words(s, 'SCHOOL BUS', 3.8, 2.7, 0, .17, 'f', BLACK); words(s, 'SCHOOL BUS', -5.47, 2.68, 0, .17, 'b', BLACK); for (const e of [-1, 1]) for (const [z, c] of [[.95, RED], [.72, AMBER]]) { disc(s, 3.8, 2.79, e * z, .085, 1, c); disc(s, -5.47, 2.77, e * z, .085, -1, c); }
  for (const e of [-1, 1]) words(s, 'SCHOOL BUS', -.9, 2.6, e * (H + .008), .16, e > 0 ? 'r' : 'l', BLACK);
  screen(s, -5.46, 1.75, -5.43, 2.5, .34, -1); for (const e of [-1, 1]) screen2(s, e); box(s, -5.47, .7, 0, .02, 1.85, .02, DARK); tail(s, -5.47, 1.2, H); bumper(s, -5.53, .5, H, BLACK); nose(s, 5.35, .78, 1.24, 1.05, Y); bumper(s, 5.45, .46, H, BLACK); mirror(s, 3.8, 2.1, H, .34);
  for (const e of [-1, 1]) rod(s, [5.1, 1.45, e * .9], [5.35, 1.8, e * 1.25], .015, BLACK, 5), disc(s, 5.36, 1.84, e * 1.25, .12, 1, BLACK, 0);
  const oct = [...Array(8)].map((_, i) => [2.75 + cos(i * PI / 4 + PI / 8) * .23, 1.5 + sin(i * PI / 4 + PI / 8) * .23]); plate(s, oct, -H - .06, -H - .03, RED); words(s, 'STOP', 2.75, 1.44, -H - .063, .11, 'r', WHITE);
  axle(s, A[1], H, r, .28); axle(s, A[0], H, r, .26, true); return s;
}
const screen2 = (s, e) => { for (const [g, o, c, k] of [[.04, .008, FRAME, 0], [0, .016, PANE, GLASS]]) face(s, [-5.45 - o, 1.8 - g, e * .5 - g * e], [-5.45 - o, 1.8 - g, e * 1.02 + g * e], [-5.43 - o, 2.45 + g, e * 1.02 + g * e], [-5.43 - o, 2.45 + g, e * .5 - g * e], c, k); };

/** a step van with a serving hatch, a striped awning, pictures of what there is to buy, and a cone on the roof */
export function iceCreamTruck() {
  const s = new Solid(), C = hex(0xf6f1e6), PINK = hex(0xee7fa6), MINT = hex(0x8fd6c4), H = 1.05, r = .4, A = [-1.85, 1.95]; rails(s, -2.9, 2.7);
  plate(s, sill(-3, 3, .42, [[-3, 1.2], [2.45, 1.2], [2.9, 1.12], [3, .95]], A, r), -H, H, PINK, PAINT); hull(s, -3, 2.45, 1.19, 2.85, H, C, { round: .2, front: .3 }); for (const e of [-1, 1]) { box(s, -.35, 1.16, e * (H + .008), 5.2, .09, .02, MINT, PAINT); }
  screen(s, 2.4, 1.36, 2.24, 2.4, .86); pane(s, 1.35, 2.0, 1.4, 2.3, H, { slant: .1 }); mirror(s, 2.2, 1.75, H, .2);
  // the hatch is on the pavement side: warm inside, a counter, an awning on two stays
  for (const [g, o, c, k] of [[.05, .006, STEEL, 0], [0, .012, hex(0xffdf9e), GLOW]]) face(s, [-1.7 - g, 1.45 - g, H + o], [.55 + g, 1.45 - g, H + o], [.55 + g, 2.3 + g, H + o], [-1.7 - g, 2.3 + g, H + o], c, k); box(s, -.57, 1.38, H + .14, 2.4, .05, .3, STEEL, PAINT);
  for (let i = 0; i < 4; i++) box(s, -1.5 + i * .33, 1.46, H + .018, .2, .36 + (i % 2) * .16, .008, [PINK, MINT, hex(0x7a4a2c), hex(0xf4d36a)][i]);
  for (let i = 0; i < 10; i++) { const a = -1.75 + i * .235, c = i % 2 ? C : PINK; face(s, [a, 2.42, H], [a + .235, 2.42, H], [a + .235, 2.2, H + .75], [a, 2.2, H + .75], c); face(s, [a, 2.2, H + .75], [a + .235, 2.2, H + .75], [a + .235, 2.1, H + .75], [a, 2.1, H + .75], c); } for (const x of [-1.72, .57]) rod(s, [x, 1.75, H], [x, 2.21, H + .72], .013, STEEL, 5);
  const treat = (x, y, z, e, c, k) => { const o = e * .012; if (k) { s.tri([x - .1, y + .22, z + o], [x + .1, y + .22, z + o], [x, y, z + o], hex(0xc98d4a), flat(0)); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU; s.tri([x, y + .28, z + o], [x + cos(a) * .115, y + .28 + sin(a) * .115, z + o], [x + cos(b) * .115, y + .28 + sin(b) * .115, z + o], c, flat(0)); } } else { box(s, x, y + .1, z, .15, .28, .02, c); box(s, x, y, z, .03, .11, .016, hex(0xd9b27a)); } };
  for (let i = 0; i < 8; i++) treat(-2.7 + i * .5, 1.52 + (i % 2) * .3, -H - .003, -1, [PINK, MINT, hex(0x6b4028), hex(0xf4d36a)][i % 4], i % 3 !== 1); for (let i = 0; i < 2; i++) treat(-2.65 + i * .45, 1.6, H + .003, 1, i ? MINT : PINK, true); words(s, 'ICE CREAM', -.9, 2.42, -H - .01, .2, 'l', hex(0xc23a6c)); words(s, 'ICE CREAM', 2.17, 2.47, 0, .15, 'f', hex(0xc23a6c)); words(s, 'ICE CREAM', -3.01, 2.3, 0, .18, 'b', hex(0xc23a6c));
  // the cone: a waffle that narrows downwards and three swirls
  s.tube(-.6, 2.83, 0, .16, .06, .08, STEEL, 10); s.tube(-.6, 2.88, 0, .05, .3, .72, hex(0xcf9450), 14); for (let i = 0; i < 4; i++) s.tube(-.6, 3 + i * .15, 0, .1 + i * .062, .115 + i * .062, .025, hex(0xa86f34), 14); for (const [y, a, b, h] of [[3.6, .3, .36, .1], [3.7, .36, .27, .13], [3.83, .27, .29, .06], [3.89, .29, .18, .12], [4.01, .18, .19, .05], [4.06, .19, .02, .2]]) s.tube(-.6, y, 0, a, b, h, hex(0xfbd9e4), 14); s.tube(-.52, 4.13, 0, .03, .06, .05, RED, 8); s.tube(-.52, 4.18, 0, .06, .02, .05, RED, 8);
  nose(s, 3, .62, 1.02, .95, C); bumper(s, 3.07, .38, H); screen(s, -3.01, 1.55, -3.01, 2.15, .6, -1); tail(s, -3.02, .95, H); bumper(s, -3.08, .4, H, STEEL); axle(s, A[1], H, r, .24); axle(s, A[0], H, r, .24, true); return s;
}

/** a municipal truck: a curved blade on a frame in front, a salt hopper and a spinner behind */
export function snowPlow() {
  const s = new Solid(), O = hex(0xe07718), H = 1.18, r = .52, A = [-2.45, -1.2, 1.95]; rails(s, -3.4, 2.9); cab(s, .55, 3.05, H, O, { hood: 1.72, roof: 2.75, r, front: A[2] });
  plate(s, [[-3.35, 1.05], [.4, 1.05], [.4, 2.55], [.1, 2.55], [-3.25, 2.3]], -H, H, O, PAINT); for (let i = 0; i < 6; i++) for (const e of [-1, 1]) box(s, -3.05 + i * .62, 1.05, e * (H + .03), .09, 1.24, .07, hex(0xb85d10), PAINT); plate(s, [[.38, 2.5], [.52, 2.5], [1.5, 2.92], [1.5, 2.98], [.38, 2.62]], -H, H, O, PAINT);   // the bed and its cab shield
  plate(s, [[-3.1, 2.28], [.05, 2.5], [-.2, 2.74], [-2.9, 2.62]], -.9, .9, hex(0xd9dcdc)); for (const e of [-1, 1]) { box(s, -2, .72, e * (H - .1), 2.7, .05, .34, BLACK); box(s, -3.3, .3, e * (H - .24), .03, .62, .34, BLACK); }
  box(s, -3.6, .85, 0, .45, .4, .5, STEEL, PAINT); s.tube(-3.65, .5, 0, .32, .32, .04, STEEL, 12); rod(s, [-3.65, .52, 0], [-3.65, .9, 0], .05, STEEL, 6);   // the salt spreader
  // the blade: a rolled sheet of steel, turned to throw the snow to the right
  const turn = .42, at = (z, f, y) => [3.95 + f * cos(turn) + z * sin(turn) * -1, y, z * cos(turn) + f * sin(turn)], arc = [...Array(8)].map((_, i) => { const a = -.95 + i / 7 * 1.95; return [.42 - cos(a) * .62, .62 + sin(a) * .58]; }), B = hex(0xf0b414), W = 1.78;
  for (let i = 1; i < arc.length; i++) for (const o of [0, -.045]) face(s, at(-W, arc[i - 1][0] + o, arc[i - 1][1]), at(W, arc[i - 1][0] + o, arc[i - 1][1]), at(W, arc[i][0] + o, arc[i][1]), at(-W, arc[i][0] + o, arc[i][1]), i === 1 ? STEEL : o ? hex(0xc8920c) : B, PAINT);
  for (let k = -3; k <= 3; k++) for (let i = 1; i < arc.length; i++) { const [f, y] = arc[i - 1], [g, h] = arc[i], z = k * W / 3; face(s, at(z, f - .05, y), at(z, f - .17, y), at(z, g - .17, h), at(z, g - .05, h), hex(0xc8920c), PAINT); } for (const e of [-1, 1]) { const [f, y] = arc.at(-1); rod(s, at(e * W * .97, f, y), at(e * W * .97, f, y + .55), .02, hex(0xff7a1a), 6); }
  for (const e of [-.45, .45]) rod(s, [3.1, .55, e], at(e * 1.1, -.2, .45), .07, BLACK, 6); rod(s, [3.2, 1.2, 0], at(0, -.2, .8), .05, STEEL, 6); for (const e of [-1, 1]) { rod(s, [3.1, 1.2, e * .8], [3.16, 1.78, e * .8], .025, BLACK, 5); box(s, 3.16, 1.76, e * .8, .12, .18, .22, BLACK); disc(s, 3.22, 1.85, e * .8, .08, 1, LAMP); }
  beacon(s, 1.1, 2.75, 0); beacon(s, 1.3, 2.97, .7); beacon(s, 1.3, 2.97, -.7); tail(s, -3.38, .95, H); rod(s, [.5, .9, H - .1], [.5, 2.95, H - .1], .06, STEEL, 8); axle(s, A[2], H, r, .3); axle(s, A[1], H, r, .28, true); axle(s, A[0], H, r, .28, true); return s;
}

/** a line crew's truck: tool lockers along the bed, a folded arm with a bucket, outriggers, cones */
export function bucketTruck() {
  const s = new Solid(), O = hex(0xe27a1a), H = 1.1, r = .46, A = [-1.95, 2.0]; rails(s, -3.4, 2.9); cab(s, .75, 3.1, H, WHITE, { hood: 1.6, roof: 2.55, r, front: A[1] });
  for (const e of [-1, 1]) { plate(s, sill(-3.4, .62, .62, [[-3.4, 1.72], [.62, 1.72]], [A[0]], r), e > 0 ? H - .48 : -H, e > 0 ? H : -H + .48, WHITE, PAINT); for (const [x, w, y, h] of [[-3.05, .55, .72, .9], [-1.95, 1.2, 1.22, .42], [-.9, .62, .72, .9], [-.15, .7, .72, .9]]) { box(s, x, y, e * (H + .004), w, h, .012, hex(0xd6d5cf), PAINT); box(s, x, y + h * .5, e * (H + .016), .14, .04, .015, BLACK); } box(s, -1.4, 1.62, e * (H + .008), 4, .07, .012, O, PAINT); }
  box(s, -1.4, .9, 0, 4, .1, H * 1.3, DARK); s.tube(-.35, 1, 0, .36, .3, 1.05, WHITE, 14, PAINT); box(s, -.35, 2.05, 0, .55, .42, .5, O, PAINT);   // the turret
  rod(s, [-.35, 2.32, 0], [-3.1, 2.18, 0], .15, O, 8, PAINT, .13); box(s, -3.12, 2.05, 0, .3, .62, .34, O, PAINT); rod(s, [-3.1, 2.55, 0], [1.75, 2.86, 0], .11, WHITE, 8, PAINT, .09); rod(s, [-.4, 1.6, .24], [-1.6, 2.2, .2], .055, STEEL, 6);
  { const x = 2.15, y = 2.65; box(s, 1.85, y + .1, 0, .14, .34, .3, BLACK); const T = [[-.32, -.33], [.32, -.33], [.32, .33], [-.32, .33]]; T.forEach(([a, b], i) => { const [c, e] = T[(i + 1) % 4]; for (const k of [1, .9]) face(s, [x + a * .84 * k, y, b * .84 * k], [x + c * .84 * k, y, e * .84 * k], [x + c * k, y + .98, e * k], [x + a * k, y + .98, b * k], k < 1 ? hex(0xb9b8b0) : WHITE, PAINT); }); box(s, x, y, 0, .54, .03, .55, WHITE); box(s, x, y + .93, 0, .02, .04, .02, WHITE); }
  for (const e of [-1, 1]) { box(s, .35, .42, e * (H - .12), .16, 1.1, .16, O, PAINT); box(s, .35, .34, e * (H - .12), .36, .06, .3, BLACK); } for (let i = 0; i < 3; i++) { s.tube(-3.55, .78 + i * .1, .55, .17, .17, .03, O, 10); s.tube(-3.55, .81 + i * .1, .55, .12, .06, .2, i === 2 ? O : WHITE, 10); }
  box(s, -3.55, .68, 0, .3, .1, H * 1.9, BLACK); tail(s, -3.42, 1.1, H); beacon(s, 1.2, 2.55, .75); beacon(s, 1.2, 2.55, -.75); axle(s, A[1], H, r, .27); axle(s, A[0], H, r, .26, true); return s;
}
