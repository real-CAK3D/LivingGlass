// The two real house models, drawn many times over: each house gets its own wall and roof colour, lit windows at night, shingles, boards and brick.
import { models } from './wild.js';
import { Solid, hex, pick } from './diorama.js';
const WALLS = [0xe9e5da, 0xcfd3d0, 0xb7c0bf, 0xd8cdb6, 0x9fb0b8, 0xc4b594, 0x8d9a86, 0xf1efe8, 0x7d8a94, 0xa9674e, 0xdcd3c0], ROOFS = [0x3b3c40, 0x4a4541, 0x57534f, 0x2f3338, 0x5c4a3f];
/** the model that suits a rectangle o (w along the ridge, d, turn) standing at height y, or null. m is glass units per metre */
export function homeFor(o, y, m, rnd, { h = 0, loose = false, wall, roof, toward } = {}) {
  const rig = models('homes'); if (!rig) return null; let best = null;
  for (const name of ['farmhouse', 'ranch']) for (const quarter of [0, 1]) { const [a, tall, b] = rig.size(name), w = quarter ? o.d : o.w, d = quarter ? o.w : o.d, sx = w / a / m, sz = d / b / m, off = Math.abs(Math.log(sx / sz)) + (quarter ? .06 : 0) + (h > 7 && name === 'ranch' ? .25 : 0) + (h && h < 5.5 && name === 'farmhouse' ? .2 : 0) + rnd() * .08; if (off > .36 || !loose && (Math.min(sx, sz) < .55 || Math.max(sx, sz) > 1.4)) continue; if (!best || off < best.off) best = { off, name, sx, sz, quarter, tall }; }
  if (!best) return null; const { name, sx, sz, quarter } = best; let turn = o.turn + (quarter ? Math.PI / 2 : 0); if (toward) { const fx = -Math.sin(turn), fz = Math.cos(turn); if (fx * (toward.x - o.x) + fz * (toward.z - o.z) < 0) turn += Math.PI; } else if (rnd() < .5) turn += Math.PI;
  const sy = Math.max(.72, Math.min(1.15, Math.sqrt(sx * sz))) ; return { name: name + (rnd() < .5 ? '' : '~'), x: o.x, y, z: o.z, turn, s: [sx * m, (loose ? Math.sqrt(sx * sz) : sy) * m, sz * m], high: best.tall * (loose ? Math.sqrt(sx * sz) : sy) * m, wall: tame([...(wall && (loose || rnd() < .45) ? wall : hex(pick(WALLS, rnd())))], .6), roof: tame([...(roof || hex(pick(ROOFS, rnd())))], .1 + rnd() * .05), seed: rnd() };
}
/** roofs and walls read from an aerial photo come out bleached: bring them back to the darkness real shingles and paint have */
export const lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
export const tame = (c, top) => { const l = lum(c), k = l > top ? (top + (l - top) * .12) / l : 1; return [c[0] * k, c[1] * k, c[2] * k]; };
const shapes = {};
function shape(T, name) {
  return shapes[name] ||= (() => { const rig = models('homes'), flip = name.endsWith('~'), g0 = rig.shapes(name.replace('~', ''))[0][0], p = g0.attributes.position, n = g0.attributes.normal, c = g0.attributes.color, N = p.count, P = new Float32Array(N * 3), M = new Float32Array(N * 3), C = new Float32Array(N * 3), A = new Float32Array(N * 3), R = new Float32Array(N), I = Uint32Array.from(g0.index.array), e = flip ? -1 : 1;
    for (let i = 0; i < N; i++) { const x = p.getX(i) * e, y = p.getY(i), z = p.getZ(i), nx = n.array[i * 4] / 127 * e, ny = n.array[i * 4 + 1] / 127, nz = n.array[i * 4 + 2] / 127, role = R[i] = n.array[i * 4 + 3], side = Math.abs(nx) > Math.abs(nz); P.set([x, y, z], i * 3); M.set([nx, ny, nz], i * 3); for (let k = 0; k < 3; k++) C[i * 3 + k] = (c.array[i * 4 + k] / 255) ** 2.2; const run = Math.hypot(nx, nz); A.set([side ? z : x, role === 3 && run > .1 ? y / run : Math.abs(ny) > .8 ? (side ? x : z) : y, role === 3 ? -.5 : role === 2 ? -.75 : 0], i * 3); }
    if (flip) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; const g = new T.BufferGeometry(), F = (k, a, s) => g.setAttribute(k, new T.BufferAttribute(a, s)); F('position', P, 3); F('normal', M, 3); F('color', C, 3); F('aw', A, 3); F('aRole', R, 1); g.setIndex(new T.BufferAttribute(I, 1)); return g; })();
}
export function raiseHomes(d, list, add) {
  const { T } = d, skin = new d.solid.constructor(); skin.copy(d.solid);
  skin.onBeforeCompile = (s, r) => { d.solid.onBeforeCompile(s, r);
    s.vertexShader = s.vertexShader.replace('attribute vec3 aw;', 'attribute vec3 aw; attribute float aRole, aSeed; attribute vec3 aWall, aRoof; varying float vRole, vSeed;').replace('#include <color_vertex>', '#include <color_vertex>\nvRole = aRole; vSeed = aSeed; if (aRole > 1.5 && aRole < 2.5) vColor.rgb = aWall; else if (aRole > 2.5 && aRole < 3.5) vColor.rgb = aRoof; else if (aRole > 5.5) vColor.rgb = mix(color.rgb, vec3(fract(aSeed * 7.) * .3, .05 + fract(aSeed * 13.) * .12, .04 + fract(aSeed * 23.) * .2), .75);');
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vP;', 'varying float vRole, vSeed; varying vec3 vP;').replace('diffuseColor.rgb = base;', `diffuseColor.rgb = base; float homeLit = 0.; float dry_ = 1. - sn;
      if (vRole > .5 && vRole < 1.5) { vec2 room = floor(aw / vec2(2.3, 2.75) + vSeed * 9.); float h = wgHash(room + floor(vSeed * 91.)); glass = 1.; homeLit = step(h, .42) * uNight * (.55 + .6 * fract(h * 17.)); diffuseColor.rgb = mix(vec3(.018, .026, .032), vec3(.24, .23, .21), step(.62, fract(h * 7.)) * .55); }
      else if (vRole > 2.5 && vRole < 3.5) { vec2 b = vec2(aw.x / .5, aw.y / .3); b.x += .5 * mod(floor(b.y), 2.) + .2 * wgHash(vec2(floor(b.y), vSeed)); vec2 f = fract(b); float far_ = 1. - smoothstep(.35, 1.1, fwidth(b.y)); diffuseColor.rgb *= mix(1., (.72 + .56 * wgHash(floor(b))) * mix(.5, 1., smoothstep(0., .22, f.y)) * mix(.75, 1., smoothstep(0., .08, f.x)), far_ * dry_); diffuseColor.rgb *= mix(1., .82 + .36 * wgNoise(aw * .55 + vSeed * 40.), dry_); }
      else if (vRole > 3.5 && vRole < 4.5) { vec2 b = vec2(aw.x / .23, aw.y / .078); b.x += .5 * mod(floor(b.y), 2.); vec2 f = fract(b); float m_ = smoothstep(0., .07, f.x) * smoothstep(0., .16, f.y); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(1.7, .7 + .6 * wgHash(floor(b)), m_), close * dry_); }
      else if (vRole > 4.5 && vRole < 5.5) { vec2 b = aw / vec2(.42, .27); b.x += .37 * mod(floor(b.y), 2.); b += .25 * (wgNoise(aw * 3.) - .5); vec2 f = abs(fract(b) - .5); float edge = smoothstep(.5, .38, max(f.x, f.y)); diffuseColor.rgb *= mix(1., mix(.45, .65 + .8 * wgHash(floor(b)), edge), close * dry_); }`)
      .replace('if (k < -1.) totalEmissiveRadiance', 'totalEmissiveRadiance += homeLit * vec3(1., .6, .27) * 1.15; if (k < -1.) totalEmissiveRadiance'); };
  skin.customProgramCacheKey = () => 'wg-homes';
  for (const name of new Set(list.map(h => h.name))) { const l = list.filter(h => h.name === name), g = shape(T, name).clone(), o = new T.Object3D(), put = (k, f, s) => g.setAttribute(k, new T.InstancedBufferAttribute(Float32Array.from(l.flatMap(f)), s)); put('aWall', h => h.wall, 3); put('aRoof', h => h.roof, 3); put('aSeed', h => [h.seed], 1);
    const m = new T.InstancedMesh(g, skin, l.length); m.frustumCulled = false; m.name = 'homes'; l.forEach((h, i) => { o.position.set(h.x, h.y, h.z); o.rotation.set(0, -h.turn, 0); o.scale.set(...h.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); add(m); }
  footings(d, list, add);
}
/** on a slope the downhill side of a house stands on a stone footing that reaches into the ground */
function footings(d, list, add) {
  const s = new Solid(), rig = models('homes');
  for (const h of list) {
    const [a, , b] = rig.size(h.name.replace('~', '')), w = a * h.s[0] * .97, e = b * h.s[2] * .97, c = Math.cos(h.turn), n = Math.sin(h.turn), m = h.s[1]; let low = 9;
    for (const u of [-.5, 0, .5]) for (const v of [-.5, 0, .5]) low = Math.min(low, d.height(h.x + u * w * c - v * e * n, h.z + u * w * n + v * e * c));
    if (h.y - low > .1 * m) s.box(h.x, low - .15 * m, h.z, w, h.y + .06 * m - low + .15 * m, e, [.2, .19, .175], h.turn);
  }
  if (s.p.length) { const o = add(new d.T.Mesh(s.geometry(), d.solid)); o.castShadow = o.receiveShadow = true; o.name = 'footings'; }
}
