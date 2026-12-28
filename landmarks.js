// Real landmark shapes: open maps describe famous buildings in pieces, each with its own height, roof shape and colour.
import { area, rect, hex } from './diorama.js';
const NAMES = { white: 0xf4f2ec, black: 0x1c1c1e, grey: 0x8c8c8c, gray: 0x8c8c8c, red: 0x9c3a2e, brown: 0x6e4b34, green: 0x5d7f63, blue: 0x4a6785, yellow: 0xd8bd6a, beige: 0xd9ccb0, silver: 0xb8bcc0, gold: 0xc9a13c };
const colour = v => { if (!v) return null; const m = /^#([0-9a-f]{6})$/i.exec(v), s = /^#([0-9a-f]{3})$/i.exec(v); const n = m ? parseInt(m[1], 16) : s ? parseInt([...s[1]].map(c => c + c).join(''), 16) : NAMES[String(v).toLowerCase()]; return n == null ? null : hex(n); };
const STUFF = { metal: 0x8d9296, stone: 0xcfc4ad, sandstone: 0xd0b98d, limestone: 0xd8cfb8, marble: 0xeeeae0, brick: 0x8f4f3c, concrete: 0xaaa9a4, glass: 0x7d95a6, wood: 0x7a5b3f, plaster: 0xe0d8c8, copper: 0x6f9c86, slate: 0x4c5258, roof_tiles: 0x9a5540, gravel: 0x8f8c86 };
const POINTED = /^(pyramidal|cone|conical|dome|onion|round|skillion)$/;

/** What the map says about how a building or one of its pieces looks. */
export const look = p => ({
  id: p.id, of: p.building_id, parts: !!+p.has_parts || p.has_parts === true, shape: p.roof_shape || '', rise: +p.roof_height || 0, facing: p.roof_direction == null ? null : +p.roof_direction,
  wall: colour(p.facade_color) || (STUFF[p.facade_material] != null ? hex(STUFF[p.facade_material]) : null), roof: colour(p.roof_color) || (STUFF[p.roof_material] != null ? hex(STUFF[p.roof_material]) : null), stuff: p.facade_material || '',
});
export const special = l => POINTED.test(l.shape);

/** Walls from y0 up, with the roof's top at y1. rise: how much of that is roof. */
export function shaped(s, ring, y0, y1, rise, l, wall, roof, up, seed) {
  if (area(ring) > 0) ring = [...ring].reverse();
  const n = ring.length; rise = Math.min(rise, y1 - y0); const lo = y1 - rise; let cx = 0, cz = 0; const A = area(ring) || 1e-9;
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], k = a[0] * b[1] - b[0] * a[1]; cx += (a[0] + b[0]) * k; cz += (a[1] + b[1]) * k; }
  let twice = 0; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; twice += a[0] * b[1] - b[0] * a[1]; } if (Math.abs(twice) < 1e-9) return; cx /= 3 * twice; cz /= 3 * twice;
  const each = fn => { for (let i = 0; i < n; i++) fn(ring[i], ring[(i + 1) % n]); }, walls = top => { if (top - y0 > 1e-4) s.prism(ring, y0, top, wall, null, seed ? up : 0, seed); };
  if (rise < 1e-4 || !l.shape || l.shape === 'flat') return s.prism(ring, y0, y1, wall, roof, up, seed);
  if (l.shape === 'skillion') {
    const o = rect(ring), t = l.facing == null ? o.turn + Math.PI / 2 : 0, dx = l.facing == null ? Math.cos(t) : Math.sin(l.facing * Math.PI / 180), dz = l.facing == null ? Math.sin(t) : -Math.cos(l.facing * Math.PI / 180), q = ring.map(p => p[0] * dx + p[1] * dz), a = Math.min(...q), b = Math.max(...q), H = p => y1 - rise * (p[0] * dx + p[1] * dz - a) / (b - a || 1);
    each((p, r) => s.quad([p[0], y0, p[1]], [r[0], y0, r[1]], [r[0], H(r), r[1]], [p[0], H(p), p[1]], wall));
    const at = s.p.length; s.cap(ring, [], 0, roof); const m = Math.hypot(rise, b - a) || 1, N = [dx * rise / m, (b - a) / m, dz * rise / m]; for (let i = at; i < s.p.length; i += 3) { s.p[i + 1] = H([s.p[i], s.p[i + 2]]); s.n[i] = N[0]; s.n[i + 1] = N[1]; s.n[i + 2] = N[2]; } return;
  }
  walls(lo);
  if (/^(dome|onion)$/.test(l.shape)) {
    const steps = 9, fat = l.shape === 'onion', P = (p, i) => { const f = i / steps, k = fat ? (f < .35 ? 1 + .16 * Math.sin(f / .35 * Math.PI) : (1 - (f - .35) / .65) ** 1.35) : Math.cos(f * Math.PI / 2), y = fat ? f : Math.sin(f * Math.PI / 2); return [cx + (p[0] - cx) * k, lo + rise * y, cz + (p[1] - cz) * k]; };
    for (let i = 0; i < steps; i++) each((a, b) => i === steps - 1 ? s.tri(P(a, i), P(b, i), [cx, y1, cz], roof) : s.quad(P(a, i), P(b, i), P(b, i + 1), P(a, i + 1), roof)); return;
  }
  if (/^(pyramidal|cone|conical)$/.test(l.shape)) return each((a, b) => s.tri([a[0], lo, a[1]], [b[0], lo, b[1]], [cx, y1, cz], roof));
  // gabled, hipped, round and the rest: every edge leans up to a ridge along the long side
  const o = rect(ring), c = Math.cos(o.turn), q = Math.sin(o.turn), long = o.w >= o.d, half = Math.max(0, (long ? o.w : o.d) / 2 - (/^(gabled|round|saltbox|gambrel)$/.test(l.shape) ? 0 : (long ? o.d : o.w) / 2)), ux = long ? c : -q, uz = long ? q : c, R = p => { const t = Math.max(-half, Math.min(half, (p[0] - o.x) * ux + (p[1] - o.z) * uz)); return [o.x + ux * t, y1, o.z + uz * t]; };
  each((a, b) => { const u = R(a), v = R(b), e = Math.abs((b[0] - a[0]) * ux + (b[1] - a[1]) * uz) < Math.hypot(b[0] - a[0], b[1] - a[1]) * .3 && half > 0, col = e ? wall : roof; Math.hypot(u[0] - v[0], u[2] - v[2]) < 1e-5 ? s.tri([a[0], lo, a[1]], [b[0], lo, b[1]], u, col) : s.quad([a[0], lo, a[1]], [b[0], lo, b[1]], v, u, col); });
}
