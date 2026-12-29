// "You" on the map: the people and the dog kept with their joints so they can be posed for any job (models/me.*), and the cars you can drive, taken from models/city.*.
// Run: node --max-old-space-size=6000 bake_me.mjs
import { readFileSync } from 'fs';
import { here, load, bin, pack, small, thin, pick } from './bake_kit.mjs';
const b = bin(), out = { rigs: {}, still: {} };
const sub = (a, c) => a.map((v, i) => v - c[i]), cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], dot = (a, c) => a.reduce((s, v, i) => s + v * c[i], 0), unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
const go = (M, p, w = 1) => [0, 1, 2].map(r => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r] * w);
function inverse(m) {                                                   // of a 4x4 made of turns, sizes and a shift
  const [a, d, g, , b_, e, h, , c, f, i, , x, y, z] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b_ * B + c * C, R = [A, B, C, 0, c * h - b_ * i, a * i - c * g, b_ * g - a * h, 0, b_ * f - c * e, c * d - a * f, a * e - b_ * d, 0].map(v => v / D);
  return [...R, -(R[0] * x + R[4] * y + R[8] * z), -(R[1] * x + R[5] * y + R[9] * z), -(R[2] * x + R[6] * y + R[10] * z), 1];
}
/** one body standing in the pose it was made in, one unit tall, looking along +x, with the place of every joint */
function rig(name, file, { which = () => true, clean, front, metres, cell = 0 }) {
  const g = load(file), { j, acc, mul, trs, par } = g, M = [], world = i => M[i] ||= (l => par[i] === undefined || par[i] < 0 ? l : mul(world(par[i]), l))(j.nodes[i].matrix || trs(j.nodes[i].translation || [0, 0, 0], j.nodes[i].rotation || [0, 0, 0, 1], j.nodes[i].scale || [1, 1, 1]));
  const node = j.nodes.find(o => o.mesh !== undefined && o.skin !== undefined && which(o)), skin = j.skins[node.skin], inv = acc(skin.inverseBindMatrices), names = skin.joints.map(n => clean(j.nodes[n].name)), I4 = i => [...inv.slice(i * 16, i * 16 + 16)], heads = skin.joints.map((_, i) => inverse(I4(i)).slice(12, 15));
  const base = names.findIndex(n => n === front.base), G = mul(world(skin.joints[base]), I4(base)), at = n => go(G, heads[names.indexOf(n)]), up = [0, 1, 0]; let ahead = front.left ? cross(sub(at(front.left), at(front.right)), up) : sub(at(front.head), at(front.tail)); ahead[1] = 0; ahead = unit(ahead); const side = cross(ahead, up), turn = p => [dot(p, ahead), p[1], dot(p, side)];
  const parts = j.meshes[node.mesh].primitives.map(p => { const P0 = acc(p.attributes.POSITION), N0 = acc(p.attributes.NORMAL), P = new Float32Array(P0.length), N = new Float32Array(P0.length); for (let i = 0; i < P.length; i += 3) { P.set(turn(go(G, [P0[i], P0[i + 1], P0[i + 2]])), i); N.set(unit(turn(go(G, [N0[i], N0[i + 1], N0[i + 2]], 0))), i); } return { P, N, U: acc(p.attributes.TEXCOORD_0), J: acc(p.attributes.JOINTS_0), W: acc(p.attributes.WEIGHTS_0), I: Uint32Array.from(acc(p.indices)) }; });
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const m of parts) for (let i = 0; i < m.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.P[i]); hi[i % 3] = Math.max(hi[i % 3], m.P[i]); } const k = 1 / (hi[1] - lo[1]), hip = turn(at(front.base)), mid = [hip[0], lo[1], hip[2]], fit = p => p.map((v, i) => (v - mid[i]) * k);
  // claws that hang on a helper joint belong to the nearest paw
  const paws = names.map((n, i) => /^(FF|FFB|IK)/.test(n) ? i : -1).filter(i => i >= 0), spots = heads.map(p => turn(go(G, p))), home = (n, P, v) => !paws.length || !/root|neutral|Pole/i.test(names[n]) ? n : paws.reduce((a, c) => Math.hypot(...spots[c].map((q, i) => q - P[v * 3 + i])) < Math.hypot(...spots[a].map((q, i) => q - P[v * 3 + i])) ? c : a);
  const parent = skin.joints.map(n => { let q = par[n]; while (q !== undefined && q >= 0) { const i = skin.joints.indexOf(q); if (i >= 0) return i; q = par[q]; } return -1; }); let tris = 0;
  out.rigs[name] = { metres, joints: names, parent, at: heads.map(p => fit(turn(go(G, p))).map(v => +v.toFixed(4))), parts: parts.map(m => { const t = thin(m, cell && cell / k), J = new Uint8Array(t.keep.length * 4), W = new Uint8Array(t.keep.length * 4); tris += t.I.length / 3; t.keep.forEach((v, i) => { let s = 0; for (let q = 0; q < 4; q++) s += m.W[v * 4 + q]; for (let q = 0; q < 4; q++) { J[i * 4 + q] = home(m.J[v * 4 + q], m.P, v); W[i * 4 + q] = Math.round(m.W[v * 4 + q] / s * 255); } }); return { position: pack(b, pick(m.P, t.keep, 3).map((v, i) => (v - mid[i % 3]) * k)), normal: b.push(small(pick(m.N, t.keep, 3))), uv: pack(b, pick(m.U, t.keep, 2)), joint: b.push(J), weight: b.push(W), index: b.push(Uint32Array.from(t.I)) }; }) };
  console.log(name, tris, 'triangles', names.length, 'joints, size', hi.map((v, i) => ((v - lo[i]) * k).toFixed(2)).join(' x '));
}
const mix = n => n.replace(/^mixamorig:/, '').replace(/_0?\d+$/, ''), crowd = load('low_detail_animated_crowd').j.nodes.filter(o => o.skin !== undefined).map(o => o.name);
crowd.forEach((n, i) => rig('p' + i, 'low_detail_animated_crowd', { which: o => o.name === n, clean: mix, front: { base: 'Hips', left: 'LeftArm', right: 'RightArm' }, metres: 1.75 }));
rig('dog', 'labrador_dog', { which: o => true, clean: n => n.replace(/_\d+$/, ''), front: { base: 'Body', head: 'Head', tail: 'Tail1' }, metres: .62, cell: .03 });
const city = JSON.parse(readFileSync(here('city.json'))), raw = readFileSync(here('city.bin')), cut = (T, [at, n]) => new T(raw.buffer.slice(raw.byteOffset + at, raw.byteOffset + at + n * T.BYTES_PER_ELEMENT));
for (const n of ['sedan', 'hatchback', 'wagon', 'suv', 'minivan', 'pickup']) { const q = city.still[n]; out.still[n] = { size: q.size, parts: q.parts.map(p => ({ mat: 0, position: [...b.push(cut(Int16Array, p.position)), p.position[2]], normal: b.push(cut(Int8Array, p.normal)), uv: [...b.push(cut(Int16Array, p.uv)), p.uv[2]], index: b.push(cut(Uint32Array, p.index)) })) }; }
b.save('me', out);
