// The wall of the owl post: a round stone tower that leans a little, with rows of real nesting holes cut into it.
// Everything is measured from the foot of the tower (x, y, z); one unit is five metres.
const TAU = Math.PI * 2, cos = Math.cos, sin = Math.sin;
const ROWS = 3, ROUND = 9, SECTOR = TAU / ROUND / 2, HALF = .12;       // three rows of nine holes; HALF: half the width of a hole, as an angle
const FIRST = .62, ROW = .24, DEEP = .13;                              // where the rows start, how high one is, how deep a nest goes
/** S: a Build whose surface is stone; r: the radius at the foot. Returns where each hole is: [x, y, z, angle] of the middle of its sill */
export function owlWall(S, x, y, z, r, stone, { wall, hole }) {
  const mid = h => x + .08 * (h - .1), wide = h => r - .0533 * (h - .1), at = (a, h, k = 0) => [mid(h) + cos(a) * (wide(h) - k), y + h, z + sin(a) * (wide(h) - k)], inside = h => [mid(h), y + h, z], sills = [];
  /** a piece of the outside, between two angles; the stones are counted along the way round */
  const skin = (a, b, h0, h1, h2, h3, col) => { S.as(wall).face(at(a, h0), at(b, h1), at(b, h2), at(a, h3), inside((h0 + h2) / 2), col); S.uv([a * r, y + h0], [b * r, y + h1], [b * r, y + h2], [a * r, y + h3]); };
  const ring = (h0, h1) => { for (let i = 0; i < 36; i++) skin(i / 36 * TAU, (i + 1) / 36 * TAU, h0, h0, h1, h1, stone); };
  ring(.1, .36); ring(.36, FIRST); ring(FIRST + ROWS * ROW, 1.47);
  const dim = k => stone.map(v => v * k), dark = [.012, .01, .009];
  for (let k = 0; k < ROWS; k++) for (let i = 0; i < ROUND; i++) {
    const a0 = i / ROUND * TAU + k * .35 + .2, low = FIRST + k * ROW, high = low + ROW, sill = low + .095, top = t => sill + .07 + .055 * Math.sqrt(Math.max(0, 1 - (t / HALF) ** 2));
    for (const [t0, t1] of [[-SECTOR, -.23], [-.23, -HALF], [HALF, .23], [.23, SECTOR]]) skin(a0 + t0, a0 + t1, low, low, high, high, stone);
    const n = 8; for (let j = 0; j < n; j++) {
      const t0 = lerp(j / n), t1 = lerp((j + 1) / n), a = a0 + t0, b = a0 + t1, h0 = top(t0), h1 = top(t1), m = at(a0, sill + .06, DEEP / 2), away = p => p.map((v, q) => 2 * v - m[q]);
      skin(a, b, low, low, sill, sill, stone); skin(a, b, h0, h1, high, high, stone);
      S.as(hole).face(at(a, sill), at(b, sill), at(b, sill, DEEP), at(a, sill, DEEP), away(at(a0, sill, DEEP / 2)), dim(.5));
      S.face(at(a, h0), at(b, h1), at(b, h1, DEEP), at(a, h0, DEEP), away(at((a + b) / 2, (h0 + h1) / 2, DEEP / 2)), dim(.32));
      S.face(at(a, sill, DEEP), at(b, sill, DEEP), at(b, h1, DEEP), at(a, h0, DEEP), inside(sill), dark);
    }
    for (const e of [-1, 1]) { const a = a0 + e * HALF, m = at(a0, sill + .04, DEEP / 2), p = at(a, sill + .035, DEEP / 2), out = p.map((v, q) => 2 * v - m[q]); S.face(at(a, sill), at(a, sill, DEEP), at(a, sill + .07, DEEP), at(a, sill + .07), out, dim(.42)); }
    sills.push([...at(a0, sill), a0, k, i]);
  }
  return sills;
}
const lerp = f => -HALF + 2 * HALF * f;
