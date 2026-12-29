// The aircraft of the real sky: models/src/*.glb -> models/planes.json/.bin. Nose to +x, up +y, right wing to +z, one unit long.
// Wheels, seats, cockpit and crew are left out: these fly, and are seen from outside. Run bake_planes_pics.py for the paint.
import { load, bin, pack, small, thin, close, pick } from './bake_kit.mjs';
const b = bin(), out = {};
/** parts: [mesh, look]; look is a tile of the paint sheet (number), or a plain colour [r, g, b, gloss], or 'paint' */
function craft(name, parts, turn, metres, cells, { spin = {}, tile = 1 } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const q of parts) { const { P, N } = q.m, A = new Float32Array(P.length), B = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { A.set(turn(P[i], P[i + 1], P[i + 2]), i); B.set(turn(N[i], N[i + 1], N[i + 2]), i); if (!q.spin) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], A[i + k]); hi[k] = Math.max(hi[k], A[i + k]); } } q.P = A; q.N = B; }
  const s = 1 / (hi[0] - lo[0]), mid = lo.map((v, k) => (v + hi[k]) / 2), o = out[name] = { metres, tip: +((hi[2] - lo[2]) / 2 * s).toFixed(3), levels: [] };
  for (const cell of cells) { const level = {}; for (const as of ['body', 'spin']) { const P = [], N = [], U = [], C = [], I = []; for (const q of parts) if (!!q.spin === (as === 'spin')) {
    const m = { P: q.P, N: q.N, U: q.m.U, I: q.m.I }, { keep, I: tri, cells: c } = thin(m, cell / metres / s), at = P.length / 3, p = close(pick(m.P, keep, 3), c), u = pick(m.U, keep, 2), look = q.look, pl = Array.isArray(look);
    for (let i = 0; i < p.length; i++) P.push((p[i] - mid[i % 3]) * s); for (const v of pick(m.N, keep, 3)) N.push(v);
    for (let i = 0; i < keep.length; i++) { let x = u[i * 2], y = u[i * 2 + 1]; x -= Math.floor(x); y -= Math.floor(y); if (tile > 1 && typeof look === 'number') { x = (x * .996 + .002 + look % 2) / 2; y = (y * .996 + .002 + (look >> 1)) / 2; } U.push(x, y); C.push(...(pl ? look.slice(0, 3).map(v => v * 255) : [255, 255, 255]), pl ? look[3] ? 128 : 64 : look === 'paint' ? 192 : 0); }
    for (const v of tri) I.push(v + at); }
    if (I.length) level[as] = { position: pack(b, Float32Array.from(P)), normal: b.push(small(Float32Array.from(N))), uv: pack(b, Float32Array.from(U)), kind: b.push(Uint8Array.from(C)), index: b.push(Uint32Array.from(I)) }; }
    o.levels.push(level); console.log(name, 'cell', cell, Object.entries(level).map(([k, v]) => k + ' ' + v.index[1] / 3).join(' '), 'tip', o.tip); }
  if (spin.at) o.hub = turn(...spin.at).map((v, k) => +((v - mid[k]) * s).toFixed(4)), o.axis = spin.axis;
}
const WHITE = [.84, .85, .86], GREY = [.55, .57, .6], METAL = [.62, .62, .64], BLACK = [.02, .02, .025], GLASS = [.03, .04, .05, 1];
// ---------- the airliner, and the same one with its engines moved ----------
{ const all = load('a320-200_with_cockpit_ver_viii').meshes(), same = (x, y, z) => [x, y, z], LOOK = { 1: 0, 2: BLACK, 3: WHITE, 8: GREY, 9: METAL, 10: BLACK, 11: 'paint', 12: GREY, 0: WHITE };
  const engine = /^(Cube\.003|Cylinder\.001|Cube\.040|Cube\.066)_/, stab = /^(tail planw|Cylinder\.00[34]_)/, skip = /^(a |Cube\.02[1-9]|Cube\.03|Cylinder\.0(06|08|09|1\d|2\d)|Cylinder_(white|black|cockpit|floor)|Cube\.01[56]_|Cube\.00[256789]_|Cube\.010_|Cube\.04[1-9]|Cube\.05|Cube\.06[0-3]|Cube\.07[2-6]|Cube\.01[1278]_)/, keep = /^(Cube\.007_)/;
  const base = all.filter(m => LOOK[m.mat] !== undefined && (keep.test(m.name) || !skip.test(m.name))).map(m => ({ m, look: LOOK[m.mat] })); console.log(base.map(q => q.m.name).join(' '));
  for (const q of base) if (/^Cube\.020_/.test(q.m.name)) q.look = 'paint';
  // a dark lining, so nobody looks through the windows and out the other side
  const tube = (look, rings) => { const P = [], N = [], I = [], n = 20; for (const [x, k] of rings) for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; P.push(x, .02 + Math.cos(t) * .243 * k, Math.sin(t) * .253 * k); N.push(0, Math.cos(t), Math.sin(t)); } for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, o = r * n; I.push(o + i, o + j, o + n + j, o + i, o + n + j, o + n + i); } base.push({ look, m: { name: 'lining', mat: 2, P: Float32Array.from(P), N: Float32Array.from(N), U: new Float32Array(rings.length * n * 2), I: Uint32Array.from(I) } }); };
  tube('paint', [[-2.7, .6], [-2.45, .8], [-2.2, .97]]); tube(BLACK, [[-2.2, .97], [-.66, 1]]); tube(WHITE, [[-.66, 1.03], [-.293, 1.03]]); tube(BLACK, [[-.293, 1], [.6, .97]]); tube(WHITE, [[.6, .99], [.82, .96]]); tube(BLACK, [[.82, .8], [.95, .6]]);
  for (const q of all) if (/^Plane_/.test(q.name) && !q.name.includes('.')) { const e = base.find(v => v.m === q); if (e) e.look = GLASS; }
  const moved = (q, f) => { const P = Float32Array.from(q.m.P); for (let i = 0; i < P.length; i += 3) P.set(f(P[i], P[i + 1], P[i + 2]), i); return { ...q, m: { ...q.m, P } }; }, is = (q, r) => r.test(q.m.name), plain = base.filter(q => !is(q, engine)), eng = base.filter(q => is(q, engine) && !/^Cube\.066/.test(q.m.name)), cells = [0, .3];
  craft('jet', base, same, 37.6, cells);
  craft('rear', [...plain.map(q => is(q, stab) ? moved(q, (x, y, z) => [x - .1, y + .84, z - Math.sign(z) * .06]) : q), ...eng.map(q => moved(q, (x, y, z) => [(x + .5) * .8 - 2.42, (y + .255) * .68 + .1, (z - Math.sign(z) * .655) * .68 + Math.sign(z) * .4]))], same, 36, cells);
  craft('four', [...base, ...base.filter(q => is(q, engine)).map(q => moved(q, (x, y, z) => [x - .44, y + .05, z + Math.sign(z) * .72]))], same, 70, cells); }
// ---------- the small plane ----------
{ const g = load('plane'), t = { 1: 0, 3: 1, 5: 2, 4: GLASS }, list = g.j.nodes.flatMap((o, i) => o.mesh === undefined || t[g.j.meshes[o.mesh].primitives[0].material] === undefined || /^xtras_4_xtra/.test(o.name) ? [] : g.j.meshes[o.mesh].primitives.map(p => ({ look: t[p.material], spin: /^xtras_3/.test(o.name), m: { P: g.acc(p.attributes.POSITION), N: g.acc(p.attributes.NORMAL), U: g.acc(p.attributes.TEXCOORD_0), I: g.acc(p.indices) } })));
  craft('prop', list, (x, y, z) => [y, z, x], 8.3, [0, .09], { tile: 2, spin: { at: [.75, 439, 142.5], axis: 'x' } }); }
// ---------- the helicopter ----------
{ const all = load('ec_135').meshes(), t = { Object_7: 0, Object_9: 0, Object_11: GLASS, Object_17: 1, Object_25: 2 };
  craft('heli', all.filter(m => t[m.name] !== undefined).map(m => ({ m, look: t[m.name], spin: m.name === 'Object_9' })), (x, y, z) => [-z, y, x], 10.2, [.012, .11], { tile: 2, spin: { at: [0, -812.6, -5.3], axis: 'y' } }); }
b.save('planes', out);
