// A Venetian gondola with its gondolier and two passengers. bake_gondola.mjs made models/gondola.*; who modelled the boat is in README.md and on the page. Sizes in metres, prow along +x, keel on y = 0.
import { stored } from './stored.js';
import { outdoors } from './wild.js';
import { Rig, person, pose, hand, loadBodies } from './rig.js';
let waiting = null, ready = null;
const wide = (bin, [a, n, top]) => { const s = new Int16Array(bin, a, n), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = s[i] / 32767 * top; return o; };
export const loadGondola = T => waiting ||= (async () => {
  const get = async (n, kind) => { const r = await fetch(stored(n)); if (!r.ok) throw r.status; return r[kind](); }, pic = async (n, color) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = stored(n); await i.decode(); const t = new T.CanvasTexture(i); t.flipY = false; t.wrapS = t.wrapT = 1000; t.anisotropy = 8; if (color) t.colorSpace = 'srgb'; return t; };
  const [info, bin, ...pics] = await Promise.all([get('gondola.json', 'json'), get('gondola.bin', 'arrayBuffer'), ...[0, 1].flatMap(i => [pic(`gondola${i}.jpg`, true), pic(`gondola${i}_rough.jpg`)])]);
  const parts = info.parts.map((p, i) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(wide(bin, p.position), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(bin, ...p.normal), 4, true)); g.setAttribute('uv', new T.BufferAttribute(wide(bin, p.uv), 2)); g.setIndex(new T.BufferAttribute(new Uint32Array(bin, ...p.index), 1)); return [g, pics[i * 2], pics[i * 2 + 1]]; });
  ready = { size: info.size, parts };
})().catch(e => { waiting = null; console.warn('Using the simple gondolas:', e); });
export const gondolaReady = () => !!ready;
/** the empty boat */
export function hull(d) {
  const T = d.T, dress = outdoors(d.ctx), o = new T.Group(); for (const [g, map, rough] of ready.parts) { const m = new T.Mesh(g, dress(new T.MeshStandardMaterial({ map, roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 1, side: T.DoubleSide }))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; o.add(m); } return o;
}

const SHIRT = [[.86, .85, .8], [.03, .06, .22]], TROUSER = [.018, .02, .03], sin = Math.sin, cos = Math.cos;
/** clothes painted on by joint: a striped shirt down to the wrists and dark trousers. wear: 1 shirt, 2 trousers, and how far along the stripes run */
function gondolier(T, rig, d, map) {
  const P = [], N = [], V = [], K = [], wear = [], up = rig.object.position.y, names = rig.joints; for (const p of rig.parts) { const g = p.g, a = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv.array; g.index.array.forEach((i, c) => { P.push(a[i * 3], a[i * 3 + 1] + up, a[i * 3 + 2]); N.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); V.push(u[i * 2], u[i * 2 + 1]); let best = 0; for (let k = 1; k < 4; k++) if (p.W[i * 4 + k] > p.W[i * 4 + best]) best = k; const j = names[p.J[i * 4 + best]], from = rig.heads[p.J[i * 4 + best]], far = Math.abs(p.P[i * 3 + 2] - from[2]); const kind = /Hand/.test(j) || /ForeArm/.test(j) && far > .13 ? 0 : /Spine|Arm|Shoulder/.test(j) ? 1 : /Hips|Leg/.test(j) ? 2 : 0; K.push(kind, /Arm/.test(j) ? 1 : 0, p.P[i * 3 + 1], p.P[i * 3 + 2]); if (c % 3 === 2) { const e = K.length - 12, two = o => K[e + 4 + o] === K[e + 8 + o] ? K[e + 4 + o] : K[e + o], w = two(0), arm = two(1); for (let q = 0; q < 3; q++) wear.push(w, arm ? K[e + q * 4 + 3] : K[e + q * 4 + 2]); } }); }
  const g = new T.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s)); F('position', P, 3); F('normal', N, 3); F('uv', V, 2); F('wear', wear, 2);
  const m = new T.MeshStandardMaterial({ map, roughness: .85 }), v = c => `vec3(${c.join()})`; m.onBeforeCompile = s => { s.vertexShader = 'attribute vec2 wear; varying vec2 vWear;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWear = wear;'); s.fragmentShader = 'varying vec2 vWear;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n { float l = clamp(dot(diffuseColor.rgb, vec3(.33)) * 1.6 + .55, .5, 1.15); if (vWear.x > 1.5) diffuseColor.rgb = ${v(TROUSER)}; else if (vWear.x > .5) diffuseColor.rgb = mix(${v(SHIRT[0])}, ${v(SHIRT[1])}, step(.5, fract(vWear.y * 24.))) * l; }`); }; m.customProgramCacheKey = () => 'gondolier';
  const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o;
}
const STERN = [-3.55, .8, .22], POST = [-4.06, 1.14, .5];
/** a boat with everyone in it: { o, row(t) }. The people step in once their bodies have loaded */
export function gondola(d, seed = 0) {
  const T = d.T, o = new T.Group(), boat = hull(d); o.name = 'gondola'; o.add(boat); const wood = new T.MeshStandardMaterial({ color: 0x7a5230, roughness: .6 }), straw = new T.MeshStandardMaterial({ color: 0xd9bf82, roughness: .9 }), ribbon = new T.MeshStandardMaterial({ color: seed % 2 ? 0x1d2f6a : 0xa01c22, roughness: .8 }), put = (p, g, m, x, y, z) => { const q = new T.Mesh(g, m); q.castShadow = true; q.frustumCulled = false; q.position.set(x, y, z); p.add(q); return q; };
  const oar = new T.Group(); put(oar, new T.CylinderGeometry(.022, .03, 3.1, 8), wood, 0, -1.55, 0); put(oar, new T.BoxGeometry(.15, 1.15, .026), wood, 0, -3.6, 0).rotation.y = 1.2; o.add(oar);
  { const bed = new T.MeshStandardMaterial({ color: 0x3a2618, roughness: .75 }); for (let i = -4; i <= 4; i++) put(o, new T.BoxGeometry(3.7 - Math.abs(i) * .12, .02, .094), bed, .5, .27 + (i % 2) * .004, i * .1); }   // floorboards, above the water line
  const post = new T.Vector3(...POST), held = new T.Vector3(-3.1, 1.92, .31), way = new T.Vector3(), down = new T.Vector3(0, -1, 0), grip = [];
  let man = null; loadBodies(T).then(b => { if (!d.group) return; const place = (name, p, x, y, z, turn, tall, dressed) => { const r = new Rig(T, b, name, new T.MeshStandardMaterial({ map: b.crowd, roughness: .85 })); person(r, p); const g = dressed ? gondolier(T, r, d, b.crowd) : r.object, h = new T.Group(); h.add(g); if (!dressed) g.position.y = r.object.position.y; h.scale.setScalar(tall); h.position.set(x, y, z); h.rotation.y = turn; o.add(h); return [h, r]; };
    const [h, r] = place(['p10', 'p12', 'p0'][seed % 3], pose({ spine: 24, twist: 14, nod: -14, aR: [46, 11, 40, 26], aL: [76, 19, 34, 25], lR: [24, 14, 0, 6], lL: [-16, 8, 0, 6] }), ...STERN, 0, 1.76, true); man = h; const a = hand(r, true), b2 = hand(r, false); grip.push(new T.Vector3(...a.map((v, i) => (v + b2[i]) / 2))); const top = r.point('Neck', [0, .115, 0]); const hat = new T.Group(); hat.position.set(top[0] + .012, top[1] + .014, top[2]); const S = 1 / 1.76; put(hat, new T.CylinderGeometry(.17 * S, .17 * S, .012 * S, 20), straw, 0, 0, 0); put(hat, new T.CylinderGeometry(.106 * S, .11 * S, .09 * S, 18), straw, 0, .05 * S, 0); put(hat, new T.CylinderGeometry(.112 * S, .112 * S, .032 * S, 18), ribbon, 0, .024 * S, 0); h.add(hat);
    const sit = { spine: -6, legs: [84, 72, 0, 5], arms: [28, 6, 50, 14] }, pair = [['p2', 'p11'], ['p17', 'p13'], ['p4', 'p9'], ['p5', 'p14']][seed % 4]; pair.forEach((n, i) => { if (b.info.rigs[n]) place(n, pose({ ...sit, look: i ? 18 : -18 }), -1.72, .1, i ? .27 : -.27, 0, i ? 1.68 : 1.76); });
  }).catch(e => console.warn('Nobody to row the gondola:', e));
  return { o, row(t, go = 1) { const a = t * 1.9 + seed, push = sin(a) * go, lift = Math.max(0, cos(a)) * go; if (man) { man.rotation.z = .02 - .085 * push; man.rotation.y = .1 * lift; man.position.x = STERN[0] + .05 * push; man.updateMatrix(); held.copy(grip[0]).applyMatrix4(man.matrix); } way.copy(post).sub(held).normalize(); oar.position.copy(held).addScaledVector(way, -.32); oar.quaternion.setFromUnitVectors(down, way); } };
}
