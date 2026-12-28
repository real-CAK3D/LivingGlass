// The furniture of the reading room in models/src -> models/room.*. Run: node bake_room.mjs, then python bake_room_pics.py. Who made each one is listed in README.md and on the page.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'fs';
import { here, load, bin, still, pick } from './bake_kit.mjs';
import { glb } from './glb.mjs';
mkdirSync(here('tmp/'), { recursive: true });
/** Poly Haven gives a .gltf with files beside it: put together as one .glb, so the same reader can be used */
function haven(name) {
  const dir = n => new URL(`./models/src/polyhaven/${name}/${n}`, import.meta.url), j = JSON.parse(readFileSync(dir(name + '.gltf'))), chunks = [readFileSync(dir(decodeURI(j.buffers[0].uri)))]; let size = chunks[0].length;
  for (const i of j.images) { const b = readFileSync(dir(decodeURI(i.uri))), pad = (4 - size % 4) % 4; chunks.push(Buffer.alloc(pad), b); size += pad; i.bufferView = j.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: b.length }) - 1; delete i.uri; size += b.length; }
  let s = Buffer.from(JSON.stringify(j)); s = Buffer.concat([s, Buffer.alloc((4 - s.length % 4) % 4, 32)]); const h = Buffer.alloc(20), t = Buffer.alloc(8); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + s.length + size, 8); h.writeUInt32LE(s.length, 12); h.write('JSON', 16); t.writeUInt32LE(size, 0); t.write('BIN\0', 4);
  const to = here('tmp/' + name + '.glb'); writeFileSync(to, Buffer.concat([h, s, t, ...chunks])); const g = glb(decodeURI(to.pathname.slice(1))); g.temp = to; return g;
}
const b = bin(), out = { still: {}, skins: {}, like: {} }, pics = {};
/** as = name in the app; o.keep(mesh) chooses parts, o.split names them, o.cell = size of the smallest detail kept */
function item(as, g, o = {}) {
  let ms = o.shapes || g.meshes(); for (const m of ms) m.U ||= new Float32Array(m.P.length / 3 * 2); if (o.keep) ms = ms.filter(o.keep); if (o.edit) ms = ms.map(o.edit); still(b, out.still, as, ms, o); ms = ms.map(m => ({ ...m, mat: m.mat % 100 })); if (o.like) { out.like[as] = o.like; return; }
  const done = {}; for (const i of new Set(ms.map(m => m.mat))) { const m = g.j.materials[i], q = m.pbrMetallicRoughness || {}, sg = m.extensions?.KHR_materials_pbrSpecularGlossiness, img = t => t && g.j.textures[t.index].source, k = `${as}${i}`, s = { rough: q.roughnessFactor ?? 1, metal: q.metallicFactor ?? 1, ...o.look };
    for (const [n, t] of [['map', q.baseColorTexture || sg?.diffuseTexture], ['normal', m.normalTexture], ['arm', q.metallicRoughnessTexture]]) { const id = img(t); if (id === undefined || o.skip?.includes(n)) continue; if (done[n + id]) { s[n] = done[n + id]; continue; } const I = g.j.images[id]; writeFileSync(here(`tmp/room_${k}_${n}`), g.view(I.bufferView)); pics[`room_${k}_${n}`] = o.size || 1024; s[n] = done[n + id] = `room_${k}_${n}.jpg`; }
    if (!s.arm) s.metal = 0; if (q.baseColorFactor && !s.map) s.color = q.baseColorFactor; out.skins[k] = s; }
  if (g.temp) rmSync(g.temp);
}
/** splits a shape into its loose pieces: want(low corner, high corner) says which group a piece belongs to, or null to leave it out */
function pieces(m, want) {
  const n = m.P.length / 3, f = Int32Array.from({ length: n }, (_, i) => i), root = i => { while (f[i] !== i) i = f[i] = f[f[i]]; return i; }, at = new Map(), box = new Map(), sets = new Map();
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(q => m.P[i * 3 + q].toFixed(4)).join(); if (at.has(k)) f[root(i)] = root(at.get(k)); else at.set(k, i); } for (let i = 0; i < m.I.length; i += 3) { f[root(m.I[i])] = root(m.I[i + 1]); f[root(m.I[i + 1])] = root(m.I[i + 2]); }
  for (const v of m.I) { const k = root(v); let e = box.get(k); if (!e) box.set(k, e = [[9e9, 9e9, 9e9], [-9e9, -9e9, -9e9]]); for (let q = 0; q < 3; q++) { e[0][q] = Math.min(e[0][q], m.P[v * 3 + q]); e[1][q] = Math.max(e[1][q], m.P[v * 3 + q]); } }
  for (const [k, e] of box) box.set(k, want(...e)); for (let i = 0; i < m.I.length; i += 3) { const g = box.get(root(m.I[i])); if (g !== null) (sets.get(g) || sets.set(g, []).get(g)).push(m.I[i], m.I[i + 1], m.I[i + 2]); }
  return Object.fromEntries([...sets].map(([g, I]) => { const map = new Map(), keep = [], J = I.map(v => { let q = map.get(v); if (q === undefined) { map.set(v, q = keep.length); keep.push(v); } return q; }); return [g, { mat: m.mat, name: m.name, P: pick(m.P, keep, 3), N: pick(m.N, keep, 3), U: pick(m.U, keep, 2), I: Uint32Array.from(J) }]; }));
}
/** turns shapes about the upright so that they stand square */
function square(ms) { let best = 9e9, turn = 0; const spin = (P, a) => { const c = Math.cos(a), s = Math.sin(a); return P.map((v, i) => i % 3 === 0 ? v * c + P[i + 2] * s : i % 3 === 1 ? v : v * c - P[i - 2] * s); }; for (let d = 0; d < 90; d += .5) { const lo = [9e9, 0, 9e9], hi = [-9e9, 0, -9e9]; for (const m of ms) spin(m.P, d * Math.PI / 180).forEach((v, i) => { if (i % 3 !== 1) { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); } }); const a = (hi[0] - lo[0]) * (hi[2] - lo[2]); if (a < best) { best = a; turn = d * Math.PI / 180; } } return ms.map(m => ({ ...m, P: spin(m.P, turn), N: spin(m.N, turn) })); }
const src = process.argv.includes('names') ? null : 1;
if (!src) { for (const n of ['bookcases', 'sofa_couch']) console.log(n, load(n).meshes().map(m => { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; m.P.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); return `\n${m.name} mat${m.mat} ${lo.map(v => v.toFixed(2))} .. ${hi.map(v => v.toFixed(2))}`; }).join('')); process.exit(); }
item('bud', load('weed_bud'), { cell: .03, size: 2048, skip: ['arm'] });
item('nug', load('moon_nug'), { cell: .017, keep: m => m.mat === 0 });
item('joint', load('joint_scan'));
{ const g = load('hammock'), q = pieces(g.meshes()[0], (lo, hi) => lo[1] > .58 && Math.max(-lo[2], hi[2]) < 1.38 ? 'cloth' : 'stand'); q.cloth.mat = 100; item('hammock', g, { size: 2048, shapes: [q.stand, q.cloth] }); }   // part 100 is what swings
item('couch', load('sofa_couch'), { cell: .009, keep: m => [0, 1, 4].includes(m.mat) });
item('tv', load('flat_tv'));
{ const g = load('retro_radio'); item('radio', g, { shapes: [pieces(g.meshes()[0], (lo, hi) => lo[0] < -.42 || hi[1] < .21 ? null : 1)[1]] }); }   // without the slab it stood on
item('tallcase', load('bookcases'), { size: 2048, keep: m => /^Victorian Bookcase Tall/.test(m.name), tall: true });
item('lowcase', load('bookcases'), { like: 'tallcase', shapes: square(load('bookcases').meshes().filter(m => /^Victorian Bookcase Small/.test(m.name))), tall: true });
item('ashtray', load('ashtray'));
item('grinder', load('herb_grinder'), { cell: .042 });
{ const g = load('ojai_rug'), ms = g.meshes(); ms.forEach((m, i) => { for (const k of ['P', 'U', 'I']) writeFileSync(here(`tmp/rug_${i}_${k}`), Buffer.from(new (k === 'I' ? Uint32Array : Float32Array)(m[k]).buffer)); }); writeFileSync(here('tmp/rug.json'), JSON.stringify(ms.map(m => m.mat))); g.j.images.forEach((q, i) => writeFileSync(here('tmp/rugpic_' + i), g.view(q.bufferView)));   // seen from above, by bake_room_pics.py
  const P = [], N = [], U = [], I = [], n = 24, w = .5, d = .348; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const e = Math.min(i, j, n - i, n - j); P.push((i / n * 2 - 1) * w, e ? .009 + .002 * Math.sin(i * 1.3) * Math.sin(j * 1.7) : 0, (j / n * 2 - 1) * d); N.push(0, 1, 0); U.push(i / n, j / n); if (i < n && j < n) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } }
  still(b, out.still, 'rug', [{ mat: 0, P: Float32Array.from(P), N: Float32Array.from(N), U: Float32Array.from(U), I: Uint32Array.from(I) }]); out.skins.rug0 = { rough: 1, metal: 0, map: 'room_rug0_map.jpg', normal: 'room_rug0_normal.jpg' }; }
{ const g = load('hifi_stack'), q = pieces(g.meshes()[0], (lo, hi) => (lo[0] + hi[0]) / 2 > 70 ? 'speakerr' : (lo[0] + hi[0]) / 2 < -100 ? 'speakerl' : 'records'); for (const n of ['records', 'speakerl', 'speakerr']) item(n, g, { shapes: n === 'records' ? [q[n]] : square([q[n]]), tall: true, like: n === 'records' ? undefined : 'records' }); }
item('cat', load('sleeping_cat'), { cell: .013 });
for (const [as, n, o] of [['table', 'CoffeeTable_01'], ['side', 'side_table_01'], ['pillows', 'throw_pillows_01'], ['pendant', 'modern_ceiling_lamp_01'], ['stone', 'stone_01', { cell: .02 }], ['moss', 'rock_moss_set_01', { cell: .014 }], ['rock', 'namaqualand_boulder_02', { cell: .02 }]]) item(as, haven(n), o);
b.save('room', out); writeFileSync(here('tmp/room_pics.json'), JSON.stringify(pics));
