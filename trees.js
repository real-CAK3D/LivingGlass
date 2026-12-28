// Real tree and grass models standing in the scenes, many copies of each, moved by the scene's own wind and dressed by its own seasons and snow.
// Shapes: "Realistic Trees Collection" by Jungle Jim, "Realistic Tree" by Daniel, "Realistics grass 06" by Digital screen official (all CC BY 4.0), made small by bake_props.mjs.
const file = n => new URL('./models/' + n, import.meta.url), PICS = { bark: 'tree_bark.jpg', bump: 'tree_bark_bump.jpg', oakbark: 'oak_bark.jpg', ash: 'tree_ash.webp', oak: 'tree_oak.webp', pine: 'tree_pine.webp', leaf: 'tree_leaf.webp', grass: 'tree_grass.webp' };
let loading = null, ready = null;
/** fetches the models once; the page goes on without them if that fails */
export const loadTrees = () => loading ||= Promise.all([fetch(file('trees.json')).then(r => r.ok ? r.json() : Promise.reject(r.status)), fetch(file('trees.bin')).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)), ...Object.values(PICS).map(async n => { const i = new Image(); i.src = file(n); await i.decode(); return i; })]).then(([rig, bin, ...imgs]) => ready = { rig, bin, pics: Object.fromEntries(Object.keys(PICS).map((k, i) => [k, imgs[i]])) }).catch(e => { loading = null; console.warn('Using the simple trees:', e); return null; });
export const treesReady = () => !!ready;

// for each of the scene's tree codes (0 pine, 1 broad, 2 birch, 3 cherry, 4 bush, 5 evergreen bush): [model, leaf picture, bark picture, tint of the leaves]
const KINDS = [
  [['Medium2', 'pine', 'bark', [.8, .92, .82]], ['Medium11', 'pine', 'bark', [.72, .88, .78]]],
  [['oak', 'leaf', 'oakbark', [1, 1.05, .8]], ['Large', 'oak', 'bark', [1, 1, 1]], ['Large9', 'oak', 'bark', [.92, 1, .85]], ['Medium10', 'ash', 'bark', [1, 1, .95]]],
  [['Medium10', 'ash', 'bark', [1.15, 1.12, .8]]], [['Medium10', 'ash', 'bark', [1, 1, 1]]], [['Bush6', 'ash', 'bark', [1, 1.05, .9]]], [['Bush6', 'pine', 'bark', [.85, .95, .85]]], [['tuft', 'grass', 'bark', [1, 1, .9]]],
];
const MOVE = `
attribute vec4 iTree; attribute vec3 iRot; varying vec3 vTreeP; varying vec3 vTreeN; varying vec2 vTreeI;
vec3 turnTree(vec3 v) { return vec3(v.x * iRot.x - v.z * iRot.y, v.y, v.x * iRot.y + v.z * iRot.x); }
vec3 swayTree(vec3 p, float loose) {
  float H = iTree.w, r = clamp((p.y - iTree.y) / H, 0., 1.2), ph = iRot.z * 40.; vec2 W = windAt(iTree.xz); float sp = length(W), tb = windTurbAt(iTree.xz); vec2 dir = sp > 1e-4 ? W / sp : vec2(1., 0.);
  float f = .95 / sqrt(H), lean = (1. - exp(-sp * .3)) * .14, osc = sin(uTime * f * 6.2832 + ph) * .6 + sin(uTime * f * 14.7 + ph * 1.7) * .22; vec2 top = dir * lean * (1. + osc * (.25 + tb * .8)) * H;
  vec3 d = vec3(top.x, -dot(top, top) / H * .5 * r, top.y) * r * r; float e = (.003 + .004 * min(sp, 6.) + .014 * tb + uStorm * .005) * H; vec3 q = p / H * 9.;
  d += vec3(sin(uTime * 3.7 + q.x + q.y + ph), sin(uTime * 4.3 + q.z + ph) * .5, sin(uTime * 3.1 + q.z + ph)) * e * r * (.25 + loose); return d;
}`;

const LIFT = { ash: 2.3, oak: 1.75, pine: 2.1, leaf: 1.9, grass: 1.5 };
const FAR = '\n { vec2 px = vMapUv * vec2(textureSize(map, 0)) * TILE; float lod = max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))); diffuseColor.a *= 1. + lod * .38; }';
const open = (bin, [at, n, top]) => { const a = new Int16Array(bin, at, n), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] / 32767 * top; return o; };
/** share: how much of each tree is drawn, .05 to 1. Shapes keep their look because fewer leaves are drawn larger. */
export function realForest({ T, ctx, group, trash, ground, wrapWeather }, list, budget) {
  if (!ready || !list.length || budget / list.length < 170) return false; const { rig, bin, pics } = ready, tex = {}, picture = (k, color) => tex[k + color] ||= (() => { const t = new T.CanvasTexture(pics[k]); t.flipY = false; t.wrapS = t.wrapT = 1000; t.anisotropy = 4; if (color) t.colorSpace = 'srgb'; trash.push(t); return t; })();
  const sets = new Map(); for (const t of list) { const c = KINDS[t[3]] || KINDS[1], n = Math.floor((t[4] * 977 % 1) * c.length), k = t[3] + ':' + n; sets.has(k) ? sets.get(k).list.push(t) : sets.set(k, { code: t[3], kind: c[n], list: [t] }); }
  let full = 0; for (const s of sets.values()) full += s.list.length * rig.trees[s.kind[0]].parts.reduce((n, p) => n + p.index[1] / 3, 0); const share = Math.min(1, budget / full);
  for (const { code, kind: [name, leaves, bark, tint], list: trees } of sets.values()) {
    const at = new Float32Array(trees.length * 4), rot = new Float32Array(trees.length * 3); trees.forEach(([x, z, h, , r], i) => { at.set([x, ground(x, z) - h * .015, z, h * (code > 3 ? 1.1 : 1)], i * 4); rot.set([Math.cos(r * 6.28), Math.sin(r * 6.28), r], i * 3); }); const A = new T.InstancedBufferAttribute(at, 4), R = new T.InstancedBufferAttribute(rot, 3);
    for (const p of rig.trees[name].parts) {
      const keep = p.leaf ? share : Math.min(1, Math.max(.05, share * 1.7)), want = p.index[1] * keep, count = p.steps.find(s => s >= want) || p.index[1], grow = p.leaf ? Math.min(4.2, Math.sqrt(p.index[1] / count)) : 1, g = new T.InstancedBufferGeometry(), put = (k, a) => g.setAttribute(k, a);
      put('position', new T.BufferAttribute(p.pos ||= open(bin, p.position), 3)); put('normal', new T.BufferAttribute(new Int8Array(bin, ...p.normal), 4, true)); put('uv', new T.BufferAttribute(p.tuv ||= open(bin, p.uv), 2)); if (p.center) put('center', new T.BufferAttribute(p.mid ||= open(bin, p.center), 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(bin, p.index[0], count), 1)); put('iTree', A); put('iRot', R); g.instanceCount = trees.length;
      const evergreen = code === 0 || code > 4, straw = code === 6, tile = grow > 1.6 ? 2 : 1, U = { grow: { value: grow }, tint: { value: new T.Vector3(...tint) } }, place = s => { Object.assign(s.uniforms, ctx.uniforms, U); return `${ctx.GLSL_COMMON || ''}${MOVE}\n${p.leaf ? 'attribute vec3 center; uniform float grow;' : ''}\n`; };
      const vertex = s => { s.vertexShader = place(s) + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = turnTree(normalize(normal.xyz));').replace('#include <begin_vertex>', `vec3 tp = position; ${p.leaf ? `float own = fract(sin(dot(center, vec3(127.1, 311.7, 74.7))) * 43758.5); float left = ${evergreen ? '1.' : 'smoothstep(own - .02, own + .06, clamp(uLeafAmount + (iRot.z - .5) * .2, 0., 1.) * 1.05)'}; tp = center + (tp - center) * grow * left; vTreeI = vec2(iRot.z, own);` : 'vTreeI = vec2(iRot.z, 0.);'} vec3 transformed = turnTree(tp) * iTree.w + iTree.xyz; transformed += swayTree(transformed, ${p.leaf ? '.8' : '.1'}); vTreeP = transformed; vTreeN = turnTree(normalize(normal.xyz));`); };
      const m = new T.MeshStandardMaterial({ map: picture(p.leaf ? leaves : bark, true), roughness: p.leaf ? .7 : .92, side: p.leaf ? T.DoubleSide : T.FrontSide, alphaTest: p.leaf ? .4 : 0, envMapIntensity: .7 }); if (!p.leaf && bark === 'bark') { m.normalMap = picture('bump', false); }
      const uvs = p.leaf && tile > 1 ? `vec2 tuv = 1. - abs(1. - mod(vMapUv * ${tile}., 2.)); vec4 sampledDiffuseColor = textureGrad(map, tuv, dFdx(vMapUv) * ${tile}., dFdy(vMapUv) * ${tile}.); diffuseColor *= sampledDiffuseColor;` : '#include <map_fragment>';
      m.onBeforeCompile = s => { vertex(s); s.fragmentShader = `${ctx.GLSL_COMMON || ''}\n#define TILE ${tile}.\n#define LIFT ${(LIFT[leaves] || 1).toFixed(2)}\nvarying vec3 vTreeP; varying vec3 vTreeN; varying vec2 vTreeI; uniform vec3 tint; float treeThin = 0.;\n` + s.fragmentShader.replace('#include <map_fragment>', `${uvs}${p.leaf ? FAR : ''}
 { vec3 wn = normalize(vTreeN); ${p.leaf ? `diffuseColor.rgb *= tint * LIFT * (.8 + .4 * vTreeI.y); float L = dot(diffuseColor.rgb, vec3(.3, .59, .11));
 ${straw ? 'float dryg = smoothstep(1.5, 2.6, uSeason) * (1. - smoothstep(3.7, 4., uSeason)); diffuseColor.rgb = mix(diffuseColor.rgb * mix(.45, 1.1, clamp(vMapUv.y < 0. ? 0. : 1. - vMapUv.y, 0., 1.)), L * vec3(2., 1.5, .8), dryg);' : ''}${evergreen ? '' : `float au = smoothstep(1.35, 2., uSeason) * (1. - smoothstep(2.6, 3.2, uSeason)), sp = smoothstep(3.6, 4., uSeason) + (1. - smoothstep(.0, .7, uSeason)); float late = smoothstep(vTreeI.x * .5, vTreeI.x * .5 + .5, au + vTreeI.y * .25 * au); vec3 fall = mix(vec3(1.05, .3, .05), vec3(1.15, .72, .1), fract(vTreeI.x * 7.3 + vTreeI.y * .3)); diffuseColor.rgb = mix(diffuseColor.rgb, L * 2.4 * fall, late); diffuseColor.rgb *= mix(vec3(1.), vec3(1.12, 1.18, .75), clamp(sp, 0., 1.) * .5);${code === 3 ? ' diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .55, .66) * (.6 + .7 * L * 3.), uBlossom * step(vTreeI.y, .8));' : ''}`} treeThin = 1.;` : ''}
 float sn = snowCover(vTreeP.xz, wn) * smoothstep(${p.leaf ? '.05, .6' : '.35, .85'}, wn.y + (wgNoise(vTreeP.xz * 40. + vTreeP.y * 31.) - .5) * .5); vec4 gr = groundAt(vTreeP.xz); diffuseColor.rgb *= 1. - .22 * clamp(gr.y, 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.88, .92, .98), sn); treeThin *= 1. - sn; }`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + (p.leaf ? ' normal = normalize((viewMatrix * vec4(normalize(vTreeN), 0.)).xyz);' : '')).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n { float shade = cloudShadowAt(vTreeP); reflectedLight.directDiffuse *= shade; vec3 lv = normalize((viewMatrix * vec4(uLightDir, 0.)).xyz); float back = pow(saturate(dot(normalize(vViewPosition), -lv)), 3.); reflectedLight.directDiffuse += uLightColor * diffuseColor.rgb * (.05 + back * .3) * treeThin * shade * .32; }`); };
      m.customProgramCacheKey = () => ['real-tree', p.leaf, leaves, tile, evergreen, code === 3, straw].join(); const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: m.map, alphaTest: p.leaf ? .4 : 0, side: T.DoubleSide }); dm.onBeforeCompile = s => { vertex(s); if (p.leaf) s.fragmentShader = `#define TILE ${tile}.\n` + s.fragmentShader.replace('#include <map_fragment>', uvs + FAR); }; dm.customProgramCacheKey = () => ['real-tree-depth', p.leaf, tile, evergreen].join();
      const o = new T.Mesh(g, m); o.customDepthMaterial = dm; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.name = 'tree-' + name; group.add(o);
    }
  }
  return true;
}
