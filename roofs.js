// Real roofs and trees, measured from the air by the USGS laser survey (3DEP lidar, public domain). The owner's own neighborhood only: the files stay beside the server, outside the project.
// Each building has its own metres: u and v along its walls, turned by t from east, heights above its ground.
import { N, Z } from './mapdata.js';
import { hex, lerp } from './diorama.js';
const R = 20037508.342789244, S = 2 * R / N, asked = new Map();
/** The surveyed squares among a list of map squares, or null. */
export async function survey(list) {
  const got = await Promise.all(list.map(([x, y]) => { const k = x + '_' + y; if (!asked.has(k)) asked.set(k, fetch(`/api/roofs?x=${x}&y=${y}`, { signal: AbortSignal.timeout(15000) }).then(r => r.ok ? r.json() : null).then(j => j?.homes ? j : null).catch(() => { asked.delete(k); return null; })); return asked.get(k); }));
  if (!got.some(Boolean)) return null;
  const homes = {}, trees = []; got.forEach((q, i) => { if (!q) return; Object.assign(homes, q.homes); trees.push(q.trees); }); return { homes, trees, whole: got.every(Boolean) };
}
/** survey metres to map squares */
export const square = (x, y) => [(x + R) / S, (R - y) / S];
const BRICK = [hex(0x7d4a3a), hex(0x6d4a40), hex(0x8b8780)], METAL = [hex(0x9a9c9c), hex(0xb7b8b4), hex(0x77797a)];
/** Draws one measured building. at: where [x, z] it stands; y: its ground; m, up: units per metre across and up. Returns the lines along the edge of its roof, for holiday lights. */
export function raiseReal(s, q, [X, Zz], y, m, up, { wall, roof, flat, seed, blank }) {
  const c = Math.cos(q.t), n = Math.sin(q.t), P = (u, v, h) => [X + (u * c - v * n) / 100 * m, y + h / 100 * up, Zz - (u * n + v * c) / 100 * m], lines = [], trim = wall.map(v => Math.min(1, v * .5 + .4));
  const up3 = (a, b, d, w) => { const f = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) > 0; f ? s.tri(a, b, d, roof, w[0], w[1], w[2]) : s.tri(a, d, b, roof, w[0], w[2], w[1]); };
  for (let i = 0; i < q.r.length;) {                                       // each piece of roof is a strip between two rows of points
    const a = q.r[i], b = q.r[i + 1], v0 = q.r[i + 2], v1 = q.r[i + 3], p = []; i += 4; for (let k = 0; k < a + b; k++, i += 2) p.push([q.r[i], k < a ? v0 : v1, q.r[i + 1]]);
    const lo = p[0], hi = p[a + b - 1], far = p[a - 1], gx = a > 1 ? (far[2] - lo[2]) / (far[0] - lo[0] || 1) : b > 1 ? (hi[2] - p[a][2]) / (hi[0] - p[a][0] || 1) : 0, gy = (p[a][2] - lo[2] - gx * (p[a][0] - lo[0])) / (v1 - v0 || 1), level = Math.hypot(gx, gy) < .08;
    const w = p.map(([u, v]) => level || flat ? [u / 100, v / 100, -.25] : Math.abs(gy) >= Math.abs(gx) ? [u / 100, v / 100 * Math.hypot(1, gy) * Math.sign(gy), -.5] : [v / 100, u / 100 * Math.hypot(1, gx) * Math.sign(gx), -.5]), g = p.map(t => P(...t)), t = (i, j, k) => up3(g[i], g[j], g[k], [w[i], w[j], w[k]]);
    for (let k = 0; k < a - 1; k++) t(k, k + 1, a); for (let k = 0; k < b - 1; k++) t(a + k, a + k + 1, a - 1);
  }
  const face = (a, b, d, e, col, w, out) => { const nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); nx * out[0] + nz * out[1] >= 0 ? s.quad(a, b, d, e, col, ...w) : s.quad(b, a, e, d, col, w[1], w[0], w[3], w[2]); };
  let along = 0;
  for (let i = 0; i < q.w.length; i += 8) {
    const [u0, v0, u1, v1, a0, a1, b0, b1] = q.w.slice(i, i + 8), l = Math.hypot(u1 - u0, v1 - v0) / 100; if (l < .02) continue; const outer = !a0 && !a1, d0 = outer ? -12 : a0, d1 = outer ? -12 : a1, k = Math.min(b0, b1), out = [(v1 - v0) * c + (u1 - u0) * n, (v1 - v0) * -n + (u1 - u0) * c].map((v, j) => j ? v : v), o = [out[0], out[1]];
    const z = blank ? 0 : seed, W = (x, h, kind = z) => [along + x, h / 100, kind];
    if (outer) { face(P(u0, v0, d0), P(u1, v1, d1), P(u1, v1, k), P(u0, v0, k), wall, [W(0, d0), W(l, d1), W(l, k), W(0, k)], o); if (Math.abs(b0 - b1) > 1) { const plain = blank ? 0 : -.9; face(P(u0, v0, k), P(u1, v1, k), P(u1, v1, b1), P(u0, v0, b0), wall, [W(0, k, plain), W(l, k, plain), W(l, b1, plain), W(0, b0, plain)], o); } }
    else for (const e of [1, -1]) face(P(u0, v0, d0), P(u1, v1, d1), P(u1, v1, b1), P(u0, v0, b0), wall, [W(0, d0, blank ? 0 : -.9), W(l, d1, blank ? 0 : -.9), W(l, b1, blank ? 0 : -.9), W(0, b0, blank ? 0 : -.9)], [o[0] * e, o[1] * e]);
    along += l;
  }
  for (let i = 0; i < q.f.length; i += 8) { const [u0, v0, u1, v1, a0, a1, b0, b1] = q.f.slice(i, i + 8), o = [(v1 - v0) * c + (u1 - u0) * n, (u1 - u0) * c - (v1 - v0) * n], z = [0, 0, 0]; for (const e of [1, -1]) face(P(u0, v0, a0), P(u1, v1, a1), P(u1, v1, b1 + 2), P(u0, v0, b0 + 2), trim, [z, z, z, z], [o[0] * e, o[1] * e]); if (Math.hypot(u1 - u0, v1 - v0) > 60) lines.push([P(u0, v0, b0 - 6), P(u1, v1, b1 - 6)]); }
  for (let i = 0; i < q.b.length; i += 6) { const [u, v, w, d, b, h] = q.b.slice(i, i + 6), p = P(u, v, b - 40), col = q.p ? BRICK[Math.floor(seed) % 3] : METAL[(i / 6 + Math.floor(seed)) % 3]; s.box(p[0], p[1], p[2], w / 100 * m, (h + 40) / 100 * up, d / 100 * m, col, -q.t); }
  return lines;
}
