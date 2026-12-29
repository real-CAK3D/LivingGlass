// The realistic chameleon: "Chameleon" by Trouvaille (CC BY 4.0), given a skeleton by bake_chameleon.mjs. terrarium.js decides what it does; this moves the bones.
import { stored } from './stored.js';
const K = .031, RAD = Math.PI / 180;                                    // one model unit in glass units
const file = name => stored(name);
let loading = null;
const parts = () => loading ||= Promise.all([fetch(file('chameleon.json')).then(r => r.ok ? r.json() : Promise.reject(r.status)), fetch(file('chameleon.bin')).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)), ...['skin.jpg', 'horn.jpg'].map(async n => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = file(n); await i.decode(); return i; })]).catch(e => { loading = null; throw e; });

export async function realChameleon(T, group, tone, kind) { const [rig, bin, skin, horn] = await parts(); return new Real(T, group, tone, rig, bin, skin, horn, kind); }

// Jackson's chameleon: the same living body with the low crest and the three ringed horns of a male. Proportions follow the scan "Jackson's Chameleon" by the RISD Nature Lab (CC BY 4.0), a museum piece that cannot move by itself.
const LOW = [[28, 47], [34, 45.2], [38, 43], [42, 40.4], [46, 37], [50, 32.5], [54, 26.2], [58, 21.2]], HIGH = [[28, 47], [34, 51.5], [38, 57.4], [42, 57.4], [46, 52.8], [50, 43.5], [54, 28.5], [58, 21.2]], along = (l, x) => { if (x <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (x <= l[i][0]) { const f = (x - l[i - 1][0]) / (l[i][0] - l[i - 1][0]); return l[i - 1][1] + (l[i][1] - l[i - 1][1]) * f; } return l[l.length - 1][1]; };
const flat = (x, y) => { if (x < 28 || x > 57 || y < 24) return y; const h = along(HIGH, x), l = along(LOW, x); return h <= 24.5 ? y : 24 + (y - 24) * Math.min(1, (l - 24) / (h - 24)); };
/** one curved horn with growth rings, in the units of the model */
function hornShape(T, from, dir, up, long, wide) {
  const p = [], c = [], ix = [], N = 44, M = 12, d = new T.Vector3(...dir).normalize(), u = new T.Vector3(...up), s = new T.Vector3().crossVectors(d, u).normalize(); u.crossVectors(s, d).normalize();
  for (let i = 0; i <= N; i++) { const f = i / N, bend = f * f * long * .16, ring = Math.sin(f * 62) * .045 * (1 - f), r = wide * (1 - f) ** .72 * (1 + ring) + .05, o = new T.Vector3(...from).addScaledVector(d, f * long).addScaledVector(u, bend), k = .62 + .3 * f + ring * 3; for (let j = 0; j <= M; j++) { const a = j / M * 6.2832; p.push(o.x + (s.x * Math.cos(a) + u.x * Math.sin(a)) * r, o.y + (s.y * Math.cos(a) + u.y * Math.sin(a)) * r, o.z + (s.z * Math.cos(a) + u.z * Math.sin(a)) * r); c.push(.52 * k, .41 * k, .24 * k); if (i && j) { const q = i * (M + 1) + j; ix.push(q - M - 2, q - 1, q, q - M - 2, q, q - M - 1); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

class Real {
  constructor(T, group, tone, rig, bin, skin, horn, kind) {
    Object.assign(this, { T, rig, lid: { value: 0 }, open: { value: 0 } }); const M = () => new T.Matrix4(), tex = (img, color) => { const t = new T.CanvasTexture(img); t.flipY = false; t.wrapS = t.wrapT = 1000; t.anisotropy = 8; if (color) t.colorSpace = 'srgb'; return t; };
    this.bones = [...Array(rig.bones)].map(() => { const b = new T.Bone(); b.matrixAutoUpdate = false; group.add(b); return b; }); this.skeleton = new T.Skeleton(this.bones, this.bones.map(M)); this.mat = this.bones.map(b => b.matrix);
    const look = s => { Object.assign(s.uniforms, tone, { lid: this.lid, gape: this.open, green: { value: kind === 'jackson' ? 1 : 0 } }); s.vertexShader = 'attribute vec2 lip; varying vec2 vLip;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLip = lip;'); s.fragmentShader = 'uniform float sat, lid, gape, green; uniform vec3 tint; varying vec2 vLip;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 float pupil = min(distance(vMapUv, vec2(.362, .7236)), distance(vMapUv, vec2(.177, .873)));
 { float l = dot(diffuseColor.rgb, vec3(.3, .6, .1)), skinny = smoothstep(.018, .03, pupil); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(l), diffuseColor.rgb, .22) * mix(vec3(.42, .92, .16), vec3(.55, 1., .26), smoothstep(.1, .45, l)), green * skinny * .92); }
 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .2, .11), lid * smoothstep(.02, .013, pupil));
 diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, sat) * tint;
 float inside = step(.03, vLip.x) * step(vLip.x, .97) * step(abs(vLip.y), .9) * smoothstep(.05, .25, gape); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .11, .12), inside);`); };
    this.meshes = rig.meshes.map((m, i) => { const g = new T.BufferGeometry(), at = (k, A, n) => g.setAttribute({ bones: 'skinIndex', weights: 'skinWeight' }[k] || k, new T.BufferAttribute(new A(bin, ...m[k]), n)); at('position', Float32Array, 3); at('normal', Float32Array, 3); at('uv', Float32Array, 2); at('bones', Uint8Array, 4); at('weights', Float32Array, 4); at('lip', Float32Array, 2); g.setIndex(new T.BufferAttribute(new Uint32Array(bin, ...m.index), 1)); if (kind === 'jackson') { const a = g.attributes.position = g.attributes.position.clone(); for (let q = 0; q < a.count; q++) a.setY(q, flat(a.getX(q), a.getY(q))); g.computeVertexNormals(); }
      const img = i ? horn : skin, mat = new T.MeshPhysicalMaterial({ map: tex(img, true), bumpMap: tex(img, false), bumpScale: 1.6, roughness: .62, clearcoat: .1, clearcoatRoughness: .5 }); mat.onBeforeCompile = look; mat.customProgramCacheKey = () => 'real-chameleon'; const o = new T.SkinnedMesh(g, mat); o.bind(this.skeleton, M()); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); return o; });
    if (kind === 'jackson') { const m = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, clearcoat: .15 }); this.horns = [hornShape(T, [61, 13.6, 0], [1, .34, 0], [0, 1, 0], 19, 2.1), hornShape(T, [46.5, 23.6, 5.4], [1, .42, .1], [0, 1, 0], 25, 2.5), hornShape(T, [46.5, 23.6, -5.4], [1, .42, -.1], [0, 1, 0], 25, 2.5)].map(g => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.bones[3].add(o); return o; }); }
    this.a = M(); this.b = M(); this.q = new T.Quaternion(); this.v = [...Array(12)].map(() => new T.Vector3()); this.push = new T.Vector3(); this.k = new T.Vector3(K, K, K); this.lengths = rig.legs.map(l => [0, 1].map(i => { const p = [l.hip, l.knee, l.wrist]; return Math.hypot(...p[i].map((v, n) => v - p[i + 1][n])) * K; }));
  }
  /** a bone that puts model point `rest` at `to`, facing along d with its back towards up */
  stand(m, d, up, side, rest, to) { const [x, y, z, p] = this.v; m.makeBasis(x.set(...d), y.set(...up), z.set(...side)).scale(this.k); p.set(...rest).applyMatrix4(m); m.setPosition(to[0] - p.x, to[1] - p.y, to[2] - p.z); return m; }
  /** turns bone `m` (already placed) about a model point: yaw towards its side, pitch upwards, roll */
  bend(m, at, yaw, pitch, roll = 0) { const { a, b } = this; a.makeTranslation(...at); m.multiply(a); if (yaw) m.multiply(b.makeRotationY(-yaw)); if (pitch) m.multiply(b.makeRotationZ(pitch)); if (roll) m.multiply(b.makeRotationX(roll)); return m.multiply(a.makeTranslation(-at[0], -at[1], -at[2])); }
  spot(bone, p) { const v = this.v[4].set(...p).applyMatrix4(this.mat[bone]); return [v.x, v.y, v.z]; }
  get mouth() { return this.spot(3, [61, 11.5, 0]); }
  get neck() { return this.spot(1, [30, 22, 0]); }
  get heart() { return this.spot(1, [0, 25, 0]); }
  update(pet, F, dt) {
    const { rig, mat: m } = this, line = pet.home.lines[0], near = a => { const n = pet.along.findIndex(q => q <= a), f = F[n < 0 ? 50 : n]; return { ...f, c: f.c.map((v, i) => v - f.up[i] * pet.prof[Math.min(n < 0 ? 50 : n, 50)][0]) }; }, breath = Math.sin(pet.t * 1.5), go = this.go = (this.go || 0) + ((pet.pace ? 1 : 0) - (this.go || 0)) * Math.min(1, dt * 3), idle = pet.mood === 'sleep' ? 0 : 1 - go, walk = Math.sin(pet.gait) * go + Math.sin(pet.t * 1.1) * .45 * idle, side = Math.sin(pet.gait * .5) * go + Math.sin(pet.t * .62) * .4 * idle;
    const back = near(-20 * K), chest = near(15 * K), sleep = pet.mood === 'sleep', sink = sleep ? -.1 : 0, lift = (f, h) => f.c.map((v, i) => v + f.up[i] * h);
    this.stand(m[0], back.d, back.up, back.side, [-20, 0, 0], lift(back, sink + .014 * breath - .014 * walk)); this.stand(m[1], chest.d, chest.up, chest.side, [15, 0, 0], lift(chest, sink + .024 * breath + .032 * walk)); this.bend(m[0], [-20, 20, 0], -.07 * side, .03 * walk, .1 * side); this.bend(m[1], [15, 20, 0], .09 * side, .05 * walk, -.09 * side);
    // neck, head, and never through the branch
    const yaw = pet.yaw - .06 * side, pitch = Math.max(-1, Math.min(.35, pet.pitch - .06 * walk)); this.bend(m[2].copy(m[1]), [27, 22, 0], yaw * .5, pitch * .4); this.bend(m[3].copy(m[2]), [35, 22, 0], yaw * .5, pitch * .6);
    let worst = 0, off = this.v[5].set(0, 0, 0); for (const p of [[40, 6, 0], [48, 6, 6], [48, 6, -6], [56, 7, 3], [56, 7, -3], [62, 10, 0]]) { const q = this.spot(3, p); let d = 1e9, c = null, w = 0; for (let a = -.4; a < 3; a += .15) { const s = Math.max(0, Math.min(line.L, pet.s + pet.dir * a)), e = line.at(s), l = Math.hypot(q[0] - e[0], q[1] - e[1], q[2] - e[2]); if (l < d) { d = l; c = e; w = s; } } const deep = pet.home.width(w) + .13 - d; if (deep > worst) { worst = deep; off.set(q[0] - c[0], Math.max(q[1] - c[1], .06), q[2] - c[2]).normalize().multiplyScalar(deep); } }
    this.push.lerp(off, Math.min(1, dt * 7)); for (const [i, k] of [[2, .5], [3, 1]]) { const e = m[i].elements; e[12] += this.push.x * k; e[13] += this.push.y * k; e[14] += this.push.z * k; }
    const chew = pet.chew > 0 ? Math.max(0, Math.sin(pet.chew * 9)) * .16 : 0, gape = pet.mouth * .5 + chew; this.open.value = gape; this.bend(m[4].copy(m[3]), rig.jaw, 0, -gape);
    pet.eyes.forEach((e, i) => { const s = i ? -1 : 1, t = v => Math.max(-.5, Math.min(.5, v)); this.bend(m[5 + i].copy(m[3]), [rig.eye[0], rig.eye[1], rig.eye[2] * s], -t(e.yaw * .5) * s, 0, 0); this.bend(m[5 + i], [rig.eye[0], rig.eye[1], rig.eye[2] * s], 0, 0, -t(e.pitch * .5) * s); }); this.lid.value = pet.lid;
    pet.legs.forEach((l, i) => this.leg(pet, rig.legs[i], l, m[i < 2 ? 1 : 0], i, line));
    // the tail hangs to one side of the branch and keeps its curl
    const sway = Math.sin(pet.t * .5); let last = m[0]; rig.tail.forEach((j, k) => { const t = m[19 + k].copy(last), out = k < 3 ? .24 : k > 3 && k < 7 ? -.2 : 0; this.bend(t, j, out + (sleep ? 0 : Math.sin(pet.t * .8 - k * .5) * .05 + side * .05), (sleep ? .03 : 0) + Math.sin(pet.t * .55 - k * .3) * (sleep ? .01 : .05) - .04 * go); this.around(pet.home, t, j, rig.tail[k + 1] || j.map((v, n) => v * 2 - rig.tail[k - 1][n]), (6.6 - 5.2 * k / rig.tail.length) * K, [.12, .1, .98]); last = t; });
    for (const b of this.bones) b.matrixWorldNeedsUpdate = true;
  }
  /** the tail lies against a branch instead of going through it: swings this piece out to one side until it is clear */
  around(home, m, j, next, thick, side) {
    const wood = this.wood ||= home.lines.flatMap((l, i) => Array.from({ length: Math.ceil(l.L / .07) }, (_, n) => [...l.at(n * .07), home.width(n * .07, i) * 1.12])), { a, b, q } = this, [, , , , P, , , , , Q, d1, d2] = this.v;
    for (let go = 0; go < 4; go++) { P.set(...j).applyMatrix4(m); let deep = 0, to = null; for (const f of [1, .6]) { Q.set(...next).applyMatrix4(m).lerp(P, 1 - f); for (const [x, y, z, r] of wood) { const dx = Q.x - x, dy = Q.y - y, dz = Q.z - z, need = r + thick, D = dx * dx + dy * dy + dz * dz; if (D > need * need || need - Math.sqrt(D) < deep) continue; deep = need - Math.sqrt(D); const s = dx * side[0] + dy * side[1] + dz * side[2], out = -s + Math.sqrt(Math.max(0, s * s - D + need * need)); to = [f, (out + .004) / f]; } }
      if (!to || deep < .003) return; Q.set(...next).applyMatrix4(m); d1.subVectors(Q, P).normalize(); d2.set(...side).multiplyScalar(to[1]).add(Q).sub(P).normalize(); q.setFromUnitVectors(d1, d2); m.premultiply(a.makeTranslation(-P.x, -P.y, -P.z)).premultiply(b.makeRotationFromQuaternion(q)).premultiply(a.makeTranslation(P.x, P.y, P.z)); }
  }
  leg(pet, r, l, body, i, line) {
    const { T } = this, [x, y, z, , , , hip, knee, wrist, d1, d2, pole] = this.v, side = l.side, c = line.at(l.s), turn = pet.turning > .5 || !pet.turning ? 1 : -1, ld = line.dir(l.s).map(v => v * pet.dir * turn), w = pet.home.width(l.s); const up = l.step < 1 ? Math.sin(l.step * Math.PI) * .2 : 0;
    // the hand clamps round the branch, leaning out to its own side
    x.set(...ld).normalize(); z.set(-x.z, 0, x.x).normalize(); y.crossVectors(z, x); const lean = 38 * RAD * side, n = [0, 1, 2].map(k => y.getComponent(k) * Math.cos(lean) + z.getComponent(k) * Math.sin(lean)), s = [0, 1, 2].map(k => z.getComponent(k) * Math.cos(lean) - y.getComponent(k) * Math.sin(lean)), out = Math.max(0, w - 4.4 * K) * .85 + up, hand = this.mat[r.bone + 2]; this.stand(hand, [x.x, x.y, x.z], n, s, r.grip, c.map((v, k) => v + n[k] * out));
    hip.set(...r.hip).applyMatrix4(body); wrist.set(...r.wrist).applyMatrix4(hand); const [a, b] = this.lengths[i], D = Math.min(d1.subVectors(wrist, hip).length(), (a + b) * .995); d1.normalize(); const far = Math.max(D, Math.abs(a - b) + .02); pole.set(...r.knee).applyMatrix4(body).sub(hip); pole.addScaledVector(d1, -pole.dot(d1)).normalize();
    const cos = Math.max(-1, Math.min(1, (a * a + far * far - b * b) / (2 * a * far))); knee.copy(hip).addScaledVector(d1, a * cos).addScaledVector(pole, a * Math.sqrt(1 - cos * cos)); this.aim(this.mat[r.bone], body, r.hip, r.knee, hip, knee, d2); this.aim(this.mat[r.bone + 1], body, r.knee, r.wrist, knee, wrist, d2);
  }
  /** swings a bone from where the body would carry it so that it points from `from` to `to` */
  aim(m, body, r0, r1, from, to, d) { const { a, b, q, v } = this, rest = v[3].set(...r1).applyMatrix4(body), p = v[4].set(...r0).applyMatrix4(body), was = rest.sub(p).normalize(); d.subVectors(to, from).normalize(); q.setFromUnitVectors(was, d); m.copy(body).premultiply(a.makeTranslation(-p.x, -p.y, -p.z)).premultiply(b.makeRotationFromQuaternion(q)).premultiply(a.makeTranslation(from.x, from.y, from.z)); }
}
