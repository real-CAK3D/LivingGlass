// The real aircraft overhead: which shape a flight gets, how long it is, and the colour of its paint. bake_planes.mjs made the files models/planes.*.
import { stored } from './stored.js';
// Colours are close to each airline's own; there are no logos or names on them.
import { clamp } from './diorama.js';
const at = n => stored(n), SKIN = { jet: 'jet', rear: 'jet', four: 'jet', prop: 'prop', heli: 'heli' };
let waiting = null, ready = null;
async function get(url, kind) { for (const wait of [400, 1500, 0]) { try { const r = await fetch(url); if (!r.ok) throw r.status; return await r[kind](); } catch (e) { if (!wait || e === 404) throw e; await new Promise(r => setTimeout(r, wait)); } } }
export const aircraftReady = () => !!ready;
export function loadAircraft(T) {
  return waiting ||= (async () => {
    const [list, bin] = await Promise.all([get(at('planes.json'), 'json'), get(at('planes.bin'), 'arrayBuffer')]), pics = {}; await Promise.all(['jet', 'prop', 'heli'].flatMap(k => [k, k + '_paint']).map(async n => { const i = await createImageBitmap(await get(at(`fly_${n}.jpg`), 'blob'), { colorSpaceConversion: 'none' }), t = pics[n] = new T.CanvasTexture(i); t.flipY = false; t.anisotropy = 8; if (!/_paint/.test(n)) t.colorSpace = 'srgb'; }));
    ready = { T, list, bin, pics, shapes: {}, coats: {} };
  })().catch(e => { waiting = null; console.warn('Using the simple planes:', e); });
}
// length in metres and layout by aircraft type code: '' engines under the wings, r at the tail, 4 four of them, p propeller
const TYPES = {}; for (const [how, text] of Object.entries({
  jet: 'A318:31 A319:34 A320:38 A321:45 A19N:34 A20N:38 A21N:45 BCS1:35 BCS3:39 B733:33 B734:36 B735:31 B736:31 B737:34 B738:40 B739:42 B37M:36 B38M:40 B39M:42 B3XM:44 B752:47 B753:54 B762:49 B763:55 B764:61 B772:64 B77L:64 B773:74 B77W:74 B788:57 B789:63 B78X:68 A306:54 A310:47 A332:59 A333:64 A338:59 A339:64 A359:67 A35K:74 E170:30 E75L:32 E75S:32 E190:36 E195:39 E290:36 E295:41 P8:40 C295:25',
  rear: 'CRJ1:27 CRJ2:27 CRJ7:32 CRJ9:36 CRJX:39 E135:26 E145:30 E45X:30 MD81:45 MD82:45 MD83:45 MD88:45 MD90:47 B712:38 DC91:32 DC93:36 B721:41 B722:47 GLF3:25 GLF4:27 GLF5:29 GLF6:30 GA5C:28 GA6C:29 GA7C:34 GA8C:33 GLEX:30 GL5T:30 GL7T:34 CL30:21 CL35:21 CL60:21 C500:13 C501:13 C510:12 C525:13 C25A:15 C25B:16 C25C:16 C550:14 C551:14 C560:15 C56X:16 C650:17 C680:19 C68A:19 C700:22 C750:22 LJ31:15 LJ35:15 LJ40:17 LJ45:18 LJ55:17 LJ60:18 LJ75:18 E50P:13 E55P:16 E545:20 E550:21 F2TH:20 F900:20 FA50:19 FA7X:23 FA8X:24 H25B:16 HA4T:21 BE40:15 PRM1:14 G150:17 G280:20 ASTR:17 HDJT:13 EA50:10 SF50:10 PC24:17',
  four: 'B741:71 B742:71 B744:71 B748:76 B74S:56 A124:69 A342:59 A343:64 A345:68 A346:75 A388:73 K35R:42 C17:53 C5M:75 E3TF:47 B52:48 DC87:57 E6:46',
  prop: 'C130:30 C30J:30 DH8A:22 DH8B:22 DH8C:26 DH8D:33 AT43:23 AT45:23 AT72:27 AT75:27 AT76:27 SF34:20 B190:18 B350:14 BE20:13 BE9L:11 BE99:14 PC12:14 C208:12 TBM7:11 TBM8:11 TBM9:11 PC6T:11 DHC6:16 SW4:18 E120:20' })) for (const w of text.split(' ')) { const [t, l] = w.split(':'); TYPES[t] = [how, +l]; }
const TAIL = { AAL: '#5b7f9f', DAL: '#8e1230', UAL: '#0a3a8c', SWA: '#2747a8', AAY: '#f08a1c', ASA: '#0b3a5e', JBU: '#0a2f7a', FFT: '#1f7a45', NKS: '#f2d80e', SKW: '#0a3a8c', ENY: '#5b7f9f', RPA: '#3a5b86', EDV: '#8e1230', JIA: '#5b7f9f', PDT: '#5b7f9f', FDX: '#4d148c', UPS: '#4a2a14', GTI: '#15305e', EJA: '#23282f', ACA: '#c8141e', JZA: '#c8141e', WJA: '#0a7a8a', BAW: '#12295a', RYR: '#123a7c', EZY: '#ff6a00', AFR: '#1b2f6b', DLH: '#0a1a4a', KLM: '#1aa0dc', VIR: '#c01226', EIN: '#0b7a5e', IBE: '#c4161c', SWR: '#d0121e', THY: '#c4161c', UAE: '#b01522', QTR: '#5c0b32', ICE: '#0b2d6b', TAP: '#1a8a4a', HAL: '#5a2a80', CPZ: '#3a5b86', MXY: '#2a86c8', VXP: '#1c1f26', WJE: '#0a7a8a', POE: '#16305c', SCX: '#1a4fa0', AMX: '#123a7c', JAL: '#c4161c', ANA: '#123a86', KAL: '#2a78c0', AAR: '#8a8f98', CPA: '#0a5a56', KAP: '#1c3f7a' };
const SMALL = ['#8c1c22', '#1c3f8c', '#1d5a3c', '#23262c', '#b5651d', '#5a1f3c', '#2a6f8f', '#c4a21a'], ROTORS = ['#9c1c1e', '#1c2f5e', '#d8d9da', '#1f2227', '#c8641a', '#1d5a3c'];
const dice = s => { let h = 7; for (const c of s || '?') h = h * 31 + c.charCodeAt(0) >>> 0; return h; };
/** What this aircraft looks like. q is its record from the tracker */
export function looks(q) {
  const heli = q.category === 'A7', known = TYPES[q.t], n = dice(q.r || q.hex), line = TAIL[(q.flight || '').slice(0, 3)];
  const [model, metres] = heli ? ['heli', 12] : known || (/^A[45]$/.test(q.category) ? ['jet', 60] : q.category === 'A1' || !q.category && q.gs < 140 ? ['prop', 8.5] : q.category === 'A2' ? ['rear', 16] : ['jet', 38]);
  return { model, metres, size: clamp(metres / 37.6 * .34, model === 'prop' || model === 'heli' ? .17 : .19, .62), paint: heli ? ROTORS[n % ROTORS.length] : line || (model === 'prop' ? SMALL[n % SMALL.length] : ['#23303f', '#5a636e', '#1c3f8c', '#7a1f28'][n % 4]) };
}
const shape = (name, level, part) => ready.shapes[name + level + part] ||= (() => {
  const { T, bin } = ready, q = ready.list[name].levels[level][part], g = new T.BufferGeometry(), short = ([o, n, top], size) => { const s = new Int16Array(bin, o, n), f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = s[i] / 32767 * top; return new T.BufferAttribute(f, size); };
  g.setAttribute('position', short(q.position, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(bin, q.normal[0], q.normal[1]), 4, true)); g.setAttribute('uv', short(q.uv, 2)); g.setAttribute('kind', new T.BufferAttribute(new Uint8Array(bin, q.kind[0], q.kind[1]), 4, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(bin, q.index[0], q.index[1]), 1)); return g;
})();
const coat = (skin, paint) => ready.coats[skin + paint] ||= (() => {
  const { T, pics } = ready, m = new T.MeshStandardMaterial({ map: pics[skin], roughness: .42, metalness: .08, side: T.DoubleSide, emissive: 0x9fb4cc, emissiveIntensity: .035 }), own = { value: new T.Color(paint) }, mask = { value: pics[skin + '_paint'] };
  // kind: rgb a plain colour; a: 0 the picture, 1/4 plain, 1/2 plain and shiny (glass), 3/4 the owner's paint
  m.onBeforeCompile = s => { s.uniforms.uOwn = own; s.uniforms.uMask = mask; s.vertexShader = 'attribute vec4 kind; varying vec4 vKind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vKind = kind;'); s.fragmentShader = 'uniform vec3 uOwn; uniform sampler2D uMask; varying vec4 vKind;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n${skin === 'jet' ? 'if (!gl_FrontFacing && vKind.a < .12) diffuseColor.rgb = vec3(.012); else ' : ''}if (vKind.a > .62) diffuseColor.rgb = uOwn; else if (vKind.a > .12) diffuseColor.rgb = max(vKind.rgb, vec3(0.)); else diffuseColor.rgb *= mix(vec3(1.), uOwn, texture2D(uMask, vMapUv).g);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (vKind.a > .38 && vKind.a < .62) roughnessFactor = .08;'); };
  m.customProgramCacheKey = () => 'aircraft' + (skin === 'jet'); return m;
})();
let haze = null;
/** One aircraft: { group, tip, at, tail, long, step(dt, near) } sized `size` from nose to tail */
export function build(look) {
  const { T, list } = ready, { model, size } = look, q = list[model], group = new T.Group(), mat = coat(SKIN[model], look.paint), body = new T.Mesh(shape(model, 1, 'body'), mat); group.scale.setScalar(size); group.add(body); let turn = null, disc = null;
  if (q.hub) { turn = new T.Mesh(shape(model, 1, 'spin'), mat); const hub = new T.Group(); hub.position.set(...q.hub); turn.position.set(...q.hub.map(v => -v)); hub.add(turn); group.add(hub); turn = { mesh: turn, hub };
    haze ||= new T.MeshBasicMaterial({ color: 0x20242a, transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false }); disc = new T.Mesh(new T.CircleGeometry(model === 'heli' ? .49 : .155, 40), haze); disc.position.set(...q.hub); if (q.axis === 'y') disc.rotation.x = -Math.PI / 2; else disc.rotation.y = Math.PI / 2; disc.renderOrder = 4; group.add(disc); }
  let level = 1; return { group, metres: look.metres, tip: q.tip * size, at: -.08 * size, tail: -.5 * size, long: size, step(dt, near) { const l = near ? 0 : 1; if (l !== level) { level = l; body.geometry = shape(model, l, 'body'); if (turn) turn.mesh.geometry = shape(model, l, 'spin'); } if (turn) turn.hub.rotation[q.axis] += dt * (model === 'heli' ? 21 : 34); } };
}
