// Everything that stands on and below the rim of the Grand Canyon: stone and timber houses, junipers and pinyons, boulders, sage, roads, rails, and the train.
// Sizes: houses stand on their true ground plan (unit U to the metre), but like the people beside them their storeys, doors and windows are drawn about 1.7 times life (LIFE).
import { Solid, lerp, random, hex } from './diorama.js';
import { engine, tender, coach, wheel, LENGTH, TENDER, COACH } from './steam.js';
import { Shape } from './shapes.js';
const U = .00125, LIFE = .0021, sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;

// ---------------------------------------------------------------- houses
const STONE = [[.36, .29, .205], [.31, .245, .17], [.40, .33, .235]], LOG = [[.105, .058, .034], [.135, .078, .045], [.085, .05, .032]], PALE = [[.24, .165, .10], [.30, .235, .16], [.19, .15, .105]];
const SHINGLE = [[.075, .095, .062], [.125, .078, .052], [.15, .135, .115], [.095, .07, .055]], FRAME = [.33, .29, .22], GLASS = [.42, .23, .075], OUT = [.012, .013, .016], DARK = [.045, .03, .022];
const BLOCKS = -.82, BOARDS = -.9, LOGS = -.97, PANE = -2.2, SHAKES = -.5, ROUGH = -.25;
/** a house's own axes: a along its width, b along its depth, both in units from the middle */
class Frame {
  constructor(solid, x, z, turn) { Object.assign(this, { s: solid, x, z, c: cos(turn), n: sin(turn) }); }
  /** two windows in five stay dark at night */
  dim() { this.k = ((this.k ?? Math.abs(this.x * 37 % 1)) + .618) % 1; return this.k < .4; }
  at(a, y, b) { return [this.x + a * this.c - b * this.n, y, this.z + a * this.n + b * this.c]; }
  /** four corners in house axes; the face looks away from `from`; uv in metres of life, course = height of one row of blocks */
  face(q, from, col, kind = 0, course = 1, uv = null) {
    const u = q[1].map((v, i) => v - q[0][i]), v = q[3].map((w, i) => w - q[0][i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], mid = q[0].map((_, i) => (q[0][i] + q[1][i] + q[2][i] + q[3][i]) / 4 - from[i]);
    const flat = Math.abs(n[1]) > Math.hypot(n[0], n[2]) * 2, side = Math.abs(n[2]) > Math.abs(n[0]), wa = p => [(side || flat ? p[0] : p[2]) / LIFE + 40, (flat ? p[2] : p[1]) / LIFE / course, kind], up = p => this.at(...p), fine = kind === SHAKES ? 2.1 : 1, w = uv ? uv.map(p => [p[0] / LIFE * fine + 40, p[1] / LIFE * fine, kind]) : q.map(wa).map(p => [p[0] * fine, p[1] * fine, p[2]]);   // shingles a hand wide
    // the frame turns a to x and b to z without mirroring, so the order of the corners decides which way the face looks
    n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] > 0 ? this.s.quad(up(q[0]), up(q[1]), up(q[2]), up(q[3]), col, w[0], w[1], w[2], w[3]) : this.s.quad(up(q[3]), up(q[2]), up(q[1]), up(q[0]), col, w[3], w[2], w[1], w[0]);
  }
  /** a beam or block between two corners */
  block(a0, a1, y0, y1, b0, b1, col, kind = 0, { course = 1, top = true, under = false } = {}) {
    const m = [(a0 + a1) / 2, (y0 + y1) / 2, (b0 + b1) / 2], F = (...q) => this.face(q, m, col, kind, course);
    F([a0, y0, b0], [a1, y0, b0], [a1, y1, b0], [a0, y1, b0]); F([a0, y0, b1], [a1, y0, b1], [a1, y1, b1], [a0, y1, b1]); F([a0, y0, b0], [a0, y0, b1], [a0, y1, b1], [a0, y1, b0]); F([a1, y0, b0], [a1, y0, b1], [a1, y1, b1], [a1, y1, b0]);
    if (top) F([a0, y1, b0], [a1, y1, b0], [a1, y1, b1], [a0, y1, b1]); if (under) F([a0, y0, b0], [a1, y0, b0], [a1, y0, b1], [a0, y0, b1]);
  }
  /** a window: frame, pane and a cross of bars. side: 'b' looks along the depth, 'a' along the width; e = +1 or -1 */
  window(side, e, along, out, y, wide, high, bars = true) {
    const t = .16 * LIFE, B = (p0, p1, y0, y1, o0, o1, col, k) => side === 'b' ? this.block(p0, p1, y0, y1, Math.min(e * o0, e * o1), Math.max(e * o0, e * o1), col, k) : this.block(Math.min(e * o0, e * o1), Math.max(e * o0, e * o1), y0, y1, p0, p1, col, k), h = wide / 2, f = .13 * LIFE;
    const q = o => side === 'b' ? [[along - h, y, e * o], [along + h, y, e * o], [along + h, y + high, e * o], [along - h, y + high, e * o]] : [[e * o, y, along - h], [e * o, y, along + h], [e * o, y + high, along + h], [e * o, y + high, along - h]];
    this.face(q(out + t * .7), [0, y, 0], this.dim() ? OUT : GLASS, PANE);
    B(along - h - f, along + h + f, y + high, y + high + f, out, out + t, FRAME); B(along - h - f * 1.5, along + h + f * 1.5, y - f, y, out, out + t * 1.7, FRAME); for (const s of [-1, 1]) B(along + s * h - (s < 0 ? f : 0), along + s * h + (s > 0 ? f : 0), y, y + high, out, out + t, FRAME);
    if (bars) { const g = .035 * LIFE; B(along - g, along + g, y, y + high, out, out + t * 1.05, FRAME); B(along - h, along + h, y + high * .55 - g, y + high * .55 + g, out, out + t * 1.05, FRAME); }
  }
  door(side, e, along, out, y, wide = 1.05 * LIFE) { const h = wide / 2, H = 2.15 * LIFE, B = (p0, p1, y0, y1, o, col, k) => side === 'b' ? this.block(p0, p1, y0, y1, Math.min(e * out, e * (out + o)), Math.max(e * out, e * (out + o)), col, k) : this.block(Math.min(e * out, e * (out + o)), Math.max(e * out, e * (out + o)), y0, y1, p0, p1, col, k); B(along - h * 1.25, along + h * 1.25, y, y + H * 1.06, .06 * LIFE, FRAME); B(along - h, along + h, y, y + H, .11 * LIFE, [.12, .05, .03], BOARDS); B(along - h * 1.4, along + h * 1.4, y - .18 * LIFE, y, .7 * LIFE, STONE[1], ROUGH); }
  /** a pitched roof with thick eaves over a box w by d; the ridge runs along the width */
  roof(a, b, w, d, y, rise, col, wall, over = .75 * LIFE, kind = SHAKES) {
    const A = w / 2 + over, B = d / 2 + over, lo = y - rise * over / (d / 2), t = .22 * LIFE, hi = y + rise, m = [a, y - rise, b], slope = Math.hypot(B, hi - lo);
    for (const e of [-1, 1]) {
      const p = [[a - A, lo + t, b + e * B], [a + A, lo + t, b + e * B], [a + A, hi + t, b], [a - A, hi + t, b]]; this.face(p, m, col, kind, 1, [[-A, 0], [A, 0], [A, slope], [-A, slope]]);   // rows of shingles, counted up the slope
      this.face([[a - A, lo, b + e * B], [a + A, lo, b + e * B], [a + A, hi, b], [a - A, hi, b]], [a, hi + 1, b], DARK); this.face([[a - A, lo, b + e * B], [a + A, lo, b + e * B], [a + A, lo + t, b + e * B], [a - A, lo + t, b + e * B]], m, FRAME);
      for (const f of [-1, 1]) { this.face([[a + f * A, lo, b + e * B], [a + f * A, hi, b], [a + f * A, hi + t, b], [a + f * A, lo + t, b + e * B]], m, FRAME); this.face([[a + f * w / 2, y, b + e * d / 2], [a + f * w / 2, y, b], [a + f * w / 2, hi, b], [a + f * w / 2, y, b + e * d / 2]], [a, y, b], wall, BOARDS); }
    }
    this.block(a - A, a + A, hi + t * .6, hi + t * 1.5, b - t * .6, b + t * .6, col);
  }
  chimney(a, b, y0, y1, w = 1.1 * LIFE) { this.block(a - w / 2, a + w / 2, y0, y1, b - w * .4, b + w * .4, STONE[1], BLOCKS, { course: .3 }); this.block(a - w * .6, a + w * .6, y1, y1 + .16 * LIFE, b - w * .5, b + w * .5, [.16, .14, .12]); this.block(a - w * .2, a + w * .2, y1 + .16 * LIFE, y1 + .4 * LIFE, b - w * .2, b + w * .2, [.2, .09, .055]); }
  /** a row of windows on all four sides of a box */
  rows(a, b, w, d, y, floors, storey, { every = 2.6, wide = 1.05, high = 1.35, door = true, skip } = {}) {
    for (const [side, e, len, out, mid] of [['b', 1, w, d / 2, a], ['b', -1, w, d / 2, a], ['a', 1, d, w / 2, b], ['a', -1, d, w / 2, b]]) {
      const n = Math.max(1, Math.floor(len / (every * LIFE))), other = side === 'b' ? b : a; if (skip?.(side, e)) continue;
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const p = mid + (i - (n - 1) / 2) * len / n; if (door && side === 'b' && e > 0 && !f && i === n >> 1) this.door(side, e, p, out + e * other, y); else this.window(side, e, p, out + e * other, y + f * storey + .85 * LIFE, wide * LIFE, high * LIFE); }
    }
  }
}
/** what a house is built of, by its name */
const kindOf = name => /El Tovar/.test(name) ? 'hotel' : /Geology Museum/.test(name) ? 'museum' : /Hopi House/.test(name) ? 'pueblo' : /Lookout Studio/.test(name) ? 'lookout' : /Kolb/.test(name) ? 'kolb' : name === 'Grand Canyon' ? 'depot' : /Bright Angel Lodge|Ranger Office|Community Building|Phantom|Bunkhouse/.test(name) ? 'log' : /Market|Visitor Center|Post Office|Park Store|Verkamp/.test(name) ? 'modern' : '';
export function village(s, homes, ground, near) {
  homes.forEach((h, i) => {
    if (!near(h.x, h.z)) return; const kind = kindOf(h.name || ''), rnd = random(i + 3), c = cos(h.turn), n = sin(h.turn), H = [];
    let { w, d, turn } = h; if (d > w) { [w, d] = [d, w]; turn += Math.PI / 2; } if (cos(turn) < 0) turn += Math.PI;                       // the long side with the door looks down into the canyon (+z)
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) H.push(ground(h.x + (a * h.w * c - b * h.d * n) / 2, h.z + (a * h.w * n + b * h.d * c) / 2)); const lo = Math.min(...H) - .004, hi = Math.max(...H), y = lerp(lo + .004, hi, .75) + .15 * LIFE, f = new Frame(s, h.x, h.z, turn), st = STONE[i % 3];
    if (kind === 'hotel') return hotel(f, w, d, lo, y); if (kind === 'museum' || kind === 'lookout' || kind === 'pueblo') return masonry(f, w, d, lo, y, kind); if (kind === 'modern') return modern(f, w, d, lo, y, rnd);
    const floors = kind === 'kolb' ? 3 : kind === 'depot' ? 2 : Math.min(2, h.up), storey = 2.75 * LIFE, top = y + floors * storey, log = kind === 'log' || kind === 'depot', wall = log ? LOG[i % 3] : kind === 'kolb' ? [.13, .085, .055] : [...PALE, ...LOG][i % 6], roof = SHINGLE[i % 4], deep = Math.min(d, 16 * LIFE), base = .6 * LIFE;
    f.block(-w / 2 - .08 * LIFE, w / 2 + .08 * LIFE, lo, y + base, -d / 2 - .08 * LIFE, d / 2 + .08 * LIFE, st, BLOCKS, { course: .38 }); f.block(-w / 2, w / 2, y + base, top, -d / 2, d / 2, wall, kind === 'kolb' ? SHAKES : log ? LOGS : BOARDS, { top: false }); f.rows(0, 0, w, d, y, floors, storey, { every: 2.7 + rnd() * .8, wide: .95 + rnd() * .3 });
    if (log) for (const a of [-1, 1]) for (const b of [-1, 1]) f.block(a * w / 2 - .16 * LIFE, a * w / 2 + .16 * LIFE, y, top, b * d / 2 - .16 * LIFE, b * d / 2 + .16 * LIFE, wall.map(v => v * 1.25));
    // a deep house carries two roofs side by side, so that none grows into a barn
    const spans = Math.max(1, Math.round(d / deep / 1.2)); for (let k = 0; k < spans; k++) f.roof(0, (k - (spans - 1) / 2) * d / spans, w, d / spans, top, Math.min(d / spans * .32, 3 * LIFE), roof, wall, spans > 1 ? .3 * LIFE : .7 * LIFE);
    if (kind || i % 3 === 0) f.chimney(w * (rnd() - .5) * .6, d * .12, top, top + Math.min(d / spans * .32, 3 * LIFE) + .9 * LIFE);
    if ((log || i % 4 === 1) && w > 7 * LIFE) porch(f, w * .72, d / 2, y, wall);
  });
}
/** a roofed porch on posts along the front */
function porch(f, w, front, y, wall, deep = 1.9 * LIFE, high = 2.5 * LIFE) { f.block(-w / 2, w / 2, y - 1.2 * LIFE, y, front, front + deep, STONE[1], BLOCKS, { course: .35 }); f.block(-w / 2 - .2 * LIFE, w / 2 + .2 * LIFE, y + high, y + high + .16 * LIFE, front, front + deep + .25 * LIFE, SHINGLE[1], 0, { under: true }); const n = Math.max(2, Math.round(w / LIFE / 2.6)); for (let i = 0; i <= n; i++) { const a = (i / n - .5) * w; f.block(a - .1 * LIFE, a + .1 * LIFE, y, y + high, front + deep - .22 * LIFE, front + deep - .02 * LIFE, wall); } for (const e of [.45, .95]) f.block(-w / 2, w / 2, y + e * LIFE - .04 * LIFE, y + e * LIFE + .04 * LIFE, front + deep - .16 * LIFE, front + deep - .08 * LIFE, wall); }
/** El Tovar: dark logs on a stone foot, three storeys, dormers, a turret in the middle and porches at the front */
function hotel(f, w, d, lo, y) {
  const st = 2.8 * LIFE, wall = [.092, .05, .032], roof = [.105, .08, .062], dd = Math.min(d * .5, 15 * LIFE), top = y + 3 * st;
  const wing = (a, b, ww, d2, floors, rise) => { const t = y + floors * st; f.block(a - ww / 2 - .1 * LIFE, a + ww / 2 + .1 * LIFE, lo, y + .9 * LIFE, b - d2 / 2 - .1 * LIFE, b + d2 / 2 + .1 * LIFE, STONE[0], BLOCKS, { course: .42 }); f.block(a - ww / 2, a + ww / 2, y + .9 * LIFE, y + st, b - d2 / 2, b + d2 / 2, wall, LOGS, { top: false }); f.block(a - ww / 2 - .04 * LIFE, a + ww / 2 + .04 * LIFE, y + st, t, b - d2 / 2 - .04 * LIFE, b + d2 / 2 + .04 * LIFE, [.17, .095, .055], SHAKES, { top: false }); f.block(a - ww / 2 - .1 * LIFE, a + ww / 2 + .1 * LIFE, y + st - .12 * LIFE, y + st + .12 * LIFE, b - d2 / 2 - .1 * LIFE, b + d2 / 2 + .1 * LIFE, FRAME); f.rows(a, b, ww, d2, y, floors, st, { every: 2.5, wide: 1.1, high: 1.5 }); f.roof(a, b, ww, d2, t, rise, roof, [.17, .095, .055], .9 * LIFE); };
  wing(0, 0, w, dd, 3, 5 * LIFE); for (const e of [-1, 1]) { const b = e * (d / 2 + dd / 2) / 2; wing(e * w * .22, e > 0 ? (dd / 2 + d / 2) / 2 : -(dd / 2 + d / 2) / 2, w * .3, d / 2 - dd / 2 + LIFE, 2, 2.2 * LIFE); void b; }
  // dormers: a front with a window, cheeks that end where they meet the big roof, and a small gable roof of their own
  { const R = 5 * LIFE, half = dd / 2, lift = .22 * LIFE, wall2 = [.17, .095, .055], back = v => half * (1 - (v - lift - top) / R), tint = roof.map(v => v * 1.2); for (let i = -3; i <= 3; i++) for (const e of [-1, 1]) { if (!i) continue; const a = i * w / 7.6, h = .85 * LIFE, bf = half * .80, foot = top + lift + R * (1 - bf / half), eave = foot + 1.55 * LIFE, tip = eave + .85 * LIFE, be = back(eave), bt = back(tip), out = .32 * LIFE, over = .28 * LIFE, drop = over * .85 / .85, sl = Math.hypot(h + over, tip - eave + drop), th = .1 * LIFE, B = v => e * v;
    f.face([[a - h, foot - .1 * LIFE, B(bf)], [a + h, foot - .1 * LIFE, B(bf)], [a + h, eave, B(bf)], [a - h, eave, B(bf)]], [a, eave, 0], wall2, SHAKES); f.face([[a - h, eave, B(bf)], [a + h, eave, B(bf)], [a, tip, B(bf)], [a, tip, B(bf)]], [a, eave, 0], wall2, SHAKES);
    for (const q of [-1, 1]) { f.face([[a + q * h, foot - .1 * LIFE, B(bf)], [a + q * h, eave, B(bf)], [a + q * h, eave, B(be)], [a + q * h, foot - .1 * LIFE, B(bf)]], [a, eave, B(bf)], wall2, SHAKES);
      const E = eave - drop, x = a + q * (h + over), bE = back(E), f0 = bf + out; f.face([[x, E + th, B(f0)], [x, E + th, B(bE)], [a, tip + th, B(bt)], [a, tip + th, B(f0)]], [a, foot, B(be)], tint, SHAKES, 1, [[0, 0], [f0 - bE, 0], [f0 - bt, sl], [0, sl]]); f.face([[x, E, B(f0)], [x, E, B(bE)], [a, tip, B(bt)], [a, tip, B(f0)]], [a, tip + LIFE, B(be)], DARK); f.face([[x, E, B(f0)], [a, tip, B(f0)], [a, tip + th, B(f0)], [x, E + th, B(f0)]], [a, foot, 0], FRAME); f.face([[x, E, B(f0)], [x, E, B(bE)], [x, E + th, B(bE)], [x, E + th, B(f0)]], [a, E, B(be)], FRAME); }
    f.window('b', e, a, bf, foot + .28 * LIFE, 1.0 * LIFE, 1.1 * LIFE); } }
  { const r = 2.6 * LIFE, h = top + 6.4 * LIFE, p = f.at(0, 0, 0); f.block(-r, r, top, h, -r, r, wall, LOGS); f.rows(0, 0, r * 2, r * 2, h - 2.6 * LIFE, 1, st, { every: 2, door: false }); const tip = [0, h + 4.6 * LIFE, 0], R = r * 1.28; for (const [q, v] of [[[-R, -R], [R, -R]], [[R, -R], [R, R]], [[R, R], [-R, R]], [[-R, R], [-R, -R]]]) f.face([[q[0], h, q[1]], [v[0], h, v[1]], tip, tip], [0, h, 0], roof, SHAKES, 1, [[-R, 0], [R, 0], [0, R * 2.4], [0, R * 2.4]]); f.s.tube(p[0], h + 4.5 * LIFE, p[2], .07 * LIFE, .03 * LIFE, 1.6 * LIFE, FRAME, 5); }
  porch(f, w * .34, d / 2 + .2 * LIFE, y, wall, 3 * LIFE); for (const a of [-.329, -.197, .197]) f.chimney(w * a, dd * .12, top, top + 6.4 * LIFE, 1.4 * LIFE);
}
/** houses of rough stone with a flat roof: the museum with its long window, the pueblo in steps, the studio on the edge */
function masonry(f, w, d, lo, y, kind) {
  const st = kind === 'pueblo' ? [.33, .19, .125] : STONE[0], B = (a0, a1, t, b0, b1) => { f.block(a0, a1, lo, t, b0, b1, st, BLOCKS, { course: .36 }); const p = .28 * LIFE, g = .45 * LIFE; f.block(a0 - .06 * LIFE, a1 + .06 * LIFE, t, t + g, b0 - .06 * LIFE, b0 + p, st, BLOCKS, { course: .3 }); f.block(a0 - .06 * LIFE, a1 + .06 * LIFE, t, t + g, b1 - p, b1 + .06 * LIFE, st, BLOCKS, { course: .3 }); f.block(a0 - .06 * LIFE, a0 + p, t, t + g, b0, b1, st, BLOCKS, { course: .3 }); f.block(a1 - p, a1 + .06 * LIFE, t, t + g, b0, b1, st, BLOCKS, { course: .3 }); for (let i = 0, n = Math.round((a1 - a0) / LIFE / 1.1); i < n; i++) for (const [b, e] of [[b0, -1], [b1, 1]]) { const a = lerp(a0, a1, (i + .5) / n), o = .5 * LIFE; f.block(a - .09 * LIFE, a + .09 * LIFE, t - .42 * LIFE, t - .22 * LIFE, Math.min(b, b + e * o), Math.max(b, b + e * o), LOG[1], 0, { under: true }); } };
  const H = 3.5 * LIFE, x = w / 2, z = d / 2;
  if (kind === 'museum') { B(-x, x, y + H, -z, z); const n = 5, a = w * .8 / n; for (let i = 0; i < n; i++) f.window('b', 1, (i - (n - 1) / 2) * a, z, y + .75 * LIFE, a * .84, 1.9 * LIFE, false); for (const e of [-1, 1]) { f.window('a', e, z * .45, x, y + .75 * LIFE, 2.2 * LIFE, 1.9 * LIFE, false); f.window('a', e, -z * .4, x, y + LIFE, LIFE, 1.3 * LIFE); } f.door('b', -1, 0, z, y, 1.7 * LIFE); f.chimney(-x * .7, -z * .5, y + H, y + H + 1.5 * LIFE, 1.5 * LIFE); f.block(-x - 1.2 * LIFE, x + 1.2 * LIFE, lo - .004, y - .1 * LIFE, z, z + 2.4 * LIFE, STONE[1], BLOCKS, { course: .4 }); f.block(-x - 1.2 * LIFE, x + 1.2 * LIFE, y - .1 * LIFE, y + .8 * LIFE, z + 2.1 * LIFE, z + 2.4 * LIFE, STONE[2], BLOCKS, { course: .3 }); return; }
  if (kind === 'pueblo') { B(-x, x, y + 2.8 * LIFE, -z, z); B(-x * .72, x * .6, y + 5.4 * LIFE, -z, z * .5); B(-x * .4, x * .2, y + 7.8 * LIFE, -z, z * .05); f.rows(0, 0, w, d, y, 1, H, { every: 3.4, wide: .7, high: .8 }); for (const a of [-.5, -.1, .35]) f.window('b', 1, a * x, z * .5, y + 3.9 * LIFE, .7 * LIFE, .8 * LIFE); for (const [a, b, t] of [[.7, .6, 0], [.1, .1, 2.8]]) for (const e of [-.22, .22]) f.block(a * x + e * LIFE - .05 * LIFE, a * x + e * LIFE + .05 * LIFE, y + t * LIFE, y + (t + 4) * LIFE, z * b + (t ? z * .42 : z * .42), z * b + z * .42 + .1 * LIFE, LOG[1]); return; }
  B(-x, x * .3, y + 3 * LIFE, -z, z); B(x * .1, x, y + 4.6 * LIFE, -z * .7, z * .8); f.chimney(-x * .5, 0, y + 3 * LIFE, y + 5 * LIFE, 1.6 * LIFE); for (const a of [-.7, -.25]) f.window('b', 1, a * x, z, y + LIFE, 1.3 * LIFE, 1.2 * LIFE); f.window('b', 1, x * .55, z * .8, y + 2.6 * LIFE, 1.5 * LIFE, 1.2 * LIFE); f.door('b', -1, -x * .3, z, y);
}
/** the newer park buildings: stone piers, wide glass, a low roof with deep eaves */
function modern(f, w, d, lo, y, rnd) { const H = 3.6 * LIFE, x = w / 2, z = d / 2, wall = PALE[Math.floor(rnd() * 3)]; f.block(-x - .1 * LIFE, x + .1 * LIFE, lo, y + 1.1 * LIFE, -z - .1 * LIFE, z + .1 * LIFE, STONE[0], BLOCKS, { course: .4 }); f.block(-x, x, y + 1.1 * LIFE, y + H, -z, z, wall, BOARDS, { top: false }); f.rows(0, 0, w, d, y, 1, H, { every: 3.2, wide: 2.1, high: 1.7 }); for (const e of [-1, 1]) { const n = Math.max(2, Math.round(w / LIFE / 6)); for (let i = 0; i <= n; i++) { const a = (i / n - .5) * w; f.block(a - .35 * LIFE, a + .35 * LIFE, lo, y + H, Math.min(e * z, e * (z + .3 * LIFE)), Math.max(e * z, e * (z + .3 * LIFE)), STONE[2], BLOCKS, { course: .34 }); } } const n = Math.max(1, Math.round(d / (17 * LIFE))); for (let k = 0; k < n; k++) f.roof(0, (k - (n - 1) / 2) * d / n, w, d / n, y + H, Math.min(2 * LIFE, d / n * .2), [.075, .085, .07], wall, LIFE); }

// ---------------------------------------------------------------- plants and stones
/** a clump of twigs and needles: small leaves on a bent egg, dark within, each lit as if the clump were round */
function clump(s, rnd, [x, y, z], [a, b, c], n, col, leaf = .42) {
  const put = (p, q, r, nrm, k) => { const at = s.p.length; s.tri(p, q, r, col.map(v => v * k)); const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (g[0] * nrm[0] + g[1] * nrm[1] + g[2] * nrm[2] < 0) for (let i = 0; i < 3; i++) [s.p[at + 3 + i], s.p[at + 6 + i]] = [s.p[at + 6 + i], s.p[at + 3 + i]]; for (let i = 0; i < 9; i++) s.n[at + i] = nrm[i % 3]; for (let i = at; i < at + 9; i += 3) s.w[i + 2] = -.2; };
  for (let i = 0; i < n; i++) {
    const v = 1 - (i + .5) / n * 1.8, t = i * 2.399 + rnd() * .7, r = Math.sqrt(Math.max(0, 1 - v * v)), D = [cos(t) * r, v, sin(t) * r], k = .8 + rnd() * .42, P = [x + D[0] * a * k, y + D[1] * b * k, z + D[2] * c * k], e = leaf * (.7 + rnd() * .6) * (a + b) / 2, h = rnd() * TAU, T1 = [-sin(t), 0, cos(t)], T2 = [-cos(t) * v, r, -sin(t) * v], q = (g, m) => [0, 1, 2].map(j => P[j] + (T1[j] * cos(g) + T2[j] * sin(g)) * e * m + D[j] * e * (m > .9 ? -.1 : .35)), N = [D[0] * .85, D[1] * .85 + .32, D[2] * .85], l = Math.hypot(...N);
    put(q(h, 1), q(h + 2.1, 1), q(h + 4.2, .8), N.map(w => w / l), (.5 + .5 * Math.max(0, k - .75) * 2) * (.72 + .34 * (v * .5 + .5)) * (.85 + rnd() * .3));
  }
}
const core = (s, x, y, z, a, b, col) => { for (let i = 0; i < 4; i++) { const t = i / 4 * TAU, v = (i + 1) / 4 * TAU, r = a * .8, P = [x + cos(t) * r, y, z + sin(t) * r], Q = [x + cos(v) * r, y, z + sin(v) * r]; s.tri(Q, P, [x, y + b * .75, z], col, [0, 0, -.2]); s.tri(P, Q, [x, y - b * .75, z], col, [0, 0, -.2]); } };
const limb = (s, pts, r0, r1, col) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], u = i / pts.length, ra = lerp(r0, r1, (i - 1) / (pts.length - 1)), rb = lerp(r0, r1, i / (pts.length - 1)); void u; for (let k = 0; k < 4; k++) { const t = k / 4 * TAU, v = (k + 1) / 4 * TAU; s.quad([b[0] + cos(t) * rb, b[1], b[2] + sin(t) * rb], [b[0] + cos(v) * rb, b[1], b[2] + sin(v) * rb], [a[0] + cos(v) * ra, a[1], a[2] + sin(v) * ra], [a[0] + cos(t) * ra, a[1], a[2] + sin(t) * ra], col, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]); } } };
/** one unit tall. juniper: a twisted gray trunk and olive clumps; pinyon: rounder and darker; ponderosa: a tall orange trunk; cottonwood: bright, by the springs */
/** few: 1 for trees near the eye, less for the thousands that are only seen from afar: fewer and larger leaves, about the same shape */
export function trees(few = 1) {
  const tuft = (s, r, p, e, n, col, leaf) => clump(s, r, p, e, Math.max(3, Math.round(n * few)), col, leaf * few ** -.42);
  const make = (seed, fn) => { const s = new Solid(); fn(s, random(seed)); return s; }, bark = [.16, .115, .085], gray = [.20, .165, .135];
  const juniper = k => make(20 + k, (s, r) => { const col = [[.112, .125, .058], [.128, .135, .068], [.098, .118, .062]][k], lean = (r() - .5) * .3, top = [lean, .5, (r() - .5) * .2]; limb(s, [[0, -.08, 0], [lean * .7, .2, .02], top], .085, .035, gray); limb(s, [[lean * .5, .12, 0], [-.22, .32, .12]], .045, .02, gray); for (let i = 0; i < 5; i++) { const a = i * 1.6 + k, q = i ? .24 + r() * .08 : 0, y = [.72, .42, .54, .36, .5][i], e = i ? .23 + r() * .05 : .28; core(s, lean + cos(a) * q, y, sin(a) * q, e * .9, e * .8, col.map(v => v * .42)); tuft(s, r, [lean + cos(a) * q, y, sin(a) * q], [e, e * .86, e], 25, col, .29); } });
  const pinyon = k => make(40 + k, (s, r) => { const col = [[.075, .098, .052], [.085, .108, .06]][k]; limb(s, [[0, -.08, 0], [.03, .3, .02], [0, .6, 0]], .06, .025, bark); for (let i = 0; i < 5; i++) { const a = i * 1.6 + k, q = i ? .22 : 0, y = [.76, .5, .38, .56, .34][i], e = i ? .25 : .25; core(s, cos(a) * q, y, sin(a) * q, e * .9, e * .75, col.map(v => v * .42)); tuft(s, r, [cos(a) * q, y, sin(a) * q], [e, e * .8, e], 25, col, .29); } });
  const ponderosa = k => make(60 + k, (s, r) => { const col = [[.072, .10, .048], [.085, .112, .052]][k]; limb(s, [[0, -.04, 0], [.008, .5, 0], [0, .98, 0]], .026, .006, [.27, .13, .07]); for (let i = 0; i < 11; i++) { const v = i / 10, y = .36 + v * .58, a = i * 2.4 + k, q = (1 - v) * .13 + .015, e = .12 * (1 - v * .62) + .02; tuft(s, r, [cos(a) * q, y, sin(a) * q], [e * 1.25, e * .62, e * 1.25], 9, col, .62); } });
  const cotton = k => make(80 + k, (s, r) => { const col = [[.15, .24, .06], [.17, .25, .075]][k]; limb(s, [[0, -.05, 0], [.02, .3, 0], [0, .6, 0]], .05, .02, gray); for (let i = 0; i < 6; i++) { const a = i * 2.4 + k, q = i ? .22 : 0, y = [.78, .5, .6, .42, .66, .55][i]; core(s, cos(a) * q, y, sin(a) * q, .2, .19, col.map(v => v * .4)); tuft(s, r, [cos(a) * q, y, sin(a) * q], [.23, .21, .23], 30, col, .26); } });
  return { ponderosa: [0, 1].map(ponderosa), pinyon: [0, 1].map(pinyon), juniper: [0, 1, 2].map(juniper), cotton: [0, 1].map(cotton) };
}
/** a bush of the cloud forest, one unit across, dark and dense */
export const cloudBush = k => { const s = new Solid(), r = random(200 + k), col = [[.058, .095, .026], [.082, .118, .034], [.045, .078, .03]][k]; for (let i = 0; i < 3; i++) { const a = i * 2.1 + k, q = i ? .27 : 0, y = i ? .22 : .38, e = i ? .3 : .38; core(s, cos(a) * q, y, sin(a) * q, e * .95, e * .85, col.map(v => v * .4)); clump(s, r, [cos(a) * q, y, sin(a) * q], [e, e * .82, e], 32, col, .27); } return s; };
/** sage and blackbrush: a low gray-green cushion; grass: a dry tuft. One unit across */
export const scrub = () => [[.20, .215, .15], [.15, .165, .095], [.33, .27, .15]].map((col, k) => { const s = new Solid(), r = random(90 + k); if (k < 2) { clump(s, r, [0, .24, 0], [.42, .3, .42], 22, col, .4); clump(s, r, [.22, .2, .1], [.26, .2, .26], 9, col.map(v => v * 1.15), .5); } else for (let i = 0; i < 14; i++) { const a = r() * TAU, q = r() * .14, l = .3 + r() * .35, u = .1 + r() * .3, x = cos(a) * q, z = sin(a) * q, w = .035; s.tri([x - sin(a) * w, 0, z + cos(a) * w], [x + sin(a) * w, 0, z - cos(a) * w], [x + cos(a) * u, l, z + sin(a) * u], col.map(v => v * (.7 + r() * .5))); } return s; });
/** broken blocks of rock: flat faces and sharp corners, one unit across */
export const boulders = colors => colors.flatMap((col, k) => [0, 1].map(j => { const s = new Solid(), r = random(120 + k * 7 + j), f = new Frame(s, 0, 0, 0), P = []; for (const y of [-.25, .42]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const e = y > 0 ? .33 : .46; P.push([a * e + (r() - .5) * .26, y + (y > 0 ? (r() - .5) * .3 : 0), b * e * .8 + (r() - .5) * .22]); } const Q = (a, b, c, d, v) => { const n = s.w.length; f.face([P[a], P[b], P[c], P[d]], [0, .08, 0], col.map(w => w * v)); for (let i = n; i < s.w.length; i += 3) { s.w[i] = s.w[i] * LIFE * 1.5; s.w[i + 1] *= LIFE * 1.5; s.w[i + 2] = ROUGH; } }; Q(0, 1, 5, 4, .92); Q(1, 2, 6, 5, .84); Q(2, 3, 7, 6, .95); Q(3, 0, 4, 7, .8); Q(4, 5, 6, 7, 1.12); return s; }));

// ---------------------------------------------------------------- roads, rails and trails
/** a low wall of stacked stone along the edge, with a rail on posts. pts: [x, z] or null where there is a gap */
export function parapet(s, pts, ground) {
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (!a || !b) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > .03) continue; const n = Math.max(1, Math.round(L / .0035)), turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let k = 0; k < n; k++) { const at = f => [lerp(a[0], b[0], f), lerp(a[1], b[1], f)], m = at((k + .5) / n), f = new Frame(s, m[0], m[1], turn), l = L / n / 2, t = .22 * LIFE, y0 = ground(...at(k / n)), y1 = ground(...at((k + 1) / n)); if (Math.abs(y1 - y0) > l * 1.1) continue;
      const bar = (lo, hi, w, col, kind = 0) => { const from = [0, (y0 + y1) / 2 + (lo + hi) / 2, 0], F = (...q) => f.face(q, from, col, kind, .3); for (const e of [-w, w]) F([-l, y0 + lo, e], [l, y1 + lo, e], [l, y1 + hi, e], [-l, y0 + hi, e]); F([-l, y0 + hi, -w], [l, y1 + hi, -w], [l, y1 + hi, w], [-l, y0 + hi, w]); };   // it follows the slope
      bar(-1.6 * LIFE, .62 * LIFE, t, STONE[k % 3], BLOCKS); bar(.62 * LIFE, .72 * LIFE, t * 1.25, STONE[1], ROUGH); bar(1.09 * LIFE, 1.15 * LIFE, .035 * LIFE, DARK); const y = (y0 + y1) / 2; f.block(-.03 * LIFE, .03 * LIFE, y + .6 * LIFE, y + 1.12 * LIFE, -.03 * LIFE, .03 * LIFE, DARK); } }
}
/** strips laid on the ground. ways: [{ pts, wide, kind }], kind 0 road, 1 railway, 2 trail; wide = half the width in units */
export function strips(d, ways, on, near) {
  const T = d.T, P = [], Q = [], N = [], I = [], across = [-1.22, -1, -.34, .34, 1, 1.22], A = across.length; let nth = 0;
  for (const { pts, wide, kind, lift } of ways) {
    const own = lift + nth++ % 7 * .00002; let s = 0; pts.forEach(([x, z], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * wide, nz = (b[0] - a[0]) / l * wide, inside = near(x, z), mid = on(x, z); if (i) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      for (const e of across) { const X = x + nx * e, Z = z + nz * e; P.push(X, inside ? Math.max(on(X, Z), Math.abs(e) > 1 ? 0 : lerp(on(X, Z), mid, .5)) + own - (Math.abs(e) > 1 ? own * .7 : 0) : -.05, Z); Q.push(e * wide / LIFE, s / LIFE, kind, wide / LIFE); N.push(0, 1, 0); }
      if (i) { const o = P.length / 3 - A * 2; for (let k = 0; k < A - 1; k++) I.push(o + k, o + k + A, o + k + 1, o + k + 1, o + k + A, o + k + A + 1); }
    });
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('way', new T.Float32BufferAttribute(Q, 4)); g.setIndex(I); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) if (nn.getY(i) < 0) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i));
  const m = new T.MeshStandardMaterial({ roughness: .93, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, d.ctx.uniforms); const V = 'varying vec4 vWay; varying vec3 vP;\n';
    s.vertexShader = d.ctx.GLSL_COMMON + s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 way;\n' + V).replace('#include <begin_vertex>', '#include <begin_vertex>\nvWay = way; transformed.y += min(groundAt(position.xz).x, 1.2) * .0058; vP = (modelMatrix * vec4(transformed, 1.)).xyz;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 nearer = projectionMatrix * vec4(mvPosition.xyz * (1. - min(.0016 / max(length(mvPosition.xyz), .01), .02)), 1.); gl_Position.z = nearer.z / nearer.w * gl_Position.w; }');   // it rises with the snow, and counts as a hand nearer than the land it lies on
    s.fragmentShader = d.ctx.GLSL_COMMON + s.fragmentShader.replace('#include <common>', '#include <common>\n' + V).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <color_fragment>', `
      float u = vWay.x, v = vWay.y, k = vWay.z, w = vWay.w, au = fwidth(u) + 1e-4, av = fwidth(v) + 1e-4, edge = w - abs(u), shoulder = smoothstep(-au * .5, au * .5, -edge), n1 = wgNoise(vec2(u, v) * 1.3), n2 = wgNoise(vec2(u, v) * 9.);  vec3 c;
      #define BAND(x, h, aa) (1. - smoothstep(h - aa * .5, h + aa, abs(x))) * min(1., h * 2. / aa)
      if (k < .5) { c = vec3(.158, .134, .106) * (.84 + .2 * n1 + .16 * n2); c = mix(c, vec3(.19, .175, .15), .35 * BAND(abs(u) - w * .45, w * .16, au)); c = mix(c, vec3(.52, .36, .06), .9 * max(BAND(u - .1, .05, au), BAND(u + .1, .05, au))); c = mix(c, vec3(.42), .55 * BAND(edge - .3, .05, au)); }
      else if (k < 1.5) { c = mix(vec3(.20, .17, .14), vec3(.34, .30, .25), n2) * (.75 + .5 * wgNoise(vec2(u, v) * 24.)); float tie = BAND(fract(v / .62) - .5, .2, av / .62) * BAND(u, 1.28, au); c = mix(c, vec3(.075, .055, .042) * (.7 + .6 * n2), tie); for (float e = -1.; e < 2.; e += 2.) { c = mix(c, vec3(.02), .7 * BAND(u - e * .72 - .07, .06, au)); c = mix(c, vec3(.32, .28, .25), BAND(u - e * .72, .045, au)); } }
      else { c = vec3(.335, .255, .175) * (.76 + .26 * n1 + .24 * n2); }
      c = mix(c, vec3(.235, .180, .122) * (.72 + .3 * n1 + .3 * n2), shoulder);   // trodden earth along the sides
      float sn = snowCover(vP.xz, vec3(0., 1., 0.)) * (k < .5 ? .35 : .85), wet = smoothstep(0., .6, groundAt(vP.xz).y); c *= 1. - (k < .5 ? .62 : .42) * wet * (.82 + .3 * n1); c = mix(c, vec3(.6, .63, .68), smoothstep(.15, .6, sn)); diffuseColor.rgb = c;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, k < .5 ? .2 : .42, wet * .85);');   // solid to its edge, which is part of the shape: that is what gets smoothed
  }; m.customProgramCacheKey = () => 'rim-strips';
  const o = new T.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; o.renderOrder = 1; return o;
}

// ---------------------------------------------------------------- the train
/** the engine, its tender and the coaches of steam.js, made small. cars: [{ mesh, half, gap }] in the order they run; roll(distance) turns the wheels */
export function rimTrain(d, coaches) {
  const T = d.T, k = .0262, paint = [.035, .038, .042], green = [.045, .105, .062], line = [.75, .5, .13], turn = new T.Matrix4().makeRotationY(-Math.PI / 2).scale(new T.Vector3(k, k, k)), skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: .48, metalness: .12, side: T.DoubleSide }), light = new T.MeshStandardMaterial({ vertexColors: true, roughness: .15, emissive: 0xffa850, emissiveIntensity: .1, side: T.DoubleSide });
  const geo = list => { const all = new Shape(); for (const s of list) { const n = all.size; for (const k of ['p', 'n', 'c', 'q']) for (const v of s[k]) all[k].push(v); for (const v of s.i) all.i.push(v + n); } const g = all.geometry(T); g.applyMatrix4(turn); return g; }, [cs, cb, cg] = coach(green, green.map(v => v * 1.15), line, [.12, .125, .13], false), body = geo([cs, cb]), pane = geo([cg]), wheels = [[], [], []], cars = [];
  const add = (parts, half, list) => { const g = new T.Group(), id = cars.length; parts.forEach(([a, m]) => { const o = new T.Mesh(a, m); o.castShadow = m === skin; o.receiveShadow = true; g.add(o); }); cars.push({ mesh: g, half: half * k }); for (const [kind, x, y] of list) for (const e of [-1, 1]) wheels[kind].push([id, x * k, y * k, e]); };
  add([[geo(engine(paint, [.03, .03, .032], line)), skin]], LENGTH / 2 + .03, [[0, .1, .1], [0, -.12, .1], [0, -.34, .1], [1, .33, .05], [1, .53, .05]]); add([[geo(tender(paint, line)), skin]], TENDER / 2, [[2, -.2, .066], [2, 0, .066], [2, .2, .066]]); for (let i = 0; i < coaches; i++) add([[body, skin], [pane, light]], COACH / 2 + .01, [-.65, -.47, .47, .65].map(x => [1, x, .05]));
  const spin = [[.1, 12, [.28, .03, .02]], [.05, 7, [.03, .03, .032]], [.066, 8, [.03, .03, .032]]].map(([r, n, c], i) => { const m = new T.InstancedMesh(wheel(T, r, n, c, i === 0), skin, wheels[i].length); m.frustumCulled = false; return { m, r, list: wheels[i] }; }), M = new T.Matrix4(), R = new T.Matrix4(), E = new T.Euler();
  return { cars, wheels: spin.map(q => q.m), stack: [0, .43 * k, .505 * k], tall: .42 * k, lights: v => { light.emissiveIntensity = .06 + .9 * v; }, roll(s) { for (const { m, r, list } of spin) { list.forEach(([id, x, y, e], i) => { const c = cars[id].mesh; if (!c.visible) return m.setMatrixAt(i, M.makeScale(0, 0, 0)); M.copy(c.matrix).multiply(R.makeTranslation(e * .0815 * k, y, x)).multiply(R.makeRotationFromEuler(E.set(0, -Math.PI / 2, 0))).multiply(R.makeRotationFromEuler(E.set(0, 0, -s / (r * k)))).multiply(R.makeScale(k, k, k)); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; } } };
}
