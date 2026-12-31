// A river that runs through a stone city: quay walls straight down into the water with a low quay under the street, houseboats tied up along it,
// and glass excursion boats that keep to the right, pass under the middle of the arches and turn round before the end of the glass.
import { W, D, Solid, clamp, lerp, random, hex } from './diorama.js';
import { join } from './styles.js';
import { sampler, path } from './places.js';
import { waterRise } from './motion.js';
import { POSES } from './throng.js';

const SEA = .1, { hypot, cos, sin, atan2, min, max, abs, PI } = Math, shade = (c, k) => c.map(v => v * k), ease = f => { f = clamp(f, 0, 1); return f * f * (3 - 2 * f); };
const length = pts => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return s; };
const even = (pts, step) => { const s = length(pts), n = max(2, Math.round(s.at(-1) / step)), out = []; let j = 1; for (let i = 0; i <= n; i++) { const q = s.at(-1) * i / n; while (j < s.length - 1 && s[j] < q) j++; const f = clamp((q - s[j - 1]) / (s[j] - s[j - 1] || 1), 0, 1); out.push([lerp(pts[j - 1][0], pts[j][0], f), lerp(pts[j - 1][1], pts[j][1], f)]); } return out; };
const calm = (pts, times, round = false) => { for (let k = 0; k < times; k++) pts = pts.map((p, i) => { const n = pts.length, a = pts[round ? (i + n - 1) % n : i - 1], b = pts[round ? (i + 1) % n : i + 1]; return a && b ? p.map((v, c) => (a[c] + 2 * v + b[c]) / 4) : p; }); return pts; };
const sides = pts => pts.map((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });

/** The two banks. rings: the river's outlines. m: glass units in a metre. land(x, z): the ground before anything was built */
export function quays({ rings, wet, roads, land, m, up, close }) {
  const box = (p, e = .015) => abs(p[0]) < 6 - e && abs(p[1]) < 4 - e, bits = [], probe = max(3 * m, .016);
  for (const r of rings) { let run = []; const end = () => { if (run.length > 1) bits.push(run); run = []; }; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const n = max(1, Math.ceil(l / (12 * m))), nx = -(b[1] - a[1]) / l * probe, nz = (b[0] - a[0]) / l * probe; for (let q = 0; q < n; q++) { const p = [lerp(a[0], b[0], q / n), lerp(a[1], b[1], q / n)], o = [lerp(a[0], b[0], (q + 1) / n), lerp(a[1], b[1], (q + 1) / n)], x = (p[0] + o[0]) / 2, z = (p[1] + o[1]) / 2; if (box([x, z], .02) && wet(x + nx, z + nz) !== wet(x - nx, z - nz)) { if (!run.length) run.push(p); run.push(o); } else end(); } } end(); }
  const busy = sampler((g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; for (const r of roads) if (r.cars && !r.over) { g.lineWidth = max(r.w * w / W, 1); g.beginPath(); path(g, w, h, r.pts); g.stroke(); } }), road = (x, z) => busy(x, z)[0] > 100;
  const banks = []; for (const raw of join(bits, max(5 * m, .02))) {
    if (length(raw).at(-1) < 60 * m) continue; let pts = calm(even(raw, 6 * m), 6); { let n = 0; const s = sides(pts); pts.forEach((p, i) => { n += wet(p[0] + s[i][0] * probe, p[1] + s[i][1] * probe) ? 1 : -1; }); if (n > 0) pts.reverse(); } const side = sides(pts), at = (i, o) => [pts[i][0] + side[i][0] * o * m, pts[i][1] + side[i][1] * o * m];
    // how much room there is for a low quay before the first road, and how high the street lies
    let room = pts.map((_, i) => { if (!close) return 0; let o = 3; while (o < 21 && !road(...at(i, o))) o += 1; return clamp(o - 7, 0, 14); }); room = room.map((_, i) => min(...room.slice(max(0, i - 3), i + 4))); room = calm(room.map(v => [v]), 5).map(v => v[0]);
    let street = pts.map((_, i) => clamp((land(...at(i, room[i] + 9)) - SEA) / up, 6.8, 9.5)); street = calm(street.map(v => [v]), 14).map(v => v[0]);
    banks.push({ pts, side, at, s: length(pts), room, street, low: room.map((r, i) => lerp(street[i], 3, ease((r - .5) / 4))) });
  }
  // a fine chart of the banks: how far from the water a spot lies, and what is built there
  const GX = 1201, GZ = 801, off = new Float32Array(GX * GZ).fill(-99), ys = new Float32Array(GX * GZ), top = new Float32Array(GX * GZ).fill(-9), sea = new Uint8Array(GX * GZ), gx = x => (x / W + .5) * (GX - 1), gz = z => (z / D + .5) * (GZ - 1);
  const put = (a, b, c) => {                                           // a, b, c: [x, z, off, ground, top]
    const [x0, z0, x1, z1, x2, z2] = [gx(a[0]), gz(a[1]), gx(b[0]), gz(b[1]), gx(c[0]), gz(c[1])], k = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0); if (abs(k) < 1e-9) return;
    for (let j = max(0, Math.floor(min(z0, z1, z2))); j <= min(GZ - 1, Math.ceil(max(z0, z1, z2))); j++) for (let i = max(0, Math.floor(min(x0, x1, x2))); i <= min(GX - 1, Math.ceil(max(x0, x1, x2))); i++) { const u = ((i - x0) * (z2 - z0) - (x2 - x0) * (j - z0)) / k, v = ((x1 - x0) * (j - z0) - (i - x0) * (z1 - z0)) / k; if (u < -.02 || v < -.02 || u + v > 1.02) continue; const q = j * GX + i, f = n => a[n] + (b[n] - a[n]) * u + (c[n] - a[n]) * v; off[q] = f(2); ys[q] = f(3); top[q] = f(4); }
  };
  const flood = (a, b, c) => { const [x0, z0, x1, z1, x2, z2] = [gx(a[0]), gz(a[1]), gx(b[0]), gz(b[1]), gx(c[0]), gz(c[1])], k = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0); if (abs(k) < 1e-9) return; for (let j = max(0, Math.floor(min(z0, z1, z2))); j <= min(GZ - 1, Math.ceil(max(z0, z1, z2))); j++) for (let i = max(0, Math.floor(min(x0, x1, x2))); i <= min(GX - 1, Math.ceil(max(x0, x1, x2))); i++) { const u = ((i - x0) * (z2 - z0) - (x2 - x0) * (j - z0)) / k, v = ((x1 - x0) * (j - z0) - (i - x0) * (z1 - z0)) / k; if (u > -.02 && v > -.02 && u + v < 1.02) sea[j * GX + i] = 1; } };
  const EDGE = 1.2, PAVE = 6.5, extra = close ? 0 : 5;
  for (const b of banks) for (let i = 1; i < b.pts.length; i++) {
    { const [p, q, r, s] = [b.at(i - 1, -EDGE), b.at(i, -EDGE), b.at(i, -EDGE - 14), b.at(i - 1, -EDGE - 14)], past = (a, c) => [c[0] + (c[0] - a[0]) * 3, c[1] + (c[1] - a[1]) * 3]; flood(p, q, r); flood(p, r, s); if (i === 1) { const u = past(q, p), v = past(r, s); flood(u, p, s); flood(u, s, v); } if (i === b.pts.length - 1) { const u = past(p, q), v = past(s, r); flood(q, u, v); flood(q, v, r); } }   // the walls run smoother than the map, so what the map leaves of the land in front of them goes under water
    const row = j => { const L = b.room[j], S = SEA + b.street[j] * up, lo = SEA + b.low[j] * up; return [[-EDGE - extra, SEA - .13, lo], [2.4, SEA - .13, lo], [2.6, lo - .6 * up, lo], [L + 2.4, min(lo, S) - .6 * up, L > 1 ? lo : S], [L + PAVE - .5, S - .25 * up, S], [L + PAVE + extra, S - .25 * up, S]].map(([o, y, t], n) => [...b.at(j, n > 2 ? max(o, 2.7 + n * .1) : o), o, y, t]); }, p = row(i - 1), q = row(i);
    const strip = (p, q) => { for (let n = 1; n < p.length; n++) { put(p[n - 1], q[n - 1], q[n]); put(p[n - 1], q[n], p[n]); } }, on = (a, c) => c.map((v, n) => [v[0] + (v[0] - a[n][0]) * 3, v[1] + (v[1] - a[n][1]) * 3, ...v.slice(2)]), rim = j => !box(b.pts[j], .15);
    if (i === 1 && rim(0)) strip(on(q, p), p); if (i === b.pts.length - 1 && rim(i)) strip(q, on(p, q)); strip(p, q);   // on to the very edge of the glass
  }
  const near = sampler((g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; for (let k = 0; k <= 8; k++) { const v = Math.round(255 * ease(k / 8)); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = lerp(180, 80, k / 8) * m * w / W; for (const b of banks) { g.beginPath(); path(g, w, h, b.pts); g.stroke(); } } });
  const cell = (x, z) => clamp(Math.round(gz(z)), 0, GZ - 1) * GX + clamp(Math.round(gx(x)), 0, GX - 1);
  const Q = { banks, m, up, close, EDGE, PAVE, road,
    /** the shaped ground: it stays under the stonework, and the streets behind it lie at street height */
    ground: old => (x, z) => { const q = cell(x, z); if (off[q] > -90) return ys[q]; if (sea[q] || wet(x, z)) return SEA - .13; const y = old(x, z), f = near(x, z)[0] / 255; return y < SEA || !f ? y : max(y, lerp(y, SEA + 6.6 * up, f)); },
    /** the top of the stonework over a spot, or far below */
    over: (x, z) => { const q = cell(x, z); return off[q] > -90 ? top[q] : -9; },
    offset: (x, z) => off[cell(x, z)] };
  return Q;
}

/** the walls, pavings and parapets. deck(x, z): how high a bridge is there */
export function buildQuays(Q, solids, deck, stone) {
  const { m, up, close, EDGE, PAVE, road } = Q, tar = hex(0x4e4f51), pale = shade(stone, 1.04), pave = shade(stone, .8), O = [0, 0, 0], lamps = [], trees = [], berths = [], inside = p => abs(p[0]) < 5.985 && abs(p[1]) < 3.985;
  for (const b of Q.banks) {
    const under = b.pts.map((_, i) => max(...[0, 4, b.room[i], b.room[i] + 4].map(o => deck(...b.at(i, o)))) > 0);
    for (let i = 1; i < b.pts.length; i++) {
      const rows = [i - 1, i].map(j => { const S = SEA + b.street[j] * up, lo = SEA + b.low[j] * up, L = b.room[j], P = (o, y) => { const q = b.at(j, o); return [clamp(q[0], -5.985, 5.985), y, clamp(q[1], -3.985, 3.985)]; }; return { S, lo, L, P, u: b.s[j] / m }; }), [p, q] = rows; if (!inside(b.pts[i - 1]) && !inside(b.pts[i])) continue; const two = p.L > .8 || q.L > .8, bridge = under[i] || under[i - 1];
      const wall = (o, y0, y1, col = stone, back = false) => { const [a, c] = [o(p), o(q)], y = f => rows.map(r => f(r)), [a0, c0] = y(y0), [a1, c1] = y(y1), v = h => (h - SEA) / up / .62; const Z = [[p.P(a, a0), p.u, a0], [q.P(c, c0), q.u, c0], [q.P(c, c1), q.u, c1], [p.P(a, a1), p.u, a1]]; if (!back) Z.reverse(); solids.quad(...Z.map(e => e[0]), col, ...Z.map(e => [e[1], v(e[2]), -.65])); };
      const flat = (o0, o1, y, col) => solids.quad(p.P(o1(p), y(p)), q.P(o1(q), y(q)), q.P(o0(q), y(q)), p.P(o0(p), y(p)), col, O, O, O, O), E = () => -EDGE, lift = close ? 0 : .6;
      wall(E, () => -.12, r => r.lo); flat(r => -EDGE - .15, r => -EDGE + .55, r => r.lo + .12 * up, pale); wall(() => -EDGE - .15, r => r.lo - .3 * up, r => r.lo + .12 * up, pale);
      if (two) { flat(r => -EDGE + .55, r => r.L, r => r.lo, pave); wall(r => r.L, r => r.lo - .1 * up, r => r.S); }
      for (let k = 0; k < 3; k++) { const e = k / 3, w = r => (two ? r.L : -EDGE + .55), o = f => r => lerp(w(r), r.L + PAVE, f), c = o(e + .17)(p), at = b.at(i, c); flat(o(e), o(e + 1 / 3), r => r.S + lift * .001, close && road(...at) ? tar : pave); } wall(r => r.L + PAVE, r => r.S - 1.4 * up, r => r.S, stone, true);
      if (!bridge) { const o = r => two ? r.L : -EDGE; wall(o, r => r.S, r => r.S + 1.02 * up); wall(r => o(r) + .42, r => r.S, r => r.S + 1.02 * up, stone, true); flat(r => o(r) - .08, r => o(r) + .5, r => r.S + 1.02 * up, pale); }
    }
    const every = (gap, from, fn) => { let next = from; for (let i = 0; i < b.pts.length; i++) if (b.s[i] / m >= next) { next += gap; if (!under[i] && !under[max(0, i - 2)] && !under[min(b.pts.length - 1, i + 2)] && abs(b.pts[i][0]) < 5.9 && abs(b.pts[i][1]) < 3.9) fn(i); } }, street = i => SEA + b.street[i] * up;
    every(26, 9, i => { const q = b.at(i, b.room[i] + (b.room[i] > .8 ? 1 : .2)); lamps.push([q[0], street(i), q[1]]); });
    every(9, 4, i => { const q = b.at(i, b.room[i] + 4.6); trees.push([q[0], street(i), q[1]]); });
    if (close) every(30, 20, i => { if (b.room[i] < 6) return; const q = b.at(i, b.room[i] - 1); lamps.push([q[0], SEA + b.low[i] * up, q[1]]); });
    if (close) every(47, 40, i => { if ([-4, -2, 2, 4].some(k => !b.pts[i + k] || under[i + k] || !inside(b.pts[i + k]))) return; const q = b.at(i, -EDGE - 3.6), n = b.side[i]; berths.push([q[0], q[1], atan2(n[0], n[1])]); });
  }
  return { lamps, trees, berths };
}

/** the middle of the river, and how wide it is all along */
function stream(Q, wet) {
  let best = null; for (const b of Q.banks) { const n = b.s.at(-1); if (!best || n > best.s.at(-1)) best = b; } if (!best) return null; const { m } = Q, mid = [];
  best.pts.forEach((p, i) => { const [nx, nz] = best.side[i]; let o = 12; while (o < 320 && wet(p[0] - nx * o * m, p[1] - nz * o * m) && abs(p[0] - nx * o * m) < 6.3 && abs(p[1] - nz * o * m) < 4.3) o += 3; if (o < 45) return; mid.push([p[0] - nx * o / 2 * m, p[1] - nz * o / 2 * m, o]); });
  const line = calm(mid, 24), keep = line.filter(p => abs(p[0]) < 6 - 34 * m && abs(p[1]) < 4 - 34 * m); return keep.length > 8 ? keep : null;
}
/** one closed course: up one side of the river and down the other, through the arches */
function course(Q, wet, decks) {
  const line = stream(Q, wet); if (!line) return null; const { m } = Q, wide = line.map(p => p[2]), pts = even(line.map(p => [p[0], p[1]]), 5 * m), s = length(pts), side = sides(pts), n = pts.length, room = i => wide[Math.round(i / (n - 1) * (wide.length - 1))];
  const lane = [1, -1].map(e => pts.map((_, i) => e * clamp(room(i) * .19, 11, 24) * m));
  for (const d of decks) {
    if (!d.wets || !d.arches?.length) continue; let c = null; pts.forEach((p, i) => { for (const a of d.arches) { const l = hypot(p[0] - a.p[0], p[1] - a.p[1]); if (!c || l < c.l) c = { l, i }; } }); if (!c || c.l > 45 * m) continue;
    const q = pts[c.i], v = side[c.i], doors = d.arches.map(a => (a.p[0] - q[0]) * v[0] + (a.p[1] - q[1]) * v[1]).sort((a, b) => a - b), pick = [1, -1].map((e, k) => doors.length === 1 ? doors[0] + e * d.arches[0].wide * .22 : [...doors].sort((a, b) => abs(a - lane[k][c.i]) - abs(b - lane[k][c.i]))[0]); if (doors.length > 1 && pick[0] === pick[1]) { const i = doors.indexOf(pick[0]); pick[0] = doors[min(doors.length - 1, i + 1)]; if (pick[0] === pick[1]) pick[1] = doors[i - 1]; }
    for (const k of [0, 1]) pts.forEach((_, i) => { const f = ease(1 - (abs(s[i] - s[c.i]) / m - 30) / 70); lane[k][i] = lerp(lane[k][i], pick[k], f); });
  }
  const on = k => pts.map((p, i) => [p[0] + side[i][0] * lane[k][i], p[1] + side[i][1] * lane[k][i]]), a = on(0), b = on(1).reverse(), turn = (p, q, way) => { const c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], r = hypot(p[0] - q[0], p[1] - q[1]) / 2, t = atan2(p[1] - c[1], p[0] - c[0]); const mid = [c[0] + cos(t + PI / 2) * r, c[1] + sin(t + PI / 2) * r], e = (mid[0] - c[0]) * way[0] + (mid[1] - c[1]) * way[1] > 0 ? 1 : -1; return [...Array(9)].map((_, i) => { const u = t + e * PI * (i + 1) / 10; return [c[0] + cos(u) * r, c[1] + sin(u) * r]; }); }, dir = i => [side[i][1], -side[i][0]];
  const all = calm(even([...a, ...turn(a.at(-1), b[0], dir(n - 1)), ...b, ...turn(b.at(-1), a[0], dir(0).map(v => -v)), a[0]], 4 * m).slice(0, -1), 4, true); const q = [...all, all[0]]; return { pts: q, s: length(q) };
}

/** An excursion boat, 40 by 8 m, in metres with the bow along +x and the water at 0: a glass saloon, an open deck with seats on top, a wheelhouse in front */
function tourBoat(s) {
  const white = hex(0xe9e6dc), glass = hex(0x31424b), deck = hex(0x9a7a55), seat = hex(0xc4542a), iron = hex(0x4b4f52), O = [0, 0, 0], half = x => x > 8 ? 4 * Math.sqrt(max(0, 1 - ((x - 8) / 12) ** 2)) : 4 - .5 * clamp((-14 - x) / 6, 0, 1), n = 26, X = i => -20 + 40 * i / n;
  for (let i = 0; i < n; i++) { const a = X(i), b = X(i + 1), p = half(a), q = half(b), u = 1.25 + max(0, a - 8) * .05, v = 1.25 + max(0, b - 8) * .05; for (const e of [-1, 1]) { s.quad([a, -.8, p * .82 * e], [b, -.8, q * .82 * e], [b, .35, q * .96 * e], [a, .35, p * .96 * e], hex(0x23303a), O, O, O, O); s.quad([a, .35, p * .96 * e], [b, .35, q * .96 * e], [b, v, q * e], [a, u, p * e], white, O, O, O, O); } s.quad([a, u - .1, p], [b, v - .1, q], [b, v - .1, -q], [a, u - .1, -p], deck, O, O, O, O); }
  s.quad([-20, -.8, -3], [-20, -.8, 3], [-20, 1.25, 3.5], [-20, 1.25, -3.5], white, O, O, O, O);
  // saloon: glass between slim posts, with a warm glow inside after dark
  s.box(-4.5, 1.15, 0, 27, .5, 7, white); s.box(-4.5, 1.65, 0, 26.8, 1.75, 6.8, glass); s.box(-4.5, 2.95, 0, 26.9, .22, 6.86, hex(0xe0a35c), 0, -2); for (let i = 0; i <= 14; i++) s.box(-17.9 + i * 1.914, 1.6, 0, .14, 1.85, 6.95, white); s.box(-4.5, 3.4, 0, 27.6, .18, 7.3, white);
  // seats in rows on the roof, a rail, lamps and a flag
  for (let i = 0; i < 13; i++) for (const z of [-1.75, 1.75]) { s.box(-16.4 + i * 1.75, 3.58, z, .5, .42, 2.5, seat); s.box(-16.68 + i * 1.75, 3.9, z, .1, .5, 2.5, seat); }
  for (const z of [-3.55, 3.55]) { s.box(-4.5, 4.5, z, 27.4, .06, .06, iron); s.box(-4.5, 4.05, z, 27.4, .04, .04, iron); for (let i = 0; i <= 16; i++) s.box(-18.2 + i * 1.71, 3.55, z, .05, .98, .05, iron); }
  s.box(10.4, 1.3, 0, 3, 1, 3.6, white); s.box(10.5, 2.3, 0, 2.6, 1, 3.3, glass); s.box(10.3, 3.3, 0, 3.3, .16, 3.9, white); for (const z of [-1.5, 1.5]) s.box(12, 2.9, z, .25, .3, .3, hex(0xfff0cc), 0, -2);
  s.box(-19.5, 1.2, 0, .06, 2.6, .06, iron); s.box(-20.1, 3.1, 0, .4, .6, .04, hex(0x24407e)); s.box(-20.5, 3.1, 0, .4, .6, .04, hex(0xeeeae0)); s.box(-20.9, 3.1, 0, .4, .6, .04, hex(0xb3282c));
}
/** a Freycinet barge made into a home: 32 by 5 m */
function houseboat(s, i) {
  const hull = [hex(0x20262b), hex(0x2a3b33), hex(0x4a2320)][i % 3], wood = hex(0x9b7a50), white = hex(0xdcd7ca), O = [0, 0, 0], half = x => x > 11 ? 2.5 * Math.sqrt(max(0, 1 - ((x - 11) / 5) ** 2)) : x < -13 ? 2.5 - .7 * ((-13 - x) / 3) : 2.5, n = 22, X = k => -16 + 32 * k / n;
  for (let k = 0; k < n; k++) { const a = X(k), b = X(k + 1), p = half(a), q = half(b); for (const e of [-1, 1]) { s.quad([a, -.8, p * .92 * e], [b, -.8, q * .92 * e], [b, 1.15, q * e], [a, 1.15, p * e], hull, O, O, O, O); s.quad([a, 1.15, p * e * 1.02], [b, 1.15, q * e * 1.02], [b, 1.35, q * e * 1.02], [a, 1.35, p * e * 1.02], white, O, O, O, O); } s.quad([a, 1.1, p], [b, 1.1, q], [b, 1.1, -q], [a, 1.1, -p], wood, O, O, O, O); }
  s.quad([-16, -.8, -1.8], [-16, -.8, 1.8], [-16, 1.35, 1.8], [-16, 1.35, -1.8], hull, O, O, O, O); s.box(1, 1.1, 0, 17, 1.1, 3.9, white); s.box(1, 2.2, 0, 17.4, .15, 4.2, hull); for (let k = 0; k < 6; k++) for (const z of [-1.96, 1.96]) s.box(-5.6 + k * 2.6, 1.45, z, 1, .5, .06, (k + i) % 3 ? hex(0xffd08a) : hex(0x26323a), 0, (k + i) % 3 ? -2 : 0);
  s.box(-11, 1.1, 0, 3, 2.1, 3, wood); s.box(-11, 2.1, 0, 3.05, .75, 3.05, hex(0x26323a)); s.box(-11, 3.2, 0, 3.5, .14, 3.5, white); for (let k = 0; k < 5; k++) { const x = -5 + k * 3; s.box(x, 2.35, (k % 2 - .5) * 2.4, .9, .35, .5, hex(0x8a4a30)); s.box(x, 2.7, (k % 2 - .5) * 2.4, .8, .4, .45, hex(0x3f6b34)); }
}

/** ways to sit that the crowd does not have yet: on a chair, on a chair talking, on a chair taking a picture, and on a rug on the grass */
export function seats() {
  POSES.chair ||= (p, t, a) => { POSES.sit(p, t, a); p[1] = 0; p[3] = 3; for (const i of [15, 19]) { p[i] = 86; p[i + 1] = 84; p[i + 2] = -2; p[i + 3] = 5; } };
  POSES.photo2 ||= (p, t, a) => { POSES.chair(p, t, a); p[5] = -6; p[6] = 0; for (const i of [7, 11]) { p[i] = 64; p[i + 1] = 8; p[i + 2] = 62; p[i + 3] = 26; } };
  POSES.chairtalk ||= (p, t, a) => { const s = sin(t * 2.9 + a), on = clamp(sin(t * .8 + a) + .5, 0, 1); POSES.chair(p, t, a); p[7] = 30 + 22 * on + 8 * s * on; p[8] = 14; p[9] = 50 + 34 * on; p[10] = 10; p[6] = 24 * sin(t * .3 + a); };
  POSES.rug ||= (p, t, a) => { POSES.sit(p, t, a); p[1] = 0; for (const i of [15, 19]) { p[i] = 82; p[i + 1] = 30; p[i + 2] = -6; p[i + 3] = 14; } };
  POSES.rugtalk ||= (p, t, a) => { POSES.chairtalk(p, t, a); for (const i of [15, 19]) { p[i] = 82; p[i + 1] = 30; p[i + 2] = -6; p[i + 3] = 14; } };
}

/** everything that floats: boats under way with wakes and passengers, and boats tied up */
export function riverLife(group, d, { Q, wet, decks, berths, many = 4, aboard = [] }) {
  const T = d.T, { m } = Q, way = course(Q, wet, decks), night = d.ctx.uniforms.uNight, merge = draw => { const s = new Solid(); draw(s); return s.geometry(); };
  seats();
  if (berths.length) for (let k = 0; k < 3; k++) { const list = berths.filter((_, i) => i % 3 === k && i % 5 !== 4); if (!list.length) continue; const o = new T.InstancedMesh(merge(s => houseboat(s, k)), d.solid, list.length), at = new T.Object3D(); list.forEach(([x, z, t], i) => { at.position.set(x, SEA, z); at.rotation.y = t; at.scale.setScalar(m); at.updateMatrix(); o.setMatrixAt(i, at.matrix); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.name = 'houseboats'; group.add(o); }
  if (!way) return []; const total = way.s.at(-1), n = min(many, Math.floor(total / (190 * m))); if (n < 1) return [];
  const boat = merge(tourBoat), list = [], folk = [], rnd = random(71);
  const plane = new T.PlaneGeometry(1, 1, 1, 1).rotateX(-PI / 2).translate(-.5, 0, 0), foam = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNight: night, t: { value: 0 } }, vertexShader: 'varying vec2 v; void main() { v = vec2(-position.x * 95., position.z * 46.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uNight, t; varying vec2 v; float h(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.3); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); } void main() { float x = v.x, y = abs(v.y), fade = pow(max(0., 1. - x / 95.), 1.6); float arm = y - 3.6 - max(0., x - 6.) * .2, bow = smoothstep(1.6, 0., abs(arm)) * smoothstep(0., 9., x) * (.6 + .4 * sin(x * .9 - t * 2.)); float churn = smoothstep(4.5 + x * .03, 0., y) * smoothstep(38., 42., x) * smoothstep(95., 42., x); float f = n(vec2(x * .8 + t * 2.6, v.y * .8)) * .6 + n(vec2(x * 2.1 + t * 4.2, v.y * 2.)) * .4; float a = (bow * .5 + churn * .9) * fade * smoothstep(.3, .75, f); gl_FragColor = vec4(mix(vec3(.78, .84, .84), vec3(.1, .12, .15), uNight), min(a, .75)); }' });
  for (let i = 0; i < n; i++) {
    const o = new T.Mesh(boat, d.solid); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.name = 'boat'; o.scale.setScalar(m); group.add(o); const w = new T.Mesh(plane, foam); w.scale.set(95 * m, 1, 46 * m); w.renderOrder = 3; w.frustumCulled = false; group.add(w);
    const q = { o, w, s: total * (i + .3) / n, live: true, car: true, big: 1.6, pos: new T.Vector3(), name: 'Excursion boat', fact: 'About an hour, up the river and back, past the great monuments.', r: rnd() * 9 }; list.push(q);
    if (m > .008) for (let k = 0; k < 13; k++) for (const z of [-2.5, -1.1, 1.1, 2.5]) if (rnd() < .42) folk.push({ boat: q, dx: -16.3 + k * 1.75, dz: z + (rnd() - .5) * .3, kind: Math.floor(rnd() * 18), x: 0, z: 0, y: .3, turn: 0, tall: 1.7 * m * (.94 + rnd() * .12), act: rnd() < .22 ? 'photo2' : rnd() < .3 ? 'chairtalk' : 'chair', fixed: true, carried: true, pack: false, brolly: false });
  }
  aboard.push(...folk); const speed = 3.4 * m;                 // 12 km an hour, the limit here
  const spot = (q, out) => { q = (q % total + total) % total; let lo = 1, hi = way.s.length - 1; while (lo < hi) { const k = lo + hi >> 1; way.s[k] < q ? lo = k + 1 : hi = k; } const a = way.pts[lo - 1], b = way.pts[lo], f = (q - way.s[lo - 1]) / (way.s[lo] - way.s[lo - 1] || 1); out[0] = a[0] + (b[0] - a[0]) * f; out[1] = a[1] + (b[1] - a[1]) * f; return out; }, A = [0, 0], B = [0, 0];
  const step = (dt, t) => {
    foam.uniforms.t.value = t;
    for (const q of list) { q.s = (q.s + speed * dt) % total; spot(q.s - 13 * m, A); spot(q.s + 13 * m, B); const x = (A[0] + B[0]) / 2, z = (A[1] + B[1]) / 2, a = atan2(-(B[1] - A[1]), B[0] - A[0]), y = SEA + waterRise(x, z) + sin(t * 1.1 + q.r) * .05 * m; q.o.position.set(x, y, z); q.o.rotation.set(sin(t * .8 + q.r) * .006, a, sin(t * .6 + q.r) * .004); q.a = a; q.w.position.set(x + cos(a) * 20 * m, SEA + waterRise(x, z) + .0012, z - sin(a) * 20 * m); q.w.rotation.y = a; q.pos.set(x, y + 4 * m, z); }
    if (folk.length) { const dark = night.value > .5, out = (d.ctx.world.rainfall || 0) > .15 ? .15 : dark ? .7 : 1; folk.forEach((p, i) => { const { boat: q } = p, c = cos(q.a), s = sin(q.a); p.x = q.o.position.x + (p.dx * c + p.dz * s) * m; p.z = q.o.position.z + (-p.dx * s + p.dz * c) * m; p.y = q.o.position.y + 3.58 * m; p.turn = q.a + PI / 2; p.gone = (i * .618) % 1 > out; }); }
  };
  step(0, 0); d.tickers.push((dt, t) => step(min(dt, .1), t)); d.cars = [...(d.cars || []), ...list]; d.sails = true; return list;
}
