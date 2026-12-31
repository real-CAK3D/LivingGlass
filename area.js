// Your own area, built from open map data and aerial photos. Returns a description for diorama.js.
import { models } from './wild.js';
import { plantCanopy } from './canopy.js';
import { homeFor, tame } from './homes.js';
import { ownHomes, raise } from './dwelling.js';
import { survey, square, raiseReal } from './roofs.js';
import { raiseShop, Shop } from './shop.js';
import { W, D, Solid, clamp, lerp, random, hex, pick, clip, area, rect, fbm, noise } from './diorama.js';
import { N, Z, get, readTile, pmtile, overture, aerial, fromSpace, relief, readPhoto, plantCrowns } from './mapdata.js';
import { Index, findPlaces, findStreets, hangSigns, showSigns, hangLights, holidays } from './names.js';
import { look, shaped, special } from './landmarks.js';
import { styled, join, inset } from './styles.js';
import { raiseBridges } from './bridges.js';
import { quays, buildQuays } from './seine.js';
import { candelabra } from './parisian.js';
import { GRASS, WOOD, PAVED, WALLS, ROOFS, BLOCKS, FLAT, px, pz, path, fill, strokeRoads, box, sampler, inside, kindOf, carve } from './places.js';

const WIDE = { motorway: 20, trunk: 16, primary: 14, secondary: 12, tertiary: 10, minor: 8, service: 4.5, track: 3, path: 1.8, rail: 3.5, transit: 3 };
export const SIZES = { block: ['Block', 320, 1.15], area: ['Neighborhood', 950, 1.3], town: ['Town', 3000, 2] };
const PAINTS = [0xe9e5da, 0xd9d2c3, 0xcfc4b4, 0xb8a78c, 0x9fb0b8, 0x8b9a86, 0xc7b58f, 0xa65f47, 0x93503c, 0xb7685a, 0xe2ddd2, 0x7f8d99].map(hex), WHITE = hex(0xe8e5dc), WOODEN = hex(0x6b5139);
const patient = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(() => ok(null), ms))]).catch(e => { console.warn('[area] going on without one source:', e?.message || e); return null; });

/** Splits a house footprint into a main block and wings, each a rectangle in glass units, for pitched roofs that meet like real ones. */
function wings(ring, m) {
  const o = rect(ring), c = Math.cos(o.turn), s = Math.sin(o.turn), step = Math.max(o.w / 30, .5 * m), nx = Math.max(3, Math.round(o.w / step)), nz = Math.max(3, Math.round(o.d / step)), sx = o.w / nx, sz = o.d / nz, on = new Uint8Array(nx * nz); let total = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = (i + .5) * sx - o.w / 2, b = (j + .5) * sz - o.d / 2; if (inside([o.x + a * c - b * s, o.z + a * s + b * c], ring)) { on[j * nx + i] = 1; total++; } }
  const out = []; let left = total;
  for (let n = 0; n < 4 && left > total * .07; n++) {
    const high = new Int16Array(nx); let best = null;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { high[i] = on[j * nx + i] ? high[i] + 1 : 0; let low = 1e4; for (let k = i; k >= 0 && high[k]; k--) { low = Math.min(low, high[k]); const q = low * (i - k + 1); if (!best || q > best.q) best = { q, a: k, b: i + 1, c: j + 1 - low, d: j + 1 }; } }
    if (!best || best.q < total * .05) break;
    for (let j = best.c; j < best.d; j++) for (let i = best.a; i < best.b; i++) on[j * nx + i] = 0; left -= best.q;
    const r = { a: best.a * sx - o.w / 2, b: best.b * sx - o.w / 2, c: best.c * sz - o.d / 2, d: best.d * sz - o.d / 2 }; if (Math.min(r.b - r.a, r.d - r.c) < 1.3 * m) continue; r.along = r.b - r.a >= r.d - r.c;
    if (out.length) { const M = out[0], mx = (M.a + M.b) / 2, mz = (M.c + M.d) / 2, e = sx * 1.5; if (r.a >= M.b - e) { r.a = mx; r.along = true; } else if (r.b <= M.a + e) { r.b = mx; r.along = true; } else if (r.c >= M.d - e) { r.c = mz; r.along = false; } else if (r.d <= M.c + e) { r.d = mz; r.along = false; } }
    out.push(r);
  }
  return left > total * .3 ? null : out.map(r => { const a = (r.a + r.b) / 2, b = (r.c + r.d) / 2, w = r.b - r.a, d = r.d - r.c; return { x: o.x + a * c - b * s, z: o.z + a * s + b * c, w: r.along ? w : d, d: r.along ? d : w, turn: o.turn + (r.along ? 0 : Math.PI / 2) }; });
}

export async function myArea(place, size, quality, tell = () => {}) {
  const S = styled(place.style, size), across = S?.across || SIZES[size][1], tall = S?.tall || SIZES[size][2], U = W / across, T = tall, rnd = random(11), close = size !== 'town';
  const cx = (place.lon + 180) / 360 * N, s = Math.sin(place.lat * Math.PI / 180), cy = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N;
  const mpt = 40075016.7 * Math.cos(place.lat * Math.PI / 180) / N, k = mpt * U, rx = W / 2 / k, ry = D / 2 / k, us = place.lat > 24 && place.lat < 50 && place.lon > -125.5 && place.lon < -66;   // k: glass units per map square
  const list = []; for (let y = Math.floor(cy - ry); y <= Math.floor(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.floor(cx + rx); x++) list.push([x, y]);
  tell('Getting the maps and photos…');
  // Every source is asked for whole map squares about 2 km wide, so the exact spot stays on the device.
  const PW = { block: 900, area: 1300, town: 1500 }[size], PH = Math.round(PW * 2 / 3), pm = across / PW, theme = async (name, lim) => { const url = await overture(name), t = await Promise.all(list.map(([x, y]) => pmtile(url, Z, (x + N) % N, y))), seen = new Set(); return t.filter(q => q && !seen.has(q.z + '/' + q.x + '/' + q.y) && seen.add(q.z + '/' + q.x + '/' + q.y)); };
  const info = JSON.parse(new TextDecoder().decode(await get('https://tiles.openfreemap.org/planet', { keep: false })));
  const space_ = S?.space && place.of ? patient(fromSpace(list, { x0: cx - rx, x1: cx + rx, y0: cy - ry, y1: cy + ry }, PW, PH), 30000) : null;
  const [tiles, hillsAt, homes, things, shops, photo] = await Promise.all([
    Promise.all(list.map(async ([x, y]) => ({ z: Z, x, y, l: readTile(new Uint8Array(await get(info.tiles[0].replace('{z}', Z).replace('{x}', (x + N) % N).replace('{y}', y)))) }))),
    patient(relief(list, us, size === 'block' ? 1024 : 512), 30000), patient(theme('buildings'), 40000), close ? patient(theme('base'), 40000) : null, patient(theme('places'), 30000),
    us && !S?.wild ? patient(aerial(list, { x0: cx - rx, x1: cx + rx, y0: cy - ry, y1: cy + ry }, PW, PH, { block: 16, area: 15, town: 14 }[size]), 45000) : null]);
  const real_ = us && (await ownHomes()).length ? await survey(list) : null;   // measured roofs and trees, where the owner has them
  tell('Finding trees, roofs and driveways…'); await new Promise(ok => setTimeout(ok, 30));
  const seen = photo && readPhoto(photo, pm), space = await space_;
  if (seen) { const sum = [0, 0, 0]; let n = 0; for (let i = 0; i < seen.hard.length; i += 7) if (seen.hard[i]) { n++; for (let c = 0; c < 3; c++) sum[c] += photo.rgb[i * 4 + c]; } if (n > 300) { const grey = (sum[0] + sum[1] + sum[2]) / 3, by = [1.03, 1, .95].map((v, c) => clamp(v * grey / sum[c], .75, 1.3)); for (let i = 0; i < photo.rgb.length; i += 4) for (let c = 0; c < 3; c++) photo.rgb[i + c] *= by[c]; } }
  const spotAt = (x, z) => clamp(Math.floor((z / D + .5) * PH), 0, PH - 1) * PW + clamp(Math.floor((x / W + .5) * PW), 0, PW - 1), hardAt = (x, z) => !seen || seen.hard[spotAt(x, z)] === 1;

  // hills
  const GX = S?.wild ? 289 : size === 'block' ? 193 : 129, GZ = S?.wild ? 193 : size === 'block' ? 129 : 87; let grid = new Float32Array(GX * GZ);
  if (hillsAt) for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) grid[j * GX + i] = hillsAt.at(cx + (i / (GX - 1) - .5) * W / k, cy + (j / (GZ - 1) - .5) * D / k);
  for (let n = 0; n < (S?.wild ? size === 'town' ? 5 : 1 : 2); n++) grid = grid.map((_, q) => { const i = q % GX, j = (q - i) / GX; let t = 0, c = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (i + a >= 0 && i + a < GX && j + b >= 0 && j + b < GZ) { t += grid[(j + b) * GX + i + a]; c++; } return t / c; });
  if (S?.sea) grid = grid.map(v => Math.max(v, S.sea));   // the height data also covers the sea floor, far below
  const lo = grid.reduce((a, b) => Math.min(a, b)), hi = grid.reduce((a, b) => Math.max(a, b)), rise = Math.min(U * tall, (S?.wild ? 3.4 : 1.7) / Math.max(hi - lo, .01));
  const hills0 = (x, z) => { const u = clamp((x / W + .5) * (GX - 1), 0, GX - 1.001), v = clamp((z / D + .5) * (GZ - 1), 0, GZ - 1.001), i = Math.floor(u), j = Math.floor(v), q = j * GX + i; return .12 + (lerp(lerp(grid[q], grid[q + 1], u - i), lerp(grid[q + GX], grid[q + GX + 1], u - i), v - j) - lo) * rise; }, hills = !S?.steps || !close ? hills0 : (x, z) => { const y = hills0(x, z), q = S.steps[size] * rise, t = y / q, f = t - Math.floor(t), a = clamp(1.6 - Math.hypot(x, z) * across / 12 / 210, 0, 1); return lerp(y, q * (Math.floor(t) + clamp((f - .72) / .28, 0, 1)), a); };   // terraces cut into the slope

  // everything on the maps, turned into glass units
  const roads = [], water = [], land = [], builds = [], streams = [], pools = [], courts = [], lots = [], pieces = [], poles = [], wires = [], lamps = [], cross = [], signals = [], stops = [], mappedTrees = [];
  const within = (x, z, e = .06) => Math.abs(x) < 6 - e && Math.abs(z) < 4 - e, near = r => { for (let i = 0; i < r.length; i++) { const a = r[i], b = r[Math.min(i + 1, r.length - 1)]; if (Math.max(a[0], b[0]) > -6.4 && Math.min(a[0], b[0]) < 6.4 && Math.max(a[1], b[1]) > -4.4 && Math.min(a[1], b[1]) < 4.4) return true; } return false; };
  const reader = t => (name, fn) => { const l = t.l[name], q = 2 ** (Z - t.z); if (l) for (const f of l.features) fn(f, f.parts.map(r => r.map(([x, y]) => [((t.x + x / l.extent) * q - cx) * k, ((t.y + y / l.extent) * q - cy) * k])), l.extent); };
  const addBuilding = (f, r, e, h, out = builds) => f.parts.forEach((p, i) => { if (area(p) <= 0) return; let x = 0, y = 0; for (const q of p) { x += q[0] / p.length; y += q[1] / p.length; } if (x < 0 || y < 0 || x >= e || y >= e) return; const cut = clip(r[i], -5.93, -3.93, 5.93, 3.93); if (cut.length > 2) out.push({ look: look(f.props), ring: cut, whole: cut.length === r[i].length, h, low: +(f.props.render_min_height ?? f.props.min_height) || 0, kind: `${f.props.subtype || ''}/${f.props.class || ''}`, name: f.props['@name'] || '' }); });
  for (const t of homes || []) reader(t)('building', (f, r, e) => { if (f.type === 3 && !f.props.is_underground) addBuilding(f, r, e, +f.props.height || (+f.props.num_floors ? f.props.num_floors * 3.2 + .8 : 0)); });
  for (const t of homes || []) reader(t)('building_part', (f, r, e) => { if (f.type === 3 && !f.props.is_underground) addBuilding(f, r, e, +f.props.height || (+f.props.num_floors ? f.props.num_floors * 3.2 + .8 : 0), pieces); });
  const spot = (lat, lon) => { const q = Math.sin(lat * Math.PI / 180); return [((lon + 180) / 360 * N - cx) * k, ((.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * N - cy) * k]; }, Q = { size, m: U, up: U * T, T, big: { block: 1, area: 1.25, town: 2.6 }[size], where: spot, within, builds, pieces }; S?.prepare?.(Q);
  const made3d = new Map(); for (const q of pieces) if (q.look.of && q.h) made3d.has(q.look.of) ? made3d.get(q.look.of).push(q) : made3d.set(q.look.of, [q]);
  if (place.auto && size === 'block') { const spot = builds.filter(b => inside([0, 0], b.ring)), high = Math.max(0, ...spot.map(b => b.h), ...spot.flatMap(b => (made3d.get(b.look.id) || []).map(q => q.h))); if (high * U * T > 5) return myArea(place, 'area', quality, tell); }   // a very tall landmark needs more room
  const full = builds.length > 0;
  for (const t of tiles) {
    const each = reader(t);
    each('landuse', (f, r) => { const c = f.props.class; if (f.type === 3 && !(S?.base && !/cemetery|pitch|stadium|playground|zoo|recreation|grass|theme|track/.test(c))) land.push([r, /commercial|industrial|retail|railway|parking|garages|bus_station/.test(c) ? PAVED : /quarry|military/.test(c) ? '#9a8a6d' : GRASS]); });
    each('landcover', (f, r) => { if (f.type === 3) land.push([r, { wood: WOOD, farmland: 'rgba(118,112,58,.5)', sand: '#cdb88a', rock: '#84807a', ice: '#dfe8ee', wetland: '#3f7a45' }[f.props.class] || GRASS]); });
    each('park', (f, r) => { if (f.type === 3) land.push([r, GRASS]); });
    each('water', (f, r) => { if (f.type !== 3) return; let one = null; for (const q of r) { if (!one || area(q) * area(one[0]) > 0) (f.props.class === 'swimming_pool' ? pools : water).push(one = [q]); else one.push(q); } });   // one entry on the map can hold a river and a fountain far away from it
    each('waterway', (f, r) => { if (f.type === 2 && f.props.brunnel !== 'tunnel') r.filter(near).forEach(p => streams.push([p, ({ river: 14, canal: 9, stream: 3 }[f.props.class] || 2) * U])); });
    each('transportation', (f, r) => {
      if (f.type !== 2 || f.props.brunnel === 'tunnel') return; const c = f.props.class.replace(/_construction/, ''), m = WIDE[c]; if (!m || size === 'town' && c === 'path') return;
      const drive = !/path|track|rail|transit/.test(c), w = Math.max(m * (f.props.ramp ? .6 : 1) * U * (size === 'town' ? 1.5 : 1), .012);
      for (const pts of r) if (near(pts)) roads.push({ pts, w, c, m, over: f.props.brunnel === 'bridge', cars: drive && c !== 'service' && !S?.noCars, lamps: drive && !/service|motorway/.test(c), walk: !seen && close && /minor|tertiary|secondary|primary/.test(c), curb: close && drive && c !== 'service', stripe: m >= 10 && drive, color: c === 'path' ? '#a89a80' : c === 'track' ? '#8d7a5c' : /rail|transit/.test(c) ? '#6b6158' : undefined });
    });
    if (!full) each('building', (f, r, e) => { if (f.type === 3 && !f.props.hide_3d) addBuilding(f, r, e, +f.props.render_height === 5 ? 0 : +f.props.render_height || 0); });
  }
  for (const t of things || []) {
    const each = reader(t), tag = f => { try { return JSON.parse(f.props.source_tags || '{}'); } catch { return {}; } };
    each('infrastructure', (f, r) => { const c = f.props.class, [p] = r[0] || []; if (!p) return;
      if (f.type === 1) { if (within(...p)) ({ power_pole: poles, street_lamp: lamps, crossing: cross, traffic_signals: signals, stop: stops }[c])?.push(p); }
      else if (f.type === 2 && /minor_line|power_line/.test(c)) r.filter(near).forEach(q => wires.push(q)); else if (f.type === 3 && c === 'parking') r.forEach(q => { if (area(q) && near(q)) lots.push(q); }); });
    each('land', (f, r) => { if (f.type === 1 && f.props.class === 'tree' && within(...r[0][0])) mappedTrees.push(r[0][0]); });
    each('water', (f, r) => { if (f.type === 3 && f.props.class === 'swimming_pool') pools.push(r); });
    each('land_use', (f, r) => { const sport = tag(f).sport; if (f.type === 3 && /tennis|basketball|pickleball/.test(sport || '')) courts.push([r[0], /basket/.test(sport) ? '#7d5a4a' : '#3f6f7a']); });
  }
  S?.streets?.(Q, roads); roads.sort((a, b) => a.m - b.m);
  const nearest = (x, z, test = () => true) => { let best = null; for (const r of roads) if (test(r)) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1), px_ = a[0] + dx * t, pz_ = a[1] + dz * t, d = Math.hypot(px_ - x, pz_ - z); if (!best || d < best.d) best = { d, x: px_, z: pz_, t: Math.atan2(dz, dx), w: r.w }; } return best; };
  const drivable = r => r.cars, lanes = new Map(), LANE = .12, laneKey = (i, j) => i * 4096 + j;
  for (const r of roads) if (!/path|track/.test(r.c)) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], e = r.w / 2 + .06, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9, s = { r, a, b, l, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }; if (!near([a, b])) continue; for (let p = Math.floor((Math.max(-6.2, Math.min(a[0], b[0]) - e)) / LANE); p <= Math.floor(Math.min(6.2, Math.max(a[0], b[0]) + e) / LANE); p++) for (let q = Math.floor((Math.max(-4.2, Math.min(a[1], b[1]) - e)) / LANE); q <= Math.floor(Math.min(4.2, Math.max(a[1], b[1]) + e) / LANE); q++) { const n = laneKey(p, q); lanes.has(n) ? lanes.get(n).push(s) : lanes.set(n, [s]); } }
  /** how far a spot is from the edge of the nearest carriageway: below 0 it is on one, and 9 means there is none near */
  const roadEdge = (x, z, test) => { let best = 9; for (const s of lanes.get(laneKey(Math.floor(x / LANE), Math.floor(z / LANE))) || []) { if (test && !test(s)) continue; const t = clamp((x - s.a[0]) * s.dx + (z - s.a[1]) * s.dz, 0, s.l), d = Math.hypot(s.a[0] + s.dx * t - x, s.a[1] + s.dz * t - z) - s.r.w / 2; if (d < best) best = d; } return best; };
  // painted lines are white, but yellow in North America, and they stop where another street comes in
  const yellow = place.lat > 14 && place.lon < -50 && place.lon > -170; for (const r of roads) { if (!r.stripe) continue; r.line = yellow ? undefined : '#d6d4cc'; r.marks = []; let run = []; const step = 3 * U, end = () => { if (run.length > 2) r.marks.push(run); run = []; }; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, n = Math.max(1, Math.ceil(l / step)); for (let q = 0; q < n; q++) { const x = lerp(a[0], b[0], q / n), z = lerp(a[1], b[1], q / n); if (roadEdge(x, z, s => s.r !== r && !s.r.over === !r.over && Math.abs(s.dx * dz - s.dz * dx) > .3) < 2 * U) end(); else run.push([x, z]); } } end(); }

  // Water sits at one level in the glass, so real lakes and rivers are cut down to it. Little ponds up on hills are painted instead.
  const ponds = water.filter(r => Math.abs(area(r[0] || [])) < (S?.quay && !S.wet ? S.river ? 1 : .5 : .12) && r[0]?.length && (S?.quay && !S.wet || hills(...r[0][0]) > .45)), lakes = water.filter(r => !ponds.includes(r) && r[0]?.length);
  const wide = streams.filter(q => q[1] > .07 && size !== 'block' || q[1] > .3), thin = streams.filter(q => !wide.includes(q)), lines = (g, w, h, set, c) => { g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; for (const [p, m] of set) { g.lineWidth = Math.max(m * w / W, 1.5); g.beginPath(); path(g, w, h, p); g.stroke(); } };
  const wetSpot = sampler((g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); lakes.forEach(r => fill(g, w, h, r, '#fff')); lines(g, w, h, wide, '#fff'); }), wet = (x, z) => wetSpot(x, z)[0] > 128;
  const cut = lakes.length || wide.length ? carve(hills, wet, S?.river ? .13 : .4, S?.quay ? .035 : S?.coast ? .16 : .45) : hills, flat = (S?.level?.(Q) || []).map(([x, z, r, h]) => [x, z, r, h ? hills(x, z) + h : hills(x, z)]);
  const shaped0 = flat.length ? (x, z) => { let y = cut(x, z); if (y > .1) for (const [a, b, r, h] of flat) { const l = clamp((1.5 - Math.hypot(x - a, z - b) / r) * 2, 0, 1); y = lerp(y, Math.max(h, .13), l * l * (3 - 2 * l)); } return y; } : cut, banks = S?.stone && lakes.length ? quays({ rings: lakes.filter(r => Math.abs(area(r[0])) > .1).flat(), wet, roads, land: shaped0, m: U, up: U * T, close }) : null, ground = banks ? banks.ground(shaped0) : shaped0; Object.assign(Q, { ground, wet, roads, nearest, roadEdge, close, houses: [], lineColor: yellow ? undefined : 0xd6d4cc });

  // Many places have streets on the map but no houses yet: fill those in and say so.
  let made = 0; const mapped = builds.length;
  const streets = roads.filter(r => r.c === 'minor'), len = streets.reduce((n, r) => { for (let i = 1; i < r.pts.length; i++) if (within(...r.pts[i], 0) || within(...r.pts[i - 1], 0)) n += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]) / U; return n; }, 0), km2 = across * across * 2 / 3 / 1e6;
  if (!S && len / 1000 / km2 > 4 && mapped < len / 60) {
    const busy = sampler((g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); strokeRoads(g, w, h, roads.map(r => ({ ...r, walk: false, stripe: false, curb: false, color: '#fff', w: r.w * 1.3 }))); water.forEach(r => fill(g, w, h, r, '#fff')); builds.forEach(b => fill(g, w, h, [b.ring], '#fff')); });
    const step = 25 * U, taken = new Map(), key = (x, z) => Math.floor(x / step) + ',' + Math.floor(z / step), most = quality.pick(1500, 2500, 3500);
    for (const r of streets) for (let i = 1; i < r.pts.length; i++) {
      const [a, b] = [r.pts[i - 1], r.pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let q = step * .6; q < l; q += step) for (const side of [-1, 1]) {
        const off = side * (r.w / 2 + (14 + rnd() * 3) * U), x = lerp(a[0], b[0], q / l) - Math.sin(t) * off, z = lerp(a[1], b[1], q / l) + Math.cos(t) * off, ring = box(x, z, (12 + rnd() * 5) * U, (8.5 + rnd() * 3) * U, t);
        if (Math.abs(x) > 5.7 || Math.abs(z) > 3.7 || made >= most || [[x, z], ...ring].some(p => busy(...p)[0] > 100)) continue;
        let hit = false; for (let dx = -1; dx < 2; dx++) for (let dz = -1; dz < 2; dz++) for (const p of taken.get(key(x + dx * step, z + dz * step)) || []) if (Math.hypot(p[0] - x, p[1] - z) < step * .85) hit = true;
        if (hit) continue; const c = key(x, z); taken.has(c) ? taken.get(c).push([x, z]) : taken.set(c, [[x, z]]); builds.push({ ring, whole: true, h: 0, low: 0, kind: '', made: true }); made++;
      }
    }
  }

  // ---------- buildings ----------
  const budget = { n: quality.pick(1500, 9000, 16000) }, solids = Q.solids = new Solid(), blocks = Q.blocks = [], eaves = [], houses = [], dwell = [], homesMost = size === 'block' ? quality.pick(24, 60, 110) : quality.pick(0, 40, 80), m = U, up = U * T;
  const roofFrom = ring => {                                          // the real roof colour, read from the photo between any overhanging trees
    if (!seen) return null; const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), got = [];
    for (let i = 0; i < 90 && got.length < 40; i++) { const x = lerp(a, b, rnd()), z = lerp(c, d, rnd()); if (!inside([x, z], ring)) continue; const q = spotAt(x, z); if (seen.veg[q] < .08) got.push(q); }
    if (got.length < 8) return null; got.sort((x, y) => seen.lum[x] - seen.lum[y]); const q = got.slice(got.length >> 1, Math.ceil(got.length * .8)), col = [0, 1, 2].map(n => q.reduce((t, i) => t + photo.rgb[i * 4 + n], 0) / q.length / 255); return col.map(v => clamp(v ** 2.2 * .85, .012, .72));
  };
  // houses built by hand from photos take the place of the map's outline
  const planted = [], own = [], garages = [], where = (lat, lon) => { const q = Math.sin(lat * Math.PI / 180); return [((lon + 180) / 360 * N - cx) * k, ((.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * N - cy) * k]; };
  if (close) for (const h of await ownHomes()) {
    const [x, z] = where(...h.at); if (!within(x, z, 20 * m)) continue; const c = Math.cos(h.turn), q = Math.sin(h.turn), gone = h.replaces.map(([u, v]) => [x + (u * c - v * q) * m, z + (u * q + v * c) * m]);
    for (let i = builds.length; i--;) if (gone.some(p => inside(p, builds[i].ring))) builds.splice(i, 1);
    if (h.bays) { const base = Math.max(...[[0, 0], [h.long, 0], [0, h.deep], [h.long, h.deep]].map(([u, v]) => ground(x + (u * c - v * q) * m, z + (u * q + v * c) * m))), made = raiseShop(solids, h, x, z, base, m, up); garages.push({ h, x, z, base, m, up, at: made.at, floor: made.floor }); for (const o of made.rings) blocks.push({ ring: o.ring, h: o.top * up, top: base + o.top * up, eave: base + o.top * up, name: '', kind: '', tall: o.top, m2: Math.abs(area(o.ring)) / m / m, whole: true }); continue; }
    const base = ground(...gone[0]), made = raise(solids, h, x, z, base, m, up), first = blocks.length; planted.push(...made.shrubs); eaves.push(...made.eaves);
    for (const o of made.rings) blocks.push({ ring: o.ring, h: o.top * up, top: base + o.top * up, eave: base + o.eave * up, name: '', kind: '', shed: !!o.shed, house: !!o.house, tall: o.top, m2: Math.abs(area(o.ring)) / m / m, whole: true });
    own.push({ lat: h.at[0], lon: h.at[1], base, up, turn: h.turn, at: (u, v) => [x + (u * c - v * q) * m, z + (u * q + v * c) * m], door: h.parts.find(p => p.is === 'door' && p.side === 'front'), blocks: blocks.slice(first) });
  }
  builds.sort((a, b) => Math.abs(area(b.ring)) - Math.abs(area(a.ring)));
  let shrunk = 0, drawn3d = 0, surveyed = 0;
  for (const b of builds.slice(0, quality.pick(3500, 6000, 9000))) {
    const m2 = Math.abs(area(b.ring)) / U / U; if (m2 < 7) continue;
    const o = rect(b.ring), y0 = Math.min(...b.ring.map(p => ground(...p))), y1 = Math.max(...b.ring.map(p => ground(...p))), shed = m2 < 42 || /shed|garage|outbuilding/.test(b.kind), work = /commercial|education|medical|civic|industrial|transportation|entertainment|service|religious/.test(b.kind) || m2 > 700, flat = /apartments|commercial|parking|industrial/.test(b.kind) || m2 > 620 || b.h > 11.5;
    if (S?.quay && b.ring.every(p => wet(...p))) { if (m2 < 900) { solids.prism(b.ring, .085, .1 + .5 * up, hex(0x8a8f92), hex(0xa9aca8), null, m, 0); solids.prism(b.ring.map(p => [lerp(o.x, p[0], .9), lerp(o.z, p[1], .9)]), .1 + .5 * up, .1 + 3.2 * up, hex(0xc9ccc6), hex(0xdcdad0), up, 3); } continue; }   // a boat station: it floats
    if (b.kind === 'ruin') { const y = y0 + (b.h || 9) * up; solids.prism(b.ring, y0 - .02, y, b.look.wall, null, up, 0); solids.prism(b.ring, y0, y1 + .5 * up, b.look.wall, b.look.roof); blocks.push({ ring: b.ring, h: y - y0, top: y, eave: y, name: b.name, kind: '', tall: 9, m2, whole: b.whole }); continue; }
    if (S?.house && (!shed || S.small) && !b.low && b.h < 40 && !made3d.get(b.look?.id) && !special(b.look || {}) && !/religious|monument|castle|tower/.test(b.kind)) { const h = (b.h ? Math.max(b.h, 5) : m2 < 90 ? 6 + rnd() * 4 : S.floor(rnd)) * up, q = (Q.houses.push(b.ring), S.house)({ solids, ring: b.ring, y0, y1, h, m, up, rnd, seed: 1 + rnd() * 90, close, budget }); blocks.push({ ring: b.ring, h, top: q.top, eave: q.eave, name: b.name, kind: b.kind, house: false, tall: h / up, m2, whole: b.whole }); continue; }
    if (S?.walls && !b.look?.wall) b.look = { ...b.look, wall: pick(S.walls, rnd()).map(v => v * (.85 + rnd() * .25)), roof: b.look?.roof || pick(S.roofs, rnd()) };
    // a ready-made house model only stands where the map has no house: a real one keeps its own outline, and nothing it may not have (a garage, a porch) is added
    const scan = real_?.homes[b.look?.id];
    if (scan && scan.x < .4 && b.whole && !b.low) {                       // measured from the air: its own roof, wall heights and chimneys
      const [X, Y] = square(...scan.at), at = [(X - cx) * k, (Y - cy) * k], y = y0 + (y1 - y0) * .25, real = roofFrom(b.ring), flat_ = !scan.p, top = y + scan.h * up, eave = y + scan.e * up, seed = 1 + rnd() * 90, wall = b.look.wall || (work && flat_ ? pick(BLOCKS, rnd()) : pick(PAINTS, rnd())), roof = flat_ ? real || pick(FLAT, rnd()) : tame(real || pick(ROOFS, rnd()), .13);
      const lines = raiseReal(solids, scan, at, y, m, up, { wall, roof, flat: flat_, seed: seed + (work && flat_ ? 100 : 0), blank: shed }); surveyed++;
      if (y - y0 > .1 * m) solids.prism(b.ring, y0 - .02, y - .1 * up, hex(0x8d8a84), null, m, 0);   // the foundation shows on a slope
      if (close && !shed && !work && m2 < 420) { eaves.push({ lines, r: seed / 91 }); houses.push({ o, y0, y1, wall, h: scan.h * up, made: false }); }
      blocks.push({ ring: b.ring, h: scan.h * up, top, eave, name: b.name, kind: b.kind, shed, house: !shed && !work, tall: scan.h, m2, whole: true }); continue;
    }
    if (scan) b.h = scan.h;
    const real3d = b.made && close && b.whole !== undefined && !shed && !flat && !work && !b.low && m2 < 420 && dwell.length < homesMost && !made3d.get(b.look?.id) && m2 * m * m > o.w * o.d * .68 ? homeFor(o, y0 - .06 * m, m, rnd, { h: b.h, wall: b.look?.wall || pick(PAINTS, rnd()), roof: b.look?.roof || roofFrom(b.ring), toward: nearest(o.x, o.z, drivable) }) : null;
    if (real3d) { real3d.s[1] *= T; dwell.push(real3d); blocks.push({ ring: b.ring, h: real3d.high * T, top: y0 + real3d.high * T, eave: y0 + real3d.high * T * .55, name: b.name, kind: b.kind, shed: false, house: true, tall: b.h, m2, whole: b.whole }); continue; }
    const bits = made3d.get(b.look?.id), tallest = Math.max(b.h || 0, ...(bits || []).map(q => q.h)), fit = Math.min(1, (6.35 - y1) / (tallest * up || 1)); if (fit < 1) { shrunk++; b.h *= fit; }
    const h = (bits ? tallest * fit : b.h ? Math.max(b.h, shed ? 2.6 : 3.6) : shed ? 2.8 : m2 < 420 ? 5.4 + rnd() * 2 : 6 + rnd() * 4) * up, top = y1 + h, real = roofFrom(b.ring), roof = m2 < 420 && !flat ? tame(b.look?.roof || real || pick(ROOFS, rnd()), .13) : b.look?.roof || real || pick(ROOFS, rnd()), wall = b.look?.wall || pick(PAINTS, rnd()), seed = 1 + rnd() * 90, parts = b.whole && !b.low && !flat ? (close ? wings(b.ring, m) : m2 * m * m > o.w * o.d * .6 ? [o] : null) : null;
    if (bits) {                                                        // the real shape, piece by piece
      drawn3d++; const plain = /religious|entertainment|monument|castle|tower|civic/.test(b.kind), stone = b.look.wall || (plain ? hex(0xcbbfa6) : pick(BLOCKS, rnd()));
      const calm = c => { if (!S?.house || !c) return c; const g = (c[0] + c[1] + c[2]) / 3; return c.map((v, n) => (g + (v - g) * .5) * .72 * [1.04, 1, .93][n]); };
      for (const q of bits) { const l = q.look, W3 = calm(l.wall || stone), blind = (S?.house ? q.h > 32 || b.kind.includes('monument') && !S.quay : plain) || /metal|stone|marble/.test(l.stuff), a = q.low ? y1 + q.low * fit * up : y0 - .02, z = y1 + q.h * fit * up; if (z - a > 1e-4) shaped(solids, q.ring, a, z, l.rise * fit * up, l, W3, calm(l.roof || b.look.roof) || (blind ? W3 : pick(FLAT, rnd())), up, blind ? 0 : seed + 100); }
    } else if (b.look && special(b.look) && b.h) shaped(solids, b.ring, b.low ? y1 + b.low * up : y0 - .02, top, (b.look.rise || Math.min(b.h * .4, o.d / U * .5)) * fit * up, b.look, b.look.wall || (work ? pick(BLOCKS, rnd()) : wall), roof, up, /religious|entertainment|tower/.test(b.kind) ? 0 : seed + (work ? 100 : 0));
    else if (parts?.length) {
      parts.forEach((p, i) => { const r = Math.min(p.d * .3 * T, h * (shed ? .3 : .42)), drop = i ? h * .06 : 0; if (!shed && close) eaves.push({ ...p, y: top - r - drop, rise: r, r: seed / 91 }); solids.gable(p, y0 - .02, top - r - drop, r, wall, roof, shed ? 0 : up, shed ? 0 : seed, i || shed ? 0 : rnd() < .6 ? (rnd() < .5 ? 1 : -1) : 0); });
      if (!shed && close) houses.push({ o: parts[0], y0, y1, wall, h, made: b.made });
    } else {
      solids.prism(b.ring, b.low ? y1 + b.low * up : y0 - .02, top, b.look?.wall || (work || m2 > 420 ? pick(BLOCKS, rnd()) : wall), b.look?.roof || real || pick(FLAT, rnd()), up, seed + (work ? 100 : 0));
      if (close && m2 > 160) {                                         // machines on the roof
        const grey = [hex(0x9a9c9c), hex(0xb7b8b4), hex(0x77797a)]; for (let i = 0, n = Math.min(12, m2 / 140); i < n; i++) { const x = o.x + (rnd() - .5) * o.w * .8, z = o.z + (rnd() - .5) * o.d * .8, w = (1.2 + rnd() * 2) * m, d = (1 + rnd() * 1.4) * m; if (box(x, z, w * 1.8, d * 1.8, o.turn).every(p => inside(p, b.ring))) solids.box(x, top - .5 * m, z, w, (1.3 + rnd()) * m, d, pick(grey, rnd()), o.turn); }
      }
    }
    blocks.push({ ring: b.ring, h, top, eave: parts?.length ? top - Math.min(parts[0].d * .3 * T, h * .42) : top, name: b.name, kind: b.kind, shed, house: !!parts?.length && !work && !bits, tall: b.h, m2, whole: b.whole });
  }

  if (S?.coast) { const edge = Q.edge = []; for (let j = 2; j < 158; j++) for (let i = 2; i < 238; i++) { const x = (i / 240 - .5) * W, z = (j / 160 - .5) * D; if (wet(x, z) && (!wet(x + .06, z) || !wet(x - .06, z) || !wet(x, z + .06) || !wet(x, z - .06))) edge.push([x, z]); } }
  S?.build?.(Q);
  // ---------- bridges: a deck on piers where a street crosses water or another street ----------
  const { decks, deck: bridge, lamps: bridgeLamps } = raiseBridges({ roads, land: banks ? (x, z) => Math.max(ground(x, z), banks.over(x, z)) : hills, wet, within, m, up, solids, stone: S?.bridge, ...(!yellow && { dashes: hex(0xd6d4cc) }), roadEdge, level: ground, ...S?.bridges?.(Q) }); Q.decks = decks;
  const quay = banks && buildQuays(banks, solids, bridge, S.stone), deck = quay ? (x, z) => Math.max(bridge(x, z), banks.over(x, z)) : bridge; Q.banks = banks; Q.quay = quay;
  for (const q of decks) if (q.known?.cars) roads.push({ pts: q.pts, w: q.known.cars * m, c: 'secondary', m: 12, over: true, cars: true, avenue: false });   // the map calls this road a service lane, so nothing would drive on it

  // ---------- what is free, what is paved ----------
  const taken = sampler((g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); strokeRoads(g, w, h, roads.map(r => ({ ...r, walk: false, stripe: false, curb: false, color: r.c === 'path' ? '#000' : '#00f', w: r.w * .95 }))); water.forEach(r => fill(g, w, h, r, '#0f0')); pools.forEach(r => fill(g, w, h, r, '#0f0')); g.strokeStyle = '#f00'; g.lineWidth = .9 * U * w / W; blocks.forEach(b => { fill(g, w, h, [b.ring], '#f00'); g.stroke(); }); }, 1440, 960), free = (x, z) => { const q = taken(x, z); return q[0] + q[1] + q[2] < 90 && !(banks && banks.offset(x, z) > -90); }; Object.assign(Q, { free, blocked: (x, z) => { const q = taken(x, z); return q[0] + q[2] > 90; }, onRoad: (x, z, e) => { const n = nearest(x, z, q => !/path|track/.test(q.c)); return !!n && n.d < n.w / 2 + e * m; } });

  // porches, steps and foundation shrubs on the side facing the street
  const trees = [...planted], parked = [];
  houses.slice(0, quality.pick(260, 900, 1500)).forEach(({ o, y0, y1, wall, h, made }) => {
    const r = nearest(o.x, o.z, drivable); if (!r) return; const c = Math.cos(o.turn), q = Math.sin(o.turn); let best = null;
    for (const [nx, nz, half, wide_] of [[0, 1, o.d / 2, o.w], [0, -1, o.d / 2, o.w], [1, 0, o.w / 2, o.d], [-1, 0, o.w / 2, o.d]]) { const wx = nx * c - nz * q, wz = nx * q + nz * c, f = wx * (r.x - o.x) + wz * (r.z - o.z) + (nz ? .3 * m : 0); if (!best || f > best.f) best = { f, wx, wz, half, wide: wide_, turn: Math.atan2(wx, -wz) + Math.PI }; }
    const deep = 1.9 * m, w = Math.min(best.wide * (rnd() < .4 ? .85 : .42), 9 * m), slide = (rnd() - .5) * (best.wide - w) * .7, tx = -best.wz, tz = best.wx, at = (a, b) => [o.x + best.wx * (best.half + b) + tx * (a + slide), o.z + best.wz * (best.half + b) + tz * (a + slide)], [X, Zz] = at(0, deep / 2), turn = Math.atan2(tz, tx), yb = ground(X, Zz);
    if (!within(X, Zz, .25) || y1 - y0 > 3 * m || !free(...at(0, deep * 1.3))) return;
    if (made) { solids.box(X, yb - .01, Zz, w, .35 * m + .01, deep, hex(0xa7a196), turn); solids.box(X, yb + 2.75 * up, Zz, w * 1.05, .16 * m, deep * 1.15, wall.map(v => v * .4 + .3), turn);
    for (let i = 0, n = w > 5 * m ? 4 : 2; i < n; i++) { const [a, b] = at((i / (n - 1) - .5) * w * .94, deep * .92); solids.box(a, yb + .3 * m, b, .16 * m, 2.5 * up, .16 * m, WHITE, turn); } }
    const [sx, sz] = at(0, made ? deep * 1.2 : .35 * m); solids.box(sx, yb - .01, sz, 1.4 * m, .18 * m + .01, .7 * m, hex(0xb0aaa0), turn);
    if (size === 'block') for (let i = 0; i < 6; i++) { const e = (i / 5 - .5) * best.wide * .95; if (Math.abs(e - slide) < (made ? w / 2 : .7 * m) + .4 * m) continue; const x = o.x + best.wx * (best.half + .8 * m) + tx * e, z = o.z + best.wz * (best.half + .8 * m) + tz * e; if (rnd() < .75) trees.push([x, z, (.7 + rnd() * .6) * m, rnd() < .5 ? 5 : 4, rnd()]); }
  });

  // ---------- trees, standing where the photo shows crowns ----------
  const north = S?.firs ? 1 : Math.abs(place.lat) > 44 ? .5 : .14, tree = (x, z, r) => { if (r < 1.7) return trees.push([x, z, (r * 1.05 + .3) * U, rnd() < .4 ? 5 : 4, rnd()]); const q = rnd(), c = q < north ? 0 : q < north + .14 ? 2 : q < north + .18 ? 3 : 1, tall_ = Math.min(r / [.3, .5, .27, .56][c] * (c === 1 ? 1.12 : 1), 25); trees.push([x, z, tall_ * U * Math.min(T, 1.2), c, rnd()]); }; let real = 0;
  for (const [x, z] of mappedTrees) if (free(x, z)) { tree(x, z, 2.6 + rnd() * 1.4); }
  if (real_?.whole) {                                                    // every tree the laser saw, at its own height
    const most = quality.pick({ block: 600, area: 2200, town: 4500 }[size], { block: 1100, area: 4500, town: 8000 }[size], { block: 1500, area: 6500, town: 11000 }[size]), all = [];
    for (const l of real_.trees) for (let i = 0; i < l.length; i += 3) { const [X, Y] = square(l[i], l[i + 1]), x = (X - cx) * k, z = (Y - cy) * k; if (within(x, z, .05) && l[i + 2] > (size === 'town' ? 60 : 24) && free(x, z)) all.push([x, z, l[i + 2] / 10]); }
    const keep = Math.min(1, most / all.length), wide = size === 'block' ? 1 : Math.min(1.12, keep ** -.2);
    for (const [x, z, h] of all) { if (rnd() > keep) continue; real++; const q = rnd(); if (h < 3.4) { trees.push([x, z, h * .8 * U, q < .4 ? 5 : 4, rnd()]); continue; } const c = q < north ? 0 : q < north + .14 ? 2 : q < north + .18 ? 3 : 1, reach = h * .3 * U, open = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => free(x + a * reach, z + b * reach));   // broad trees next to a house or street are narrower in life than the model
      trees.push([x, z, h * U * Math.min(T, 1.2) * wide * (c === 0 ? .95 : c === 2 ? .85 : open ? .78 : .6), c, rnd()]); }
  } else if (seen) {
    const most = quality.pick({ block: 480, area: 1500, town: 2600 }[size], { block: 900, area: 3200, town: 6000 }[size], { block: 1200, area: 4500, town: 9000 }[size]);
    for (const [a, b, r] of plantCrowns(seen, PW, PH, pm, rnd, most, (a, b) => free((a / PW - .5) * W, (b / PH - .5) * D), { block: 2, area: 3, town: 6 }[size])) { const x = (a / PW - .5) * W, z = (b / PH - .5) * D; if (within(x, z, .05) && !(size === 'town' && r < 1.7)) { tree(x, z, r); real++; } }
  } else if (S?.canopy) {                                                // unbroken rainforest: only water, roads and bare or built-up ground stay open
    const at = space && ((x, z) => { const q = spotAt(x, z) * 4; return [space.rgb[q], space.rgb[q + 1], space.rgb[q + 2]]; }); Q.ground = ground; Q.crowns = plantCanopy({ most: quality.pick(6500, 9500, 13000), open: (x, z) => { if (!free(x, z) || wet(x, z)) return false; if (!at) return true; const [R, G, B] = at(x, z); return !(R > G * 1.12 && R > 95 || R + G + B > 330 && G < R * 1.08); } });
  } else if (space) {                                                    // forest where the picture from space is dark green
    const cap = quality.pick(3000, 6500, 9500) * (S.forest ?? 1), T0 = Math.max(.03, 24 * U);
    for (let i = 0; i < cap * 6 && trees.length < cap; i++) { const x = (rnd() - .5) * 11.8, z = (rnd() - .5) * 7.8, q = spotAt(x, z) * 4, [R, G, B] = [space.rgb[q], space.rgb[q + 1], space.rgb[q + 2]], l = (R + G + B) / 3; if (!(G > R * 1.04 && G > B * 1.02 && l < 92 || S.woods && l < 34 && G >= R * .9) && !(S.sparse && rnd() < S.sparse) || !free(x, z) || wet(x, z)) continue; trees.push([x, z, T0 * (.7 + rnd() ** 2 * .75), S.firs ? 7 : S.sparse ? 1 : rnd() < .75 ? 1 : 2, rnd()]); }
    if (S.white) Q.firs = trees.splice(0).map(t => [t[0], t[1], t[2] * .8, 0, t[4]]);
  } else if (S?.trees !== 0) {
    const spot = sampler((g, w, h) => { g.fillStyle = S?.woods ? WOOD : S?.base || GRASS; g.fillRect(0, 0, w, h); if (S?.bare !== true) land.forEach(([r, c]) => fill(g, w, h, r, c)); }), cap = quality.pick(size === 'block' ? 260 : 900, 1500, 2200);
    for (let i = 0; i < cap * 14 && trees.length < cap; i++) { const x = (rnd() - .5) * 11.7, z = (rnd() - .5) * 7.7, [r, g, b] = spot(x, z); if (g < 120 || r > 60 || b > 60 || !free(x, z) || rnd() > (S?.trees ?? 1) || rnd() > (g < 170 ? 1 : size === 'block' ? .02 : .06)) continue; tree(x, z, 1.4 + rnd() * 3.4); }
  }
  // trees in rows along the avenues
  if (S?.avenue) for (const r of roads) { if (!/primary|secondary|tertiary|trunk/.test(r.c) || r.over || r.avenue === false) continue; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (let q = 4 * m; q < l; q += (close ? 9 : 22) * m) for (const e of [-1, 1]) { const o = e * (r.w / 2 + 2.6 * m), x = lerp(a[0], b[0], q / l) + nx * o, z = lerp(a[1], b[1], q / l) + nz * o; if (rnd() < (S.avenue === true ? .92 : S.avenue) && within(x, z, .1) && !wet(x, z) && free(x, z) && free(x + nx * e * 2 * m, z + nz * e * 2 * m) && !S.clear?.(Q, x, z)) trees.push([x, z, (10 + rnd() * 4) * U, 1, rnd()]); } } }
  if (S?.clear) for (let i = trees.length; i--;) if (S.clear(Q, trees[i][0], trees[i][1])) trees.splice(i, 1);
  if (quay) for (const [x, , z] of quay.trees) if (within(x, z, .06)) trees.push([x, z, (9 + rnd() * 2) * U, 1, rnd()]);
  S?.furnish?.(Q); if (Q.trees) trees.push(...Q.trees);
  if (S) for (let i = trees.length; i--;) if (trees[i][2] > 2 * U && roadEdge(trees[i][0], trees[i][1]) < .6 * U) trees.splice(i, 1);   // no trunk stands in a carriageway
  // ledges and boulders where the land meets the sea
  const rocks = []; if (S?.coast) { const edge = Q.edge, most = quality.pick(500, 900, 1300); if (edge.length > 20) for (let i = 0; i < most * 3 && rocks.length < most; i++) { const [a, b] = edge[Math.floor(rnd() * edge.length)], q = rnd() * 6.283, l = rnd() ** 1.5 * 24 * m, x = a + Math.cos(q) * l, z = b + Math.sin(q) * l; if (within(x, z, .08) && (free(x, z) || wet(x, z))) rocks.push([x, z, Math.max(.01, (.3 + rnd() ** 4 * 1.7) * m), .04]); } }
  trees.sort((a, b) => b[2] - a[2]);

  // ---------- parked cars: on paved ground beside houses, and in car parks ----------
  const fits = (x, z, t) => { const c = Math.cos(t), q = Math.sin(t); for (const a of [-2.3, 0, 2.3]) for (const b of [-.9, .9]) { const X = x + (a * c - b * q) * m, Zz = z + (a * q + b * c) * m; if (!within(X, Zz, .1) || !free(X, Zz) || !hardAt(X, Zz)) return false; } return !parked.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.5 * m); }, most = quality.pick(250, 600, 900);
  if (close) {
    if (seen) for (const { o } of houses) { if (parked.length > most || rnd() < .15) continue; const r = nearest(o.x, o.z, drivable); if (!r) continue; const t = Math.atan2(r.z - o.z, r.x - o.x); for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, d = Math.min(o.w, o.d) / 2 + (1.5 + rnd() * 9) * m, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, e = t + (rnd() - .5) * .3; if (fits(x, z, e)) { parked.push([x, z, e + (rnd() < .5 ? Math.PI : 0)]); if (rnd() < .5) break; } } }
    for (const l of lots) { const o = rect(l), c = Math.cos(o.turn), q = Math.sin(o.turn); for (let b = -o.d / 2 + 3 * m, n = 0; b < o.d / 2 - 2 * m; b += (n++ % 2 ? 5.2 : 11.5) * m) for (let a = -o.w / 2 + 2 * m; a < o.w / 2; a += 2.75 * m) { if (rnd() > .55 || parked.length > most * 1.5) continue; const x = o.x + a * c - b * q, z = o.z + a * q + b * c; if (inside([x, z], l) && fits(x, z, o.turn + Math.PI / 2)) parked.push([x, z, o.turn + (rnd() < .5 ? 1 : -1) * Math.PI / 2]); } }
  }

  if (garages.length) for (let i = trees.length; i--;) if (garages.some(w => Shop.bare(w, trees[i][0], trees[i][1]))) trees.splice(i, 1); else for (const w of garages) trees[i][2] *= Shop.low(w, trees[i][0], trees[i][1]);
  if (garages.length) for (let i = parked.length; i--;) if (garages.some(w => Shop.clears(w, parked[i][0], parked[i][1]))) parked.splice(i, 1);

  // ---------- names: businesses, landmarks, streets ----------
  const index = new Index(blocks), points = (set, name) => fn => { for (const t of set || []) reader(t)(name, (f, r) => { if (f.type === 1 && r[0]?.[0]) fn(f, r[0][0]); }); };
  const stale = garages.flatMap(g => g.h.hides || []).map(n => n.toLowerCase()), places = findPlaces({ shops: points(shops, 'place'), osm: points(tiles, 'poi'), blocks, index, ground, m }).filter(p => !stale.some(n => p.name.toLowerCase().includes(n)) && !/^area codes?\b/i.test(p.name)), called = [];
  for (const t of tiles) reader(t)('transportation_name', (f, r) => { if (f.type === 2) r.filter(near).forEach(pts => called.push({ name: f.props['name:en'] || f.props.name || (f.props.ref && f.props.class === 'motorway' ? f.props.ref : ''), c: f.props.class, pts })); });
  for (const g of garages) if (g.h.name) for (const p of places) if (p.name.toLowerCase().includes(g.h.name) && Math.hypot(p.x - g.x, p.z - g.z) < 90 * m) { p.board = false; [p.x, p.z] = g.at(...g.h.label); p.y = g.base + (g.h.front + 1) * up; }   // it has its own signs on the front
  if (S?.spell) for (const p of places) p.name = S.spell[p.name] || p.name;
  const shown = S ? (() => { const big = /museum|monument|landmark|attraction|historic|theat|gallery|palace|cathedral|basilica|worship|church|mosque|temple|tower|castle|stadium|arena|opera|\bpark\b|garden|square|bridge|beach|fort|lighthouse|university|memorial|volcano|peak|glacier/i; return places.filter(p => S.only ? S.only.test(p.name) : big.test(`${p.tags} ${p.kind}`) && /\p{Script=Latin}/u.test(p.name)).sort((a, b) => b.rank - a.rank).slice(0, S.names); })() : places;
  const named = findStreets(called, ground, m), signs = close && places.length ? hangSigns({ places: Q.bare ? places.filter(p => Math.hypot(p.x - Q.bare[0], p.z - Q.bare[1]) > Q.bare[2]) : places, nearest: (x, z) => nearest(x, z, drivable), solids, ground, m, big: size === 'block' }) : null;
  let mail; const addresses = () => mail ||= theme('addresses').then(set => { const out = []; points(set, 'address')((f, [x, z]) => { const q = f.props; if (within(x, z) && q.number && q.street) out.push([x, z, `${q.number} ${q.street.toLowerCase().replace(/(^|[\s-])\p{L}/gu, c => c.toUpperCase()).replace(/\b(Ne|Nw|Se|Sw)\b/g, c => c.toUpperCase())}`]); }); return out; }).catch(e => { mail = null; throw e; });

  // a few yards with room for a snowman, and a way to turn a map position into a spot in the glass
  const yards = []; if (close) for (const { o } of houses) { if (rnd() > .16 || yards.length > 60) continue; for (let i = 0; i < 14; i++) { const a = rnd() * 6.283, d = Math.max(o.w, o.d) / 2 + (2 + rnd() * 5) * m, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; if (within(x, z, .1) && free(x, z) && !wet(x, z) && (!seen || !hardAt(x, z)) && !index.at(x, z)) { yards.push([x, z, rnd()]); break; } } }
  const toGlass = (lat, lon) => { const q = Math.sin(lat * Math.PI / 180); return [((lon + 180) / 360 * N - cx) * k, ((.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * N - cy) * k]; };

  // ---------- the painted ground ----------
  const soil = seen && (() => { const c = document.createElement('canvas'); c.width = PW; c.height = PH; const g = c.getContext('2d'), d = g.createImageData(PW, PH), q = d.data, some = []; for (let i = 0; i < PW * PH; i += 29) if (seen.hard[i]) some.push(seen.lum[i]); some.sort((x, y) => x - y); const mid = some[some.length >> 1] || 140; for (let i = 0; i < PW * PH; i++) { const hard = seen.hard[i], dry = !hard && !seen.mask[i] && seen.veg[i] < .05 && seen.lum[i] > 95, l = seen.lum[i], tone = hard ? mid + clamp(l - mid, -60, 60) * .45 : l; for (let n = 0; n < 3; n++) q[i * 4 + n] = clamp(tone * .84 + (photo.rgb[i * 4 + n] - l) * (hard ? .55 : .9) + [5, 1, -7][n], 0, 225); q[i * 4 + 3] = hard ? 255 : dry ? 110 : 0; } g.putImageData(d, 0, 0); return c; })();
  const paint = (g, w, h) => {
    if (S?.base && !seen && !space) { g.fillStyle = S.base; g.globalAlpha = typeof S.bare === 'number' ? .45 + S.bare * .5 : 1; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    if (S?.coast) lakes.forEach(r => fill(g, w, h, r, '#3a423d'));
    land.forEach(([r, c]) => { if (space || seen && c === PAVED || S?.bare === true && (c === GRASS || c === WOOD)) return; if (c !== GRASS && c !== WOOD) fill(g, w, h, r, c); else { g.globalCompositeOperation = 'destination-out'; fill(g, w, h, r, '#000'); g.globalCompositeOperation = 'source-over'; } });
    if (space) { g.imageSmoothingQuality = 'high'; if (!space.done) { space.done = true; const c2 = space.canvas.getContext('2d'), im = c2.getImageData(0, 0, PW, PH), d = im.data, gam = S.gamma || .78, sat = S.sat ?? 1.05, e = across / 700 * U; for (let j = 0; j < PH; j++) for (let i = 0; i < PW; i++) { const q = (j * PW + i) * 4, l = (d[q] + d[q + 1] + d[q + 2]) / 3 + .01, k2 = 255 * (l / 255) ** gam / l * S.space; let c = [0, 1, 2].map(n => (l + (d[q + n] - l) * sat) * k2); if (S.rock) { const x = ((i + .5) / PW - .5) * W, z = ((j + .5) / PH - .5) * D, r = .03, s = Math.hypot(hills(x + r, z) - hills(x - r, z), hills(x, z + r) - hills(x, z - r)) / (2 * r) * U / rise, Y = hills(x, z), n = (fbm(x * 5, z * 5) - .5) * .7 + (noise(x * 3, Y * 34) - .5) * .5, f = clamp((s + n - S.rock) * 5, 0, 1); c = c.map((v, n) => lerp(v, (S.stone || [92, 84, 78])[n] * (.6 + .75 * noise(x * 4 + z * 2, Y * 26)), f * .92)); } if (S.white) { const f = clamp(1 - (l - 30) / 26, 0, 1), v = lerp(238, 128, f); c = [v * .975, v * .99, v * 1.02]; } for (let n = 0; n < 3; n++) d[q + n] = c[n]; } c2.putImageData(im, 0, 0); } g.drawImage(space.canvas, 0, 0, w, h); const n = document.createElement('canvas'); n.width = n.height = 256; const o = n.getContext('2d'), d = o.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = 128 + (rnd() - .5) * 90; d.data.set([v, v, v, 34], i * 4); } o.putImageData(d, 0, 0); g.fillStyle = g.createPattern(n, 'repeat'); g.globalCompositeOperation = 'overlay'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }
    if (soil) { g.imageSmoothingQuality = 'high'; g.drawImage(soil, 0, 0, w, h); }
    ponds.forEach(r => fill(g, w, h, r, '#0000ff')); if (!space) lines(g, w, h, thin.filter(([p]) => !wet(...p[p.length >> 1])), '#0000ff');
    courts.forEach(([r, c]) => { fill(g, w, h, [r], c); g.strokeStyle = '#d9d9d2'; g.lineWidth = Math.max(.12 * m * w / W, 1); g.stroke(); });
    if (S?.quay && !S.wet) { const c = document.createElement('canvas'); c.width = w; c.height = h; const o = c.getContext('2d'); o.strokeStyle = '#a89f8d'; o.lineWidth = (banks ? 22 : 64) * U * w / W; o.lineJoin = 'round'; for (const r of lakes) if (Math.abs(area(r[0] || [])) > .5) { o.beginPath(); path(o, w, h, r[0], true); o.stroke(); } g.drawImage(c, 0, 0); }
    if (S?.coast) { const c = document.createElement('canvas'); c.width = w; c.height = h; const o = c.getContext('2d'); lakes.forEach(r => fill(o, w, h, r, '#3a423d')); g.drawImage(c, 0, 0); }
    S?.art?.(g, w, h, Q); strokeRoads(g, w, h, roads.filter(r => !r.over)); const q = m * w / W;
    if (q > 4) for (const [x, z] of cross) { const r = nearest(x, z, drivable); if (!r || r.d > 5 * m) continue; g.save(); g.translate(px(w, r.x), pz(h, r.z)); g.rotate(r.t); g.fillStyle = 'rgba(222,220,212,.88)'; const n = r.w * w / W / 2; for (let a = -n + .3 * q; a < n - .3 * q; a += 1.1 * q) g.fillRect(-1.5 * q, a, 3 * q, .5 * q); g.restore(); }
    for (const r of pools) { g.lineJoin = 'round'; g.strokeStyle = '#cfcac0'; g.lineWidth = 1.6 * q; g.beginPath(); path(g, w, h, r[0], true); g.stroke(); fill(g, w, h, r, '#28b9d7'); }
  };

  // ---------- poles, wires, lamps, signs ----------
  const props = [], edgeOf = ([x, z]) => { const r = nearest(x, z, drivable); if (!r || r.d > r.w * .62) return [x, z, r ? -r.t : 0]; const e = r.w * .62, q = rnd() < .5 ? 1 : -1; return [r.x - Math.sin(r.t) * e * q, r.z + Math.cos(r.t) * e * q, -r.t + (q > 0 ? 0 : Math.PI)]; };
  if (close && poles.length) { const post = new Solid(); post.tube(0, -.4, 0, .16, .11, 10.6, WOODEN, 6); post.box(0, 9.2, 0, .13, .16, 2.3, WOODEN.map(v => v * .8)); for (const e of [-1, 0, 1]) post.tube(0, 9.36, e, .05, .05, .22, hex(0xb9c2c4), 5); post.tube(.24, 7.6, 0, .24, .24, .95, hex(0x8f979b), 8);
    props.push({ solid: post, at: poles.map(([x, z]) => { let a = null; for (const w of wires) w.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < 1.5 * m && (!a || d < a.d)) { const u = w[Math.max(0, i - 1)], v = w[Math.min(w.length - 1, i + 1)]; a = { d, t: Math.atan2(v[1] - u[1], v[0] - u[0]) }; } }); return [x, ground(x, z), z, up * .95, a ? -a.t : 0]; }) }); }
  if (close && signals.length) { const s_ = new Solid(), dark = hex(0x2c2f31); s_.tube(0, 0, 0, .11, .08, 5.8, hex(0x8c9092), 6); s_.box(0, 5.5, -2.4, .1, .1, 4.8, hex(0x8c9092)); for (const z of [-2.2, -4.4]) { s_.box(0, 4.5, z, .3, 1.05, .32, dark); s_.box(.16, 5.22, z, .04, .22, .22, hex(0x561410)); s_.box(.16, 4.92, z, .04, .22, .22, hex(0x5c4410)); s_.box(.16, 4.6, z, .04, .22, .22, hex(0x30ff80), 0, -2); } props.push({ solid: s_, at: signals.map(p => { const [x, z, t] = edgeOf(p); return [x, ground(x, z), z, up, t]; }) }); }
  if (close && stops.length) { const s_ = new Solid(); s_.tube(0, 0, 0, .04, .04, 2.2, hex(0x9a9ea0), 5); s_.box(0, 2, 0, .04, .7, .7, hex(0xb3201a)); props.push({ solid: s_, at: stops.map(p => { const [x, z, t] = edgeOf(p); return [x, ground(x, z), z, up, t]; }) }); }
  const posts = [...bridgeLamps, ...(quay?.lamps || []).filter(([x, , z]) => roadEdge(x, z) > .2 * U)], trunk = new Set(S?.lamps ? trees.filter(t => t[2] > 3 * U).flatMap(([x, z]) => [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => Math.round(x / U) + i + ',' + (Math.round(z / U) + j)))) : []), standing = S?.lamps ? S.lamps(Q).filter(([x, z]) => roadEdge(x, z) > .3 * U && !trunk.has(Math.round(x / U) + ',' + Math.round(z / U))) : null; if (standing) { Q.lit = [...posts.map(([x, , z]) => [x, z]), ...standing]; posts.push(...standing.map(([x, z]) => [x, ground(x, z), z])); }
  if (posts.length && U > .006) props.push({ solid: candelabra(), at: posts.map(([x, y, z]) => [x, y, z, up, 0]) });
  const extras = (group, d) => {
    S?.extras?.(group, d, Q); if (signs) showSigns(signs, group, d);
    if (close && holidays()) hangLights(eaves, group, d, m, quality.pick(5000, 9000, 14000));
    if (!close || !wires.length) return;
    const v = [], y = (x, z) => d.height(x, z) + 9.45 * up * .95; for (const w of wires) for (let i = 1; i < w.length; i++) { const a = w[i - 1], b = w[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * m, nz = (b[0] - a[0]) / l * m, ya = y(...a), yb = y(...b), n = 10, sag = Math.min(l * .025, 1.3 * m); for (const e of [-1, 0, 1]) for (let q = 0; q < n; q++) { const P = f => [lerp(a[0], b[0], f) + nx * e, lerp(ya, yb, f) - sag * 4 * f * (1 - f), lerp(a[1], b[1], f) + nz * e], u = P(q / n), z = P((q + 1) / n); if (within(u[0], u[2], .02) && within(z[0], z[2], .02)) v.push(...u, ...z); } }
    if (!v.length) return; const g = new d.T.BufferGeometry(); g.setAttribute('position', new d.T.Float32BufferAttribute(v, 3)); const o = new d.T.LineSegments(g, new d.T.LineBasicMaterial({ color: 0x15171a, transparent: true, opacity: size === 'block' ? .6 : .25, depthWrite: false })); o.frustumCulled = false; group.add(o);
  };
  if (place.name !== 'Your location' && !place.of) { const y = ground(0, 0) + blocks.reduce((a, b) => inside([0, 0], b.ring) ? Math.max(a, b.h) : a, 0) + { block: .42, area: .4, town: .4 }[size], pin = new Solid(), red = hex(0xff5a45); pin.tube(0, -.16, 0, .001, .05, .16, red, 10, -3); pin.tube(0, 0, 0, .05, .001, .05, red, 10, -3); props.push({ solid: pin, at: [[0, y, 0, size === 'block' ? .9 : 1.2]] }); }

  const count = v => v.toLocaleString(), note = [`${count(mapped)} mapped buildings`, drawn3d && `${count(drawn3d)} drawn in their real shape`, surveyed && `${count(surveyed)} with their real roof, measured by USGS laser survey`, shrunk && `${count(shrunk)} shortened to fit under the glass`, real_?.whole ? `${count(real)} trees at their measured height` : seen && `${count(real)} trees placed where the ${photo.year} aerial photo shows them`, seen && 'roof colors and driveways from the same photo', space && 'ground colors and forests from Sentinel-2 satellite pictures', !seen && !space && (us && !S?.wild ? 'aerial photo unavailable, so trees are made up' : 'no aerial photos outside the lower 48 states, so trees are made up'), poles.length && `${count(poles.length)} mapped power poles`, made && `${count(made)} houses filled in along streets, because the map has few or none here`, !hillsAt && 'hills unavailable, shown flat', places.length && `${count(places.length)} businesses and landmarks`].filter(Boolean).join('; ') + '. Tree types, wall colors, windows, people, vehicles and holiday lights are made up.';
  const peak = S && Math.max((hi - lo) * rise, ...blocks.map(b => b.h || 0), .3);
  return { name: 'area', ...(S?.rim && { rim: S.rim }), ...(S?.river && { clear: S.river }), ...(S && { view: { theta: .3, phi: 1.13, radius: 12.8 + clamp(peak - .8, 0, 4) * 1.15, target: [0, .1 + Math.min(peak, 4.5) * .36, .1] }, ...S.look?.(Q) }), homes: dwell, own, shops: garages, size, places: shown, rocks, roadEdge, deck: decks.length || quay ? deck : null, cafes: Q.cafes, summit: Math.max(0, S?.summit?.(Q) || 0, ...blocks.map(b => b.top || 0)), ...(S?.finer && lakes.length && { finer: S.finer }), ...(S?.glow && { glow: (l, w, h) => S.glow(l, w, h, Q) }), turbid: S?.quay ? .35 : S?.coast ? .6 : 0, streets: named, index, addresses, yards, toGlass, across, style: place.style, top: (x, z) => index.at(x, z)?.top ?? ground(x, z), signs: signs?.list || [], unit: U, tall: T, plow: true, turf: size === 'block' ? .14 * U : 0, blade: .14, flowers: size === 'block' ? .25 : 0, reeds: false, shoreW: S?.quay || S?.coast ? .05 : size === 'block' ? .4 : .15, ground, paint, solids, blocks, trees, roads, note, props, extras, parked, lampsAt: standing ? [] : lamps.length > 5 ? lamps.map(edgeOf) : null };
}
