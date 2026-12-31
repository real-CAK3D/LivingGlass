// Bridges on the real map. The map draws one bridge as many thin lines side by side: two carriageways, a cycle path, two pavements.
// Lines that run together over the same water are gathered here into one deck with a road, kerbs, pavements and parapets, on piers or on arches.
import { clamp, lerp, hex } from './diorama.js';
import { join } from './styles.js';
import { Studio, cast } from './sculpt.js';

const rail = c => /rail|transit/.test(c), O3 = [0, 0, 0], shade = (c, k) => c.map(v => v * k);
const middle = l => [...l].sort((a, b) => a - b)[l.length >> 1];

/** a line cut into even steps, with the distance from its start at every step */
function measure(raw, step) {
  const pts = [raw[0]]; for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let q = 1; q <= n; q++) pts.push([lerp(a[0], b[0], q / n), lerp(a[1], b[1], q / n)]); }
  return tidy(pts);
}
/** a line that turns round and runs back over itself is cut where it turns, and what lies on top of another part is left out */
function onward(pts, m) {
  const runs = []; let run = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 2], b = pts[i - 1], c = pts[i]; if (a) { const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], l = Math.hypot(...u) * Math.hypot(...v); if (l && (u[0] * v[0] + u[1] * v[1]) / l < -.94) { runs.push(run); run = [b]; } } run.push(c); } runs.push(run); if (runs.length < 2) return [pts];
  const kept = []; for (const r of runs.sort((a, b) => measured(b) - measured(a))) { const on = p => kept.some(k => { const n = beside({ pts: k }, p); return n && n.d < m; }), t = r.slice(1).flatMap((p, i) => [.25, .75].map(f => [lerp(r[i][0], p[0], f), lerp(r[i][1], p[1], f)])); if (!kept.length || t.filter(p => !on(p)).length > t.length * .25) kept.push(r); }
  return kept;
}
const measured = pts => pts.reduce((n, p, i) => i ? n + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);
function tidy(pts) {
  pts = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-5 || i === 1 && pts.length < 3);   // two points on one spot have no direction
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

/** a way up, from 0 to 1: it eases in and out and is nowhere steeper than STEEP times the average */
const STEEP = 1 / .85, climb = f => f <= 0 ? 0 : f >= 1 ? 1 : f < .15 ? STEEP * f * f / .3 : f > .85 ? 1 - STEEP * (1 - f) ** 2 / .3 : STEEP * (f - .075);
/** land(x, z): the ground the ends stand on. level(x, z): the ground as it is seen. roadEdge(x, z, test): how far a spot is from the nearest carriageway. arches: stone arches in place of girders on piers. known: [{ at: [x, z], wide, arches }] in glass units and metres. reach: how far an end may be carried on over the quay */
export function raiseBridges({ roads, land, wet, within, m, up, solids, stone = hex(0xa9a59b), arches = false, known = [], reach = 0, street = 0, lamps: lit = false, dashes = hex(0xd9b24a), level = land, roadEdge = () => 9, carver = null }) {
  const X_ = 5.985, Z_ = 3.985, out = p => Math.abs(p[0]) > X_ || Math.abs(p[1]) > Z_, studio = carver && new Studio(carver.T, carver.bodies);
  const kinds = new Map(), lines = [], step = clamp(4 * m, .012, .06);
  for (const r of roads) if (r.over) { const id = r.c + r.w.toFixed(3) + (r.layer || 0); kinds.has(id) ? kinds.get(id).l.push(r.pts) : kinds.set(id, { r, l: [r.pts] }); }
  for (const { r, l } of kinds.values()) for (const raw of join(l, Math.min(.02, 2.5 * m)).flatMap(l => onward(l, m))) { const q = { ...measure(raw, step), r, w: r.w }; if (q.len > 2 * m && q.pts.some(p => within(...p, 0))) lines.push(q); }
  // which lines belong to one bridge
  const team = lines.map((_, i) => i), sum = lines.map(l => l.w), root = i => { while (team[i] !== i) i = team[i]; return i; };
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) { const a = lines[i], b = lines[j]; if (rail(a.r.c) !== rail(b.r.c) || (a.r.layer || 0) !== (b.r.layer || 0) || root(i) === root(j)) continue; const gap = rail(a.r.c) || /motorway|trunk/.test(a.r.c + b.r.c) ? 2 * m : 7 * m; if (sum[root(i)] + sum[root(j)] > (rail(a.r.c) ? 3.2 * Math.max(a.w, b.w) : 62 * m) || !together(a, b, gap)) continue; const all = sum[root(i)] + sum[root(j)]; team[root(i)] = root(j); sum[root(j)] = all; }   // a railway yard is not one bridge: groups stay as narrow as real decks
  const teams = new Map(); lines.forEach((l, i) => { const k = root(i); teams.has(k) ? teams.get(k).push(l) : teams.set(k, [l]); });

  const decks = [], jobs = [], lamps = [], dark = hex(0x4e4f51), pave = shade(stone, .92);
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
    if (wets) {                                               // carry both ends on until they stand on the street above the quay
      const on = [...line.pts]; for (const end of [0, 1]) { if (end) on.reverse(); const a = on[0], b = on[Math.min(3, on.length - 1)], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, dx = (a[0] - b[0]) / l * step, dz = (a[1] - b[1]) / l * step; let p = a; for (let n = 0; n * step < (reach || 15 * m) && (wet(...p) || land(...p) < street); n++) on.unshift(p = [p[0] + dx, p[1] + dz]); if (end) on.reverse(); } line = tidy(on);
    }
    const { pts, s, side, len } = line, dry = p => Math.max(street || rails || wet(...p) ? land(...p) : clamp(level(...p), land(...p) - 3 * up, land(...p)), .11), ga = dry(pts[0]), gb = dry(pts.at(-1)), over = rails && decks.find(d => !d.rails && pts.filter(p => Math.abs(beside(d, p).off) < d.w / 2 && !beside(d, p).past).length > pts.length * .5);
    // a road climbs 8 in 100 at most, a railway 4: where a bridge is too short for that it stays lower
    const top_ = .1 + (own?.high ?? 7.9) * up, lift = arch ? Math.max(0, top_ - Math.min(ga, gb)) + .4 * up : wets ? Math.max(0, .1 + (len / m < 30 ? 2.4 : 6) * up - Math.min(ga, gb)) + (over ? 6.5 * up : 0) : .8 * up, most = (rails ? over ? .06 : .04 : foot ? .1 : .08) * up / m, ramp = clamp(lift * STEEP / most, Math.min(arch ? 20 * m : .2 * len, len / 2), len / 2), part = Math.min(1, ramp * most / (lift * STEEP || 1e-9));
    const ys = pts.map((_, i) => { const f = s[i] / len, e = climb(Math.min(s[i], len - s[i]) / ramp) * part, base = lerp(ga, gb, f); return base + .004 + (arch ? Math.max(0, top_ - base) + .4 * up * Math.sin(f * Math.PI) : lift) * e; });
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), W = wide / 2, t = clamp(.4 * m, .003, wide * .07), high = Math.max(1 * up, .005), kerb = .14 * up, thick = Math.max((own?.steel ? .8 : 1.1) * up, own?.steel ? .003 : .008), top = rails ? hex(0x6a635a) : foot ? pave : dark; if (road) road = [Math.max(road[0], -W + t), Math.min(road[1], W - t)];
    decks.push({ pts, s, side, ys, len, w: wide, road, kerb, rails, wets, foot, known: own, box: [Math.min(...xs) - wide, Math.max(...xs) + wide, Math.min(...zs) - wide, Math.max(...zs) + wide] });
    jobs.push({ me: decks.at(-1), pts, s, side, ys, len, W, t, high, kerb, thick, top, road, foot, rails, wets, arch, over, own, wide });
  }
  /** does another carriageway run through this spot at about this height? */
  const meets = (p, y, me) => decks.some(q => { if (q === me || p[0] < q.box[0] || p[0] > q.box[1] || p[1] < q.box[2] || p[1] > q.box[3]) return false; const n = beside(q, p); if (n.past) return false; const o = n.off, [lo, hi] = q.road || [-q.w / 2, q.w / 2]; if (o < lo - .3 * m || o > hi + .3 * m || n.d > Math.max(-lo, hi) + .3 * m) return false; let d = 9; q.pts.forEach((v, i) => { const l = Math.hypot(v[0] - p[0], v[1] - p[1]); if (l < d) { d = l; n.y = q.ys[i]; } }); return Math.abs(n.y - y) < 1.8 * up + .002; }) || roadEdge(p[0], p[1], e => !e.r.over) < .25 * m && Math.abs(level(...p) - y) < 1.8 * up + .002;
  /** one low arch of steel, as at Pont Alexandre III: fifteen ribs side by side, thin posts up to the road, and a tall pylon with a gilded group at each corner */
  const steel = ({ s0, s1, spot, P, stand, lay, W, thick, spring, own, me, out, raw, wall }) => {
    const mid = (s0 + s1) / 2, half = Math.min(own.span * m / 2, (s1 - s0) / 2), a0 = mid - half, a1 = mid + half, grey = hex(0x8f9a94), gold = hex(0xe0ad42), crown = spot(mid).y - thick - .25 * up, base = Math.min(spring, crown - own.rise * up), arc = f => base + (crown - base) * (1 - (2 * f - 1) ** 2), n = 40, ribs = 15; me.arches.push({ s: mid, wide: half * 2, clear: crown, ...spot(mid) });
    const rib = (e, y0, y1, z0, z1, a, b, col) => { const q = [P(a, e, y0), P(b, e, z0), P(b, e, z1), P(a, e, y1)]; solids.quad(...q, col, O3, O3, O3, O3); solids.quad(...q.reverse(), col, O3, O3, O3, O3); };
    for (let i = 0; i < n; i++) { const f = i / n, g = (i + 1) / n, a = spot(lerp(a0, a1, f)), b = spot(lerp(a0, a1, g)); if (out(a.p) || out(b.p)) continue; const y = arc(f), z = arc(g), d = 1.1 * up;
      for (let k = 0; k < ribs; k++) { const e = lerp(-W * .97, W * .97, k / (ribs - 1)); rib(e, y - d, y, z - d, z, a, b, k === 0 || k === ribs - 1 ? grey : shade(grey, .7)); }
      for (const e of [-1, 1]) { const o = e * W * 1.004; stand(a, b, o, y - .16 * up, y + .02 * up, z - .16 * up, z + .02 * up, gold); if (a.y - thick - y > .3 * up) { const p = spot(lerp(a0, a1, f + .12 / n)); rib(e * W * .97, y, a.y - thick, y, a.y - thick, a, p, grey); } stand(a, b, e * (W + .15 * m), a.y - thick - .5 * up, a.y - thick + .3 * up, b.y - thick - .5 * up, b.y - thick + .3 * up, i % 4 ? shade(grey, 1.15) : gold); } }
    for (const [q0, q1] of [[s0, a0], [a1, s1]]) if (q1 - q0 > .5 * m) { const k = Math.max(1, Math.ceil((q1 - q0) / step)); for (let i = 0; i < k; i++) { const a = spot(lerp(q0, q1, i / k)), b = spot(lerp(q0, q1, (i + 1) / k)); wall(a, b, -.2, -.2); } }
    for (const [q, e] of [[a0, -1], [a1, 1]]) { const a = spot(q), v = [P(a, -W, -.2), P(a, W, -.2), P(a, W, a.y - thick), P(a, -W, a.y - thick)]; solids.quad(...(e < 0 ? v : v.reverse()), shade(stone, .75), O3, O3, O3, O3); }
    for (const [q, w] of [[a0 - 7 * m, 1], [a1 + 7 * m, -1]]) for (const e of [-1, 1]) {
      const o = spot(q), c = raw(o, e * (W + 1.6 * m)), y = o.y; if (!within(...c, .05)) continue; const box = (h, w_, tall, d, col = stone) => solids.box(c[0], y + h * up, c[1], w_ * m, tall * up, d * m, col, o.t); box(-9, 7.4, 9, 6.6, shade(stone, .95)); box(0, 6.6, 2.6, 5.8); box(2.6, 4.4, 10.4, 3.8); box(13, 6.4, .9, 5.6, shade(stone, 1.08)); box(13.9, 5.2, 1.6, 4.4); box(15.5, 5.8, .5, 5, shade(stone, 1.08));
      const cs = Math.cos(o.t), sn = Math.sin(o.t); for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = c[0] + (i * 2.6 * cs - j * 2.2 * sn) * m, z = c[1] + (i * 2.6 * sn + j * 2.2 * cs) * m; solids.tube(x, y + 2.6 * up, z, .42 * m, .36 * m, 10.4 * up, shade(stone, 1.06), 8); solids.tube(x, y + 12.2 * up, z, .38 * m, .55 * m, .8 * up, gold, 8); }
      if (studio) { const look = o.t + (w > 0 ? Math.PI : 0) + e * w * .25, p = (a, b) => [c[0] + (a * Math.cos(look) - b * Math.sin(look)) * m, c[1] + (a * Math.sin(look) + b * Math.cos(look)) * m], [hx, hz] = p(-.3, .5), [fx, fz] = p(.3, -.9); set(solids, studio.horse('rear'), hx, y + 16 * up, hz, 2.5 * m, look, gold); set(solids, studio.figure(1, FAME), fx, y + 16 * up, fz, 3.6 * m, look, gold); }
    }
  };
  for (const { me, pts, s, side, ys, len, W, t, high, kerb, thick, top, road, foot, rails, wets, arch, over, own, wide } of jobs) {

    const spot = q => { let i = 1; while (i < s.length - 1 && s[i] < q) i++; const f = clamp((q - s[i - 1]) / (s[i] - s[i - 1] || 1), 0, 1), a = pts[i - 1], b = pts[i], u = side[i - 1], v = side[i]; return { p: [lerp(a[0], b[0], f), lerp(a[1], b[1], f)], n: [lerp(u[0], v[0], f), lerp(u[1], v[1], f)], y: lerp(ys[i - 1], ys[i], f), t: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
    const P = (o, e, y) => [clamp(o.p[0] + o.n[0] * e, -X_, X_), y, clamp(o.p[1] + o.n[1] * e, -Z_, Z_)], raw = (o, e) => [o.p[0] + o.n[0] * e, o.p[1] + o.n[1] * e], here = i => ({ p: pts[i], n: side[i], y: ys[i] });
    /** a strip along the bridge between two offsets */
    const lay = (a, b, e, f, ya, yb, col, k = 0) => solids.quad(P(a, f, a.y + ya), P(b, f, b.y + ya), P(b, e, b.y + yb), P(a, e, a.y + yb), col, [0, 0, k], [0, 0, k], [0, 0, k], [0, 0, k]);
    /** an upright strip along the bridge at one offset */
    const stand = (a, b, e, y0, y1, z0, z1, col) => { const q = [P(a, e, y0), P(b, e, z0), P(b, e, z1), P(a, e, y1)]; solids.quad(...(e < 0 ? q : q.reverse()), col, O3, O3, O3, O3); };
    // where a side has a wall: not across another street, not on the glass, and no short bits left standing in between
    const bare = [-1, 1].map(e => { const no = pts.map((_, i) => { const p = raw(here(i), e * W); return out(p) || meets(p, ys[i], me) || pts.some(v => Math.hypot(v[0] - p[0], v[1] - p[1]) < W * .82); }), gap = no.map((v, i) => i > 0 && (v || no[i - 1])); for (let i = 1; i < gap.length;) { if (gap[i]) { i++; continue; } let j = i; while (j < gap.length && !gap[j]) j++; if ((i > 1 || j < gap.length) && s[j - 1] - s[i - 1] < 14 * m) gap.fill(true, i, j); i = j; } return gap; });
    let pier = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = here(i - 1), b = here(i); if (out(a.p) && out(b.p)) continue;
      if (road) {
        lay(a, b, road[0], road[1], 0, 0, top); for (const e of [-1, 1]) { const k = e < 0 ? road[0] : road[1], o = e * (W - t); if (Math.abs(o - k) < .3 * m) continue; lay(a, b, Math.min(k, o), Math.max(k, o), kerb, kerb, pave); stand(a, b, k, a.y, a.y + kerb, b.y, b.y + kerb, shade(stone, 1.05)); }
        if (road[1] - road[0] > 6.5 * m && i % 2 && !meets(a.p, a.y, me) && !meets(b.p, b.y, me)) { const c = (road[0] + road[1]) / 2; lay(a, b, c - .1 * m, c + .1 * m, .05 * m, .05 * m, dashes); }
      } else lay(a, b, -W + t, W - t, 0, 0, top);
      for (const e of [-1, 1]) {
        const A = raw(a, e * W), B = raw(b, e * W), n = raw(a, e * (W + .5 * m)), low = Math.min(level(...n), a.y - thick);
        if (!arch && !wet(...n) && a.y - thick - low < 2.6 * up && (Math.min(s[i], len - s[i - 1]) < 9 * m || roadEdge(n[0], n[1], q => !q.r.over) > 0)) { const lo2 = Math.min(level(...raw(b, e * (W + .5 * m))), b.y - thick); stand(a, b, e * W, low - .02, a.y - thick, lo2 - .02, b.y - thick, shade(stone, .85)); }   // near its ends it stands on a bank, not in the air
        if (bare[e < 0 ? 0 : 1][i]) { stand(a, b, e * W, a.y - thick, a.y, b.y - thick, b.y, shade(stone, .8)); continue; }   // no wall across another street, and none on the glass
        stand(a, b, e * W, a.y - thick, a.y + high, b.y - thick, b.y + high, stone); stand(a, b, e * (W - t), a.y + high, a.y, b.y + high, b.y, stone); lay(a, b, Math.min(e * W, e * (W - t)), Math.max(e * W, e * (W - t)), high, high, shade(stone, 1.08));
        if (arch) { const o = e * (W + .3 * m); stand(a, b, o, a.y - .5 * up, a.y - .1 * up, b.y - .5 * up, b.y - .1 * up, shade(stone, 1.1)); lay(a, b, Math.min(o, e * W), Math.max(o, e * W), -.1 * up, -.1 * up, shade(stone, 1.1)); lay(a, b, Math.min(o, e * W), Math.max(o, e * W), -.5 * up, -.5 * up, shade(stone, .7)); }
      }
      lay(a, b, -W, W, -thick, -thick, shade(stone, .6));
      for (const [o, end, dir] of [[a, i === 1, 1], [b, i === pts.length - 1, -1]]) if (end || out(o.p)) { const foot_ = e => end && !out(o.p) && !wet(...raw(o, e)) ? Math.min(level(...raw(o, e)), o.y - thick) - .02 : o.y - thick, q = [P(o, -W, foot_(-W)), P(o, W, foot_(W)), P(o, W, o.y), P(o, -W, o.y)]; solids.quad(...(dir > 0 ? q : q.reverse()), shade(stone, .8), O3, O3, O3, O3); }   // closed at both ends, and where the glass cuts it
      if (!arch && wets && len > 34 * m && (pier += s[i] - s[i - 1]) > 28 * m && len - s[i] > 12 * m) { pier = 0; const turn = Math.atan2(b.p[1] - a.p[1], b.p[0] - a.p[0]); if (wet(...b.p) && !out(b.p)) { let e0 = W * .96, e1 = W * .96; while (e0 > 0 && out(raw(b, -e0))) e0 -= m; while (e1 > 0 && out(raw(b, e1))) e1 -= m; const c = raw(b, (e1 - e0) / 2); solids.box(c[0], -.25, c[1], 3.2 * m, b.y - thick + .25, e0 + e1, shade(stone, .9), turn); } }
      if (over && i % 3 === 0) for (const e of [-1, 1]) { const q = P(b, e * W * .8, 0), y = b.y - 6.5 * up; if (out(raw(b, e * W * .8))) continue; solids.tube(q[0], y, q[2], .3 * m, .3 * m, 6.5 * up - thick, shade(stone, .7), 6); }
    }

    if (arch) {
      let s0 = -1, s1 = 0; for (let q = 0; q <= len; q += 1.5 * m) if (wet(...spot(q).p)) { if (s0 < 0) s0 = q; s1 = q; }
      const full = s1 - s0, odd = Math.max(1, Math.round(full / (30 * m))), n = own?.arches || (odd % 2 ? odd : odd + 1), pw = n > 1 ? 3.2 * m : 0, bay = full / n, spring = .1 + 1.3 * up, fit = 14, bend = Math.PI / 3.1; me.arches = [];
      const wall = (a, b, ya, yb, col = stone) => { for (const e of [-1, 1]) stand(a, b, e * W, ya, a.y - thick * .9, yb, b.y - thick * .9, col); };
      const ok = o => within(...o.p, 0);
      for (let k = 0; k < n; k++) {
        if (own?.steel) { steel({ s0, s1, spot, P, stand, lay, W, thick, spring, own, me, out, raw, wall }); break; }
        const a0 = s0 + k * bay + (k ? pw / 2 : 0), a1 = s0 + (k + 1) * bay - (k < n - 1 ? pw / 2 : 0), crown = Math.min(...[0, .5, 1].map(f => spot(lerp(a0, a1, f)).y)) - thick - .5 * up, arc = f => spring + (crown - spring) * (Math.cos((f * 2 - 1) * bend) - Math.cos(bend)) / (1 - Math.cos(bend)); me.arches.push({ s: (a0 + a1) / 2, wide: a1 - a0, clear: crown, ...spot((a0 + a1) / 2) });
        for (let i = 0; i < fit; i++) { const f = i / fit, g = (i + 1) / fit, a = spot(lerp(a0, a1, f)), b = spot(lerp(a0, a1, g)), y = arc(f), z = arc(g); if (!ok(a) || !ok(b)) continue; wall(a, b, y, z); solids.quad(P(a, -W, y), P(b, -W, z), P(b, W, z), P(a, W, y), shade(stone, .62), O3, O3, O3, O3);
          for (const e of [-1, 1]) { const o = e * (W + .12 * m), d = 1 * up, cut = i % 2 ? 1.04 : .93; stand(a, b, o, y, Math.min(y + d, a.y - thick), z, Math.min(z + d, b.y - thick), shade(stone, cut)); } }
        if (k) {                                                       // the pier, with a rounded nose up and down the stream
          const c = spot(s0 + k * bay), a = spot(s0 + k * bay - pw / 2), b = spot(s0 + k * bay + pw / 2); if (!ok(a) || !ok(b) || out(raw(c, W)) || out(raw(c, -W))) continue; wall(a, b, spring - .05, spring - .05); solids.box(c.p[0], -.3, c.p[1], pw, spring + .3 + .01, wide, shade(stone, .85), c.t);
          for (const e of [-1, 1]) { const q = P(c, e * W, 0); solids.tube(q[0], -.3, q[2], pw * .62, pw * .62, spring + .3 + 1.6 * up, shade(stone, .88), 10); solids.tube(q[0], spring + 1.6 * up, q[2], pw * .7, pw * .7, .3 * up, shade(stone, 1.05), 10); solids.tube(q[0], spring + 1.9 * up, q[2], pw * .62, pw * .1, 1 * up, stone, 10); }
        }
      }
      for (const [q0, q1] of [[0, s0], [s1, len]]) { const n2 = Math.max(1, Math.ceil((q1 - q0) / step)); for (let i = 0; i < n2; i++) { const a = spot(lerp(q0, q1, i / n2)), b = spot(lerp(q0, q1, (i + 1) / n2)); if (ok(a) && ok(b)) wall(a, b, .1 - 3 * up, .1 - 3 * up); } }
      for (const q of [s0, s1]) { const a = spot(q); if (ok(a)) solids.quad(P(a, -W, -.2), P(a, W, -.2), P(a, W, a.y - thick), P(a, -W, a.y - thick), shade(stone, .75), O3, O3, O3, O3); }
      if (own?.statues) for (const q of [Math.max(0, s0 - 9 * m), Math.min(len, s1 + 9 * m)]) for (const e of [-1, 1]) { const o = spot(q), p = raw(o, e * (W + 1.4 * m)); if (within(...p, .06)) statue(solids, studio, o, p, m, up, stone, q < len / 2 ? 1 : -1); }
    }
    if (lit && !rails && len > 25 * m) for (let q = 11 * m, k = 0; q < len; q += 24 * m, k++) { const o = spot(q); if (within(...o.p, .05)) for (const e of [-1, 1]) { const v = P(o, e * (W - t - .6 * m), o.y + (road ? kerb : 0)); if (!within(v[0], v[2], .03) || meets([v[0], v[2]], o.y, me)) continue; lamps.push([v[0], v[1], v[2]]); } }
  }
  /** how high the deck is over a spot, or far below when there is none */
  const deck = (x, z) => { let y = -9; for (const q of decks) { if (x < q.box[0] || x > q.box[1] || z < q.box[2] || z > q.box[3]) continue; for (let i = 1; i < q.pts.length; i++) { const a = q.pts[i - 1], b = q.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1), off = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (off < q.w * .5) { const n = q.side[i], e = (x - a[0]) * n[0] + (z - a[1]) * n[1], h = lerp(q.ys[i - 1], q.ys[i], t) + (q.road && (e < q.road[0] || e > q.road[1]) ? q.kerb : 0); if (h > y) y = h; } } } return y; };
  return { decks, deck, lamps };
}
/** a body of clay set down on the glass. turn: which way it looks */
const set = (s, clay, x, y, z, h, turn, col) => { const c = Math.cos(turn), q = Math.sin(turn); cast(s, clay, { at: [0, 0, 0], h }, (a, b, o) => [x + c * o + q * a, y + b, z + q * o - c * a], (a, b, o) => [c * o + q * a, b, q * o - c * a], col, -6); };
/** a warrior leading his horse, on a tall block at the end of the bridge. way: 1 looks back along the bridge, -1 on */
function statue(s, studio, o, [x, z], m, up, stone, way) {
  const t = o.t, c = Math.cos(t), q = Math.sin(t), y = o.y, B = (h, w, tall, d, k = 1) => s.box(x, y + h * up, z, w * m, tall * up, d * m, shade(stone, k), t);
  B(-8, 5, 8, 2.6, .95); B(0, 4.4, 3.4, 2.2); B(3.4, 4.9, .4, 2.7, 1.08); if (!studio) return; const look = t + (way > 0 ? Math.PI : 0), at = (a, b) => [x + (a * c - b * q) * m * -way, z + (a * q + b * c) * m * -way];
  const [hx, hz] = at(-.1, .35), [mx, mz] = at(.95, -.45); set(s, studio.horse('walk'), hx, y + 3.8 * up, hz, 2 * m, look, stone); set(s, studio.figure(way > 0 ? 8 : 0, WARRIOR), mx, y + 3.8 * up, mz, 2.75 * m, look, shade(stone, 1.06));
}
const WARRIOR = { helmet: true, cuirass: true, cloak: .62, spine: 2, look: -22, aR: [22, 14, 60, 0], aL: [34, 26, 70, 10], lR: [18, 12, 0, 3], lL: [-14, 9, 5, 3], shield: { size: .2 } }, FAME = { gown: .95, blow: 1.6, hair: true, wings: .7, raise: 64, spine: 4, nod: -8, aR: [20, 140, 14, 0], aL: [70, 24, 30, 0], lR: [26, 20, 0, 4], lL: [-22, 14, 10, 4], horn: false };
