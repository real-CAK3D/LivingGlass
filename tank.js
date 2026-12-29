// Things that stand and crawl in the terrariums, baked by bake_props.mjs: a mealworm ("Mealworm Party" by nodoxi), a cricket ("Grasshopper / Cricket Sculpt" by POLYCOSM),
import { stored } from './stored.js';
// rocks and plants (from the bearded dragon model by nataliedesign), bark and leaf pictures ("Realistic Trees Collection" by Jungle Jim, "Realistic Tree" by Daniel). All CC BY 4.0.
const file = n => stored(n), PICS = { 4: 'desert_plant.jpg', '4n': 'desert_plant_n.jpg', 7: 'desert_rock1.jpg', '7n': 'desert_rock1_n.jpg', 8: 'desert_rock2.jpg', '8n': 'desert_rock2_n.jpg', worm: 'worm.jpg', wormn: 'worm_bump.jpg', bark: 'tree_bark.jpg', barkn: 'tree_bark_bump.jpg', ash: 'tree_ash.webp', leaf: 'tree_leaf.webp', oakleaf: 'tree_oak.webp' };
let loading = null;
const files = () => loading ||= Promise.all([fetch(file('tank.json')).then(r => r.ok ? r.json() : Promise.reject(r.status)), fetch(file('tank.bin')).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)), ...Object.values(PICS).map(async n => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = file(n); await i.decode(); return i; })]).catch(e => { loading = null; throw e; });
const LEGS = ['frontL', 'frontR', 'midL', 'midR', 'hindL', 'hindR'];

export async function tankParts(T) {
  const [rig, bin, ...imgs] = await files(), keys = Object.keys(PICS), pics = {}, made = {}, tex = (k, color = !/n$/.test(k)) => pics[k] ||= (() => { const t = new T.CanvasTexture(imgs[keys.indexOf(k)]); t.flipY = false; t.wrapS = t.wrapT = 1000; t.anisotropy = 8; if (color) t.colorSpace = 'srgb'; return t; })();
  const shape = n => made[n] ||= (() => { const s = rig.shapes[n], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(bin, ...s.position), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(bin, ...s.normal), 4, true)); if (s.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(bin, ...s.uv), 2)); if (s.color) g.setAttribute('color', new T.BufferAttribute(new Uint8Array(bin, ...s.color), 4, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(bin, ...s.index), 1)); return g; })();
  const mat = (k, o = {}) => { const m = new T.MeshPhysicalMaterial({ map: tex(k), roughness: .8, side: T.DoubleSide, ...o }); if (PICS[k + 'n']) { m.normalMap = tex(k + 'n'); m.normalScale = new T.Vector2(1, -1); } return m; };
  const mats = { 4: mat('4', { roughness: .55 }), 7: mat('7'), 8: mat('8'), worm: mat('worm', { roughness: .34, clearcoat: .35, clearcoatRoughness: .4 }), shell: new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .3, clearcoatRoughness: .4, side: T.DoubleSide }) };
  const solid = (g, m, to) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; to?.add(o); return o; };
  return { tex, shape, mats, info: n => rig.shapes[n],
    /** a worm that can be bent: its own copy of the points, and the resting ones */
    worm() { const src = shape('worm'), g = src.clone(), o = solid(g, mats.worm), a = g.attributes.position; g.setAttribute('normal', new T.BufferAttribute(new Float32Array(a.count * 3), 3)); return { o, rest: src.attributes.position.array, still: src.attributes.normal.array }; },
    /** a cricket about half a unit long, feet at its origin, facing +x */
    cricket() { if (this.wild) return scanned(T, this.wild); const o = new T.Group(), body = new T.Group(); body.scale.setScalar(.46); body.position.y = .118; o.add(body); for (const n of ['cricket', 'cricketWings', 'cricketFeelers']) solid(shape(n), mats.shell, body); const feel = body.children[2]; const legs = LEGS.map((n, i) => { const h = new T.Group(), hip = rig.shapes[n].hip; h.position.set(...hip); const m = solid(shape(n), mats.shell, h); m.position.set(...hip.map(v => -v)); body.add(h); return h; }); o.userData = { body, legs, feel }; return o; },
  };
}
/** the photo-scanned field cricket (ffish.asia / floraZia.com, CC0): its legs and feelers are moved by where they are on the body */
function scanned(T, wild) {
  const o = new T.Group(), move = { value: new T.Vector4() }, m = wild.mat('cricket', 1).clone(); m.roughness = .5; m.clearcoat = .25; m.onBeforeCompile = s => { s.uniforms.move = move; s.vertexShader = 'uniform vec4 move;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 { float side = position.z > 0. ? 1. : -1., leg = smoothstep(.09, .22, abs(position.z)) * (1. - smoothstep(.13, .17, position.y)) * step(-.44, position.x) + smoothstep(.1, .2, abs(position.z)) * step(-.2, position.x) * step(.13, position.y); leg = min(leg, 1.);
 float pair = position.x < -.28 ? 0. : position.x < -.2 ? 1. : 2., st = move.x + pair * 3.14 + (side > 0. ? 3.14 : 0.); transformed.x += leg * move.y * sin(st) * .035; transformed.y += leg * move.y * max(0., cos(st)) * .025;
 float feel = position.y > .15 && position.x < .05 ? smoothstep(.12, .5, abs(position.z)) : 0.; feel *= pair < 2. || abs(position.z) > .28 ? 1. : 0.; transformed.x += feel * sin(move.w * 2.3 + side) * .07; transformed.y += feel * (.5 + .5 * sin(move.w * 3.1 + side * 2.)) * .08; }`); }; m.customProgramCacheKey = () => 'scan-cricket';
  const q = wild.still('cricket', () => m); q.rotation.y = Math.PI; q.scale.setScalar(.72); o.add(q); o.userData = { move }; return o;
}
/** how a cricket holds itself: step counts up while it walks, air is true in a jump */
export function moveCricket(o, t, walking, air) {
  const { legs, feel, body, move } = o.userData; if (move) { move.value.set(t * 24, move.value.y + ((walking ? 1 : 0) - move.value.y) * .2, air ? 1 : 0, t); return; } if (!legs) return; legs.forEach((h, i) => { const s = i % 2 ? -1 : 1, set = (i % 2) ^ ((i >> 1) % 2), a = walking ? Math.sin(t * 26 + (set ? Math.PI : 0)) : 0, hind = i > 3; h.rotation.set(walking ? Math.max(0, Math.cos(t * 26 + (set ? Math.PI : 0))) * -.12 * s : 0, a * (hind ? .14 : .32) * -s, air ? (hind ? .75 : -.35) : 0); }); feel.rotation.set(Math.sin(t * 2.3) * .05, Math.sin(t * 3.1) * .07, Math.sin(t * 1.7) * .06); body.position.y = .118 + (walking ? Math.abs(Math.sin(t * 26)) * .006 : Math.sin(t * 5) * .0015);
}
/** bends a worm: it crawls with a wave that runs along it, curls, and lifts its head */
export function moveWorm(f, T) {
  const { o, rest: r, still: s } = f, a = o.geometry.attributes.position, n = o.geometry.attributes.normal, t = f.t; const curl = Math.sin(t * .43) * 1.5 + Math.sin(t * .91 + 2) * .8, amp = .5 + .5 * Math.sin(t * .6 + 1), N = 24, px = [], pz = [], py = [], dir = []; let x = 0, z = 0, h = -curl / 2;
  for (let i = 0; i <= N; i++) { px.push(x); pz.push(z); dir.push(h); py.push(.012 * Math.max(0, Math.sin(i * .55 - t * 4)) * amp + (i < 5 ? Math.max(0, Math.sin(t * .8)) * (5 - i) ** 2 * .0035 : 0)); const d = 1 / N * (1 + .1 * Math.sin(i * .55 - t * 4)); x += Math.cos(h) * d; z += Math.sin(h) * d; h += curl / N + Math.sin(i * .5 - t * 2.4) * .075 * amp; }
  const mx = px[N >> 1], mz = pz[N >> 1]; for (let i = 0; i < a.count; i++) { const f = Math.max(0, Math.min(N - .001, (r[i * 3] + .5) * N)), k = Math.floor(f), w = f - k, e = r[i * 3 + 2], q = dir[k] + (dir[k + 1] - dir[k]) * w, c = Math.cos(q), d = Math.sin(q), nx = s[i * 4] / 127, nz = s[i * 4 + 2] / 127; a.setXYZ(i, px[k] + (px[k + 1] - px[k]) * w - d * e - mx, r[i * 3 + 1] + py[k] + (py[k + 1] - py[k]) * w, pz[k] + (pz[k + 1] - pz[k]) * w + c * e - mz); n.setXYZ(i, nx * c - nz * d, s[i * 4 + 1] / 127, nx * d + nz * c); }
  a.needsUpdate = n.needsUpdate = true;
}
