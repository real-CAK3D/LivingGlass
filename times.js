// Times Square: 7th Avenue and Broadway crossing in the bow-tie, with lit billboards, signals, traffic and a crowd.
import { Throng } from './throng.js';
import { Lives } from './lives.js';
import { stored } from './stored.js';
// The buildings, vehicles, people and street things are real models (models/city.*, models/crowd.*). Every brand on the screens (models/ads.jpg) is made up.
import { models, outdoors } from './wild.js';
import { W, D, Solid, clamp, lerp, smooth, random, hex, pick } from './diorama.js';
import { GAITS } from './prints.js';
import { roadOf, within } from './road.js';
const U = .05, Y = .16, SLOPE7 = .225, SLOPEB = -.3375, ST = [-2, 2.2], WALK = .42, HALF = .3, CURB = .25;
const av7 = z => -1.3 + SLOPE7 * (z + 4), bway = z => 1.45 + SLOPEB * (z + 4), west = z => Math.min(av7(z), bway(z)) - HALF - WALK, east = z => Math.max(av7(z), bway(z)) + HALF + WALK, EDGE = 5.45;
/** what the news ticker and the weather screen say; live.js keeps these up to date */
export const board = { lines: [], temp: '', words: '', now: () => new Date() };

// ---------- who has the green light ----------
const CYCLE = 44, green = (way, t, left = 0) => { const q = t % CYCLE; return way === 'ns' ? q < 20 - left : q > 24 && q < 40 - left; }, amber = (way, t) => { const q = t % CYCLE; return way === 'ns' ? q >= 20 && q < 22.5 : q >= 40 && q < 42; };
/** which traffic you would be crossing at a spot, or null on the pavement */
function crossing(x, z) {
  if (ST.some(s => Math.abs(z - s) < CURB)) return 'ew';
  if (Math.abs(x - av7(z)) < HALF || Math.abs(Math.abs(x) - EDGE) < CURB) return 'ns';
  return Math.abs(x - bway(z)) < HALF && (z < ST[0] || z > ST[1]) ? 'ns' : null;
}
export const measure = pts => { let n = 0; const s = pts.map((p, i) => i ? n += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0); return { pts, s, len: n }; };
export const spot = (w, s, out) => { let j = 1; while (j < w.s.length - 1 && w.s[j] < s) j++; const a = w.pts[j - 1], b = w.pts[j], l = w.s[j] - w.s[j - 1] || 1, f = (s - w.s[j - 1]) / l; out.dx = (b[0] - a[0]) / l; out.dz = (b[1] - a[1]) / l; out.x = a[0] + (b[0] - a[0]) * f; out.z = a[1] + (b[1] - a[1]) * f; return out; };

export function times() {
  const city = models('city'), solids = new Solid(), blocks = [], rnd = random(46), faces = [], towers = [], screens = [], dark = hex(0x15171a), steel = hex(0x3b3f45);
  // ---------- buildings: [model, height in units, width along the street, turned a quarter] ----------
  const size = n => city?.size(n) || [.4, 1, .5];
  const put = (n, x, z, turn, w, d, h, quarter) => { const c = Math.cos(turn), s = Math.sin(turn), ring = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [x + (a * c + b * s) / 2, z + (-a * s + b * c) / 2]); towers.push({ n, x, z, turn: turn + (quarter ? Math.PI / 2 : 0), sx: (quarter ? d : w), sz: (quarter ? w : d), h }); blocks.push({ ring, h: h * .97 }); if (!city) solids.prism(ring, Y, Y + h, pick([hex(0x8a5a45), hex(0xa39a8c), hex(0x7f868c)], rnd()), steel, U, 101 + rnd() * 80); };
  /** a row of buildings along a line, their fronts on it; the street is on the right-hand side going a -> b */
  const plots = [], row = (a, b, depth, list, front) => {                // a building that would stand in one behind it is made less deep
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, nx = dz, nz = -dx, turn = Math.atan2(-dz, dx); let at = 0, i = 0;
    while (at < len - .05 && i < 40) { const [n, h] = list[i++ % list.length], q = size(n), quarter = q[2] * h > depth * 1.25 && q[0] < q[2], nat = (quarter ? q[2] : q[0]) * h; let w = Math.min(nat, len - at); if (len - at - w < .34) w = len - at; const m = at + w / 2; let dd = Math.min(depth, Math.max((quarter ? q[0] : q[2]) * h, depth * .72)), x, z; for (let k = 0; k < 14; k++) { x = a[0] + dx * m - nx * dd / 2; z = a[1] + dz * m - nz * dd / 2; const b = { x, z, turn, w: w * .985, d: dd }; if (!plots.some(o => within(o, b) > .004)) break; dd *= .88; } plots.push({ x, z, turn, w: w * .985, d: dd }); put(n, x, z, turn, w * .985, dd, h, quarter); if (front) faces.push({ x: a[0] + dx * m, z: a[1] + dz * m, nx, nz, w: w * .985, h, front }); at += w; }
  };
  const [B, T, F] = [[-3.94, -2.45], [-1.55, 1.75], [2.65, 3.94]], line = (side, z) => [side(z), z], Bw = -2.61, Be = -2.69;   // the walls lean with the avenues: their back corners stay off the pavement of the cross streets
  // the walls of the bow-tie (towers facing the square), then the side streets behind them
  row(line(west, B[0]), line(west, Bw), .72, [['tower9', 3.4], ['tower8', 5.6]], 2); row(line(east, Be), line(east, B[0]), .72, [['tower11', 5.7], ['tower13', 3.6]], 2);
  row(line(west, T[0]), line(west, .8), .9, [['tower10', 2.9], ['tower0', 2.7], ['tower17', 4.6]], 2); row(line(west, 1), line(west, T[1]), .8, [['tower5', 1.75]], 2);
  row(line(east, .8), line(east, T[0]), .9, [['tower6', 4.7], ['tower5', 2.1], ['tower9', 2.6]], 2); row(line(east, T[1]), line(east, 1), .8, [['tower1', 1.7]], 2);
  row(line(west, 2.86), line(west, F[1]), .65, [['tower4', 1.05], ['tower3', 1.5]], 2); row(line(east, F[1]), line(east, 2.8), .65, [['tower2', 1.3], ['tower3', 1.1]], 2);
  const low = [['tower2', 1.15], ['tower4', .95], ['tower3', 1.6], ['tower1', 1.5], ['tower2', 1.3], ['tower5', 1.9], ['tower4', 1.05], ['tower0', 2.2]], mid = [['tower5', 2.2], ['tower0', 2.9], ['tower3', 1.8], ['tower10', 3.6], ['tower1', 1.8], ['tower2', 1.3]], high = [['tower7', 5.4], ['tower10', 4.3], ['tower6', 6], ['tower0', 3.2], ['tower9', 3.6], ['tower5', 2.4]], out = EDGE - CURB - .2;
  const turnAt = (list, n) => [...list.slice(n), ...list.slice(0, n)];
  row([west(B[1]) - 1, B[1]], [-out, B[1]], 1.45, high, 1); row([out, B[1]], [east(B[1]) + 1, B[1]].map((v, i) => i ? B[1] : v), 1.45, turnAt(high, 2), 0);
  row([-out, T[0]], [west(T[0]) - .98, T[0]], 1.5, turnAt(mid, 1), 1); row([west(T[1]) - .85, T[1]], [-out, T[1]], 1.55, low, 1);
  row([east(T[0]) + .98, T[0]], [out, T[0]], 1.5, mid, 1); row([out, T[1]], [east(T[1]) + .85, T[1]], 1.55, turnAt(low, 3), 1);
  row([-out, F[0]], [west(F[0]) - .85, F[0]], 1.25, turnAt(low, 5).filter(q => q[1] < 1.7), 1); row([east(F[0]) + .85, F[0]], [out, F[0]], 1.25, turnAt(low, 2).filter(q => q[1] < 1.7), 1);

  // ---------- screens ----------
  // kind: 0 wide adverts, 1 tall adverts, 2 marquee and shop strips, 3 the news ticker, 4 the weather screen, 5 the year
  const screen = (x, y, z, nx, nz, w, h, kind, first, many = 4, off = .034) => {
    const tx = nz, tz = -nx, p = (a, b, o) => [x + tx * a * w / 2 + nx * o, y + b * h / 2, z + tz * a * w / 2 + nz * o]; screens.push({ c: p(0, 0, off), at: [p(-1, -1, off), p(1, -1, off), p(1, 1, off), p(-1, 1, off)], n: [nx, nz], w, h, kind, first, many, seed: rnd() });
    if (kind !== 2) { const e = .016, q = (a, b, o) => [x + tx * a * (w / 2 + e) + nx * o, y + b * (h / 2 + e), z + tz * a * (w / 2 + e) + nz * o], k = [[-1, -1], [1, -1], [1, 1], [-1, 1]], f = k.map(v => q(...v, off - .004)), r = k.map(v => q(...v, 0)); solids.quad(...f, dark); for (let i = 0; i < 4; i++) solids.quad(r[i], r[(i + 1) % 4], f[(i + 1) % 4], f[i], dark); }
  };
  let ad = 0; faces.forEach((f, i) => {
    const { x, z, nx, nz, w, h } = f; screen(x, Y + .1, z, nx, nz, w * .96, .19, 2, 2 + i % 2, 1, .012);
    if (f.front === 1) { if (i % 3 === 0) screen(x, Y + .27, z, nx, nz, Math.min(w * .8, .6), .11, 2, i % 2, 1, .09); else if (i % 3 === 1 && h > 1.2) screen(x + nz * w * .3, Y + .52, z - nx * w * .3, nx, nz, .17, .3, 1, ad++ % 7, 3, .03); return; }
    screen(x, Y + .26, z, nx, nz, w * .96, .1, 2, i % 2, 1, .05); let y = Y + .36; const top = Y + Math.min(h - .08, 2.75); let n = 0;
    while (y < top - .22 && n < 4) { const room = top - y, tall = room > w * 1.35 && (n + i) % 2 === 0, sw = tall ? w * (w > .75 ? .62 : .9) : w * .94, sh = tall ? Math.min(sw * 1.75, room) : Math.min(sw * .5625, room); if (sh < .16) break; screen(x + (tall && w > .75 ? nz * w * .16 : 0), y + sh / 2, z - (tall && w > .75 ? nx * w * .16 : 0), nx, nz, sw, sh, tall ? 1 : 0, ad++, 3 + i % 3); y += sh + .05; n++; }
  });
  // side walls that face down the square
  for (const [side, y, z, off, w, h, k] of [[west, 1.13, T[1], .4, .72, .405, 0], [east, 1.08, T[1], .4, .72, .405, 0], [west, .66, T[1], .4, .7, .4, 0], [east, .62, T[1], .4, .72, .4, 0], [west, 1.5, Bw, .36, .66, 1.16, 1], [east, 1.5, Be, .36, .66, 1.16, 1], [west, 2.75, Bw, .36, .68, .42, 0], [east, 2.75, Be, .36, .68, .42, 0]]) { const s = (side(z) - side(z - .05)) / .05, l = Math.hypot(s, 1), e = side === west ? -1 : 1; screen(side(z) + e * off / l, Y + y, z - e * s * off / l, s / l, 1 / l, w, h, k, ad++, 4); }
  // the wedge tower between the avenues, screens stacked up its front, the ball on its roof
  const zf = -2.52, zb = -3.92, wl = z => av7(z) + HALF + .2, wr = z => bway(z) - HALF - .2, H = 4.5, ring = [[wl(zb), zb], [wr(zb), zb], [wr(zf), zf], [wl(zf), zf]]; solids.prism(ring, Y, Y + H, hex(0x3a3f46), steel, U, 160.3); blocks.push({ ring, h: H });
  const cx = (wl(zf) + wr(zf)) / 2, fw = wr(zf) - wl(zf); screen(cx, Y + .13, zf, 0, 1, fw * .96, .22, 2, 3, 1, .012); let wy = Y + .4;
  for (const [h, k, f] of [[.1, 3, 0], [.5, 0, 3], [.5, 4, 0], [.5, 0, 5], [.98, 1, 3], [.5, 0, 9]]) { const w = k === 1 ? fw * .62 : fw * .97; screen(cx, wy + h / 2, zf, 0, 1, w, h, k, f, k === 0 ? 5 : 4, k === 3 ? .06 : .034); if (k === 1) for (const s of [-1, 1]) solids.box(cx + s * fw * .41, wy, zf + .02, .1, h, .03, steel); wy += h + .055; }
  screen(cx, Y + H + .17, zf + .02, 0, 1, .56, .26, 5, 0, 1); for (const s of [-1, 1]) solids.box(cx + s * .2, Y + H, zf - .04, .02, .32, .02, steel);
  const sideWall = (side, sgn) => { const a = [side(zf), zf], b = [side(-3.3), -3.3], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, nx = -tz * sgn, nz = tx * sgn, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; screen(mx, Y + .45, mz, nx, nz, l * .98, .1, 3, 0, 1, .06); screen(mx, Y + 1.05, mz, nx, nz, l * .92, .48, 0, 6 + sgn, 4); screen(mx, Y + 2, mz, nx, nz, l * .62, .95, 1, 2 + sgn, 4); }; sideWall(wl, -1); sideWall(wr, 1);
  // the red steps
  const mx = z => (av7(z) + bway(z)) / 2, sx = mx(-1.35), rows = 11, red = hex(0xa80f17); for (let i = 0; i < rows; i++) solids.box(sx, Y, -1.02 - i * .046, .56, .024 * (i + 1), .046, red, 0, -3.2); for (const s of [-1, 1]) solids.box(sx + s * .285, Y, -1.25, .012, .34, .52, hex(0x9fb4c0)); solids.box(sx, Y, -1.56, .56, .3, .05, hex(0xb0b6ba));
  solids.tube(cx, Y + H, -3.1, .1, .1, .1, steel, 12); solids.tube(cx, Y + H + .1, -3.1, .012, .008, 1.35, hex(0xc9ced4), 6);

  // ---------- street furniture ----------
  const props = { prop0: [], prop1: [], prop3: [], prop4: [], prop7: [], prop8: [], prop9: [], cart: [] }, lampsAt = [], heads = [];
  for (const s of ST) for (const [x, h] of [[av7(s), HALF], [bway(s), HALF], [-EDGE, CURB], [EDGE, CURB]]) { props.prop0.push([x + h + .06, s + CURB + .07, 0, 5.9, 'ns'], [x - h - .07, s - CURB - .06, -Math.PI / 2, 5.9, 'ew']); props.prop9.push([x - h - .08, s + CURB + .09, .3, 3.3]); }
  for (let z = -3.7; z < 3.9; z += .62) { if (ST.some(s => Math.abs(z - s) < .42)) continue; for (const [x, t] of [[Math.min(av7(z), bway(z)) - HALF - .05, 1.57], [Math.max(av7(z), bway(z)) + HALF + .05, -1.57], [-EDGE + CURB + .05, -1.57], [EDGE - CURB - .05, 1.57]]) { lampsAt.push([x, z]); props.prop8.push([x, z, t, 6.4]); } }
  for (const s of ST) for (let x = -4.8; x < 4.9; x += .8) if (crossing(x, s + .1) && Math.abs(x - av7(s)) > .45 && Math.abs(x - bway(s)) > .45) { const k = Math.round(x * 5) % 2 ? 1 : -1; lampsAt.push([x, s + k * (CURB + .05)]); props.prop8.push([x, s + k * (CURB + .05), k > 0 ? 3.14 : 0, 6.4]); }
  for (const s of ST) for (const x of [-4.4, -2.9, 2.6, 3.7, 4.6]) { props.prop3.push([x, s + CURB + .06, 0, 1]); props.prop4.push([x + .3, s - CURB - .05, x, .85]); }
  for (const [z, f] of [[-1.4, west], [.3, west], [1.3, east], [-.9, east], [2.9, west], [3.3, east]]) props.prop3.push([f(z) + (f === west ? .1 : -.1) + (f === west ? .22 : -.22), z, 0, 1]);
  props.prop1.push([-3.6, T[1] + .09, 0, 1.4], [3.2, T[0] - .09, 3.14, 1.4], [4.2, T[1] + .09, 0, 1.4]); CARTS.forEach(([x, z], i) => props.cart.push([x, z, [1.9, -1.4, 1.35, 1.2][i], 2.4]));
  const table = new Solid(), tables = []; table.tube(0, 0, 0, .03, .03, .7, hex(0xc02a20), 5); table.tube(0, .7, 0, .36, .36, .04, hex(0xd8352a), 12); for (const a of [.5, 2.6, 4.6]) { const x = Math.cos(a) * .72, z = Math.sin(a) * .72; table.box(x, .4, z, .36, .05, .36, hex(0xc02a20), a); table.box(x + Math.cos(a) * .17, .42, z + Math.sin(a) * .17, .05, .42, .34, hex(0xc02a20), -a); for (const e of [-.13, .13]) table.box(x + e, 0, z, .03, .4, .03, hex(0x8a1c16)); }
  for (let z = -.75; z < .35; z += .24) tables.push([bway(z) + (rnd() - .5) * .16, Y, z, U, rnd() * 6]);
  const planter = new Solid(); planter.tube(0, 0, 0, .19, .17, .86, hex(0x8e9094), 10); planter.tube(0, .86, 0, .17, .04, .1, hex(0x8e9094), 10); const pots = []; for (let z = -1.5; z < 1.7; z += .1) { if (Math.abs(z - .89) > .5) pots.push([av7(z) + (z < .89 ? 1 : -1) * (HALF + .04), Y, z, U, 0]); }
  const trees = []; for (const s of ST) for (const x of [-4.1, -3.3, -2.4, 2.2, 3.2, 4.4]) trees.push([x, s + (Math.round(x * 3) % 2 ? 1 : -1) * (CURB + .07), .3 + rnd() * .14, 1, rnd()]);

  const roads = [{ pts: [[av7(-4), -4], [av7(4), 4]], w: .6 }, { pts: [[bway(-4), -4], [bway(ST[0]), ST[0]]], w: .6 }, { pts: [[bway(ST[1]), ST[1]], [bway(4), 4]], w: .6 }, ...ST.map(z => ({ pts: [[-6, z], [6, z]], w: .5 })), ...[-EDGE, EDGE].map(x => ({ pts: [[x, -4], [x, 4]], w: .5 }))];
  return { name: 'times', view: { theta: .06, phi: 1.2, radius: 15.5, target: [-.1, 1.9, 0] }, unit: U, tall: 1, plow: true, crowd: true, ownTraffic: true, lampsAt, ground: () => Y, solids, blocks, trees, roads, reeds: false, grass: () => 0, flowers: 0, props: [{ solid: table, at: tables }, { solid: planter, at: pots }], screens,
    paint: (g, w, h) => paint(g, w, h, roads),
    glow: (l, w, h) => { l.globalCompositeOperation = 'lighter'; const C = ['255,90,150', '90,150,255', '255,235,210', '255,170,60', '120,230,255', '255,60,50', '190,120,255']; screens.forEach((s, i) => { if (s.kind === 2 && i % 3) return; const f = .3 + s.h * .3, X = ((s.c[0] + s.n[0] * f) / W + .5) * w, Z = ((s.c[2] + s.n[1] * f) / D + .5) * h, r = (.5 + s.w * .55) * w / W, q = l.createRadialGradient(X, Z, 0, X, Z, r), a = Math.min(.3, .06 + s.w * s.h * .3); q.addColorStop(0, `rgba(${C[i % 7]},${a})`); q.addColorStop(1, `rgba(${C[i % 7]},0)`); l.fillStyle = q; l.fillRect(X - r, Z - r, 2 * r, 2 * r); }); },
    extras: (group, d, add) => alive(group, d, add, { towers, screens, props, tables, sx, ball: [cx, Y + H + .1, -3.1] }) };
}

function paint(g, w, h, roads) {
  const k = w / W, X = x => (x / W + .5) * w, Z = z => (z / D + .5) * h, r = random(8), poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); g.fill(); }, seg = (a, b, wide, c, dash = [], cap = 'butt') => { g.lineCap = cap; g.strokeStyle = c; g.lineWidth = wide * k; g.setLineDash(dash.map(v => v * k)); g.beginPath(); g.moveTo(X(a[0]), Z(a[1])); g.lineTo(X(b[0]), Z(b[1])); g.stroke(); g.setLineDash([]); };
  g.fillStyle = '#a39f97'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(40,38,36,.16)'; for (let x = -6; x < 6; x += .075) g.fillRect(X(x), 0, Math.max(1, k * .004), h); for (let z = -4; z < 4; z += .075) g.fillRect(0, Z(z), w, Math.max(1, k * .004));   // paving slabs
  poly([[av7(-1.75), -1.75], [bway(-1.75) + .3, -1.75], [bway(1.95) + .3, 1.95], [bway(1.95) - .3, 1.95], [bway(.4) - .3, .4]], '#6f6d6b'); g.save(); g.beginPath(); [[av7(-1.75), -1.75], [bway(-1.75) + .3, -1.75], [bway(1.95) + .3, 1.95], [bway(1.95) - .3, 1.95], [bway(.4) - .3, .4]].forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); g.clip(); for (let i = 0; i < 5200; i++) { g.fillStyle = ['rgba(255,255,255,.1)', 'rgba(0,0,0,.13)', 'rgba(210,205,196,.22)'][i % 3]; g.fillRect(X(-2 + r() * 3.6), Z(-1.8 + r() * 3.8), k * .05, k * .024); } g.restore();   // the plaza
  for (const q of roads) seg(...q.pts, q.w + .035, '#c4c0b7'); for (const q of roads) seg(...q.pts, q.w, '#47484b');
  g.save(); g.globalAlpha = .5; for (const q of roads) { const [a, b] = q.pts, l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let i = 0; i < l * 26; i++) { const f = r(), o = (r() - .5) * q.w * .94, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; g.fillStyle = r() < .5 ? 'rgba(24,24,26,.35)' : 'rgba(120,120,124,.22)'; g.beginPath(); g.ellipse(X(lerp(a[0], b[0], f) + nx * o), Z(lerp(a[1], b[1], f) + nz * o), k * (.01 + r() * .035), k * (.008 + r() * .05), Math.atan2(nz, nx), 0, 7); g.fill(); } } g.restore();   // patches and oil
  const cross = q => ST.some(s => Math.abs(q - s) < CURB + .15);
  for (const side of [-1, 1]) for (let z = -4; z < 4; z += .22) if (!cross(z + .06)) { seg([av7(z) + side * .1, z], [av7(z + .11) + side * .1, z + .11], .008, '#e8e6df'); if (z < ST[0] || z > ST[1]) seg([bway(z) + side * .1, z], [bway(z + .11) + side * .1, z + .11], .008, '#e8e6df'); }
  for (const e of [-EDGE, EDGE]) for (let z = -4; z < 4; z += .22) if (!cross(z + .06)) seg([e, z], [e, z + .11], .008, '#e8e6df');
  const blocked = x => [av7(-2), bway(-2), av7(2.2), bway(2.2)].some(q => Math.abs(x - q) < .5) || Math.abs(Math.abs(x) - EDGE) < .45; for (const s of ST) for (let x = -6; x < 6; x += .22) if (!blocked(x + .05)) seg([x, s], [x + .11, s], .008, '#e8e6df');
  const zebra = (a, b, wide) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / .05); for (let i = 0; i < n; i += 1) { const f = (i + .25) / n, e = (i + .75) / n, p = q => [lerp(a[0], b[0], q), lerp(a[1], b[1], q)], u = p(f), v = p(e); seg(u, v, wide, '#ecebe6'); } };
  for (const s of ST) for (const [x, hw] of [[av7, HALF], [bway, HALF], [() => -EDGE, CURB], [() => EDGE, CURB]]) { for (const o of [-1, 1]) { const z = s + o * (CURB + .07); zebra([x(z) - hw, z], [x(z) + hw, z], .1); const u = x(s) + o * (hw + .07); zebra([u, s - CURB], [u, s + CURB], .1); } }
  for (const z of [.38, 1.42]) { zebra([av7(z) - HALF, z], [av7(z) + HALF, z], .1); seg([av7(z - .1) - HALF, z - .1], [av7(z - .1) + HALF, z - .1], .014, '#ecebe6'); }
  for (const s of ST) { seg([av7(s - .42) - HALF, s - .42], [av7(s - .42) + HALF, s - .42], .014, '#ecebe6'); }
  for (let i = 0; i < 46; i++) { const q = roads[i % roads.length], [a, b] = q.pts, f = r(); g.fillStyle = '#2b2c2e'; g.beginPath(); g.arc(X(lerp(a[0], b[0], f)), Z(lerp(a[1], b[1], f) + .05), k * .012, 0, 7); g.fill(); }
}

// ---------- everything that lights up or moves ----------
const CLIP = 'if (abs(vWP.x) > 5.96 || abs(vWP.z) > 3.96) discard;\n';
/** the outdoor look, drawn many times over, with extra lines for what lights up */
export function dressed(d, glow, base, name, more = {}) {
  const m = outdoors(d.ctx, more.warm ? { userData: { warm: true } } : {})(base), was = m.onBeforeCompile; for (const k of ["roughness", "envMapIntensity"]) if (k in more) m[k] = more[k]; m.onBeforeCompile = s => {
    was(s); s.uniforms.lampTex = { value: glow }; s.vertexShader = (more.tone ? 'attribute float aTone; varying float vT;\n' : '') + (more.kinds ? 'attribute float aKind; varying float vK; varying vec3 vL;\n' : '') + s.vertexShader.replace('vWN = normalize(mat3(wm) * objectNormal);', `vWN = normalize(mat3(wm) * objectNormal);${more.kinds ? ' vK = aKind; vL = position;' : ''}${more.tone ? ' vT = aTone;' : ''}`);
    s.fragmentShader = 'uniform sampler2D lampTex;\n' + (more.tone ? 'varying float vT;\n' : '') + (more.kinds ? 'varying float vK; varying vec3 vL;\n' : '') + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CLIP).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { vec3 wn = normalize(vWN) * (gl_FrontFacing ? 1. : -1.); vec3 near = texture2D(lampTex, (vWP.xz + wn.xz * .22) / vec2(12., 8.) + .5).rgb; totalEmissiveRadiance += diffuseColor.rgb * near * uNight * exp(-max(vWP.y - .3, 0.) * .55) * 1.5;\n' + (more.light || '') + ' }').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (more.shine || ''));
  }; m.customProgramCacheKey = () => 'times-' + name; return m;
}
export const CAR = { kinds: true, shine: 'roughnessFactor = vK > .5 && vK < 1.5 ? .06 : vK > 2.5 ? .2 : .34;', light: 'if (vK > 2.5) { float lum = dot(diffuseColor.rgb, vec3(.333)); totalEmissiveRadiance += vL.x > 0. ? vec3(1., .93, .8) * lum * uNight * 5. : diffuseColor.rgb * uNight * 2.; } if (vK > .5 && vK < 1.5) totalEmissiveRadiance += vec3(.5, .45, .38) * uNight * .03;' };
export const withKind = g => { if (!g.attributes.aKind) { const n = g.attributes.normal, a = new Float32Array(n.count); for (let i = 0; i < n.count; i++) a[i] = n.array[i * 4 + 3]; g.setAttribute('aKind', new n.constructor(a, 1)); } return g; };
/** two helpers: many copies of a shape, and where copy i stands */
export const crowdKit = (T, group) => { const o = new T.Object3D(); return { many: (geo, mat, n, shadow = true) => { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = shadow; group.add(m); return m; }, set: (m, i, x, y, z, turn, s) => { o.position.set(x, y, z); o.rotation.set(0, turn, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } }; };
/** the light in each street lamp: list of [x, z, turn, height in metres] */
/** where the pole of a prop really stands: [x, z, turn], moved a metres along and b metres across, r thick */
export const foot = ([x, z, t = 0], a, b, r) => [x + (a * Math.cos(t) + b * Math.sin(t)) * U, z + (b * Math.cos(t) - a * Math.sin(t)) * U, r * U];
export const streetLamps = (d, many, set, list) => { const T = d.T, night = d.ctx.uniforms.uNight;
  const bulbs = many(new T.SphereGeometry(1, 8, 6), new T.ShaderMaterial({ uniforms: { uNight: night }, vertexShader: 'void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uNight; void main() { gl_FragColor = vec4(mix(vec3(.5), vec3(1., .74, .42) * 2.6, uNight), 1.); }' }), list.length, false); { const z = models('city').size('prop8')[2]; list.forEach(([x, Z, t, tall], i) => { const l = z * .36 * tall * U; set(bulbs, i, x + l * Math.sin(t), Y + .79 * tall * U, Z + l * Math.cos(t), 0, .009); }); }
};
/** real building models, all in one piece */
export function raise(group, d, add, towers, glow, Y) {
  const T = d.T, city = models('city'), o = new T.Object3D(); { const P = [], N = [], V = [], I = [], v = new T.Vector3(), e = new T.Matrix3(); for (const t of towers) { const [[g]] = city.shapes(t.n), s = city.size(t.n), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, from = P.length / 3; o.position.set(t.x, Y, t.z); o.rotation.set(0, t.turn, 0); o.scale.set(t.sx / s[0], t.h, t.sz / s[2]); o.updateMatrix(); e.getNormalMatrix(o.matrix); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrix); P.push(v.x, v.y, v.z); v.set(n.getX(i), n.getY(i), n.getZ(i)).applyMatrix3(e).normalize(); N.push(v.x, v.y, v.z); V.push(u.getX(i), u.getY(i)); } for (const i of g.index.array) I.push(i + from); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(V, 2)); g.setIndex(I);
    add(new T.Mesh(g, dressed(d, glow, city.shapes('tower0')[0][1], 'tower', { envMapIntensity: .8, shine: 'float blue = smoothstep(1.35, 2., diffuseColor.b / (diffuseColor.r + .01)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.4, .45, .15))) * vec3(.82, .98, 1.12), blue * .72); float pane = max(blue, smoothstep(.16, .03, dot(diffuseColor.rgb, vec3(.333)))) * step(abs(normalize(vWN).y), .5); roughnessFactor = mix(.86, .22, pane);', light: 'if (abs(wn.y) < .5) { float u = abs(wn.x) > abs(wn.z) ? vWP.z : vWP.x; vec2 room = vec2(u / .11, (vWP.y - .16) / .175), cell = floor(room), rf = fract(room); float h = wgHash(cell + floor(vWP.xz * .7)), lum = dot(diffuseColor.rgb, vec3(.333)); totalEmissiveRadiance += step(.52, h) * (blue > .5 ? step(.12, rf.x) * step(rf.x, .9) * step(.3, rf.y) * step(rf.y, .78) * (.2 + .5 * rf.y) : smoothstep(.085, .02, lum) * smoothstep(.045, .012, diffuseColor.r - diffuseColor.b)) * uNight * mix(vec3(1., .62, .28), vec3(.85, .92, 1.), step(.86, h)) * (.25 + .5 * fract(h * 31.)); }' }))); }
}
/** cars that keep their distance and stop for red lights and people. lanes: measure()d paths with n (how many) and stops [distance, way]. Returns drive(dt) */
export function traffic(group, d, { glow, many, set, rnd, lanes, FLEET, NAMES, U, Y, green, amber, people, coats }) {
  const T = d.T, { ctx } = d, city = models('city'), q = ctx.quality, night = ctx.uniforms.uNight;
  const deck = FLEET.flatMap(([n, l, k]) => Array(k).fill([n, l])), cars = [], road = roadOf(d), rear = {}, want = q.pick(.62, .85, 1); for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  for (const w of lanes) { const n = Math.max(1, Math.round(w.n * want)); for (let i = 0; i < n; i++) { const [name, l] = deck[cars.length % deck.length]; const size = city.size(name), a = { car: true, live: false, pos: new T.Vector3(), name: NAMES[name] || 'Car', kind: name, w, s: (i + .5) / n * w.len, top: (7.5 + rnd() * 2.5) * U, L: l * U, y: 0, grow: 1 }; a.hl = a.L * size[0] / 2; a.hw = a.L * size[2] / 2; a.ahead = (far, o) => { const e = a.hl * .6, { x, z } = spot(a.w, a.s + far - e, rear); spot(a.w, a.s + far + e, o); const X = o.x - x, Z = o.z - z, m = Math.hypot(X, Z) || 1; o.x -= X / 2; o.z -= Z / 2; o.dx = X / m; o.dz = Z / m; return o; }; road.add(a); for (let k = 0; k < 40 && !road.clear(a, a, a.hl * .3); k++) { a.s = rnd() * w.len; a.ahead(0, a); } a.on = road.clear(a, a); cars.push(a); } }
  const kinds = [...new Set(cars.map(k => k.kind))], base = city.shapes('taxi')[0][1], carSkin = dressed(d, glow, base, coats ? 'car-coats' : 'car', { ...CAR, warm: true, ...(coats ? { shine: `
#ifdef USE_COLOR
 { vec3 raw = diffuseColor.rgb / max(vColor.rgb, vec3(.004)); float yel = smoothstep(1.7, 2.6, min(raw.r, raw.g * 1.25) / (raw.b + .004)) * step(vK, .5); diffuseColor.rgb = mix(raw, vec3(max(raw.r, raw.g)) * 1.25 * vColor.rgb, yel); }
#endif
` + CAR.shine } : {}) });
  const fleet = Object.fromEntries(kinds.map(n => { const l = cars.filter(k => k.kind === n), m = many(withKind(city.shapes(n)[0][0]), carSkin, l.length); l.forEach((k, i) => { k.mesh = m; k.i = i; if (coats) m.setColorAt(i, new T.Color(pick(coats, rnd()))); }); return [n, m]; }));
  const beamGeo = new T.BufferGeometry(); beamGeo.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.13, .5, 0, -.13, .5, 0, .13, 0, 0, .13], 3)); beamGeo.setIndex([0, 2, 1, 0, 3, 2]);
  const beams = many(beamGeo, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uNight: night }, vertexShader: 'varying float f, g; varying vec3 vWP; void main() { f = position.x * 2.; g = position.z / .13; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform float uNight; varying float f, g; varying vec3 vWP; void main() { ' + CLIP + ' float w = .3 + f * .7, a = smoothstep(1., .1, abs(abs(g) - .28 * (1. - f * .4)) / w); gl_FragColor = vec4(vec3(1., .9, .72) * smoothstep(0., .05, f) * pow(1. - f, 2.) * a * uNight * .34, 1.); }' }), cars.length, false); beams.renderOrder = 4;
  d.cars = [...(d.cars || []), ...cars]; group.userData.cars = cars;
  const snowAt = (x, z) => Math.min(ctx.fields.snowAt(clamp(x, -5.9, 5.9), clamp(z, -3.9, 3.9)), 1.2) * d.lift;
  const drive = dt => {
    for (const a of cars) {
      if (!a.on) { a.live = false; a.s = a.hl; a.ahead(0, a); if (road.clear(a, a, a.hl * .5)) { a.on = true; a.lost = false; a.wait = 0; a.v = a.top * .6; a.room = 0; a.grow = 1; } else { set(a.mesh, a.i, a.x, a.y, a.z, 0, 1e-5); continue; } }
      // the lights, and no stopping on a junction or a zebra crossing: wait at the line until there is room behind it
      const nose = a.s + a.hl, held = a.by && !(a.by.v > .15 * a.top) ? a.room - a.gap : 9; let cap = 1e9, red = held;
      for (const [s, way] of a.w.stops) if (s > nose - .03 && way && !green(way) && !(amber(way) && s - nose < a.v * a.v / 1.1)) red = Math.min(red, s - nose), cap = Math.min(cap, Math.max(0, s - nose));
      for (const [s, , after = 20 * U] of a.w.stops) if (s > nose - .01 && red > s - nose + .02 && red < s - nose + after + a.L) cap = Math.min(cap, Math.max(0, s - nose));
      if (a.lost) { a.grow -= dt * 1.4; if (a.grow <= 0) { a.on = false; continue; } }
      a.s += road.go(a, dt, cap); a.ahead(0, a); if (a.s > a.w.len) { a.on = false; continue; }
      const inX = Math.abs(a.x) < 6 + a.L / 2 && Math.abs(a.z) < 4 + a.L / 2; a.live = Math.abs(a.x) < 5.9 && Math.abs(a.z) < 3.9; a.turn = Math.atan2(-a.dz, a.dx); a.y = Y + .08 * U + snowAt(a.x, a.z) * .4; a.pos.set(a.x, a.y + .03, a.z); set(a.mesh, a.i, a.x, a.y, a.z, a.turn, inX ? Math.max(a.L * a.grow, 1e-5) : 1e-5); }
    cars.forEach((a, i) => set(beams, i, a.x + Math.cos(a.turn) * a.L * .5, a.y + .006, a.z - Math.sin(a.turn) * a.L * .5, a.turn, a.live ? 1 : 1e-5)); for (const n in fleet) fleet[n].instanceMatrix.needsUpdate = true; beams.instanceMatrix.needsUpdate = true;
  };
  return drive;
}
function alive(group, d, add, { towers, screens, props, tables, sx, ball }) {
  const T = d.T, { ctx } = d, city = models('city'), crowd = models('crowd'), q = ctx.quality, rnd = random(12), o = new T.Object3D(), c = new T.Color(), glow = d.lampSheet, night = ctx.uniforms.uNight; let clock = 3;
  let people; const { many, set } = crowdKit(T, group);
  screenWall(group, d, screens); party(group, d, ball);
  if (!city) return;
  raise(group, d, add, towers, glow, Y);
  // vehicles: name, length in metres, how many out of the mix
  const FLEET = [['taxi', 5.2, 9], ['taxi80', 5.4, 3], ['sedan', 4.8, 3], ['suv', 5.1, 5], ['minivan', 5, 3], ['hatchback', 4.3, 2], ['wagon', 4.8, 3], ['pickup', 5.4, 2], ['police_sedan', 5.2, 3], ['citybus', 12, 3], ['postvan', 5.6, 1], ['ambulance', 6.6, 1], ['garbage_truck', 8.6, 1], ['fire_truck', 9.2, 1]], NAMES = { taxi: 'Yellow cab', taxi80: 'Old Checker-style cab', police_sedan: 'Police car', citybus: 'City bus', postvan: 'Mail van', ambulance: 'Ambulance', garbage_truck: 'Garbage truck', fire_truck: 'Fire truck', suv: 'Black car' };
  const z0 = -4.6, z1 = 4.6, along = (f, a, b, off) => [[f(a) + off, a], [f(b) + off, b]], bend = (p, k, n) => [...Array(9)].map((_, i) => { const t = i / 8, u = 1 - t; return [u * u * p[0] + 2 * u * t * k[0] + t * t * n[0], u * u * p[1] + 2 * u * t * k[1] + t * t * n[1]]; });
  const lanes = [
    ...[-.2, 0, .2].map(off => ({ ...measure(along(av7, z0, z1, off)), n: 4, stops: [[ST[0] - .43, 'ns', 1], [.27, 'ns', 1], [1.3, 'ns', 1, .2], [ST[1] - .43, 'ns', 1]] })),
    ...[-.12, .12].map(off => ({ ...measure([[6.6, ST[0] + off], [-6.6, ST[0] + off]]), n: 3, stops: [EDGE + .4, bway(ST[0]) + .45, av7(ST[0]) + .45, -EDGE + .4].map(x => [x, 'ew', 0]) })),
    ...[-.12, .12].map(off => ({ ...measure([[-6.6, ST[1] + off], [6.6, ST[1] + off]]), n: 3, stops: [-EDGE - .4, bway(ST[1]) - .45, av7(ST[1]) - .45, EDGE - .4].map(x => [x, 'ew', 0]) })),
    ...[-EDGE, EDGE].flatMap(x => [-.12, .12].map(off => ({ ...measure([[x + off, 4.6], [x + off, -4.6]]), n: 2, stops: ST.map(s => [s + .43, 'ns', 1]) }))),
    { ...measure([[bway(z0) - .12, z0], ...bend([bway(-2.32) - .12, -2.32], [bway(-1.98) - .12, -1.98], [bway(-2) - .5, -1.88]), [-6.6, -1.88]]), n: 2, stops: [[ST[0] - .43, 'ns', 1], [av7(ST[0]) + .45, 'ew', 0], [-EDGE + .4, 'ew', 0]] },
    { ...measure([[-6.6, 2.32], ...bend([bway(2.2) - .5, 2.32], [bway(2.3) - .1, 2.32], [bway(2.72) - .1, 2.72]), [bway(z1) - .1, z1]]), n: 2, stops: [[-EDGE - .4, 'ew', 0], [bway(ST[1]) - .45, 'ew', 0]] }];
  const here = {}; for (const w of lanes) w.stops = w.stops.map(([v, way, axis, after]) => { for (let s = 0; s < w.len; s += .01) { spot(w, s, here); const p = axis ? here.z : here.x, dir = axis ? here.dz : here.dx; if (Math.abs(dir) > .6 && (p - v) * dir > 0) return [s, way, after]; } return [1e9, way]; });
  const drive = traffic(group, d, { glow, many, set, rnd, lanes, FLEET, NAMES, U, Y, green: w => green(w, clock), amber: w => amber(w, clock), people: () => people });
  const base = city.shapes('taxi')[0][1], propSkin = dressed(d, glow, base, 'prop', CAR);
  // street things
  for (const n in props) { const m = many(withKind(city.shapes(n)[0][0]), propSkin, props[n].length); if (n === 'prop0') m.castShadow = false; props[n].forEach(([x, z, t, tall], i) => set(m, i, x, Y, z, t, tall * U)); }
  const signal = city.shapes('prop0')[0][0].attributes.position, lens = { lo: [9, 9, 9], hi: [-9, -9, -9] }; for (let i = 0; i < signal.count; i++) { const v = [signal.getX(i), signal.getY(i), signal.getZ(i)]; if (v[0] > -.3 || v[1] > .93) continue; v.forEach((k, a) => { lens.lo[a] = Math.min(lens.lo[a], k); lens.hi[a] = Math.max(lens.hi[a], k); }); }
  const dots = many(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ toneMapped: false }), props.prop0.length * 3, false), LIGHT = [[1, .06, .03], [1, .55, .05], [.08, 1, .35]]; props.prop0.forEach(([x, z, t, tall], i) => { for (let k = 0; k < 3; k++) { const lx = (lens.lo[0] + lens.hi[0]) / 2 * tall * U, ly = lerp(lens.hi[1], lens.lo[1], (k + .5) / 3) * tall * U, lz = lens.hi[2] * tall * U; set(dots, i * 3 + k, x + lx * Math.cos(t) + lz * Math.sin(t), Y + ly, z - lx * Math.sin(t) + lz * Math.cos(t), 0, .0085); } }); let shown = '';
  const signals = () => { const s = ['ns', 'ew'].map(w => green(w, clock) ? 2 : amber(w, clock) ? 1 : 0), key = s.join('') + (night.value > .3); if (key === shown) return; shown = key; props.prop0.forEach((p, i) => { const on = s[p[4] === 'ns' ? 0 : 1]; for (let k = 0; k < 3; k++) { const f = k === on ? 1.6 + night.value * 2.5 : .06; dots.setColorAt(i * 3 + k, c.setRGB(LIGHT[k][0] * f, LIGHT[k][1] * f, LIGHT[k][2] * f)); } }); dots.instanceColor.needsUpdate = true; };
  streetLamps(d, many, set, props.prop8);
  people = crowd && folk(d, crowd, glow, many, set, rnd, square(sx, CARTS, [...Object.entries(props).flatMap(([n, l]) => n === 'cart' ? [] : n === 'prop8' ? l.map(p => foot(p, 0, -.7, .25)) : n === 'prop0' ? l.map(p => foot(p, 1.89, -.09, .2)) : n === 'prop9' ? l.map(p => foot(p, .35, -.34, .2)) : l.map(p => [p[0], p[1], ({ prop1: .7, prop3: .35, prop4: .35 }[n] || .2) * U])), ...tables.map(p => [p[0], p[2], .95 * U]), ...Array.from({ length: 13 }, (_, i) => [sx + (i - 6) * .047, -1.56, .04])]));
  const steam = vapour(group, d, [[av7(-.6) - .16, -.6], [av7(1.75) + .12, 1.75], [3.1, ST[0] + .1], [bway(3) + .12, 3.05]]);
  d.tickers.push(dt => { dt = Math.min(dt, .05); clock += dt; signals(); drive(dt); people?.(dt, clock); steam(dt); });
}

// ---------- the crowd ----------
const CARTS = [[west(-1.2) + .32, -1.2], [east(1.45) - .32, 1.45], [-.05, -.35], [west(2.85) + .32, 2.85]];   // the food carts: on the pavement, never in a road
const square = (sx, stalls, posts) => {                                                 // where people walk and stand in Times Square
  const zs = (f, a = -4.1, b = 4.1) => [...Array(24)].map((_, i) => { const z = lerp(a, b, i / 23); return [f(z), z]; }), xs = z => [[-6.1, z], [6.1, z]];
  // east of the tables, then from the plaza to the island between the avenues: over 7th Avenue on the zebra, where the traffic has a light, and on along the far kerb
  const over7 = [...zs(z => bway(z) + .2, -1.6, .2), [av7(.38) + HALF + .12, .38], [av7(.38) - HALF - .12, .38], ...zs(z => lerp(av7(z) - HALF - .12, Math.min((bway(z) + av7(z)) / 2, av7(z) - HALF - .07), smooth(1.6, 1.95, z)), .5, 4.1)];
  const free = (x, z) => stalls.every(s => Math.hypot(s[0] - x, s[1] - z) > .1);
  return { U, Y, crossing, green, stalls, posts, may: c => c === 'ns' ? 'ew' : 'ns', stay: .24, paths: [[zs(z => west(z) + .2), 5, .13], [zs(z => east(z) - .2), 5, .13], [zs(z => av7(z) + HALF + .11, -4.1, -1.6), 1, .05], [zs(z => bway(z) - HALF - .11, -4.1, -1.6), 1, .05], [zs(z => bway(z) + .14, -1.68, .3), 1, .16], [over7, 3, .13, .055], [zs(z => lerp(bway(z), av7(z), .5), 2.55, 4.1), 1, .06], ...ST.flatMap(s => [-1, 1].map(k => [xs(s + k * (CURB + .1)), 3, .06])), ...[-EDGE, EDGE].flatMap(e => [-1, 1].map(k => [zs(() => e + k * (CURB + .1)), 1.4, .06]))],
    stand: (q, i, list, rnd, again) => { q.up = 0; if (i % 5 < 2) { const r = Math.floor(rnd() * 11); q.x = sx + (rnd() - .5) * .5; q.z = -1.02 - r * .046; q.up = .024 * (r + 1); q.turn = (rnd() - .5) * 1.2; } else { do { q.z = -.95 + rnd() * 2.6; q.x = bway(q.z) + (rnd() - .5) * .56; } while (crossing(q.x, q.z) || !free(q.x, q.z)); if (i % 5 > 2 && again < 12 && list[i - 1] && !list[i - 1].up) { const a = list[i - 1], b = a.turn + again * .7; q.x = a.x + Math.sin(b) * .06; q.z = a.z + Math.cos(b) * .06; q.turn = b + Math.PI; } } } };
};
/** a crowd: town.paths [points, how busy, how wide, how wide on the road], town.crossing(x, z) names the traffic at a spot, town.may(it) the light people wait for, town.left how many seconds of it they need,
 * town.posts [x, z, how thick] what stands in their way, town.stand(q, i, list, rnd, again) puts the ones who stay */
export function folk(d, crowd, glow, many, set, rnd, town) {
  const { U, Y, crossing, green } = town;
  const { ctx } = d, kinds = 18, total = ctx.quality.pick(170, 280, 380), list = [], over = [], bodies = [], road = roadOf(d), H = 1.72 * U * .99, w = { x: 0, z: 0, dx: 0, dz: 0 };
  const paths = town.paths.map(([pts, busy, wide, over]) => {
    return { ...measure(pts), busy, wide, over: over || wide }; });
  // how far to each side of a path one can walk without going through a wall, every STEP along it
  const STEP = .02, posts = [...town.posts || [], ...(d.desc?.trees || []).map(t => [t[0], t[1], .2 * U])], wall = (x, z, by = .26) => town.stalls?.some(s => Math.hypot(s[0] - x, s[1] - z) < .09) || posts.some(s => Math.hypot(s[0] - x, s[1] - z) < s[2] + by * U) || (d.desc?.blocks || []).some(b => { const r = b.ring || b.pts; if (!r) return false; for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) { const X = x + a * (by + .04) * U, Z = z + e * (by + .04) * U; let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > Z !== r[j][1] > Z && X < (r[j][0] - r[i][0]) * (Z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; if (hit) return true; } return false; });
  for (const p of paths) { p.lo = []; p.hi = []; for (let s = 0; s <= p.len + STEP; s += STEP) { spot(p, Math.min(s, p.len), w); const free = o => !wall(w.x - w.dz * o, w.z + w.dx * o), way = crossing(w.x, w.z), ok = o => free(o) && (way || !crossing(w.x - w.dz * o, w.z + w.dx * o)); let mid = 0; for (let k = 0; k < 40 && !ok(mid); k++) mid = (k % 2 ? 1 : -1) * (k + 2 >> 1) * .012; if (!ok(mid)) mid = 0; let lo = mid, hi = mid; const most = way ? p.over : p.wide; while (lo > -most && ok(lo - .012)) lo -= .012; while (hi < most && ok(hi + .012)) hi += .012; p.lo.push(lo); p.hi.push(hi); } }
  /** how far to the side of the path someone is after dt, at s: on their way to where they want to be, and clear of the walls ahead */
  const keep = (q, s, dt = 9) => { const end = q.p.lo.length - 1, here = Math.round(s / STEP); let want = q.off; for (let k = 6; k >= -1; k--) { const i = clamp(here + q.dir * k, 0, end); want = clamp(want, q.p.lo[i], q.p.hi[i]); } return q.side === undefined ? want : q.side + clamp(want - q.side, -dt * q.v * .8, dt * q.v * .8); };
  const sum = paths.reduce((n, p) => n + p.busy, 0), stay = Math.round(total * town.stay);
  // whoever stays has room of their own (or stands somewhere else on the pavement): an arm's length from the next one, clear of the posts, and no thick knots of people
  const NEAR = .64 * U, ROOM = .85 * U, ASIDE = 3.4 * U, settled = (q, i) => { if (!q.up) for (let e = 0; e < 5; e++) { const x = q.x + [0, .4, -.4, 0, 0][e] * U, z = q.z + [0, 0, 0, .4, -.4][e] * U; if (crossing(x, z) || wall(x, z)) return false; } let n = 0; for (let j = 0; j < i; j++) { const l = Math.hypot(list[j].x - q.x, list[j].z - q.z); if (l < NEAR) return false; if (l < 1.5 * U) n++; } return n < 5; };
  for (let i = 0; i < total; i++) { const q = { kind: i % kinds, x: 0, z: 0, turn: rnd() * 6.28, tall: H * (.93 + rnd() * .14), rank: rnd(), size: 0, up: 0 }; list.push(q); if (i < stay) { q.stay = true; q.rank *= .8; for (let k = 0; k < 400; k++) { if (k < 90) town.stand(q, i, list, rnd, k); else { const p = pick(paths, rnd()), j = Math.floor(rnd() * p.lo.length); spot(p, j * STEP, w); const o = lerp(p.lo[j], p.hi[j], rnd()); q.up = 0; q.x = w.x - w.dz * o; q.z = w.z + w.dx * o; q.turn = rnd() * 6.28; } if (Math.abs(q.x) < 5.8 && Math.abs(q.z) < 3.8 && settled(q, i)) break; } continue; } let k = rnd() * sum, p = paths[0]; for (const r of paths) if ((k -= r.busy) < 0) { p = r; break; } Object.assign(q, { p, s: rnd() * p.len, dir: rnd() < .5 ? 1 : -1, off: (rnd() - .5) * 2 * p.wide, v: (1.15 + rnd() * .5) * U * 1.15 }); }
  for (const q of list) { q.y = Y + .003; if (q.p) { spot(q.p, q.s, w); const o = q.side = keep(q, q.s); q.lane = q.off; q.x = w.x - w.dz * o; q.z = w.z + w.dx * o; q.turn = Math.atan2(w.dx * q.dir, w.dz * q.dir); } } void crowd; void many; void set;
  const throng = new Throng(d.group, d, list, { wrap: base => dressed(d, glow, base, 'crowd', { roughness: .9, warm: true }) }), lives = new Lives(d, throng, { may: q => !crossing(q.x, q.z) });
  // who is where, on a grid that is filled again every frame: people walk round each other and wait behind each other
  const CELL = 1.6 * U, GW = Math.ceil(12.4 / CELL), GH = Math.ceil(8.4 / CELL), heads = new Int16Array(GW * GH), nexts = new Int16Array(total), LEFT = town.left || 8, cell = (x, z) => clamp(Math.floor((z + 4.2) / CELL), 0, GH - 1) * GW + clamp(Math.floor((x + 6.2) / CELL), 0, GW - 1);
  let push = 0, queue = false;                                          // what the last look round found: which way to step aside, and is the one ahead waiting too?
  const taken = (q, i, x, z, hx, hz) => {                               // would someone be too close at (x, z)? heading (hx, hz)
    let hit = false; push = 0; queue = false; const c = cell(q.x, q.z), cx = c % GW, cz = (c - cx) / GW; for (let b = Math.max(0, cz - 1); b <= Math.min(GH - 1, cz + 1); b++) for (let a = Math.max(0, cx - 1); a <= Math.min(GW - 1, cx + 1); a++) for (let j = heads[b * GW + a] - 1; j >= 0; j = nexts[j] - 1) {
      if (j === i) continue; const p = list[j], X = p.x - q.x, Z = p.z - q.z, f = X * hx + Z * hz; if (f < -.6 * NEAR) continue; const g = Z * hx - X * hz, same = p.p && !p.busy && p.ux * hx + p.uz * hz > .3, e = x - p.x, k = z - p.z, d1 = e * e + k * k;
      if (Math.abs(g) < NEAR && !(same && f > NEAR * 1.6 && !p.hold)) push += (g > .06 * NEAR ? -1 : g < -.06 * NEAR || !same ? 1 : i > j ? 1 : -1) * (1.05 - Math.abs(g) / NEAR) / (1 + Math.max(0, f) / NEAR);
      if (d1 < NEAR * NEAR && d1 < X * X + Z * Z - 1e-10) { hit = true; if (same && p.hold) queue = true; } } return hit; };
  // walls and posts, worked out once for each small square of the scene and then remembered. A little thinner than the paths take them, so that nobody on a path is stopped by one
  const known = new Uint8Array(1240 * 840), clear = (x, z) => { const a = Math.round((x + 6.2) / .01), b = Math.round((z + 4.2) / .01); if (a < 0 || b < 0 || a > 1239 || b > 839) return true; return (known[b * 1240 + a] ||= wall(a * .01 - 6.2, b * .01 - 4.2, .08) ? 2 : 1) === 1; };
  /** set someone down at s along their path, unless another one stands there */
  const put = (q, i, s, side, seen) => { spot(q.p, s, w); const x = w.x - w.dz * side, z = w.z + w.dx * side; if (seen && (taken(q, i, x, z, q.ux, q.uz) || !clear(x, z) && clear(q.x, q.z))) return false; q.nx = x; q.nz = z; return true; };
  /** those who wait at the light stand too close: they shuffle apart, but not onto the road or into a wall */
  const spread = (q, i, dt) => {
    let a = 0, b = 0; const c = cell(q.x, q.z), cx = c % GW, cz = (c - cx) / GW; for (let e = Math.max(0, cz - 1); e <= Math.min(GH - 1, cz + 1); e++) for (let f = Math.max(0, cx - 1); f <= Math.min(GW - 1, cx + 1); f++) for (let j = heads[e * GW + f] - 1; j >= 0; j = nexts[j] - 1) { if (j === i) continue; const p = list[j], X = q.x - p.x, Z = q.z - p.z, l = Math.hypot(X, Z); if (l > ROOM) continue; const k = 1.1 - l / ROOM; a += (l > 1e-5 ? X / l : i > j ? 1 : -1) * k; b += (l > 1e-5 ? Z / l : 0) * k; }
    const l = Math.hypot(a, b); if (l < .12) return false; const v = q.v * .45 * dt / Math.max(1, l); spot(q.p, q.s, w); const s = clamp(q.s + (a * w.dx + b * w.dz) * v, 0, q.p.len), side = clamp(q.side + (b * w.dx - a * w.dz) * v, -ASIDE, ASIDE); spot(q.p, s, w); const x = w.x - w.dz * side, z = w.z + w.dx * side; if (crossing(x + q.ux * .3 * U, z + q.uz * .3 * U) || crossing(x, z) || !clear(x, z)) return false; q.x = x; q.z = z; q.s = s; q.side = q.off = side; return true;
  };
  const run = (dt, clock) => {
    lives.tick(dt); heads.fill(0); for (let i = 0; i < total; i++) { const q = list[i]; if (q.up || q.size < .3 || q.gone) continue; const c = cell(q.x, q.z); nexts[i] = heads[c]; heads[c] = i + 1; } over.length = 0; const W0 = ctx.world, t = W0.timeOfDay, rain = W0.rainfall || 0, snow = W0.snowfall || 0, late = t > .06 && t < .24, out = (late ? .3 : 1) * (1 - .45 * Math.min(1, rain)) * (1 - .3 * Math.min(1, snow));
    list.forEach((q, i) => {
      const x0 = q.x, z0 = q.z; q.size += clamp((q.rank < out ? 1 : 0) - q.size, -dt, dt); let go = false; if (q.p) {
        spot(q.p, q.s, w); const hx = q.ux = w.dx * q.dir, hz = q.uz = w.dz * q.dir, on = crossing(x0, z0), far = (q.hold ? 1.2 : .45) * U; go = !q.busy; q.hold = false;
        if (go) {                                                     // at the kerb: their own feet count, not the middle of the path. Once on the road nobody stops
          let step = q.v * dt; if (on) { step *= 1.45; if (q.size > .5) over.push(q); } else { const c = crossing(x0 + hx * far, z0 + hz * far); if (c && !green(town.may(c), clock, LEFT)) q.hold = true; }
          const seen = q.size > .3 && !q.gone, s1 = q.s + (q.hold ? 0 : q.dir * step);
          let side = keep(q, s1, dt), s = s1, ok = put(q, i, s1, side, seen); const way = push, line = queue; if (way && seen) { const turn = (q.jam || 0) % 2.4 > 1.2 ? -1 : 1, aim = clamp(q.side + q.dir * Math.sign(way) * turn * Math.min(1, Math.abs(way) * 3) * NEAR, -q.p.wide, q.p.wide); q.off = aim; } else q.off += (q.lane - q.off) * Math.min(1, dt * .15);
          if (!ok && !q.hold) { if (Math.abs(side - q.side) > step * .2 && put(q, i, q.s, side, seen)) { s = q.s; ok = true; } else if (Math.abs(keep(q, s1) - q.side) < .004 && put(q, i, s1, q.side, seen)) { side = q.side; ok = true; } }
          if (!on && ok) { const c = crossing(q.nx, q.nz); if (c && !green(town.may(c), clock, LEFT)) { ok = false; q.hold = true; } }   // nobody steps aside onto the road
          if (!ok && !q.hold && line && !on) q.hold = true;              // behind others who wait for the light
          q.jam = Math.max(0, (q.jam || 0) + (ok || q.hold ? -dt * .5 : dt)); if (!ok && !q.hold && q.jam > (on ? .5 : 4)) { ok = true; s = s1; side = keep(q, s1, dt); put(q, i, s, side, false); }   // no way round: squeeze past
          if (ok && seen && !road.may(x0, z0, q.nx, q.nz, q.tall * .16, q.held || 0)) { ok = false; q.held = (q.held || 0) + dt; if (q.held > (on ? 5 : 12)) { q.dir = -q.dir; q.held = 0; } } else if (q.held > 0) q.held -= dt * .5;
          if (ok) { q.x = q.nx; q.z = q.nz; q.s = s; q.side = side; if (s < 0 || s > q.p.len) { q.dir = s < 0 ? 1 : -1; q.s = clamp(s, 0, q.p.len); q.off = q.lane = -q.lane; } } go = ok && !q.hold; if (q.hold && seen && !on) go = spread(q, i, dt);
        } q.turn = Math.atan2(hx, hz); }
      if (q.busy && q.eye) q.turn = Math.atan2(q.eye[0] - q.x, q.eye[1] - q.z); q.gone = Math.abs(q.x) > 5.92 || Math.abs(q.z) > 3.92; q.y = Y + .003 + (q.up ? 0 : Math.min(ctx.fields.snowAt(clamp(q.x, -5.9, 5.9), clamp(q.z, -3.9, 3.9)), 1.2) * d.lift * .4); if (go && !q.gone && !q.up && q.size > .8) d.prints?.walk(q, q.x, q.z, Math.PI / 2 - (q.face ?? q.turn), GAITS.person, q.tall / 1.75);
    });
    throng.tick(dt);
  }; run.over = over; return run;
}

// ---------- the billboards ----------
export function screenWall(group, d, screens, look = {}) {
  const T = d.T, P = [], V = [], A = [], B = [], I = []; screens.forEach((s, i) => { s.at.forEach((p, k) => { P.push(...p); V.push(k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0); A.push(s.kind, s.first, s.many, s.seed); B.push(s.w, s.h); }); I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(V, 2)); g.setAttribute('aS', new T.Float32BufferAttribute(A, 4)); g.setAttribute('aB', new T.Float32BufferAttribute(B, 2)); g.setIndex(I);
  const blank = document.createElement('canvas'); blank.width = blank.height = 4; const ads = new T.CanvasTexture(blank); ads.flipY = false; ads.colorSpace = 'srgb'; ads.anisotropy = 8; d.trash.push(ads); const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { ads.dispose(); ads.image = im; ads.needsUpdate = true; }; im.src = stored((look.ads || 'ads.jpg'));
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 512; const x = cv.getContext('2d'), live = new T.CanvasTexture(cv); live.flipY = false; live.colorSpace = 'srgb'; live.wrapS = 1000; live.anisotropy = 8; d.trash.push(live);
  const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uNight: d.ctx.uniforms.uNight, t: { value: 0 }, ads: { value: ads }, live: { value: live }, ...(look.uniforms || {}) },
    vertexShader: 'attribute vec4 aS; attribute vec2 aB; varying vec4 s; varying vec2 b, v; varying vec3 wn, wp; void main() { s = aS; b = aB; v = uv; vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${look.head || ''}uniform float uNight, t; uniform sampler2D ads, live; varying vec4 s; varying vec2 b, v; varying vec3 wp;
      float rnd(float n) { return fract(sin(n * 91.7) * 4375.5); }
      vec3 tile(vec4 r, vec2 q) { q = clamp(q, .004, .996); vec2 k = vec2(r.zw) / 2048.; return textureGrad(ads, (r.xy + vec2(q.x, 1. - q.y) * r.zw) / 2048., dFdx(v) * k, dFdy(v) * k).rgb; }
      vec2 fit(vec2 q, float have, float zoom) { float a = b.x / b.y / have; q -= .5; q *= a > 1. ? vec2(1., 1. / a) : vec2(a, 1.); return q / zoom + .5; }
      vec3 wide(float n, vec2 q, float z) { n = mod(n, 16.); return tile(vec4(mod(n, 4.) * 512., floor(n / 4.) * 288., 512., 288.), fit(q, 1.7778, z)); }
      vec3 tall(float n, vec2 q, float z) { n = mod(n, 7.); return tile(vec4(n * 288., 1152., 288., 512.), fit(q, .5625, z)); }
      vec3 ad(float k, float n, vec2 q, float z) { return k < .5 ? wide(n, q, z) : tall(n, q, z); }
      void main() {
        if (abs(wp.x) > 5.96 || abs(wp.z) > 3.96) discard;
        float k = s.x, gain = 1.; vec3 c; float px = fwidth(v.x) * b.x;
        if (k < 1.5) {
          float len = 7. + s.w * 5., q = (t + s.w * 40.) / len, n = floor(q), f = fract(q), in_ = smoothstep(0., .09, f), z = 1.02 + f * .07; float how = floor(rnd(n + s.w * 9.) * 4.);
          float a = s.y + mod(n, s.z) * 3., p = s.y + mod(n - 1., s.z) * 3.; vec3 now = ad(k, a, v, z), old = ad(k, p, v, 1.09);
          float m = how < 1. ? step(1. - in_, v.x) : how < 2. ? step(1. - in_, v.y) : how < 3. ? in_ : step(rnd(floor(v.x * 14.) + floor(v.y * 9.) * 17.), in_); c = mix(old, now, m); c *= 1. + .8 * (1. - smoothstep(0., .05, abs(f - .05))) * step(3., how);
          float sweep = v.x + v.y * .4 - fract(t * .13 + s.w) * 3.; c += c * .3 * smoothstep(.12, 0., abs(sweep)); gain = .95 + uNight * .55;
        } else if (k < 2.5) {
          bool shop = s.y > 1.5; vec4 r = vec4(mod(s.y, 2.) * 1024., shop ? 1856. : 1664., 1024., 192.); float parts = max(1., floor(b.x / b.y / 1.35)); vec2 q = v; if (shop) { q.x = fract((v.x * parts + floor(s.w * 4.)) / 4.); vec2 g2 = vec2(parts / 4., 1.); q = clamp(q, .003, .997); vec2 kk = r.zw / 2048. * g2; c = textureGrad(ads, (r.xy + vec2(q.x, 1. - q.y) * r.zw) / 2048., dFdx(v) * kk, dFdy(v) * kk).rgb; gain = .4 + uNight * .75; }
          else { c = tile(r, fit(q, 5.333, 1.)); float edge = step(.88, abs(v.y - .5) * 2.), on = step(.5, fract(v.x * b.x / .05 - t * 1.6)); c *= 1. + edge * (on * 1.4 - .5); gain = .8 + uNight * .9; }
        } else if (k < 3.5) { vec2 q = vec2(v.x * b.x / b.y * 56. / 2048. + t * .022, (1. - v.y) * 56. / 512.); c = texture2D(live, q).rgb; vec2 e = fract(vec2(v.x * b.x / b.y, v.y) * 22.) - .5; float led = smoothstep(.55, .3, length(e)); c *= mix(1., led * 1.5, smoothstep(.0045, .0015, px)); gain = 1.5 + uNight * 1.6; }
        else if (k < 4.5) { c = texture2D(live, vec2(v.x * 640., 64. + (1. - v.y) * 360.) / vec2(2048., 512.)).rgb; gain = 1. + uNight * .9; }
        ${look.more || ''}else { c = texture2D(live, vec2(700. + v.x * 600., 80. + (1. - v.y) * 280.) / vec2(2048., 512.)).rgb; if (max(c.r, c.g) < .12) discard; c *= .8 + .2 * sin(t * 3. + v.x * 14.); gain = 1.2 + uNight * 2.6; }
        if (k < 1.5) { vec2 e = fract(v * b / .0045) - .5; c *= mix(1., smoothstep(.62, .3, length(e)) * 1.45, smoothstep(.0014, .0004, px)); }   // the lamps in the screen, close up
        float l = dot(c, vec3(.3, .5, .2)); c = max(mix(vec3(l), c, 1.25 + uNight * .3), 0.); c = mix(c, c * c * 1.25, .3 + uNight * .35); c *= gain; float top = max(c.r, max(c.g, c.b)), most = k > 2.5 && k < 3.5 ? 1.9 : k > 4.5 ? 2.2 : 1. + uNight * .07; if (top > most * .7) c *= (most * .7 + (most * .3) * (1. - exp(-(top - most * .7) / (most * .3)))) / top; gl_FragColor = vec4(c, 1.);
      }` })); m.frustumCulled = false; m.name = 'screens'; group.add(m);
  let wait = 0; const draw = look.draw ? () => { look.draw(x); live.needsUpdate = true; } : () => {
    const now = board.now(), clockText = board.time?.() || now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), year = now.getMonth() > 5 ? now.getFullYear() + 1 : now.getFullYear(); x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 512);
    x.font = '700 40px Bahnschrift, "Arial Narrow", Arial, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'left'; const bits = [clockText, [board.temp, board.words].filter(Boolean).join(' '), ...board.lines, 'WELCOME TO TIMES SQUARE'].filter(Boolean).map(s => s.toUpperCase()); let at = 20, i = 0; while (at < 1980 && i < 60) { const s = bits[i % bits.length], w = x.measureText(s).width; if (at + w > 2030) { if (++i > bits.length * 3) break; continue; } x.fillStyle = ['#ffb52e', '#ff5a3c', '#ffe9c0', '#7fe0ff'][i % 4]; x.fillText(s, at, 30); at += w + 26; x.fillStyle = '#ff3a2a'; x.fillText('•', at, 30); at += 40; i++; }
    const q = x.createLinearGradient(0, 64, 640, 424); q.addColorStop(0, '#0b3f8f'); q.addColorStop(1, '#19a0d8'); x.fillStyle = q; x.fillRect(0, 64, 640, 360); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 176px Bahnschrift, Arial, sans-serif'; x.fillText(board.temp || clockText, 320, 200, 600); x.font = '600 58px "Segoe UI", Arial, sans-serif'; x.fillText(board.temp ? board.words || '' : 'New York', 320, 310, 600); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 352, 640, 72); x.fillStyle = '#ffe08a'; x.font = '700 50px Bahnschrift, Arial, sans-serif'; x.fillText(board.temp ? clockText : 'BROADWAY & 7TH AVE', 320, 390, 600);
    x.font = '900 220px "Arial Black", Arial, sans-serif'; x.fillStyle = '#ffd36a'; x.fillText(year, 1000, 226, 580); live.needsUpdate = true;
  }; draw();
  d.tickers.push(dt => { m.material.uniforms.t.value += dt; if ((wait -= dt) < 0) { wait = 5; draw(); } });
}

// ---------- steam from the street ----------
export function vapour(group, d, spots) {
  const T = d.T, n = 14, g = new T.InstancedBufferGeometry(), a = new Float32Array(spots.length * n * 4); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < spots.length * n; i++) a.set([...spots[i % spots.length], i / (spots.length * n) * 7 % 1, (i * .618) % 1], i * 4); g.setAttribute('aP', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = spots.length * n;
  const u = { uNight: d.ctx.uniforms.uNight, uSkyColor: d.ctx.uniforms.uSkyColor, t: { value: 0 }, blow: { value: .3 } }, m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute vec4 aP; uniform float t, blow; varying vec2 v; varying float a; void main() { float f = fract(t * .16 + aP.z); v = position.xy; a = smoothstep(0., .12, f) * pow(1. - f, 1.6); vec3 p = vec3(aP.x + (aP.w - .5) * .05 + f * f * blow + sin(f * 7. + aP.w * 6.) * .02, .165 + f * .34, aP.y + f * f * blow * .3); vec4 q = viewMatrix * vec4(p, 1.); float c = cos(aP.w * 6. + f), s = sin(aP.w * 6. + f); q.xy += mat2(c, s, -s, c) * position.xy * (.02 + f * .1); gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform float uNight; varying vec2 v; varying float a; void main() { float r = length(v); float k = smoothstep(1., 0., r); gl_FragColor = vec4(mix(vec3(.75), vec3(.34, .27, .27), uNight), k * k * a * .3); }' })); m.frustumCulled = false; m.renderOrder = 6; group.add(m); return dt => { u.t.value += dt; u.blow.value = .08 + (d.ctx.world.windEnergy || 0) * .5; };
}

// ---------- the ball, which comes down in the last minute of the year ----------
function party(group, d, [x, y, z]) {
  const T = d.T, g = new T.IcosahedronGeometry(.135, 2), n = g.attributes.position.count, id = new Float32Array(n); for (let i = 0; i < n; i++) id[i] = Math.floor(i / 3); g.setAttribute('id', new T.BufferAttribute(id, 1));
  const u = { uNight: d.ctx.uniforms.uNight, t: { value: 0 } }, m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: 'attribute float id; varying float i; varying vec3 n; void main() { i = id; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uNight, t; varying float i; varying vec3 n; void main() { float r = fract(sin(i * 12.9) * 43758.5), k = pow(.5 + .5 * sin(t * (1.5 + r * 3.) + r * 40.), 6.); vec3 c = .55 + .45 * cos(6.283 * (vec3(0., .33, .67) + t * .07 + i * .004)); gl_FragColor = vec4(mix(vec3(.6, .66, .72) * (.6 + .5 * n.y) + k * .8, c * (.3 + r * .5) * .95 + k * vec3(1.5), max(uNight, .15)), 1.); }' })); m.position.set(x, y + 1.2, z); m.frustumCulled = false; m.castShadow = true; group.add(m); m.name = 'ball';
  const N = 1400, bits = new T.InstancedMesh(new T.PlaneGeometry(.022, .014), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .6 }), N), r = random(3), c = new T.Color(), o = new T.Object3D(), q = [...Array(N)].map((_, i) => { bits.setColorAt(i, c.setHSL(r(), .85, .55)); return [(r() - .5) * 4, r() * 4.5, (r() - .5) * 6, r() * 6]; }); bits.frustumCulled = false; bits.visible = false; group.add(bits);
  d.tickers.push((dt, t) => { u.t.value += dt; m.rotation.y += dt * .25; const now = board.now(), left = (new Date(now.getFullYear() + 1, 0, 1) - now) / 1000, since = (now - new Date(now.getFullYear(), 0, 1)) / 1000, f = left < 60 ? left / 60 : since < 3600 ? 0 : 1; m.position.y = y + .14 + f * 1.1; bits.visible = since < 600; if (bits.visible) { q.forEach((b, i) => { b[1] -= dt * (.16 + i % 7 * .02); if (b[1] < .17) b[1] = 4.6; o.position.set(b[0] + Math.sin(t + b[3]) * .1, b[1], b[2]); o.rotation.set(t * 2 + b[3], b[3], t * 3 + b[3]); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); }); bits.instanceMatrix.needsUpdate = true; } });
}
