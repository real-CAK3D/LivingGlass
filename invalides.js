// The church of the Invalides under its gilded dome, 107 m to the tip of the spire, for the widest view of Paris.
import { hex, area, rect } from './diorama.js';

const { cos, sin, PI, hypot } = Math, SIDES = 24;
/** takes the map's own rough shape away and returns where the church stands and how it is turned */
export function clearDome(q) {
  const [x, z] = q.dome, big = [...q.builds].filter(b => b.ring.some(p => hypot(p[0] - x, p[1] - z) < 90 * q.m)).sort((a, b) => Math.abs(area(b.ring)) - Math.abs(area(a.ring)))[0], turn = big ? rect(big.ring).turn : 0;
  for (const l of [q.builds, q.pieces]) for (let i = l.length; i--;) { const r = l[i].ring, c = r.reduce((t, p) => [t[0] + p[0] / r.length, t[1] + p[1] / r.length], [0, 0]); if (hypot(c[0] - x, c[1] - z) < 34 * q.m && Math.abs(area(r)) < 5200 * q.m * q.m) l.splice(i, 1); }
  return { x, z, turn };
}
export function invalides(q) {
  const { x, z, turn } = q.church, { m, up, solids } = q; if (!q.within(x, z, .08)) return; const y = q.ground(x, z), stone = hex(0xcfc3a6), pale = hex(0xdcd2b8), slate = hex(0x59636f), gold = hex(0xd9a63a), dull = hex(0xc08f35), lit = c => c === gold ? -3 : c === dark || c === slate ? 0 : -6, G = [.85, .41, -6], dark = hex(0x3a3f44), c = cos(turn), s = sin(turn);
  const box = (u, v, h, w, d, tall, col, kind = lit(col)) => solids.box(x + (u * c - v * s) * m, y + h * up, z + (u * s + v * c) * m, w * m, tall * up, d * m, col, turn, kind), tube = (h, r0, r1, tall, col, n = SIDES, u = 0, v = 0) => solids.tube(x + (u * c - v * s) * m, y + h * up, z + (u * s + v * c) * m, r0 * m, r1 * m, tall * up, col, n, lit(col));
  // a square church of two storeys, a pediment on every side
  box(0, 0, -2, 56, 56, 16, stone); box(0, 0, 14, 57.4, 57.4, 1.2, pale); box(0, 0, 15.2, 52, 52, 13, stone); box(0, 0, 28.2, 53.6, 53.6, 1.3, pale); box(0, 0, 29.5, 46, 46, 3, slate);
  for (let f = 0; f < 4; f++) { const k = f % 2, e = f < 2 ? 1 : -1; box(k ? e * 27 : 0, k ? 0 : e * 27, -2, k ? 6 : 22, k ? 22 : 6, 31, stone); box(k ? e * 27 : 0, k ? 0 : e * 27, 29, k ? 7 : 23, k ? 23 : 7, 1.2, pale); for (const i of [-20, -13, 13, 20, -6.5, 0, 6.5]) for (const h of [4, 18]) { const o = Math.abs(i) < 8 ? 30.1 : h > 10 ? 26.1 : 28.1; box(k ? e * o : i, k ? i : e * o, h, k ? .4 : 2.4, k ? 2.4 : .4, 5.5, dark); } }
  // the drum with its ring of columns, the storey above it, and the dome in twelve gilded panels between ribs
  tube(32, 17.5, 17.5, 3, pale); tube(35, 13.6, 13.6, 15, stone); for (let i = 0; i < SIDES; i++) { const a = i / SIDES * 2 * PI; tube(35, .8, .7, 13.6, pale, 6, cos(a) * 15.6, sin(a) * 15.6); if (i % 2) box(cos(a) * 13.5, sin(a) * 13.5, 38, 1.7, 1.7, 7, dark); } tube(48.6, 16.8, 16.8, 1.5, pale); tube(50.1, 13.8, 13.4, 8.4, stone); tube(58.5, 14.5, 14.5, 1, pale);
  const R = h => 13.4 * Math.sqrt(Math.max(0, 1 - (h / 24.5) ** 2.3)), N = 9; for (let i = 0; i < N; i++) { const a = i / N * 23, b = (i + 1) / N * 23, r = R(a), q2 = R(b); for (let k = 0; k < 48; k++) { const t = k / 48 * 2 * PI, t2 = (k + 1) / 48 * 2 * PI, rib = k % 4 === 0, w = rib ? 1.03 : 1, P = (r, t, h) => [x + cos(t) * r * w * m, y + (59.5 + h) * up, z + sin(t) * r * w * m], col = k % 4 === 2 && i > 0 && i < 7 ? dull : gold; solids.quad(P(r, t2, a), P(r, t, a), P(q2, t, b), P(q2, t2, b), col, G, G, G, G); if (rib) for (const e of [t, t2]) { const E = (r, h, o) => [x + cos(e) * r * o * m, y + (59.5 + h) * up, z + sin(e) * r * o * m], q = [E(r, a, .99), E(r, a, 1.03), E(q2, b, 1.03), E(q2, b, .99)]; solids.quad(...(e === t ? q : q.reverse()), dull, G, G, G, G); } } }
  tube(81.5, 5, 4.6, 1.4, gold); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; tube(82.9, .5, .45, 8, gold, 5, cos(a) * 3, sin(a) * 3); } tube(82.9, 2.1, 2.1, 8, dark, 8); tube(90.9, 4, 3.7, 1, gold, 12); tube(91.9, 2.6, .35, 9.6, gold, 12); tube(101.5, .35, .08, 5.5, gold, 6);
  const ring = [[-28, -28], [28, -28], [28, 28], [-28, 28]].map(([u, v]) => [x + (u * c - v * s) * m, z + (u * s + v * c) * m]); q.blocks.push({ ring, h: 107 * up, top: y + 107 * up, eave: y + 29 * up, name: 'Dôme des Invalides', kind: 'monument', tall: 107, m2: 3136, whole: true });
}
