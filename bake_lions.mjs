// The two real lions: models/src/lion_male.glb and lioness.glb -> models/lions.json, .bin and pictures. Each is set on its feet in its true size (metres, looking along +z, paws on 0),
// and its bones are gathered into one small skeleton that both share, so that lions.js can move either. Run: node bake_lions.mjs [folder of the .glb files], then python bake_lions_pics.py [folder]
import { glb } from './glb.mjs';
import { bin, pack, small, thin, close, pick, S } from './bake_kit.mjs';
const from = process.argv[2] ? process.argv[2].replace(/\/?$/, '/') : S, b = bin(), out = {};
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** bones: [name, its parent, the joint it turns round, every old bone that now moves with it (as the start of a name)] */
const legs = (front, back) => ['R', 'L'].flatMap(s => front.map(([n, up, j, all]) => [n + s, up === 'chest' ? up : up + s, j(s), all.map(f => f(s))])).concat(['R', 'L'].flatMap(s => back.map(([n, up, j, all]) => [n + s, up === 'hips' ? up : up + s, j(s), all.map(f => f(s))])));
const KINDS = {
  lion: {
    file: 'lion_male', shoulder: 1.2, even: 14, clip: 0, straight: ['Ear1.L', 'Ear1.R'], cells: [.0105, .024], whiskers: 1,
    bones: [['hips', null, 'Back_', ['Back_', 'Body', 'BackShoulder']], ['spine', 'hips', 'Torso_', ['Torso_']], ['chest', 'spine', 'Torso2', ['Torso2', 'FrontShoulder']], ['neck', 'chest', 'Torso3', ['Torso3', 'Neck1', 'Neck2']], ['neck2', 'neck', 'Neck3', ['Neck3']], ['head', 'neck2', 'Head', ['Head', 'Ear1', 'PoleTarget']],
      ...legs([['armF', 'chest', s => 'FrontUpperLeg.' + s, [s => 'FrontUpperLeg.' + s]], ['foreF', 'armF', s => 'FrontLowerLeg.' + s, [s => 'FrontLowerLeg.' + s]], ['pawF', 'foreF', s => 'IKFrontLeg.' + s, [s => 'IKFrontLeg.' + s, s => 'FF.' + s]]],
        [['thighB', 'hips', s => 'BackLeg.' + s, [s => 'BackLeg.' + s]], ['shinB', 'thighB', s => 'BackUpperLeg.' + s, [s => 'BackUpperLeg.' + s]], ['metaB', 'shinB', s => 'BackLowerLeg.' + s, [s => 'BackLowerLeg.' + s]], ['pawB', 'metaB', s => 'IKBackLeg.' + s, [s => 'IKBackLeg.' + s, s => 'FFB.' + s]]]),
      ...[1, 2, 3, 4, 5, 6].map(i => ['tail' + i, i > 1 ? 'tail' + (i - 1) : 'hips', 'Tail' + (i < 6 ? i : 6), i < 6 ? ['Tail' + i] : ['Tail6', 'Tail7', 'Tail8']])],
  },
  lioness: {
    file: 'lioness', shoulder: 1.05, clip: 1, cells: [0, .02],
    bones: [['hips', null, 'Pelvis', ['Pelvis', 'Spine1', 'Root']], ['spine', 'hips', 'Spine2', ['Spine2']], ['chest', 'spine', 'Chest_', ['Chest', 'LegFRCollarbone', 'LegFLCollarbone']], ['neck', 'chest', 'Neck1', ['Neck1', 'Neck2', 'NeckFix']], ['neck2', 'neck', 'Neck3', ['Neck3']], ['head', 'neck2', 'Head', ['Head', 'Ear', 'Eye', 'Nose', 'Mouth']], ['jaw', 'head', 'Jaw', ['Jaw', 'Tongue']],
      ...legs([['armF', 'chest', s => 'LegF' + s + '1', [s => 'LegF' + s + '1']], ['foreF', 'armF', s => 'LegF' + s + '2', [s => 'LegF' + s + '2']], ['metaF', 'foreF', s => 'LegF' + s + '3', [s => 'LegF' + s + '3']], ['pawF', 'metaF', s => 'LegF' + s + 'Ankle', [s => 'LegF' + s + 'Ankle', s => 'LegF' + s + 'Digit']]],
        [['thighB', 'hips', s => 'LegB' + s + '1', [s => 'LegB' + s + '1']], ['shinB', 'thighB', s => 'LegB' + s + '2', [s => 'LegB' + s + '2']], ['metaB', 'shinB', s => 'LegB' + s + '3', [s => 'LegB' + s + '3']], ['pawB', 'metaB', s => 'LegB' + s + 'Ankle', [s => 'LegB' + s + 'Ankle', s => 'LegB' + s + 'Digit']]]),
      ...[1, 2, 3, 4, 5, 6].map(i => ['tail' + i, i > 1 ? 'tail' + (i - 1) : 'hips', 'Tail' + i, ['Tail' + i]])],
  },
};

/** four weights that add up to exactly 255: anything else would pull the point towards the middle of the world */
const whole = W => { const o = Uint8Array.from(W, v => Math.round(v * 255)); for (let i = 0; i < o.length; i += 4) { let big = i; for (let k = 1; k < 4; k++) if (o[i + k] > o[big]) big = i + k; o[big] += 255 - o[i] - o[i + 1] - o[i + 2] - o[i + 3]; } return o; };

/** where every node is at time t of a movement */
function posed({ j, acc, mul, trs, par }, A, t) {
  const now = new Map();
  for (const c of A.channels) {
    if (c.target.path === 'weights') continue;
    const s = A.samplers[c.sampler], T = s.t ||= acc(s.input), V = s.v ||= acc(s.output), n = c.target.path === 'rotation' ? 4 : 3; let i = 0; while (i < T.length - 2 && T[i + 1] < t) i++;
    const one = T.length < 2, f = one ? 0 : Math.max(0, Math.min(1, (t - T[i]) / (T[i + 1] - T[i] || 1))), a = [...V.slice(i * n, i * n + n)], e = one ? a : [...V.slice((i + 1) * n, (i + 1) * n + n)], sign = n === 4 && a.reduce((q, v, k) => q + v * e[k], 0) < 0 ? -1 : 1, r = a.map((v, k) => v + (e[k] * sign - v) * f);
    if (n === 4) { const l = Math.hypot(...r); r.forEach((v, k) => { r[k] = v / l; }); }
    if (!now.has(c.target.node)) now.set(c.target.node, {}); now.get(c.target.node)[c.target.path] = r;
  }
  const M = [], own = i => { const n = j.nodes[i], q = now.get(i); return !q && n.matrix ? n.matrix : trs(q?.translation || n.translation || [0, 0, 0], q?.rotation || n.rotation || [0, 0, 0, 1], q?.scale || n.scale || [1, 1, 1]); }, world = i => M[i] ||= par[i] >= 0 ? mul(world(par[i]), own(i)) : mul(IDENTITY, own(i));
  return world;
}

for (const [name, K] of Object.entries(KINDS)) {
  const g = glb(from + K.file + '.glb'), { j, acc, mul } = g, A = j.animations[K.clip], node = n => j.nodes.findIndex(o => o.name?.startsWith(n) && !o.name.includes('_end')), at = (w, n) => w(node(n)).slice(12, 15);
  // the moment at which it looks straight ahead
  let when = 0; if (K.straight) { let best = 9; for (let t = 0; t < 8.3; t += .05) { const w = posed(g, A, t), [l, r] = K.straight.map(n => at(w, n)), off = Math.abs(l[2] - r[2]); if (off < best) { best = off; when = t; } } }
  const world = posed(g, A, when), list = [];
  for (const o of j.nodes) if (o.mesh !== undefined && o.skin !== undefined) for (const p of j.meshes[o.mesh].primitives) {
    const skin = j.skins[o.skin], inv = acc(skin.inverseBindMatrices), B = skin.joints.map((n, i) => mul(world(n), [...inv.slice(i * 16, i * 16 + 16)])), P0 = acc(p.attributes.POSITION), N0 = acc(p.attributes.NORMAL), J = acc(p.attributes.JOINTS_0), W = acc(p.attributes.WEIGHTS_0), n = P0.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) s += W[i * 4 + k]; for (let k = 0; k < 4; k++) { const f = W[i * 4 + k] / s, M = B[J[i * 4 + k]]; if (f) for (let r = 0; r < 3; r++) { P[i * 3 + r] += f * (M[r] * P0[i * 3] + M[4 + r] * P0[i * 3 + 1] + M[8 + r] * P0[i * 3 + 2] + M[12 + r]); N[i * 3 + r] += f * (M[r] * N0[i * 3] + M[4 + r] * N0[i * 3 + 1] + M[8 + r] * N0[i * 3 + 2]); } } const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let r = 0; r < 3; r++) N[i * 3 + r] /= l; }
    // old bones to new ones: the longest matching name wins
    const to = skin.joints.map(q => { const old = j.nodes[q].name; let best = -1, long = 0; K.bones.forEach((e, i) => { for (const s of e[3]) if (old.startsWith(s) && s.length > long) { best = i; long = s.length; } }); return best; });
    const j4 = new Uint8Array(n * 4), w4 = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const sum = new Map(); for (let k = 0; k < 4; k++) if (W[i * 4 + k]) { const q = to[J[i * 4 + k]]; if (q < 0) throw Error(name + ' has a bone without a home: ' + j.nodes[skin.joints[J[i * 4 + k]]].name); sum.set(q, (sum.get(q) || 0) + W[i * 4 + k]); } const all = [...sum.values()].reduce((a, v) => a + v, 0); [...sum].sort((a, c) => c[1] - a[1]).forEach(([q, v], k) => { j4[i * 4 + k] = q; w4[i * 4 + k] = v / all; }); }
    list.push({ P, N, U: Float32Array.from(acc(p.attributes.TEXCOORD_0)), J: j4, W: w4, I: Uint32Array.from(acc(p.indices)) });
  }
  // the male's points belong to their bones in leaps, which tears the mane and the legs into teeth when he moves: neighbours share theirs until it runs smoothly
  if (K.even) { const q = list[0], n = q.P.length / 3, same = new Map(), id = new Int32Array(n); for (let i = 0; i < n; i++) { const key = [0, 1, 2].map(r => Math.round(q.P[i * 3 + r] * 2000)).join(); if (!same.has(key)) same.set(key, same.size); id[i] = same.get(key); } const c = same.size, B = K.bones.length, near = Array.from({ length: c }, () => new Set()); for (let i = 0; i < q.I.length; i += 3) for (let e = 0; e < 3; e++) { const a = id[q.I[i + e]], d = id[q.I[i + (e + 1) % 3]]; if (a !== d) { near[a].add(d); near[d].add(a); } }
    let w = new Float32Array(c * B); const seen = new Uint8Array(c); for (let i = 0; i < n; i++) if (!seen[id[i]]) { seen[id[i]] = 1; for (let e = 0; e < 4; e++) w[id[i] * B + q.J[i * 4 + e]] += q.W[i * 4 + e]; } for (let turn = 0; turn < K.even; turn++) { const o = new Float32Array(c * B); for (let i = 0; i < c; i++) { const f = near[i].size ? .6 / near[i].size : 0; for (let r = 0; r < B; r++) { let v = w[i * B + r] * (f ? .4 : 1); for (const a of near[i]) v += w[a * B + r] * f; o[i * B + r] = v; } } w = o; }
    for (let i = 0; i < n; i++) { const best = [...w.subarray(id[i] * B, id[i] * B + B)].map((v, r) => [v, r]).sort((a, d) => d[0] - a[0]).slice(0, 4), all = best.reduce((a, v) => a + v[0], 0); best.forEach(([v, r], e) => { q.J[i * 4 + e] = r; q.W[i * 4 + e] = v / all; }); } }
  // how high the back is over the shoulders decides the size; the soles of the paws are the ground
  const joint = K.bones.map(e => at(world, e[2])), chest = joint[2], m = list[0]; let top = 0, low = 1e9, zl = 1e9, zh = -1e9; for (let i = 0; i < m.P.length; i += 3) { const [x, y, z] = m.P.subarray(i, i + 3); low = Math.min(low, y); if (Math.abs(x) < .12 * chest[1] && Math.abs(z - chest[2]) < .1 * chest[1]) top = Math.max(top, y); const tail = m.J[i / 3 * 4] >= K.bones.length - 6; if (!tail) { zl = Math.min(zl, z); zh = Math.max(zh, z); } }
  const k = K.shoulder / (top - low), fit = v => [v[0] * k, (v[1] - low) * k, (v[2] - (zl + zh) / 2) * k];
  for (const q of list) for (let i = 0; i < q.P.length; i += 3) q.P.set(fit(q.P.subarray(i, i + 3)), i);
  const o = out[name] = { shoulder: K.shoulder, length: +((zh - zl) * k).toFixed(2), bones: K.bones.map(e => e[0]), parent: K.bones.map(e => K.bones.findIndex(q => q[0] === e[1])), at: joint.map(v => fit(v).map(x => +x.toFixed(4))), bodies: [] };
  for (const cell of K.cells) {
    let points = 0, tris = 0; const parts = list.filter((_, i) => i !== K.whiskers || cell === K.cells[0]).map((q, i) => { const t = i === K.whiskers ? thin(q, .004) : thin(q, cell), n = t.keep.length, first = new Map(), one = Uint32Array.from(t.keep, (v, e) => { const c = t.cells?.[e]; if (c === undefined) return v; if (!first.has(c)) first.set(c, v); return first.get(c); }); points += n; tris += t.I.length / 3; return { P: close(pick(q.P, t.keep, 3), t.cells), N: pick(q.N, t.keep, 3), U: pick(q.U, t.keep, 2), J: pick(q.J, one, 4), W: pick(q.W, one, 4), I: t.I }; });
    const all = f => { const r = []; for (const q of parts) for (const v of q[f]) r.push(v); return r; }, I = []; let base = 0; for (const q of parts) { for (const v of q.I) I.push(v + base); base += q.P.length / 3; }
    o.bodies.push({ position: pack(b, all('P')), normal: b.push(small(all('N'))), uv: pack(b, all('U')), joint: b.push(Uint8Array.from(all('J'))), weight: b.push(whole(all('W'))), index: b.push(Uint16Array.from(I)) }); console.log(name, points, 'points', tris, 'triangles');
  }
  console.log(name, 'at', when.toFixed(2), 's; shoulder', K.shoulder, 'length without tail', o.length, 'scale', k.toFixed(3)); o.bones.forEach((n, i) => console.log('  ', n, o.at[i].join(' ')));
}
b.save('lions', out);
