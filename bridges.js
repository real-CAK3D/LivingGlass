// Bridges on the real map. The map draws one bridge as many thin lines side by side: two carriageways, a cycle path, two pavements.
// Lines that run together over the same water are gathered here into one deck with a road, kerbs, pavements and parapets, on piers or on arches.
import { clamp, lerp, hex } from './diorama.js';
import { join } from './styles.js';

const rail = c => /rail|transit/.test(c), O3 = [0, 0, 0], shade = (c, k) => c.map(v => v * k);
const middle = l => [...l].sort((a, b) => a - b)[l.length >> 1];

/** a line cut into even steps, with the distance from its start at every step */
function measure(raw, step) {
  const pts = [raw[0]]; for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let q = 1; q <= n; q++) pts.push([lerp(a[0], b[0], q / n), lerp(a[1], b[1], q / n)]); }
  return tidy(pts);
}
function tidy(pts) {
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const side = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  return { pts, s, side, len: s.at(-1) };
}
/** where a spot lies beside a line: off is how far to its side, past tells that the line has already ended there, turn is the way it runs */
function beside(line, [x, z]) {
  let best = null; for (let i = 1; i < line.pts.length; i++) { const a = line.pts[i - 1], b = line.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-12, f = ((x - a[0]) * dx + (z - a[1]) * dz) / l2, t = clamp(f, 0, 1), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (!best || d < best.d) { const l = Math.sqrt(l2); best = { d, off: ((z - a[1]) * dx - (x - a[0]) * dz) / l, past: i === 1 && f < -.02 || i === line.pts.length - 1 && f > 1.02, way: [dx / l, dz / l] }; } }
  return best;
}
/** do two lines run side by side, with little between them? */
function together(a, b, gap) {
  const [p, q] = a.len < b.len ? [a, b] : [b, a]; let seen = 0, good = 0;
  p.pts.forEach((v, i) => { if (Math.abs(v[0]) > 6.4 || Math.abs(v[1]) > 4.4) return; seen++; const n = beside(q, v), w = p.side[i]; if (!n.past && Math.abs(n.way[0] * w[1] - n.way[1] * w[0]) > .97 && Math.abs(n.off) - (a.w + b.w) / 2 < gap) good++; });
  return seen > 0 && good / seen > .6;
}

/** land(x, z): the ground the ends stand on. arches: stone arches in place of girders on piers. known: [{ at: [x, z], wide, arches }] in glass units and metres. reach: how far an end may be carried on over the quay */
export function raiseBridges({ roads, land, wet, within, m, up, solids, stone = hex(0xa9a59b), arches = false, known = [], reach = 0, street = 0, lamps: lit = false, dashes = hex(0xd9b24a) }) {
  const kinds = new Map(), lines = [], step = clamp(4 * m, .012, .06);
  for (const r of roads) if (r.over) { const id = r.c + r.w.toFixed(3) + (r.layer || 0); kinds.has(id) ? kinds.get(id).l.push(r.pts) : kinds.set(id, { r, l: [r.pts] }); }
  for (const { r, l } of kinds.values()) for (const raw of join(l, Math.min(.02, 2.5 * m))) { const q = { ...measure(raw, step), r, w: r.w }; if (q.len > 2 * m && q.pts.some(p => within(...p, 0))) lines.push(q); }
  // which lines belong to one bridge
  const team = lines.map((_, i) => i), sum = lines.map(l => l.w), root = i => { while (team[i] !== i) i = team[i]; return i; };
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) { const a = lines[i], b = lines[j]; if (rail(a.r.c) !== rail(b.r.c) || (a.r.layer || 0) !== (b.r.layer || 0) || root(i) === root(j)) continue; const gap = rail(a.r.c) || /motorway|trunk/.test(a.r.c + b.r.c) ? 2 * m : 7 * m; if (sum[root(i)] + sum[root(j)] > (rail(a.r.c) ? 3.2 * Math.max(a.w, b.w) : 62 * m) || !together(a, b, gap)) continue; const all = sum[root(i)] + sum[root(j)]; team[root(i)] = root(j); sum[root(j)] = all; }   // a railway yard is not one bridge: groups stay as narrow as real decks
  const teams = new Map(); lines.forEach((l, i) => { const k = root(i); teams.has(k) ? teams.get(k).push(l) : teams.set(k, [l]); });

  const decks = [], lamps = [], dark = hex(0x4e4f51), pave = shade(stone, .92);
  for (const list of [...teams.values()].sort((a, b) => rail(a[0].r.c) - rail(b[0].r.c))) {
    const spine = list.reduce((a, b) => b.len > a.len ? b : a), rails = rail(spine.r.c), foot = list.every(l => l.r.c === 'path'); let line = spine, wide, road;
    if (list.length === 1) { wide = spine.w * (foot ? 1.3 : 1.25); road = foot || rails ? null : [-spine.w / 2, spine.w / 2]; }
    else {
      const at = list.map(l => { const o = l.pts.map(p => beside(spine, p)).filter(n => !n.past).map(n => n.off); return [o.length ? middle(o) : 0, l]; });
      const lo = Math.min(...at.map(([o, l]) => o - l.w / 2)), hi = Math.max(...at.map(([o, l]) => o + l.w / 2)), mid = (lo + hi) / 2, cars = at.filter(([, l]) => l.r.cars || l.r.c === 'service');
      line = tidy(spine.pts.map((p, i) => [p[0] + spine.side[i][0] * mid, p[1] + spine.side[i][1] * mid])); wide = hi - lo + 2 * m; road = cars.length && !rails ? [Math.min(...cars.map(([o, l]) => o - l.w / 2)) - mid, Math.max(...cars.map(([o, l]) => o + l.w / 2)) - mid] : null;
    }
    const own = known.find(k => line.pts.some(p => Math.hypot(p[0] - k.at[0], p[1] - k.at[1]) < 25 * m)), wets = line.pts.some(p => wet(...p)), arch = arches && wets && !rails;
    if (own && list.some(l => l.len > 60 * m)) { const k = own.wide * m / wide; if (road) road = road.map(v => clamp(v * Math.max(k, 1), -own.wide * m * .32, own.wide * m * .32)); wide = own.wide * m; }
    if (reach && wets) {                                               // carry both ends on until they stand on the street above the quay
      const on = [...line.pts]; for (const end of [0, 1]) { if (end) on.reverse(); const a = on[0], b = on[Math.min(3, on.length - 1)], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, dx = (a[0] - b[0]) / l * step, dz = (a[1] - b[1]) / l * step; let p = a; for (let n = 0; n * step < reach && (wet(...p) || land(...p) < street); n++) on.unshift(p = [p[0] + dx, p[1] + dz]); if (end) on.reverse(); } line = tidy(on);
    }
    const { pts, s, side, len } = line, dry = p => Math.max(land(...p), .125), ga = dry(pts[0]), gb = dry(pts.at(-1)), over = rails && decks.find(d => !d.rails && pts.filter(p => Math.abs(beside(d, p).off) < d.w / 2 && !beside(d, p).past).length > pts.length * .5);
    const lift = wets ? Math.max(0, .1 + (arch ? 7.9 : len / m < 30 ? 2.4 : 6) * up - Math.min(ga, gb)) + (over ? 6.5 * up : 0) : .8 * up, ramp = arch ? Math.min(20 * m / len, .3) : .2;
    const ys = pts.map((_, i) => { const f = s[i] / len, e = clamp(Math.min(f, 1 - f) / ramp, 0, 1), base = lerp(ga, gb, f); return base + .004 + (arch ? Math.max(0, .1 + 7.9 * up - base) + .4 * up * Math.sin(f * Math.PI) : lift) * e * (2 - e); });
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), W = wide / 2, t = clamp(.4 * m, .003, wide * .07), high = Math.max(1 * up, .005), kerb = .14 * up, thick = Math.max(1.1 * up, .008), top = rails ? hex(0x6a635a) : foot ? pave : dark; if (road) road = [Math.max(road[0], -W + t), Math.min(road[1], W - t)];
    decks.push({ pts, s, side, ys, len, w: wide, road, kerb, rails, wets, foot, known: own, box: [Math.min(...xs) - wide, Math.max(...xs) + wide, Math.min(...zs) - wide, Math.max(...zs) + wide] });

    const spot = q => { let i = 1; while (i < s.length - 1 && s[i] < q) i++; const f = clamp((q - s[i - 1]) / (s[i] - s[i - 1] || 1), 0, 1), a = pts[i - 1], b = pts[i], u = side[i - 1], v = side[i]; return { p: [lerp(a[0], b[0], f), lerp(a[1], b[1], f)], n: [lerp(u[0], v[0], f), lerp(u[1], v[1], f)], y: lerp(ys[i - 1], ys[i], f), t: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
    const P = (o, e, y) => [o.p[0] + o.n[0] * e, y, o.p[1] + o.n[1] * e], here = i => ({ p: pts[i], n: side[i], y: ys[i] });
    /** a strip along the bridge between two offsets */
    const lay = (a, b, e, f, ya, yb, col, k = 0) => solids.quad(P(a, f, a.y + ya), P(b, f, b.y + ya), P(b, e, b.y + yb), P(a, e, a.y + yb), col, [0, 0, k], [0, 0, k], [0, 0, k], [0, 0, k]);
    /** an upright strip along the bridge at one offset */
    const stand = (a, b, e, y0, y1, z0, z1, col) => { const q = [P(a, e, y0), P(b, e, z0), P(b, e, z1), P(a, e, y1)]; solids.quad(...(e < 0 ? q : q.reverse()), col, O3, O3, O3, O3); };
    let pier = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = here(i - 1), b = here(i); if (!within(...a.p, .02) || !within(...b.p, .02)) continue;
      if (road) {
        lay(a, b, road[0], road[1], 0, 0, top); for (const e of [-1, 1]) { const k = e < 0 ? road[0] : road[1], o = e * (W - t); if (Math.abs(o - k) < .3 * m) continue; lay(a, b, Math.min(k, o), Math.max(k, o), kerb, kerb, pave); stand(a, b, k, a.y, a.y + kerb, b.y, b.y + kerb, shade(stone, 1.05)); }
        if (road[1] - road[0] > 6.5 * m && i % 2) { const c = (road[0] + road[1]) / 2; lay(a, b, c - .1 * m, c + .1 * m, .05 * m, .05 * m, dashes); }
      } else lay(a, b, -W + t, W - t, 0, 0, top);
      for (const e of [-1, 1]) {
        stand(a, b, e * W, a.y - thick, a.y + high, b.y - thick, b.y + high, stone); stand(a, b, e * (W - t), a.y + high, a.y, b.y + high, b.y, stone); lay(a, b, Math.min(e * W, e * (W - t)), Math.max(e * W, e * (W - t)), high, high, shade(stone, 1.08));
        if (arch) { const o = e * (W + .3 * m); stand(a, b, o, a.y - .5 * up, a.y - .1 * up, b.y - .5 * up, b.y - .1 * up, shade(stone, 1.1)); lay(a, b, Math.min(o, e * W), Math.max(o, e * W), -.1 * up, -.1 * up, shade(stone, 1.1)); lay(a, b, Math.min(o, e * W), Math.max(o, e * W), -.5 * up, -.5 * up, shade(stone, .7)); }
      }
      lay(a, b, -W, W, -thick, -thick, shade(stone, .6));
      if (!arch && wets && len > 34 * m && (pier += s[i] - s[i - 1]) > 28 * m && len - s[i] > 12 * m) { pier = 0; const turn = Math.atan2(b.p[1] - a.p[1], b.p[0] - a.p[0]); if (wet(...b.p)) solids.box(b.p[0], -.25, b.p[1], 3.2 * m, b.y - thick + .25, wide * .96, shade(stone, .9), turn); }
      if (over && i % 3 === 0) for (const e of [-1, 1]) { const q = P(b, e * W * .8, 0), y = b.y - 6.5 * up; solids.tube(q[0], y, q[2], .3 * m, .3 * m, 6.5 * up - thick, shade(stone, .7), 6); }
    }

    if (arch) {
      let s0 = -1, s1 = 0; for (let q = 0; q <= len; q += 1.5 * m) if (wet(...spot(q).p)) { if (s0 < 0) s0 = q; s1 = q; }
      const full = s1 - s0, odd = Math.max(1, Math.round(full / (30 * m))), n = own?.arches || (odd % 2 ? odd : odd + 1), pw = n > 1 ? 3.2 * m : 0, bay = full / n, spring = .1 + 1.3 * up, fit = 14, bend = Math.PI / 3.1; decks.at(-1).arches = [];
      const wall = (a, b, ya, yb, col = stone) => { for (const e of [-1, 1]) stand(a, b, e * W, ya, a.y - thick * .9, yb, b.y - thick * .9, col); };
      const ok = o => within(...o.p, .02);
      for (let k = 0; k < n; k++) {
        const a0 = s0 + k * bay + (k ? pw / 2 : 0), a1 = s0 + (k + 1) * bay - (k < n - 1 ? pw / 2 : 0), crown = Math.min(...[0, .5, 1].map(f => spot(lerp(a0, a1, f)).y)) - thick - .5 * up, arc = f => spring + (crown - spring) * (Math.cos((f * 2 - 1) * bend) - Math.cos(bend)) / (1 - Math.cos(bend)); decks.at(-1).arches.push({ s: (a0 + a1) / 2, wide: a1 - a0, clear: crown, ...spot((a0 + a1) / 2) });
        for (let i = 0; i < fit; i++) { const f = i / fit, g = (i + 1) / fit, a = spot(lerp(a0, a1, f)), b = spot(lerp(a0, a1, g)), y = arc(f), z = arc(g); if (!ok(a) || !ok(b)) continue; wall(a, b, y, z); solids.quad(P(a, -W, y), P(b, -W, z), P(b, W, z), P(a, W, y), shade(stone, .62), O3, O3, O3, O3);
          for (const e of [-1, 1]) { const o = e * (W + .12 * m), d = 1 * up, cut = i % 2 ? 1.04 : .93; stand(a, b, o, y, Math.min(y + d, a.y - thick), z, Math.min(z + d, b.y - thick), shade(stone, cut)); } }
        if (k) {                                                       // the pier, with a rounded nose up and down the stream
          const c = spot(s0 + k * bay), a = spot(s0 + k * bay - pw / 2), b = spot(s0 + k * bay + pw / 2); if (!ok(a) || !ok(b)) continue; wall(a, b, spring - .05, spring - .05); solids.box(c.p[0], -.3, c.p[1], pw, spring + .3 + .01, wide, shade(stone, .85), c.t);
          for (const e of [-1, 1]) { const q = P(c, e * W, 0); solids.tube(q[0], -.3, q[2], pw * .62, pw * .62, spring + .3 + 1.6 * up, shade(stone, .88), 10); solids.tube(q[0], spring + 1.6 * up, q[2], pw * .7, pw * .7, .3 * up, shade(stone, 1.05), 10); solids.tube(q[0], spring + 1.9 * up, q[2], pw * .62, pw * .1, 1 * up, stone, 10); }
        }
      }
      for (const [q0, q1] of [[0, s0], [s1, len]]) { const n2 = Math.max(1, Math.ceil((q1 - q0) / step)); for (let i = 0; i < n2; i++) { const a = spot(lerp(q0, q1, i / n2)), b = spot(lerp(q0, q1, (i + 1) / n2)); if (ok(a) && ok(b)) wall(a, b, .1 - 3 * up, .1 - 3 * up); } }
      for (const q of [s0, s1]) { const a = spot(q); if (ok(a)) solids.quad(P(a, -W, -.2), P(a, W, -.2), P(a, W, a.y - thick), P(a, -W, a.y - thick), shade(stone, .75), O3, O3, O3, O3); }
      if (own?.statues) for (const q of [Math.max(0, s0 - 9 * m), Math.min(len, s1 + 9 * m)]) for (const e of [-1, 1]) statue(solids, spot(q), P(spot(q), e * (W + 1.4 * m), 0), m, up, stone);
    }
    if (lit && !rails && len > 25 * m) for (let q = 11 * m, k = 0; q < len; q += 24 * m, k++) { const o = spot(q); if (within(...o.p, .05)) for (const e of [-1, 1]) { const v = P(o, e * (W - t - .6 * m), o.y + (road ? kerb : 0)); lamps.push([v[0], v[1], v[2]]); } }
  }
  /** how high the deck is over a spot, or far below when there is none */
  const deck = (x, z) => { let y = -9; for (const q of decks) { if (x < q.box[0] || x > q.box[1] || z < q.box[2] || z > q.box[3]) continue; for (let i = 1; i < q.pts.length; i++) { const a = q.pts[i - 1], b = q.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1), off = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (off < q.w * .5) { const n = q.side[i], e = (x - a[0]) * n[0] + (z - a[1]) * n[1], h = lerp(q.ys[i - 1], q.ys[i], t) + (q.road && (e < q.road[0] || e > q.road[1]) ? q.kerb : 0); if (h > y) y = h; } } } return y; };
  return { decks, deck, lamps };
}
/** a warrior leading his horse, on a tall block at the end of the bridge */
function statue(s, o, [x, , z], m, up, stone) {
  const t = o.t, c = Math.cos(t), q = Math.sin(t), at = (a, b) => [x + (a * c - b * q) * m, z + (a * q + b * c) * m], y = o.y, B = (a, b, h, w, tall, d, k = 1, turn = 0) => { const [X, Z] = at(a, b); s.box(X, y + h * up, Z, w * m, tall * up, d * m, shade(stone, k), t + turn); };
  B(0, 0, -8, 5, 8, 2.6, .95); B(0, 0, 0, 4.4, 3.4, 2.2); B(0, 0, 3.4, 4.9, .4, 2.7, 1.08); B(.1, -.35, 5.1, 2.1, 1, .75); B(-.95, -.35, 5.2, .5, .95, .8, .97); B(1.2, -.35, 5.8, .5, 1.1, .42, 1, .1); B(1.55, -.35, 6.65, .8, .36, .3); for (const [a, b] of [[-.95, -.6], [-.95, -.1], [1, -.6], [1.05, -.1]]) B(a, b, 3.8, .2, 1.4, .2, .9); B(-1.3, -.35, 4.6, .14, 1.1, .14, .85);
  const [X, Z] = at(1.2, .55); s.tube(X, y + 3.8 * up, Z, .2 * m, .26 * m, .9 * up, stone, 7); s.tube(X, y + 4.7 * up, Z, .26 * m, .3 * m, .65 * up, stone, 7); s.tube(X, y + 5.38 * up, Z, .13 * m, .12 * m, .28 * up, stone, 7);
}
