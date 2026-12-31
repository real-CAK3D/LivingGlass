// The Arc de Triomphe, built in metres: 49.5 high, 44.8 wide, 22.2 deep, with its great vault, the two side vaults, the four groups of figures,
// the frieze, the shields on the attic and the flame underneath.
import { hex, random } from './diorama.js';

const { cos, sin, PI, max } = Math, abs1 = v => Math.abs(v) > .5, WIDE = 22.4, DEEP = 11.1, MAIN = 7.31, SIDE = 4.22, SPRING = 21.88, LOW = 14.46, BODY = 34;
const STONE = -6;                                                      // the kind of wall that floodlights shine on, see parisian.js

/** x, z: its middle. turn: which way its long side runs. ground: where its feet stand */
export function triumph(solids, { x, z, turn, ground, m, up }) {
  const c = cos(turn), s = sin(turn), stone = hex(0xc9bb9d), dim = hex(0x9f9379), pale = hex(0xd6c9ad), P = (u, y, v) => [x + (u * c - v * s) * m, ground + y * up, z + (u * s + v * c) * m];
  /** a flat piece between four spots; look: which way it faces, so it is lit from the right side */
  const quad = (a, b, d, e, look, col = stone, uv) => { const A = P(...a), B = P(...b), E = P(...e), v = B.map((q, i) => q - A[i]), w = E.map((q, i) => q - A[i]), n = [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]], L = [look[0] * c - look[2] * s, look[1], look[0] * s + look[2] * c], q = [a, b, d, e], k = [...q].map(p => uv ? uv(p) : [abs1(look[0]) ? p[2] : p[0], p[1]]); if (n[0] * L[0] + n[1] * L[1] + n[2] * L[2] < 0) { q.reverse(); k.reverse(); } solids.quad(...q.map(p => P(...p)), col, ...k.map(p => [p[0] + 40, p[1], STONE])); };
  const box = (u0, u1, y0, y1, v0, v1, col = stone) => { quad([u0, y0, v0], [u1, y0, v0], [u1, y1, v0], [u0, y1, v0], [0, 0, -1], col); quad([u0, y0, v1], [u1, y0, v1], [u1, y1, v1], [u0, y1, v1], [0, 0, 1], col); quad([u0, y0, v0], [u0, y0, v1], [u0, y1, v1], [u0, y1, v0], [-1, 0, 0], col); quad([u1, y0, v0], [u1, y0, v1], [u1, y1, v1], [u1, y1, v0], [1, 0, 0], col); quad([u0, y1, v0], [u1, y1, v0], [u1, y1, v1], [u0, y1, v1], [0, 1, 0], col); quad([u0, y0, v0], [u1, y0, v0], [u1, y0, v1], [u0, y0, v1], [0, -1, 0], col); };
  const N = 18, curve = (r, spring) => Array.from({ length: N + 1 }, (_, i) => { const a = PI - PI * i / N; return [cos(a) * r, spring + sin(a) * r]; });
  /** a wall with an arched doorway in it: from lo to hi and up to top. at(e, y) puts a spot on the wall */
  const pierced = (at, look, lo, hi, r, spring, top) => { quad(at(lo, -3), at(-r, -3), at(-r, top), at(lo, top), look); quad(at(r, -3), at(hi, -3), at(hi, top), at(r, top), look); const q = curve(r, spring); for (let i = 0; i < N; i++) quad(at(...q[i]), at(...q[i + 1]), at(q[i + 1][0], top), at(q[i][0], top), look);
    for (let i = 0; i < N; i++) { const [a, b] = [q[i], q[i + 1]], k = 1 + 1.1 / r, f = p => [p[0] * k, spring + (p[1] - spring) * k], o = look.map(v => v * .16), O = p => { const w = at(...p); return w.map((v, n) => v + o[n]); }; quad(O(a), O(b), O(f(b)), O(f(a)), look, i % 2 ? pale : stone); } };
  for (const e of [-1, 1]) {
    pierced((u, y) => [u, y, e * DEEP], [0, 0, e], -WIDE, WIDE, MAIN, SPRING, BODY); pierced((v, y) => [e * WIDE, y, v], [e, 0, 0], -DEEP, DEEP, SIDE, LOW, BODY); pierced((v, y) => [e * MAIN, y, v], [-e, 0, 0], -DEEP, DEEP, SIDE, LOW, SPRING);
    // inside the side vaults
    const q = curve(SIDE, LOW); for (const w of [-1, 1]) quad([e * MAIN, -3, w * SIDE], [e * WIDE, -3, w * SIDE], [e * WIDE, LOW, w * SIDE], [e * MAIN, LOW, w * SIDE], [0, 0, -w], dim); for (let i = 0; i < N; i++) { const [a, b] = [q[i], q[i + 1]]; quad([e * MAIN, a[1], a[0]], [e * WIDE, a[1], a[0]], [e * WIDE, b[1], b[0]], [e * MAIN, b[1], b[0]], [0, -b[1] + LOW - .2, -(a[0] + b[0]) / 2], dim, p => [p[0], p[2]]); }
  }
  // the great vault, with its sunk panels
  const q = curve(MAIN, SPRING); for (let i = 0; i < N; i++) for (let j = 0; j < 9; j++) { const [a, b] = [q[i], q[i + 1]], v0 = -DEEP + j * DEEP * 2 / 9, v1 = v0 + DEEP * 2 / 9; quad([a[0], a[1], v0], [b[0], b[1], v0], [b[0], b[1], v1], [a[0], a[1], v1], [-(a[0] + b[0]) / 2, -((a[1] + b[1]) / 2 - SPRING) - .2, 0], (i + j) % 2 ? dim : dim.map(k => k * .72), p => [p[2], p[0]]); }
  // foot, imposts, entablature, attic
  for (const e of [-1, 1]) for (const f of [-1, 1]) { const u = [e * (MAIN - .18), e * (WIDE + .5)].sort((a, b) => a - b), v = [f * (SIDE - .18), f * (DEEP + .5)].sort((a, b) => a - b); box(u[0], u[1], -3, 2.6, v[0], v[1], pale); box(u[0], u[1], SPRING - .9, SPRING, v[0] + (f < 0 ? .32 : 5), v[1] - (f < 0 ? 5 : .32), pale); }
  const belt = (y0, y1, out, col) => box(-WIDE - out, WIDE + out, y0, y1, -DEEP - out, DEEP + out, col); belt(30.6, 31.2, .35, pale); belt(31.2, 33.6, .12, dim); belt(BODY - .4, BODY + .3, .8, pale); belt(BODY + .3, BODY + 1.3, 1.7, pale); belt(BODY + 1.3, 44.6, -.1, stone); belt(44.6, 45.2, .5, pale); belt(45.2, 46, 1, pale); belt(46, 48.4, -.5, stone); belt(48.4, 49, -.2, pale); box(-9, 9, 49, 49.5, -5, 5, dim);
  const rnd = random(1836);
  // the frieze: a long procession of little figures
  for (const f of [-1, 1]) { for (let u = -WIDE + .5; u < WIDE; u += .62) { const h = 1.5 + rnd() * .5; box(u, u + .34, 31.3, 31.3 + h, f > 0 ? DEEP : -DEEP - .34, f > 0 ? DEEP + .34 : -DEEP, stone); } for (let v = -DEEP + .5; v < DEEP; v += .62) { const h = 1.5 + rnd() * .5; box(f > 0 ? WIDE : -WIDE - .34, f > 0 ? WIDE + .34 : -WIDE, 31.3, 31.3 + h, v, v + .34, stone); } }
  // shields and pilasters on the attic, and a panel over every group
  const tube = (u, y, v, r, R, h, col = stone, n = 8) => { const p = P(u, y, v), k = solids.w.length; solids.tube(p[0], p[1], p[2], r * m, R * m, h * up, col, n); for (let i = k + 2; i < solids.w.length; i += 3) solids.w[i] = STONE; };
  for (const f of [-1, 1]) { for (let i = 0; i < 11; i++) { const u = -20.3 + i * 4.06; box(u - .8, u + .8, 37.6, 42.2, f * DEEP - .12, f * DEEP + .12, pale); box(u - .5, u + .5, 38.4, 41.4, f * DEEP - .24, f * DEEP + .24, stone); } for (let i = 0; i < 5; i++) { const v = -8.4 + i * 4.2; box(f * WIDE - .12, f * WIDE + .12, 37.6, 42.2, v - .8, v + .8, pale); box(f * WIDE - .24, f * WIDE + .24, 38.4, 41.4, v - .5, v + .5, stone); } }
  for (const e of [-1, 1]) for (const f of [-1, 1]) {
    const u = e * 14.9, v = f * (DEEP + .9), y = 5.6; box(u - 3.6, u + 3.6, -3, y, f > 0 ? DEEP : -DEEP - 1.9, f > 0 ? DEEP + 1.9 : -DEEP, stone); box(u - 3.9, u + 3.9, y - .4, y, f > 0 ? DEEP : -DEEP - 2.2, f > 0 ? DEEP + 2.2 : -DEEP, pale); box(u - 4.6, u + 4.6, 22.8, 27.8, f * DEEP - .15, f * DEEP + .15, pale); box(u - 4.2, u + 4.2, 23.2, 27.4, f * DEEP - .2, f * DEEP + .2, dim); for (let i = 0; i < 15; i++) { const a = u - 3.9 + rnd() * 7.4; box(a, a + .5, 23.4, 24.9 + rnd() * 1.8, f * DEEP - .4, f * DEEP + .4, stone); }
    // seven warriors in two ranks and a winged figure crying out above them
    const man = (a, b, y0, h, lean = 0) => { tube(a, y0, b, .42 * h / 4, .5 * h / 4, h * .5, stone); tube(a + lean * .3, y0 + h * .48, b, .5 * h / 4, .56 * h / 4, h * .33, pale); tube(a + lean * .5, y0 + h * .82, b, .25 * h / 4, .22 * h / 4, h * .16, pale); box(a - .18 + lean * .4, a + .18 + lean * .9, y0 + h * .7, y0 + h * 1.12, b - .18, b + .18, stone); };
    for (let i = 0; i < 4; i++) man(u - 2.5 + i * 1.65, v + f * .45, y, 4 + rnd() * .8, rnd() - .5); for (let i = 0; i < 3; i++) man(u - 1.7 + i * 1.7, v - f * .25, y + 2.4, 4.6 + rnd() * .6, rnd() - .5); man(u, v - f * .1, y + 6.6, 4.6, 1); for (const w of [-1, 1]) for (let i = 0; i < 5; i++) box(u + w * (.5 + i * .55) - .3, u + w * (.5 + i * .55) + .3, y + 9.4 + i * .45 - max(0, i - 3) * .6, y + 11.6 + i * .3 - max(0, i - 3) * 1.2, v - .3 - f * .1, v + .1 - f * .1, stone);
  }
  // the grave of the Unknown Soldier and its flame, under the vault on the side of the Champs-Elysees
  box(-1.7, 1.7, 0, .16, 4, 7.4, hex(0x4b4a47)); tube(0, .16, 5.6, .75, .75, .12, hex(0x2c2a26), 16); for (const [r, h] of [[.3, .7], [.17, 1.1]]) { const p = P(0, .28, 5.6); solids.tube(p[0], p[1], p[2], r * m, .02 * m, h * up, hex(0xff9a3c), 7, -2); }
  for (let i = -3; i <= 3; i++) for (const [a, b] of [[i, 3.3], [i, 8.2]]) tube(a * .75, 0, b, .05, .05, 1, hex(0x2c2a26), 5);
}
