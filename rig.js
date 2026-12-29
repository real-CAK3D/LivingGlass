// A body with joints, posed by hand-written movements instead of recorded ones: the person on the map and their dog (models/me.*, made by bake_me.mjs).
import { stored } from './stored.js';
const RAD = Math.PI / 180, at = n => stored(n); let asked;
async function again(url, kind) { for (const wait of [400, 1500, 0]) { try { const r = await fetch(url); if (!r.ok) throw r.status; return await r[kind](); } catch (e) { if (!wait || e === 404) throw e; await new Promise(r => setTimeout(r, wait)); } } }
const wide = (bin, [a, n, top]) => { const s = new Int16Array(bin, a, n), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = s[i] / 32767 * top; return o; };
/** the bodies, cars and their pictures */
export const loadBodies = T => asked ||= (async () => {
  const picture = async n => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = at(n); await i.decode(); const t = new T.CanvasTexture(i); t.flipY = false; t.colorSpace = 'srgb'; t.anisotropy = 4; return t; };
  const [info, bin, crowd, dog, cars] = await Promise.all([again(at('me.json'), 'json'), again(at('me.bin'), 'arrayBuffer'), picture('crowd.jpg'), picture('farm_dog.jpg'), picture('city_cars.webp')]);
  return { info, bin, crowd, dog, cars };
})().catch(e => { asked = null; throw e; });
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const about = (k, deg) => { const q = [0, 0, 0, Math.cos(deg * RAD / 2)]; q[k] = Math.sin(deg * RAD / 2); return q; }, ONE = [0, 0, 0, 1], X = d => about(0, d), Y = d => about(1, d), Z = d => about(2, d), chain = (...q) => q.reduce(qmul);
const matrix = ([x, y, z, w], [a, b, c]) => [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c];
const turn = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];

/** One unit tall, looking along +x, standing on y = 0. sizes: how much bigger or smaller some joints are than in the model. */
export class Rig {
  constructor(T, bodies, name, material, { sizes = {}, parents = {} } = {}) {
    const r = bodies.info.rigs[name], bin = bodies.bin; Object.assign(this, { T, joints: r.joints, heads: r.at, metres: r.metres, id: Object.fromEntries(r.joints.map((n, i) => [n, i])) });
    this.parent = r.parent.map((p, i) => parents[r.joints[i]] !== undefined ? this.id[parents[r.joints[i]]] : p); this.size = r.joints.map(n => sizes[n] || [1, 1, 1]);
    this.order = []; const seen = new Set(), add = i => { if (i < 0 || seen.has(i)) return; add(this.parent[i]); seen.add(i); this.order.push(i); }; r.joints.forEach((_, i) => add(i));
    this.q = r.joints.map(() => ONE); this.world = r.joints.map(() => ONE); this.m = r.joints.map(() => matrix(ONE, [1, 1, 1])); this.at = r.at.map(p => [...p]); this.object = new T.Group();
    this.parts = r.parts.map(p => { const P = wide(bin, p.position), N4 = new Int8Array(bin, ...p.normal), n = P.length / 3, N = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N[i * 3 + k] = N4[i * 4 + k] / 127; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P.slice(), 3)); g.setAttribute('normal', new T.BufferAttribute(N.slice(), 3)); g.setAttribute('uv', new T.BufferAttribute(wide(bin, p.uv), 2)); g.setIndex(new T.BufferAttribute(new Uint32Array(bin, ...p.index), 1)); const o = new T.Mesh(g, material); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.object.add(o); return { P, N, g, J: new Uint8Array(bin, ...p.joint), W: new Uint8Array(bin, ...p.weight) }; });
  }
  /** set(name, turn) for each joint, then draw(): puts every point where its joints are. floor: shift the body so its lowest point stands on the ground */
  set(name, q) { const i = this.id[name]; if (i !== undefined) this.q[i] = q; }
  draw(lift = 0) {
    const { q, world, m, at, heads, parent, size } = this;
    for (const i of this.order) { const p = parent[i]; if (p < 0) { world[i] = q[i]; at[i] = [...heads[i]]; } else { world[i] = qmul(world[p], q[i]); const o = turn(m[p], [heads[i][0] - heads[p][0], heads[i][1] - heads[p][1], heads[i][2] - heads[p][2]]); at[i] = [at[p][0] + o[0], at[p][1] + o[1], at[p][2] + o[2]]; } m[i] = matrix(world[i], size[i]); }
    let low = 1e9; for (const { P, N, J, W, g } of this.parts) {
      const a = g.attributes.position.array, b = g.attributes.normal.array; for (let v = 0, n = P.length / 3; v < n; v++) { let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0; const px = P[v * 3], py = P[v * 3 + 1], pz = P[v * 3 + 2], ax = N[v * 3], ay = N[v * 3 + 1], az = N[v * 3 + 2];
        for (let k = 0; k < 4; k++) { const w = W[v * 4 + k] / 255; if (!w) continue; const j = J[v * 4 + k], M = m[j], h = heads[j], t = at[j], X = px - h[0], Y = py - h[1], Z = pz - h[2]; x += w * (M[0] * X + M[3] * Y + M[6] * Z + t[0]); y += w * (M[1] * X + M[4] * Y + M[7] * Z + t[1]); z += w * (M[2] * X + M[5] * Y + M[8] * Z + t[2]); nx += w * (M[0] * ax + M[3] * ay + M[6] * az); ny += w * (M[1] * ax + M[4] * ay + M[7] * az); nz += w * (M[2] * ax + M[5] * ay + M[8] * az); }
        a[v * 3] = x; a[v * 3 + 1] = y; a[v * 3 + 2] = z; b[v * 3] = nx; b[v * 3 + 1] = ny; b[v * 3 + 2] = nz; if (y < low) low = y; }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; }
    this.low = low; this.object.position.y = (lift - low) * this.object.scale.y;
  }
  /** a point that belongs to a joint, in this body's own space (standing on the ground) */
  point(name, off = [0, 0, 0]) { const i = this.id[name], o = turn(this.m[i], off); return [this.at[i][0] + o[0], this.at[i][1] + o[1] - this.low, this.at[i][2] + o[2]]; }
}

// ---------- a person ----------
// y (jump), pitch, roll, spine, twist, nod, look, right arm (forward, out, elbow, across), left arm, right leg (forward, knee, foot, out), left leg; all in degrees
export const STAND = [0, 0, 0, 0, 0, 0, 0, 2, 7, 12, 0, 2, 7, 12, 0, 0, 2, 0, 2, 0, 2, 0, 2];
export const pose = (o = {}) => { const p = [...STAND]; ['y', 'pitch', 'roll', 'spine', 'twist', 'nod', 'look'].forEach((k, i) => { if (o[k] !== undefined) p[i] = o[k]; }); [['aR', 7], ['aL', 11], ['lR', 15], ['lL', 19]].forEach(([k, i]) => { (o[k] || []).forEach((v, n) => { p[i + n] = v; }); }); if (o.arms) for (const i of [7, 11]) o.arms.forEach((v, n) => { p[i + n] = v; }); if (o.legs) for (const i of [15, 19]) o.legs.forEach((v, n) => { p[i + n] = v; }); return p; };
/** one step of walking; f is how far through (radians), run 0 to 1. Arms given in o stay where they are put. */
export function stride(f, run = 0, o = {}) { const s = Math.sin(f), c = Math.cos(f), A = 24 + 20 * run, bend = v => 5 + (44 + 50 * run) * Math.max(0, v) ** 1.4 + 14 * run, swing = 22 + 24 * run, e = 14 + 66 * run; const p = pose({ spine: 2 + 10 * run, twist: s * 5, ...o, lR: [A * s + 4 * run, bend(c), -4, 1], lL: [-A * s + 4 * run, bend(-c), -4, 1] }); if (!o.arms && !o.aR) [p[7], p[9]] = [-s * swing, e]; if (!o.arms && !o.aL) [p[11], p[13]] = [s * swing, e]; p[0] = run * Math.abs(s) * .05; return p; }
export function person(rig, p) {
  const { set } = rig, arm = (e, i) => { const g = e === 'Right' ? 1 : -1; rig.set(e + 'Arm', chain(Y(g * p[i + 3]), Z(p[i]), X(g * (90 - p[i + 1])))); rig.set(e + 'ForeArm', Y(g * p[i + 2])); }, leg = (e, i) => { const g = e === 'Right' ? 1 : -1; rig.set(e + 'UpLeg', chain(X(-g * p[i + 3]), Z(p[i]))); rig.set(e + 'Leg', Z(-p[i + 1])); rig.set(e + 'Foot', Z(p[i + 2])); };
  rig.set('Hips', chain(X(p[2]), Z(-p[1]))); rig.set('Spine2', chain(Y(-p[4]), Z(-p[3]))); rig.set('Neck', chain(Y(-p[6]), Z(-p[5]))); arm('Right', 7); arm('Left', 11); leg('Right', 15); leg('Left', 19); rig.draw(p[0]);
}
export const hand = (rig, right) => rig.point(right ? 'RightForeArm' : 'LeftForeArm', [0, 0, right ? .17 : -.17]);

// ---------- a dog ----------
export const PAWS = { 'IKFrontLeg.L': 'FrontLowerLeg.L', 'IKFrontLeg.R': 'FrontLowerLeg.R', 'IKBackLeg.L': 'BackLowerLeg.L', 'IKBackLeg.R': 'BackLowerLeg.R' };
/** how: stand, walk, run, sniff, sit, lie; f: how far through the step (radians); t: seconds, for the tail and breathing */
export function dog(rig, how, f, t, happy = 1) {
  const leg = (e, front, a, b, c) => { if (front) { rig.set('FrontUpperLeg.' + e, Z(a)); rig.set('FrontLowerLeg.' + e, Z(b)); rig.set('IKFrontLeg.' + e, Z(c)); } else { rig.set('BackLeg.' + e, Z(a)); rig.set('BackUpperLeg.' + e, Z(b)); rig.set('BackLowerLeg.' + e, Z(c)); rig.set('IKBackLeg.' + e, Z(-(a + b + c) * .6)); } }, s = Math.sin, c = Math.cos; let pitch = 0, neck = 0, bend = 0, lift = 0;
  if (how === 'run') { const g = s(f); pitch = -7 * c(f); bend = 9 * s(f); lift = .09 * Math.max(0, s(f + .6)); for (const [e, o] of [['L', 0], ['R', .45]]) { const a = s(f + o), k = Math.max(0, c(f + o)); leg(e, 1, 46 * a, -70 * k, 34 * k); const h = s(f + 2.7 + o), q = Math.max(0, c(f + 2.7 + o)); leg(e, 0, 42 * h, -26 * q, 38 * q); } neck = -16 - 6 * g; }
  else if (how === 'walk') { for (const [e, o] of [['L', 0], ['R', Math.PI]]) { const a = s(f + o), k = Math.max(0, c(f + o)); leg(e, 1, 22 * a, -38 * k, 22 * k); const h = s(f + o + Math.PI), q = Math.max(0, c(f + o + Math.PI)); leg(e, 0, 20 * h, -14 * q, 22 * q); } lift = .012 * Math.abs(s(f)); neck = 3 * s(f * 2); }
  else if (how === 'sniff') { for (const e of ['L', 'R']) { leg(e, 1, 0, 0, 0); leg(e, 0, 0, 0, 0); } neck = -74 + 5 * s(t * 5); pitch = -5; }
  else if (how === 'sit') { pitch = 38; for (const e of ['L', 'R']) { leg(e, 1, -34, 0, -3); leg(e, 0, 62, -52, 26); } neck = -20 + 4 * s(t * .8); }
  else if (how === 'lie') { for (const e of ['L', 'R']) { leg(e, 1, 70, 8, 6); leg(e, 0, 58, -40, 60); } neck = -6 + 4 * s(t * .6); }
  else { for (const e of ['L', 'R']) { leg(e, 1, 0, 0, 0); leg(e, 0, 0, 0, 0); } neck = 4 * s(t * .9); }
  rig.set('Body', Z(pitch)); rig.set('Torso', Z(bend)); rig.set('Neck1', chain(Y(how === 'run' ? 0 : 14 * s(t * .7)), Z(neck * .6))); rig.set('Head', Z(neck * .4)); const wag = how === 'run' ? 8 : 26 * happy; rig.set('Tail1', chain(Y(wag * s(t * 13)), Z(how === 'run' ? -16 : -28 - 6 * happy))); rig.set('Tail3', Y(wag * .7 * s(t * 13 - .7))); for (const e of ['L', 'R']) rig.set('Ear2.' + e, X((e === 'L' ? -1 : 1) * (how === 'run' ? 16 + 14 * s(f * 2) : 0)));
  rig.draw(lift);
}
