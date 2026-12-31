// Horses and chariots for the arena. The horses move on the skeleton that came with the zebra of savanna.js; here they get coats of their own, painted on by where a point is on the body,
// a mane and a tail of hair, and a harness, all of which bend with them. A chariot is as real ones were: a light car on two wheels of .76 m, a pole and a yoke on the horses' backs.
import { random, hex, fbm } from './diorama.js';
import { Shape } from './shapes.js';
import { pack } from './savanna.js';
import { smooth, lerp, TAU } from './joints.js';
import { prepareGait, tailHair, Steps, BONES, HAIR1, HAIR2 } from './gait.js';
const { sin, cos, max, min, abs, sqrt, hypot, floor: whole, PI } = Math;

const UP = 1.2;                                                          // the skeleton is that of an animal 1.25 m high at the withers: this makes it a horse of 1.5 m
const STUB = { BufferGeometry: class { setAttribute() {} setIndex() {} }, Float32BufferAttribute: class {} };
// colours of the hair and the harness: one row of squares
const TILE = { leather: 0, bronze: 1, hair: 2, dark: 3, team: 4, iron: 5 }, TILES = 8;
const COATS = [
  { base: [.150, .052, .020], low: [.05, .032, .025], hair: '#1c1411', belly: 1.12 },                             // a bay: brown with black legs and mane
  { base: [.40, .39, .375], low: [.11, .108, .11], hair: '#a9a49a', belly: 1.05, dapple: .30 },                // a dappled grey
  { base: [.215, .072, .024], low: [.20, .07, .025], hair: '#6e3416', belly: 1.18, socks: true },                 // a chestnut with white socks and a blaze
];
let horse = null;

/** the horse out of the animals' file: works once, before the first race */
function make(T, team) {
  const { rig, bin } = team, z = rig.zebra, p = z.bodies[0][0], half = T.DataUtils.fromHalfFloat, P0 = new Int16Array(bin, p.position[0], p.position[1]), k0 = p.position[2] / 32767, N0 = new Int8Array(bin, ...p.normal), J = new Uint8Array(bin, ...p.joint), W = new Uint8Array(bin, ...p.weight), H = new Uint16Array(bin, ...z.pose), U0 = new Int16Array(bin, p.uv[0], p.uv[1]), I = new Uint32Array(bin, ...p.index), n = P0.length / 3, wide = z.bones * 12;
  /** the twelve numbers that move point i at moment row */
  const moved = (i, row) => { const M = new Float64Array(12); let s = 0; for (let k = 0; k < 4; k++) s += W[i * 4 + k]; for (let k = 0; k < 4; k++) { const f = W[i * 4 + k] / s, q = row * wide + J[i * 4 + k] * 12; if (f) for (let a = 0; a < 12; a++) M[a] += f * half(H[q + a]); } return M; };
  const place = (M, x, y, w) => [M[0] * x + M[1] * y + M[2] * w + M[3], M[4] * x + M[5] * y + M[6] * w + M[7], M[8] * x + M[9] * y + M[10] * w + M[11]], raw = i => [P0[i * 3] * k0, P0[i * 3 + 1] * k0, P0[i * 3 + 2] * k0];
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const M = moved(i, 0); pos.set(place(M, ...raw(i)), i * 3); const N = [0, 1, 2].map(a => M[a * 4] * N0[i * 4] + M[a * 4 + 1] * N0[i * 4 + 1] + M[a * 4 + 2] * N0[i * 4 + 2]), l = hypot(...N) || 1; nor.set(N.map(v => v / l), i * 3); }
  const near = (x, y, w) => { let best = 9, at = 0; for (let i = 0; i < n; i++) { const d = (pos[i * 3] - x) ** 2 + (pos[i * 3 + 1] - y) ** 2 + (pos[i * 3 + 2] - w) ** 2; if (d < best) { best = d; at = i; } } return at; };
  /** a point that would be inside the horse comes out to `gap` above the skin */
  const out = (q, gap) => { const i = near(...q), N = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], d = (q[0] - pos[i * 3]) * N[0] + (q[1] - pos[i * 3 + 1]) * N[1] + (q[2] - pos[i * 3 + 2]) * N[2]; return d < gap ? q.map((v, a) => v + N[a] * (gap - d)) : q; };

  // ---- hair and harness, drawn on the standing horse (x forward, y up, metres)
  const parts = { hair: new Shape(), leather: new Shape(), bronze: new Shape(), team: new Shape() }, r = random(12), top = x => { for (let w = .025; ; w *= 1.5) { let y = 0; for (let i = 0; i < n; i++) if (abs(pos[i * 3] - x) < w && abs(pos[i * 3 + 2]) < w + .005) y = max(y, pos[i * 3 + 1]); if (y > .9) return y; } }, tops = Array.from({ length: 27 }, (_, i) => [.20 + i * .024, top(.20 + i * .024)]);
  for (let i = 0; i < 116; i++) { const f = (i + r()) / 116 * 26, a = tops[whole(f)], b = tops[min(26, whole(f) + 1)], x = lerp(a[0], b[0], f % 1), y = lerp(a[1], b[1], f % 1), s = i % 4 ? -1 : 1, L = (.13 + .09 * r()) * smooth(-1, 8, f), back = .02 + .05 * r(); parts.hair.limb([[x, y - .012, 0], out([x - back * .3, y + .012, s * .035], .012), out([x - back * .7, y - L * .45, s * .085], .016), out([x - back, y - L, s * (.10 + .02 * r())], .014)], [.012, .014, .012, .002], [1, 1, 1], { sides: 4 }); }
  for (let i = 0; i < 10; i++) { const s = (i - 4.5) / 4.5; parts.hair.limb([[.845, top(.845) - .01, s * .02], out([.90, 1.44, s * .035], .012), out([.945, 1.36, s * .045], .012), out([.96, 1.27 - .04 * r(), s * .04], .010)], [.010, .011, .009, .002], [1, 1, 1], { sides: 4 }); }
  // the tail: long strands that start all along the dock and hang on past its end, on two bones of their own (gait.js)
  const dock = []; for (let i = 0; i < n; i++) if (pos[i * 3] < -.86 && pos[i * 3 + 1] > .5) dock.push(i); const lowest = dock.reduce((a, i) => pos[i * 3 + 1] < pos[a * 3 + 1] ? i : a, dock[0]), end = [pos[lowest * 3], pos[lowest * 3 + 1], pos[lowest * 3 + 2]], start = [-.84, 1.03, .02], way = end.map((v, a) => v - start[a]), reach = hypot(...way), along = q => q.reduce((s, v, a) => s + (v - start[a]) * way[a], 0) / reach / reach;
  parts.tail = new Shape(); const spine = g => g < 1 ? start.map((v, q) => v + way[q] * g) : [end[0] + way[0] * (g - 1) * .35, end[1] - reach * (g - 1) * .97, end[2] + way[2] * (g - 1) * .3];
  for (let i = 0; i < 84; i++) { const f = r() * .9, a = r() * TAU, w = .010 + .030 * sqrt(r()), long = 1.30 + .34 * r() - f * .1, bend = r() * TAU, curl = .006 + .012 * r(), m = 7; parts.tail.limb(Array.from({ length: m + 1 }, (_, j) => { const t = j / m, g = lerp(f, long, t), c = spine(g), full = w * (.7 + 1.5 * sin(min(1, t * 1.1) * 2.5)), wave = curl * sin(bend + t * 7) * t; return [c[0] + cos(a) * full + wave, c[1], c[2] + sin(a) * full + wave * .7]; }), Array.from({ length: m + 1 }, (_, j) => lerp(.0085, .0012, (j / m) ** 1.6)), [1, 1, 1].map(() => .8 + .4 * r()), { sides: 3 }); }
  /** a strap right round the body, in the plane of u and v through c */
  const ring = (c, u, v, reach, wide_, thick, s, gap = .012) => {
    const m = 40, R = new Float64Array(m), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (let i = 0; i < n; i++) { const d = [pos[i * 3] - c[0], pos[i * 3 + 1] - c[1], pos[i * 3 + 2] - c[2]], h = d[0] * w[0] + d[1] * w[1] + d[2] * w[2], a = d[0] * u[0] + d[1] * u[1] + d[2] * u[2], b = d[0] * v[0] + d[1] * v[1] + d[2] * v[2], l = hypot(a, b); if (abs(h) < .05 && l < reach) { const q = whole((Math.atan2(b, a) / TAU + 1) * m) % m; R[q] = max(R[q], l); } }
    for (let e = 0; e < 3; e++) for (let i = 0; i < m; i++) if (!R[i]) R[i] = max(R[(i + 1) % m], R[(i + m - 1) % m]); const S = Array.from(R, (_, i) => max(R[i], (R[(i + 1) % m] + R[(i + m - 1) % m]) / 2) + gap), k = s.size;
    for (let i = 0; i <= m; i++) { const a = (i + .5) / m * TAU, l = S[i % m], d = [0, 1, 2].map(q => u[q] * cos(a) + v[q] * sin(a)); for (const [h, up] of [[-1, 0], [-.7, 1], [.7, 1], [1, 0]]) s.point([0, 1, 2].map(q => c[q] + d[q] * (l + up * thick) + w[q] * h * wide_ / 2), d, [1, 1, 1]); }
    for (let i = 0; i < m; i++) for (let e = 0; e < 3; e++) { const a = k + i * 4 + e; s.i.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
  };
  const L = parts.leather, X = [0, 0, 1]; ring([.10, .93, 0], [0, 1, 0], X, .5, .075, .012, L); ring([.45, 1.12, 0], [.66, -.75, 0], X, .42, .085, .014, parts.team, .014); ring([.45, 1.12, 0], [.66, -.75, 0], X, .42, .03, .02, L, .018);
  ring([.975, 1.05, 0], [.94, .33, 0], X, .16, .028, .008, L, .008); ring([.885, 1.36, 0], [.94, .33, 0], X, .17, .024, .008, L, .008); for (const e of [-1, 1]) { L.limb([[.975, 1.05, e * .09], [.94, 1.18, e * .10], [.885, 1.33, e * .10], [.80, 1.47, e * .055], [.79, 1.49, 0]].map((q, i) => i === 4 ? q : out(q, .010)), .0085, [1, 1, 1], { sides: 5 }); parts.bronze.ball(out([.965, .99, e * .075], .012), [.022, .022, .010], [1, 1, 1], { w: 12, h: 6 }); parts.bronze.ball(out([.62, 1.02, e * .14], .022), [.018, .02, .012], [1, 1, 1], { w: 10, h: 6 }); }
  { const y = top(.24); parts.team.limb([[.10, y - .005, -.13], [.10, y + .028, 0], [.10, y - .005, .13]].map(q => out(q, .012)), .022, [1, 1, 1], { sides: 7 }); }
  const g = { position: [], normal: [], uv: [], joint: [], weight: [], index: [] }, tip = J[lowest * 4], back = p => { const o = tip * 12, F = half, a = F(H[o]), b = F(H[o + 1]), c = F(H[o + 2]), s = a * a + b * b + c * c, d = [0, 1, 2].map(e => p[e] - F(H[o + e * 4 + 3])); return [0, 1, 2].map(k => d.reduce((q, v, e) => q + v * F(H[o + e * 4 + k]), 0) / s); }, hairs = [1.04, 1.26].map(f => back(spine(f)));
  /** the hair below the end of the tail hangs on its last bone and on the two loose ones */
  const loose = f => { const a = smooth(.98, 1.12, f), b = smooth(1.18, 1.36, f); return [tip, HAIR1, HAIR2, 0, 255 * (1 - a), 255 * a * (1 - b), 255 * a * b, 0]; };
  for (const [name, s] of Object.entries(parts)) { s.geometry(STUB); const k = g.position.length / 3; for (let i = 0; i < s.size; i++) { const q = s.p.slice(i * 3, i * 3 + 3), hangs = name === 'tail' && along(q) > .97 && loose(along(q)), v = hangs ? lowest : near(...q), M = hangs ? Float64Array.from({ length: 12 }, (_, e) => half(H[tip * 12 + e])) : moved(v, 0), [a, b, c, d, e, f, u, h, w] = [M[0], M[1], M[2], M[4], M[5], M[6], M[8], M[9], M[10]], D = a * (e * w - f * h) - b * (d * w - f * u) + c * (d * h - e * u), x = q[0] - M[3], y = q[1] - M[7], t = q[2] - M[11], N = s.n.slice(i * 3, i * 3 + 3); g.position.push(((e * w - f * h) * x + (c * h - b * w) * y + (b * f - c * e) * t) / D, ((f * u - d * w) * x + (a * w - c * u) * y + (c * d - a * f) * t) / D, ((d * h - e * u) * x + (b * u - a * h) * y + (a * e - b * d) * t) / D); const back = [a * N[0] + d * N[1] + u * N[2], b * N[0] + e * N[1] + h * N[2], c * N[0] + f * N[1] + w * N[2]], l = hypot(...back) || 1; g.normal.push(...back.map(q => q / l * 127), 0); g.uv.push((TILE[name === 'tail' ? 'hair' : name] + .5) / TILES, .5); for (let c4 = 0; c4 < 4; c4++) { g.joint.push(hangs ? hangs[c4] : J[v * 4 + c4]); g.weight.push(hangs ? Math.round(hangs[4 + c4]) : W[v * 4 + c4]); } } for (const v of s.i) g.index.push(v + k); }
  const A = (Kind, a, m, norm) => new T.BufferAttribute(new Kind(a), m, norm); team.shapes.horse01 = { position: A(Float32Array, g.position, 3), normal: A(Int8Array, g.normal, 4, true), uv: A(Float32Array, g.uv, 2), joint: A(Uint8Array, g.joint, 4), weight: A(Uint8Array, g.weight, 4, true), index: A(Uint32Array, g.index, 1) };
  // the legs are worked out in gait.js: it needs all the moments as plain numbers, and the points of the hoofs that touch the ground
  const plain = Float32Array.from(H, half), soles = [[], [], [], []], foot = { 25: 0, 29: 1, 6: 2, 10: 3 }; for (let i = 0; i < n; i++) { let k = 0; for (let e = 1; e < 4; e++) if (W[i * 4 + e] > W[i * 4 + k]) k = e; const l = foot[J[i * 4 + k]]; if (l !== undefined && W[i * 4 + k] > 250 && pos[i * 3 + 1] < .03) soles[l].push(raw(i)); }
  const legs = prepareGait(T, z, plain, soles); tailHair(...hairs); team.poses.horse = legs.tex;
  rig.horse = { ...z, bones: BONES, rows: 6, bodies: [[{ ...p, mat: 0 }, { mat: 1 }]] };

  // ---- the coats: every triangle of the skin is coloured by where it sits on the horse
  const S = 1024, uv = i => [U0[i * 2] / 32767 * p.uv[2] * S, U0[i * 2 + 1] / 32767 * p.uv[2] * S], src = team.pics['beast_zebra0.jpg']?.image;
  COATS.forEach((c, no) => {
    const o = document.createElement('canvas'); o.width = o.height = S; const q = o.getContext('2d'), css = v => 'rgb(' + v.map(e => Math.round(255 * min(1, max(0, e)) ** (1 / 2.2))).join() + ')', mix = (a, b, f) => a.map((v, e) => lerp(v, b[e], f)); q.fillStyle = css(c.base); q.fillRect(0, 0, S, S); q.lineJoin = 'round'; q.lineWidth = 2.5;
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, d] = [I[t], I[t + 1], I[t + 2]], at = e => (pos[a * 3 + e] + pos[b * 3 + e] + pos[d * 3 + e]) / 3, x = at(0), y = at(1), w = at(2), ny = nor[a * 3 + 1]; let v = c.base.map(e => e * (.86 + .28 * fbm(x * 3 + no * 9, y * 3 + w * 2, 3)) * lerp(c.belly, 1, smooth(-.6, .2, ny)));
      if (c.dapple && y > .55) v = mix(v, v.map(e => e * .62), c.dapple * smooth(.42, .62, fbm(x * 13, y * 13 + w * 5, 2)) * smooth(.5, .8, y) * 1.6);
      const leg = smooth(.62, .30, y + .05 * fbm(x * 9, w * 9, 2)) * (abs(x) < .92 ? 1 : 0); v = mix(v, c.low, leg); if (c.socks) v = mix(v, [.72, .69, .64], smooth(.24, .20, y + .03 * fbm(x * 30, w * 30, 2)) * (abs(x) < .92 ? 1 : 0));
      if (y < .062) v = [.045, .038, .032]; const muzzle = x > .86 ? smooth(1.06, .93, y) : 0; v = mix(v, c.socks ? [.42, .26, .21] : [.07, .06, .058], muzzle * .85); if (c.socks && x > .90 && abs(w) < .034 && ny > -.2 && nor[a * 3] > .2) v = [.74, .71, .66];
      if (y > 1.38 && x > .80 && abs(w) > .05) v = v.map(e => e * .75); if (x < -.88) v = v.map(e => e * .5);
      const [A1, B1, C1] = [uv(a), uv(b), uv(d)]; q.fillStyle = q.strokeStyle = css(v); q.beginPath(); q.moveTo(...A1); q.lineTo(...B1); q.lineTo(...C1); q.closePath(); q.fill(); q.stroke();
    }
    if (src) { q.save(); q.beginPath(); q.arc(717, 45, 32, 0, 7); q.clip(); q.drawImage(src, 0, 0, S, S); q.restore(); }      // the eye is the one that came with the skin
    const t = team.pics['coat' + no] = new T.CanvasTexture(o); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.colorSpace = T.SRGBColorSpace;
  });
  // where the bit is at every moment, for the reins
  const bits = [-1, 1].map(e => { const i = near(.965, .99, e * .075); return { i, p: raw(i) }; });
  horse = { bits, J, W, soles };
}
const tiles = (T, team, colour, no) => { const o = document.createElement('canvas'); o.width = TILES * 4; o.height = 4; const q = o.getContext('2d'); [['leather', '#4a2a16'], ['bronze', '#c08a3c'], ['hair', COATS[no].hair], ['dark', '#14100e'], ['team', '#' + colour.toString(16).padStart(6, '0')], ['iron', '#77777c']].forEach(([n, c]) => { q.fillStyle = c; q.fillRect(TILE[n] * 4, 0, 4, 4); }); const t = team.pics['gear' + no] = new T.CanvasTexture(o); t.flipY = false; t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace; };

const BRONZE = [.62, .4, .16], WOOD = [.24, .13, .06], DARK = [.10, .055, .03], IRON = [.3, .3, .31];
export const WHEEL = .076, FLOOR = .096;                                  // scene units: a wheel of .76 m, a floor .48 m above the sand
const ROW = [0, 0, 0, 0], REINS = 4, PIECES = 4, AHEAD = .465, HINGE = .07;                   // the horses' middle in front of the axle; the hinge of the pole

/** makes the horses ready while the scene loads, so that nothing stops when they first come in */
export const prepare = (T, team) => { if (!horse) make(T, team); };

/** a chariot with two horses. dress(material) adds the light of the lamps. Its place: the middle of the axle */
export class Chariot {
  constructor(d, group, team, { colour, coat, dress }) {
    const T = d.T; prepare(T, team); if (!team.pics['gear' + coat]) tiles(T, team, colour, coat); this.T = T;
    this.herd = pack(d, group, 'horse', 2, team, { skins: { horse: { 0: { map: 'coat' + coat, rough: .78 }, 1: { map: 'gear' + coat, rough: .7, both: true } } }, dress });
    const s = new Shape(), col = hex(colour), g = this.root = new T.Group(), n = 30, rail = t => .020 + .124 * smooth(PI * .56, PI * .22, abs(t)) ** .8, Q = (t, y, r) => [-.012 + cos(t) * .088 * r, y, sin(t) * .088 * r];
    // the car: a floor, and a low wall that is highest in front, painted in the colour of the team with a bronze rim
    for (let k = 0; k < n; k++) { const a = -PI * .56 + k / n * PI * 1.12, b = -PI * .56 + (k + 1) / n * PI * 1.12, m = (a + b) / 2; for (const [r, e] of [[1, 1], [.94, -1]]) { const ya = FLOOR + rail(a), yb = FLOOR + rail(b), k0 = s.size; for (const [t, y] of [[a, FLOOR - .012], [b, FLOOR - .012], [b, yb], [a, ya]]) s.point(Q(t, y, r), [cos(t) * e, 0, sin(t) * e], e > 0 ? (abs(m) < .16 ? BRONZE : col) : WOOD); s.i.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3); } }
    const rim = Array.from({ length: n + 1 }, (_, k) => { const t = -PI * .56 + k / n * PI * 1.12; return Q(t, FLOOR + rail(t), .97); }); s.limb(rim, .0062, BRONZE, { sides: 7 }); s.limb(rim.map((q, k) => { const t = -PI * .56 + k / n * PI * 1.12; return Q(t, FLOOR - .008, 1.0); }), .005, BRONZE, { sides: 6 });
    const slab = (x0, x1, y, half, thick, c) => { const k = s.size; for (const [e, ny] of [[0, 1], [-thick, -1]]) for (const [x, w] of [[x0, -half], [x1, -half], [x1, half], [x0, half]]) s.point([x, y + e, w], [0, ny, 0], c); s.i.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 4, k + 5, k + 6, k + 4, k + 6, k + 7); s.limb([[x0, y - thick / 2, -half], [x0, y - thick / 2, half]], thick * .6, c, { sides: 6 }); }; slab(-.082, .05, FLOOR, .078, .010, WOOD);
    // axle, pole and yoke
    s.limb([[0, WHEEL, -.152], [0, WHEEL, .152]], .0075, WOOD, { sides: 8 }); for (const e of [-1, 1]) { s.limb([[0, WHEEL, e * .05], [0, FLOOR - .008, e * .05]], .008, DARK, { sides: 6 }); s.ball([0, WHEEL, e * .158], [.012, .012, .010], IRON, { w: 10, h: 6 }); }
    const p = new Shape(), yx = this.yoke = .515, yy = .318; p.limb([[.03, FLOOR - .020, 0], [.13, FLOOR - .008, 0], [.24, .135, 0], [.38, .235, 0], [yx, yy, 0], [yx + .045, yy + .012, 0]], [.0068, .0070, .0066, .0060, .0058, .0052], WOOD, { sides: 8 }); p.limb([[yx, yy - .010, -.135], [yx, yy + .008, -.09], [yx, yy + .002, -.045], [yx, yy + .004, 0], [yx, yy + .002, .045], [yx, yy + .008, .09], [yx, yy - .010, .135]], .0056, DARK, { sides: 8 }); p.ball([yx + .048, yy + .013, 0], [.010, .0085, .0085], BRONZE, { w: 12, h: 8 }); for (const e of [-1, 1]) p.ball([yx, yy - .010, e * .138], [.007, .007, .007], BRONZE, { w: 9, h: 6 }); p.limb([[yx - .012, yy - .002, -.012], [yx + .012, yy + .010, .012]], .0082, [.34, .18, .09], { sides: 8 });
    const paint = this.paint = dress(new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: T.DoubleSide })), body = new T.Mesh(s.geometry(T), paint); const pole = this.pole = new T.Mesh(p.geometry(T), paint); for (const m of [body, pole]) m.castShadow = m.receiveShadow = true; g.add(body); group.add(pole);
    // wheels with eight turned spokes and an iron tyre
    const w = new Shape(), R = WHEEL; for (const [r, thick, c] of [[R - .0045, .0045, IRON], [R - .012, .0072, WOOD]]) w.limb(Array.from({ length: 37 }, (_, i) => [cos(i / 36 * TAU) * r, sin(i / 36 * TAU) * r, 0]), thick, c, { sides: 7 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, at = r => [cos(a) * r, sin(a) * r, 0]; w.limb([at(.008), at(.025), at(.045), at(R - .012)], [.0055, .0040, .0060, .0040], i % 4 ? WOOD : col, { sides: 6 }); } w.limb([[0, 0, -.022], [0, 0, 0], [0, 0, .022]], [.010, .015, .010], BRONZE, { sides: 12 }); const wheel = w.geometry(T);
    this.wheels = [-1, 1].map(e => { const m = new T.Mesh(wheel, paint); m.position.set(0, WHEEL, e * .130); m.castShadow = true; g.add(m); return m; }); group.add(g);
    // the reins: thin straps drawn new every moment from the hands to the bits
    const strap = new T.CylinderGeometry(1, 1, 1, 4, 1, true).translate(0, .5, 0); this.reins = new T.InstancedMesh(strap, dress(new T.MeshStandardMaterial({ color: 0x3a2114, roughness: .8 })), REINS * PIECES); this.reins.frustumCulled = false; this.reins.castShadow = true; this.reins.instanceMatrix.setUsage(35048); group.add(this.reins); this.M = new T.Matrix4();
    group.traverse(o => { if (o.name === 'beasts-horse') { o.material.customProgramCacheKey = () => 'arena-horse'; } });
    Object.assign(this, { x: 0, z: 0, h: 0, hx: 0, hz: 0, hh: 0, v: 0, far: 0, turn: 0, on: false, bump: 0, bits: Array.from({ length: 4 }, () => [0, 0, 0]), steps: [0, 1].map(i => new Steps(coat * 2 + i)), bit: [0, 0, 0] }); this.show(false);
  }
  show(on) { this.on = on; this.root.visible = this.reins.visible = this.pole.visible = on; if (!on) { this.herd.begin(); this.herd.done(); } }
  /** hides it while it waits behind the gate */
  veil(yes) { this.veiled = yes; this.root.visible = this.reins.visible = this.pole.visible = !yes; if (yes) { this.herd.begin(); this.herd.done(); } }
  /** where a spot of the car is in the scene: forward, up, to its right */
  at(f, y, r, out) { const c = cos(this.h), s = sin(this.h); out[0] = this.x + s * f - c * r; out[1] = y; out[2] = this.z + c * f + s * r; return out; }
  /** puts it down with the horses at x, z, all of it in one line */
  place(x, z, h) { this.hx = x; this.hz = z; this.h = this.hh = h; this.x = x - sin(h) * AHEAD; this.z = z - cos(h) * AHEAD; this.v = 0; this.turn = 0; this.vx = this.vz = 0; for (const s of this.steps) s.fresh(); }
  /** the horses go to x, z with heading h. The pole is hinged under the car, and the car rolls after it: neither hoofs nor wheels slip sideways */
  drive(x, z, h, dt) { const v = hypot(x - this.hx, z - this.hz) / max(dt, 1e-4), jx = x - sin(h) * (AHEAD - HINGE), jz = z - cos(h) * (AHEAD - HINGE), way = Math.atan2(jx - this.x, jz - this.z), was = this.h; this.vx = (x - this.hx) / max(dt, 1e-4); this.vz = (z - this.hz) / max(dt, 1e-4); this.hx = x; this.hz = z; this.hh = h; this.h = way; this.x = jx - sin(way) * HINGE; this.z = jz - cos(way) * HINGE; this.v = v; const d = way - was; this.turn = Math.atan2(sin(d), cos(d)) / max(dt, 1e-4); }
  /** one moment: floor is the height of the sand, hands where the reins are held */
  draw(dt, floor, hands) {
   const { root, wheels, herd, M } = this, S = sin(this.hh), C = cos(this.hh), v = this.v; this.far += v * dt; const shake = min(1, v / 1.2) * sin(this.far * 23) * .0022; root.position.set(this.x, floor + shake, this.z); root.rotation.set(0, this.h - PI / 2, 0); root.rotation.z = shake * 2.4; this.pole.position.set(this.hx - S * AHEAD, floor, this.hz - C * AHEAD); this.pole.rotation.y = this.hh - PI / 2;
    wheels.forEach((w, i) => { w.rotation.z -= (v + (i ? 1 : -1) * this.turn * .130) * dt / WHEEL; });
    // the horses: every one works out its own legs (gait.js) and writes them into its row of the picture of poses
    const k = .2 * UP; herd.begin();
    for (let i = 0; i < 2; i++) {
      const e = i ? 1 : -1, side = e * .092, x = this.hx - C * side, z = this.hz + S * side, E = M.elements, s = this.steps[i]; E.fill(0); E[0] = S * k; E[2] = C * k; E[5] = k; E[8] = -C * k; E[10] = S * k; E[12] = x; E[13] = floor; E[14] = z; E[15] = 1; s.tick(dt, x, z, this.hh, k, v, this.vx, this.vz); ROW[0] = ROW[1] = s.row; herd.put(M, ROW, ROW, true);
      for (let b = 0; b < 2; b++) { const q = horse.bits[b], [px, py, pz] = s.skin(horse.J, horse.W, q.i, q.p, this.bit), out = this.bits[i * 2 + b]; out[0] = x + (S * px - C * pz) * k; out[1] = floor + py * k; out[2] = z + (C * px + S * pz) * k; }
    }
    herd.done(); this.reins.visible = !!hands; if (!hands) return;
    const A = this.reins.instanceMatrix.array; for (let i = 0; i < REINS; i++) { const b = this.bits[i], h = hands[i % hands.length], dx = b[0] - h[0], dy = b[1] - h[1], dz = b[2] - h[2], sag = .022 + .006 * sin(this.far * 9 + i); for (let j = 0; j < PIECES; j++) { const P = g => [h[0] + dx * g, h[1] + dy * g - sag * 4 * g * (1 - g), h[2] + dz * g], p = P(j / PIECES), q = P((j + 1) / PIECES), u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = hypot(...u), n = hypot(u[0], u[2]) || 1, r = .0017, o = (i * PIECES + j) * 16, sx = u[2] / n, sz = -u[0] / n; A[o] = sx * r; A[o + 1] = 0; A[o + 2] = sz * r; A[o + 3] = 0; A[o + 4] = u[0]; A[o + 5] = u[1]; A[o + 6] = u[2]; A[o + 7] = 0; A[o + 8] = -sz * u[1] / l * r; A[o + 9] = (sz * u[0] - sx * u[2]) / l * r; A[o + 10] = sx * u[1] / l * r; A[o + 11] = 0; A[o + 12] = p[0]; A[o + 13] = p[1]; A[o + 14] = p[2]; A[o + 15] = 1; } } this.reins.instanceMatrix.needsUpdate = true;
  }
}
