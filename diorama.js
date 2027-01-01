// Builds a landscape for the glass from a plain description, and swaps it with the original valley.
// The ground, soil, grass, flowers, trees, rocks and water are the original's own code, stood on a different shape.
// The original weather keeps working because rain, snow, fog and lightning all read ctx.terrain, which is updated here.
import { lawn } from './lawn.js';
import { metreOf, soil, soilKey } from './soil.js';
import { raiseHomes } from './homes.js';
import { EARTH_HEAD, earthOf, earthy } from './earth.js';
import { Cars } from './lod.js';
import { realForest, treesReady } from './trees.js';
import { lily } from './pond.js';
import { Prints } from './prints.js';
import { Wanderer, carMetre, settle } from './road.js';
export const W = 12, D = 8, SEA = .1;
const RX = 384, RZ = 256, GX = 481, GZ = 321;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, f) => a + (b - a) * f;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const random = seed => () => { seed = seed + 1831565813 >>> 0; let e = seed; e = Math.imul(e ^ e >>> 15, e | 1); e ^= e + Math.imul(e ^ e >>> 7, e | 61); return ((e ^ e >>> 14) >>> 0) / 4294967296; };
const rawHash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
// noise asks for the same whole-number spots over and over: each is worked out once and kept
const KEPT = new Float64Array(1 << 20).fill(-1), hash = (x, y) => { if (x < -512 || x > 511 || y < -512 || y > 511) return rawHash(x, y); const k = (y + 512) * 1024 + x + 512, v = KEPT[k]; return v >= 0 ? v : KEPT[k] = rawHash(x, y); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export const fbm = (x, y, n = 5) => { let s = 0, a = .5; for (; n--; a *= .5) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; } return s; };
export const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => (v / 255) ** 2.2);
export const pick = (list, r) => list[Math.floor(r * list.length) % list.length];

export function clip(ring, x0, y0, x1, y1) {                          // cut a polygon to a rectangle
  for (const [k, v, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const out = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], da = (a[k] - v) * s, db = (b[k] - v) * s;
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) { const f = da / (da - db); out.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f)]); }
    }
    ring = out; if (ring.length < 3) return [];
  }
  return ring;
}
export const area = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };

// Birds and butterflies are the size of the place they fly over: gulls (1.2 m from wing tip to wing tip) by the sea, crows and pigeons inland.
const SEASIDE = new Set(['bay', 'island', 'hawaii', 'cape', 'venice', 'moai', 'rapanui', 'antarctica']);
function airborne(desc) {
  const m = metreOf(desc), was = clamp((desc.unit || .3) / .1, .22, 1);
  (window.__wgBird ||= { value: 1 }).value = Math.min(was, (desc.wings || (SEASIDE.has(desc.name) ? 1.2 : .75)) * m / .124);
  (window.__wgBug ||= { value: 1 }).value = Math.min(1, .08 * m / .042);
}
/** Collects triangles. aw = metres along the wall, metres up, kind: >0 wall with windows (seed), 0 plain, -2 glows at night. */
export class Solid {
  constructor() { this.p = []; this.n = []; this.c = []; this.w = []; }
  tri(a, b, c, col, wa = [0, 0, 0], wb = wa, wc = wa) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (const [q, w] of [[a, wa], [b, wb], [c, wc]]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...col); this.w.push(...w); }
  }
  quad(a, b, c, d, col, wa, wb, wc, wd) { this.tri(a, b, c, col, wa, wb, wc); this.tri(a, c, d, col, wa, wc ?? wa, wd ?? wa); }
  prism(ring, y0, y1, col, roof, m = 0, seed = 0) {                   // walls and a flat top; ring is [x, z] in units, m = units per metre
    if (area(ring) > 0) ring = [...ring].reverse();
    let u = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-5) continue;
      const k = m ? 1 / m : 0, h = (y1 - y0) * k;
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col, [u * k, 0, seed], [(u + l) * k, 0, seed], [(u + l) * k, h, seed], [u * k, h, seed]); u += l;
    }
    if (roof) { const n = this.w.length, lip = m ? Math.min(.5 * m, (y1 - y0) * .12) : 0; this.cap(ring, [], y1 - lip, roof); if (m) for (let i = n; i < this.w.length; i += 9) for (let k = 0; k < 3; k++) { const p = this.p.length - (this.w.length - i) + k * 3; this.w[i + k * 3] = this.p[p] / m; this.w[i + k * 3 + 1] = this.p[p + 2] / m; this.w[i + k * 3 + 2] = -.25; } }
  }
  cap(ring, holes, y, col) {
    const T = Solid.T, v = q => q.map(p => new T.Vector2(p[0], p[1])), all = [ring, ...holes].flat();
    for (const f of T.ShapeUtils.triangulateShape(v(ring), holes.map(v))) {
      const [a, b, c] = f.map(i => [all[i][0], y, all[i][1]]), up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
      up ? this.tri(a, b, c, col) : this.tri(a, c, b, col);
    }
  }
  box(x, y, z, w, h, d, col, turn = 0, kind = 0, m = 0) {
    const c = Math.cos(turn), s = Math.sin(turn), r = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [x + (a * c - b * s) / 2, z + (a * s + b * c) / 2]);
    if (kind < 0) { const n = this.w.length; this.prism(r, y, y + h, col, col); for (let i = n + 2; i < this.w.length; i += 3) this.w[i] = kind; } else this.prism(r, y, y + h, col, col, m, kind);
  }
  tube(x, y, z, r0, r1, h, col, sides = 10, kind = 0) {
    for (let i = 0; i < sides; i++) {
      const a = i / sides * 6.28318, b = (i + 1) / sides * 6.28318, w = [0, 0, kind], P = (t, r, q) => [x + Math.cos(t) * r, q, z + Math.sin(t) * r];
      this.quad(P(b, r0, y), P(a, r0, y), P(a, r1, y + h), P(b, r1, y + h), col, w, w, w, w); this.tri(P(b, r1, y + h), P(a, r1, y + h), [x, y + h, z], col, w);
    }
  }
  gable(o, y0, y1, rise, wall, roof, m, seed, stack = 0, kind = -.5) {            // a house with a pitched, shingled roof on an oriented rectangle
    const { x, z, w, d, turn } = o, c = Math.cos(turn), s = Math.sin(turn), P = (a, b, y) => [x + a * c - b * s, y, z + a * s + b * c], k = m ? 1 / m : 40, over = Math.min(d * .07, w * .07);
    this.prism([[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => { const q = P(a / 2, b / 2, 0); return [q[0], q[2]]; }), y0, y1, wall, null, m, seed);
    const a = w / 2, b = d / 2, A = a + over, B = b + over, drop = rise * over / b, lo = y1 - drop, hi = y1 + rise, t = Math.min(rise * .12, .025), up = Math.hypot(B, hi - lo) * k, trim = wall.map(v => Math.min(1, v * .5 + .4));
    const sh = (u, v) => [u * k, v, kind];
    for (const q of [1, -1]) {
      this.quad(P(-A * q, B * q, lo + t), P(A * q, B * q, lo + t), P(A * q, 0, hi + t), P(-A * q, 0, hi + t), roof, sh(0, 0), sh(2 * A, 0), sh(2 * A, up), sh(0, up));
      this.quad(P(A * q, B * q, lo), P(-A * q, B * q, lo), P(-A * q, 0, hi), P(A * q, 0, hi), trim);
      this.quad(P(-A * q, B * q, lo), P(A * q, B * q, lo), P(A * q, B * q, lo + t), P(-A * q, B * q, lo + t), trim);
      for (const e of [1, -1]) { const p = [P(e * A, B * q, lo), P(e * A, 0, hi), P(e * A, 0, hi + t), P(e * A, B * q, lo + t)]; e * q > 0 ? this.quad(...p, trim) : this.quad(p[3], p[2], p[1], p[0], trim); }
    }
    const g = (u, v) => [u * k, v * k, seed && m ? -.75 : 0];
    this.tri(P(a, b, y1), P(a, -b, y1), P(a, 0, hi), wall, g(0, 0), g(d, 0), g(b, rise)); this.tri(P(-a, -b, y1), P(-a, b, y1), P(-a, 0, hi), wall, g(0, 0), g(d, 0), g(b, rise));
    if (stack) { const q = P(a * .55 * stack, b * .3, 0), e = Math.min(w, d) * .09; this.box(q[0], y1, q[2], e * 1.5, rise * 1.25, e, hex(0x7d4a3a), turn); this.box(q[0], y1 + rise * 1.25, q[2], e * 1.8, rise * .06, e * 1.3, hex(0x55504a), turn); }
  }
  geometry() {
    const g = new Solid.T.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new Solid.T.Float32BufferAttribute(a, k));
    F('position', this.p, 3); F('normal', this.n, 3); F('color', this.c, 3); F('aw', this.w, 3); return g;
  }
}
/** Best-fitting rectangle around a footprint, long side first. */
export function rect(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s = Math.sin(t);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of ring) { const u = x * c + y * s, v = -x * s + y * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    const w = x1 - x0, d = y1 - y0, u = (x0 + x1) / 2, v = (y0 + y1) / 2;
    if (!best || w * d < best.w * best.d) best = { x: u * c - v * s, z: u * s + v * c, w, d, turn: t };
  }
  if (best.d > best.w) best = { ...best, w: best.d, d: best.w, turn: best.turn + Math.PI / 2 };
  return best;
}

/** Where a road that ends at a spot carries on: another road passing close by, if there is one. */
export function joint(ways, from, end, reach, rnd) {
  const out = []; if (Math.abs(end[0]) > 5.9 || Math.abs(end[1]) > 3.9) return null;
  for (const w of ways) { if (w === from) continue; for (let i = 1; i < w.pts.length; i++) { const a = w.pts[i - 1], b = w.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9, t = clamp(((end[0] - a[0]) * dx + (end[1] - a[1]) * dz) / l, 0, 1); if (Math.hypot(a[0] + dx * t - end[0], a[1] + dz * t - end[1]) < reach) { out.push([w, w.s[i - 1] + t * (w.s[i] - w.s[i - 1])]); break; } } }
  if (!out.length) return null; const [w, s] = out[Math.floor(rnd() * out.length)]; return { w, s: clamp(s, .001, w.len - .001), dir: s < w.len * .04 ? 1 : s > w.len * .96 ? -1 : rnd() < .5 ? 1 : -1 };
}

/** Distance in units to the nearest cell where fn is true, on a coarse grid. Returns a sampler. */
export function distance(fn, step = .05) {
  const w = Math.round(W / step) + 1, h = Math.round(D / step) + 1, d = new Float32Array(w * h).fill(99), r = step * 1.414;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (fn(i * step - W / 2, j * step - D / 2)) d[j * w + i] = 0;
  const go = (i, j, di, dj, c) => { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < w && b < h) d[j * w + i] = Math.min(d[j * w + i], d[b * w + a] + c); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { go(i, j, -1, 0, step); go(i, j, 0, -1, step); go(i, j, -1, -1, r); go(i, j, 1, -1, r); }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { go(i, j, 1, 0, step); go(i, j, 0, 1, step); go(i, j, 1, 1, r); go(i, j, -1, 1, r); }
  return sampleGrid(d, w, h);
}
export function sampleGrid(g, w, h) {
  return (x, z) => { const u = clamp((x / W + .5) * (w - 1), 0, w - 1.001), v = clamp((z / D + .5) * (h - 1), 0, h - 1.001), i = Math.floor(u), j = Math.floor(v), q = j * w + i; return lerp(lerp(g[q], g[q + 1], u - i), lerp(g[q + w], g[q + w + 1], u - i), v - j); };
}

const kit = () => window.__wgKit;
const HEAD = 'uniform float uLift;\nuniform sampler2D paintTex;\nuniform sampler2D lampTex;\nuniform float plow;\nuniform float dry;\n';
const drawn = o => o.isMesh || o.isPoints || o.isLine || o.isSprite;
const wrap = (mat, key, fn) => { const o = mat.onBeforeCompile, k = mat.customProgramCacheKey(); mat.onBeforeCompile = (s, r) => { o.call(mat, s, r); fn(s); }; mat.customProgramCacheKey = () => k + key; return mat; };
const lifted = s => HEAD + s.replace('* 0.05 * (0.3', '* uLift * (0.3');
const SNOW = 'vec3(.86,.9,.96)';
// Red rock country: keep the original rock and soil detail, change its colour; leave what is green or snowy.
const RED = (c, p, sn) => `if (dry > .5) { float L = dot(${c}, vec3(.3,.59,.11)); L *= 1.1 / (1. + L * 1.6); float gr_ = smoothstep(1.03, 1.25, ${c}.g / max(${c}.r, .004)); vec3 hue = mix(vec3(1.75,.62,.3), vec3(1.9,1.02,.6), smoothstep(.3, .7, wgNoise(vec2(${p}.y * 8. + wgNoise(${p}.xz * 1.3) * 1.6, 2.)))); if (dry > 1.5) { float y_ = ${p}.y + (wgNoise(${p}.xz * 2.2) - .5) * .035, v_ = wgNoise(vec2((${p}.x + ${p}.z * .7) * 26., ${p}.y * 1.6)), b_ = wgNoise(vec2(y_ * 62., 5.)) * .6 + wgNoise(vec2(y_ * 170., 9.)) * .4;
  hue = mix(vec3(1.7,1.0,.6), vec3(1.6,.56,.29), smoothstep(.17,.23,y_)); hue = mix(hue, vec3(1.62,.8,.46), smoothstep(.4,.45,y_)); hue = mix(hue, vec3(1.85,.6,.29), smoothstep(.55,.6,y_)); hue = mix(hue, vec3(1.75,.76,.4), smoothstep(.9,.97,y_)); hue = mix(hue, vec3(1.86,1.12,.68), smoothstep(1.10,1.14,y_)); hue = mix(hue, vec3(1.7,.62,.32), smoothstep(1.31,1.35,y_)); hue = mix(hue, vec3(1.85,1.14,.68), smoothstep(1.44,1.5,y_)); hue = mix(hue, vec3(1.72,.78,.44), .3 + .25 * wgNoise(${p}.xz * 3.1)); hue *= (.56 + .5 * b_) * (.76 + .34 * v_); if (y_ < 0.) hue *= vec3(.62,.6,.7); }
  if (dry > 2.5) { float n_ = wgNoise(${p}.xz * 3.), e_ = 1523. - 800. * ${p}.y - 9.6 * ${p}.x + (n_ - .5) * 26. + (wgNoise(${p}.xz * 17.) - .5) * 9., s_ = ${p}.x + ${p}.z * .7, v2_ = wgNoise(vec2(s_ * 38., ${p}.y * 5.)), b2_ = wgNoise(vec2(e_ * .085, 5.)) * .55 + wgNoise(vec2(e_ * .24, 9.)) * .45;   // the layers of the Grand Canyon, by metres below the rim
    hue = mix(vec3(1.5,1.24,.92), vec3(1.42,1.06,.74), smoothstep(80., 98., e_)); hue = mix(hue, vec3(1.86,1.55,1.12), smoothstep(150., 164., e_)); hue = mix(hue, vec3(1.36,.58,.38), smoothstep(252., 268., e_)); hue = mix(hue, vec3(1.42,.72,.49), smoothstep(335., 365., e_)); hue = mix(hue, mix(vec3(1.5,.78,.54), vec3(1.22,.9,.7), smoothstep(.55, .8, v2_)), smoothstep(618., 632., e_)); hue = mix(hue, vec3(1.3,1.0,.72), smoothstep(778., 800., e_)); hue = mix(hue, vec3(1.12,1.,.76), smoothstep(890., 930., e_)); hue = mix(hue, vec3(1.2,.8,.52), smoothstep(1026., 1040., e_)); hue = mix(hue, mix(vec3(.62,.54,.51), vec3(1.02,.7,.6), .75 * smoothstep(.68, .86, wgNoise(vec2(s_ * 27. + ${p}.y * 9. + n_ * 3., ${p}.y * 7. - s_ * 3.)) * .8 + .2 * v2_)), smoothstep(1084., 1096., e_));
    hue = mix(hue, vec3(1.36,.76,.54), .22 * n_ * step(150., e_) * step(e_, 900.)); float deep_ = smoothstep(1080., 1100., e_); hue *= mix((.6 + .55 * b2_) * (.74 + .4 * v2_), .5 + .5 * wgNoise(vec2(s_ * 95. + ${p}.y * 22., ${p}.y * 6.)) + .32 * v2_, deep_);
    float g1_ = wgNoise(vec2(s_ * 420., ${p}.y * 520. + ${p}.x * 90.)), g2_ = wgNoise(${p}.xz * 900. + ${p}.y * 300.), cr_ = 1. - smoothstep(0., .07, abs(wgNoise(vec2(s_ * 150., ${p}.y * 46.)) - .5)); hue *= (.74 + .3 * g1_ + .22 * g2_) * (1. - .3 * cr_); }
  ${c} = mix(mix((L * 1.5 + .035) * hue, ${c}, gr_), ${c}, ${sn}); }`;
const PAINT = `
  float fwm = length(fwidth(vTPos)) / WG_M; vec2 uvw = vTPos.xz / vec2(${W}., ${D}.) + .5; vec4 pc = texture2D(paintTex, uvw); float pa = pc.a, sn = snowCover(vTPos.xz, normalize(vTNrm));
  ${RED('tS.albedo', 'vTPos', 'sn')}
  if (dry > .5) { vec3 n0 = normalize(vTNrm); tS.n = normalize(mix(n0, tS.n, smoothstep(.72, .95, dot(n0, tS.n)))); }   // no black seams where rock meets soil
  if (pa > .003) {
    float g1 = wgNoise(vTPos.xz * 95.), g2 = wgFbm(vTPos.xz * 5.), wetp = clamp(groundAt(vTPos.xz).y, 0., 1.), pond = smoothstep(.25, .5, pc.b - max(pc.r, pc.g));
    float pool = step(.75, pc.b) * step(pc.r, .3) * step(.6, pc.g);
    vec3 pcl = pow(pc.rgb, vec3(2.2)) * (.72 + .28 * g1 + .3 * g2) * (1. - .42 * wetp);
    float crack = 0.; pcl = soilOf(pcl, vTPos.xz, fwm);
    pcl = mix(pcl, vec3(.012,.05,.055) + .02 * g2, pond);
    pcl = mix(pcl, ${SNOW}, sn * (1. - plow * (1. - pond) * (.35 + .4 * wgNoise(vTPos.xz * 30.))));
    tS.albedo = mix(tS.albedo, pcl, pa); tS.rough = mix(tS.rough, mix(mix(.93, .42, wetp), .08, max(pond, pool) * (1. - sn)), pa);
    tS.n = normalize(mix(tS.n, normalize(vTNrm), pa * .85)); tS.sparkle *= 1. - pa; tS.ao = mix(tS.ao, 1., pa);
  }
  diffuseColor.rgb = tS.albedo;`;

const VARY = 'varying vec3 vP; varying vec3 vN; varying vec3 vAw;\n';
const WORLD = `
  vec4 wgP = vec4(transformed, 1.); vec3 wgN = normal;
  #ifdef USE_INSTANCING
  wgP = instanceMatrix * wgP; wgN = mat3(instanceMatrix) * wgN;
  #endif
  vP = (modelMatrix * wgP).xyz; vN = normalize(mat3(modelMatrix) * wgN);`;
// Walls, windows, doors, shingles, gravel roofs. vAw.xy is metres; vAw.z says what the surface is.
const FACADE = `
  vec3 wn = normalize(vN) * (gl_FrontFacing ? 1. : -1.); vec4 gr = groundAt(vP.xz);
  float sn = snowCover(vP.xz, wn) * smoothstep(.15, .6, wn.y), wet = clamp(gr.y, 0., 1.) * smoothstep(-.2, .5, wn.y);
  float lit = 0., glass = 0., hgt = 0., k = vAw.z; vec2 aw = vAw.xy; vec2 fw = fwidth(aw); float mpp = max(fw.x, fw.y), close = 1. - smoothstep(.02, .06, mpp), tiles = 1. - smoothstep(.045, .12, mpp), mid = 1. - smoothstep(.5, 1.6, mpp);
  vec3 base = diffuseColor.rgb;
  bool office = k > 100., walls = k > 0. || (k < -.7 && k > -.8), board = k < -.85 && k > -.95;
  if (walls) {
    float sd = fract(k * .377);
    if (office ? sd < .45 : (k > 0. && sd < .3)) { vec2 b = vec2(aw.x / .48, aw.y / .17); b.x += .5 * mod(floor(b.y), 2.); vec2 f = fract(b); float m = smoothstep(0., .09, f.x) * smoothstep(0., .22, f.y); base *= mix(1., mix(1.18, .8 + .36 * wgHash(floor(b)), m), close); hgt = m * close; }
    else if (!office) { float f = fract(aw.y / .24); base *= 1. - .3 * close * smoothstep(.22, 0., f); hgt = f * close * .8; }
    base *= (.78 + .22 * smoothstep(0., 1.6, aw.y)) * (.86 + .28 * wgFbm(aw * .33 + sd * 9.)) * (.93 + .14 * smoothstep(.35, .65, wgNoise(vec2(aw.x * 1.7, aw.y * .12))));
    if (k > 0.) {
      bool curtain = office && sd > .72;
      vec2 cell = curtain ? vec2(aw.x / 1.6, aw.y / 3.4) : office ? vec2(aw.x / 2.7, aw.y / 3.4) : vec2(aw.x / 3.3, aw.y / 2.9), id = floor(cell), f = fract(cell), e = fw / (office ? 3. : 3.1) + .008;
      vec4 r = curtain ? vec4(.05, .95, .14, .97) : office ? vec4(.2, .8, .26, .82) : vec4(.3, .7, .3, .78);
      bool door = !office && id.y < .5 && wgHash(vec2(id.x, floor(k))) < .2; if (door) r = vec4(.34, .66, 0., .72);
      vec2 a = smoothstep(r.xz - e, r.xz + e, f) * (1. - smoothstep(r.yw - e, r.yw + e, f)); float win = a.x * a.y;
      vec2 fr = smoothstep(r.xz - .045 - e, r.xz - .045 + e, f) * (1. - smoothstep(r.yw + .045 - e, r.yw + .045 + e, f)); float frame = fr.x * fr.y * (1. - win) * mid;
      float bars = max(smoothstep(.025 + e.x, .0, abs(f.x - .5 * (r.x + r.y))), smoothstep(.02 + e.y, 0., abs(f.y - .5 * (r.z + r.w)))) * mid * (curtain ? 0. : 1.);
      float far_ = clamp(mpp * .75 - .3, 0., 1.), on_ = step(wgHash(id + floor(k) * 3.7), office ? (k > 500. ? .15 : .36) : .5);
      base = mix(base, office ? base * .6 : vec3(.62,.6,.56), frame * .8);
      if (door) base = mix(base, mix(vec3(.16,.05,.03), vec3(.04,.09,.12), step(.5, sd)), win); else { glass = mix(win * (1. - bars), curtain ? .8 : .22, far_); vec2 g3 = floor(aw / vec2(5.4, 3.4)); float some = wgHash(g3 + floor(k) * 1.9); lit = mix(win * (1. - bars) * on_, pow(some, 7.) * (office ? .75 : .5), far_) * uNight; base = mix(base, vec3(.55,.53,.5), win * bars * (office ? .2 : .8) * (1. - far_)); }
      float blind = step(wgHash(id * 1.7 + 4.), .5) * step(mix(r.z, r.w, .3 + .5 * wgHash(id + 2.)), f.y) * mid;
      base = mix(base, mix(vec3(.02,.028,.035), vec3(.3,.28,.25), blind * .5), glass); lit *= 1. - blind * .35; hgt = mix(hgt, 0., fr.x * fr.y);
    }
  } else if (board) { float f = fract(aw.y / .24), e = clamp(mpp * 14., .1, .5); base *= (1. - .3 * close * smoothstep(max(.22, e), 0., f) * smoothstep(1., 1. - e * .5, f) - .15 * close * smoothstep(1. - e * .5, 1., f)) * (.86 + .28 * wgFbm(aw * .33)); }
  else if (k < -.6 && k > -.7) { vec2 b = vec2(aw.x / 1.35 + .37 * floor(aw.y) + .3 * wgHash(vec2(floor(aw.y), 3.)), aw.y); vec2 f = fract(b), id = floor(b); float h1 = wgHash(id), h2 = wgHash(id * 1.7 + 5.), m = smoothstep(0., .07, f.x) * smoothstep(1., .93, f.x) * smoothstep(0., .1, f.y); base *= mix(1., mix(.42, .74 + .42 * h1, m), close) * mix(1., vec3(1.05, .98, .88).r - .1 * h2, close); base = mix(base, base * vec3(1.08, .96, .82), h2 * .5 * close); base *= (.72 + .5 * wgFbm(aw * vec2(.05, .09))) * (.9 + .2 * wgNoise(vec2(aw.x * .22, aw.y * .02 + 7.))); hgt = m * close * (.6 + .4 * h1); }   // big weathered blocks: x in metres, y in courses
  else if (k < -.4 && k > -.6) { vec2 b = vec2(aw.x / .36, aw.y / .3); b.x += .5 * mod(floor(b.y), 2.); vec2 f = fract(b); base *= mix(1., (.62 + .62 * wgHash(floor(b))) * (1. - .45 * smoothstep(.16, 0., f.y)) * (1. - .3 * smoothstep(.08, 0., f.x)), tiles) * (.72 + .55 * wgFbm(aw * .5)) * (.9 + .2 * wgNoise(vec2(aw.x * 3., aw.y * .35))); hgt = (1. - f.y) * smoothstep(0., clamp(mpp * 10., .1, .6), f.y) * tiles * (1. - smoothstep(.02, .06, mpp)); }
  else if (k < -.35 && k > -.4) { vec2 b = vec2(aw.x / .36, aw.y / .56), f = fract(b), id = floor(b); float px = fw.x / .36, ro = 1. - smoothstep(.25, .8, px), h1 = wgHash(id), cx = sin(f.x * 3.1416), gap = smoothstep(.30, .05 , min(f.x, 1. - f.x)), lap = smoothstep(.16, .0, f.y) * (1. - smoothstep(.2, .7, fw.y / .56)); base *= mix(.88, (.62 + .55 * cx) * (1. - .55 * gap), ro) * (1. - .4 * lap) * mix(1., .72 + .5 * h1, 1. - smoothstep(.3, 1.1, px)) * (.8 + .4 * wgFbm(aw * .16)); base = mix(base, base * vec3(1.18, .9, .76), .7 * step(.6, wgHash(id * 1.3 + 4.)) * (1. - smoothstep(.3, 1.1, px))); hgt = cx * ro * .9; }   // rows of round clay tiles
  else if (k < -.7 && k > -.8) { vec2 b = vec2(aw.x / .3, aw.y / .1); b.x += .5 * mod(floor(b.y), 2.); vec2 f = fract(b); float m = smoothstep(0., .07, f.x) * smoothstep(0., .16, f.y); base *= mix(1., mix(1.45, .78 + .42 * wgHash(floor(b)), m), close) * (.86 + .28 * wgFbm(aw * .4)); hgt = m * close; }
  else if (k < -.8 && k > -.85) { vec2 b = vec2(aw.x / 1.05, aw.y / .55); b.x += .5 * mod(floor(b.y), 2.) + .4 * wgHash(vec2(floor(b.y), 5.)); b += (vec2(wgNoise(b * 1.3), wgNoise(b * 1.3 + 7.)) - .5) * .35; vec2 f = fract(b), id = floor(b); float h1 = wgHash(id), rub = 1. - smoothstep(.07, .24, mpp), m = smoothstep(0., .1, min(f.x, 1. - f.x)) * smoothstep(0., .16, min(f.y, 1. - f.y)); base *= mix(1., mix(.74, .80 + .34 * h1, m), rub) * (.78 + .4 * wgFbm(aw * .6)); hgt = m * rub * (.12 + .1 * h1); }   // rubble stone
  else if (k < -.95 && k > -1.) { float f = fract(aw.y / .34), lg = 1. - smoothstep(.1, .3, mpp); base *= mix(.82, (.42 + .75 * sin(f * 3.1416)) * (.8 + .4 * wgHash(vec2(floor(aw.y / .34), floor(aw.x / 5.)))), lg) * (.8 + .4 * wgNoise(vec2(aw.x * .7, aw.y * 9.))); hgt = sin(f * 3.1416) * lg; }   // stacked logs
  else if (k < -2.1 && k > -2.3) { glass = .75 * (1. - uNight); base = mix(vec3(.022, .028, .034), base, uNight); }   // a pane that is dark by day and lit at night
  else if (k < -.2 && k > -.3) base *= (.68 + .36 * wgNoise(aw * 4.)) * (.75 + .5 * wgFbm(aw * .16));
  else if (k > -.1) base *= .85 + .3 * wgNoise3(vP * 70.);
  if (k < -3.5 && k > -4.5) glass = .85;   // a vehicle's window
  if (k > -1. || k < -4.5) { base *= 1. - .36 * wet; float ed = wgNoise(vP.xz * 60.); sn = smoothstep(.2, .7, sn + (ed - .5) * .4 * (1. - sn)); base = mix(base, ${SNOW} * (.94 + .08 * ed), sn); }
  diffuseColor.rgb = base;`;

export class Diorama {
  constructor(ctx) {
    this.ctx = ctx; this.T = Solid.T = ctx.THREE; this.group = null; this.name = 'valley'; this.time = 0; this.tickers = []; this.old = [];
    const t = ctx.terrain, f = ctx.fields;
    this.names = ['terrain', 'vegetation', 'water', 'life'];
    this.home = { data: t.data.slice(), height: f.height.slice(), water: f.water.slice(), shape: t.shape, mods: Object.fromEntries(this.names.map(n => [n, ctx.modules[n]])), box: { ...kit().Ne }, paths: [...kit().Va], river: [...kit().Ki], cabin: [kit().le.x, kit().le.z] };
  }
  see(n, v) { for (const o of this.ctx.moduleObjects[n] || []) o.visible = v; }
  /** Give the glass back its own valley. */
  valley() {
    if (this.name === 'valley') return;
    const { ctx, home } = this, K = kit();
    this.drop(); this.clean(); this.name = 'valley'; if (window.__wgBird) window.__wgBird.value = 1; if (window.__wgBug) window.__wgBug.value = 1; K.shape = null;
    K.Va.push(...home.paths); K.Ki.push(...home.river); [K.le.x, K.le.z] = home.cabin; Object.assign(K.Ne, home.box);
    ctx.terrain.data.set(home.data); ctx.terrain.shape = home.shape; ctx.fields.height.set(home.height); ctx.fields.water.set(home.water); this.upload();
    for (const n of this.names) { ctx.modules[n] = home.mods[n]; this.see(n, true); }
    this.parked.forEach(([h, was]) => { h.enabled = was; });
    const life = home.mods.life; this.lifeSeen.forEach(([o, v]) => { o.visible = v; }); this.perched.forEach(([p, y]) => { p.y = y; });
    if (life.hearth) life.hearth.visible = true;
    ctx.fields.clear();
  }
  leave() {                                                           // put the original valley's parts to one side
    const { ctx, home } = this, K = kit(), mine = new Set(['vegetation', 'water']);
    for (const n of this.names) if (n !== 'life') this.see(n, false);
    this.parked = ctx.input.handlers.filter(h => mine.has(h.name)).map(h => { const was = h.enabled; h.enabled = false; return [h, was]; });
    const life = home.mods.life; this.lifeSeen = life.group.children.map(o => [o, o.visible]); this.perched = (life.perches || []).filter(p => p && 'y' in p).map(p => [p, p.y]);
    for (const o of life.group.children) if (!/birds|wisps|puffs/.test(o.name)) o.visible = false;   // birds and wind stay
    K.Va.length = 0; K.Ki.length = 0; K.le.x = K.le.z = 99;
  }
  drop() {
    if (!this.group) return;
    const { ctx } = this;
    this.undo.forEach(f => f()); ctx.scene.remove(this.group);
    const gone = new Set(), away = o => { if (o && !gone.has(o)) { gone.add(o); o.dispose?.(); } };
    this.group.traverse(o => { away(o.geometry); for (const m of [o.material, o.customDepthMaterial]) if (m && !gone.has(m)) { gone.add(m); this.old.push(m); } if (o.isInstancedMesh) o.dispose(); });
    this.trash.forEach(away); this.group = null; this.tickers = []; this.cars = [];
  }
  upload() {
    const t = this.ctx.terrain.texture, src = t.userData.src;
    if (src) for (let i = 0; i < src.length; i++) t.image.data[i] = this.T.DataUtils.toHalfFloat(src[i]);
    t.needsUpdate = true;
  }
  /** desc: name, unit (glass units per metre), ground(x,z) (below .1 is water), paint(g,w,h) on a clear sheet, solids, blocks, trees, heroes, rocks, roads,
      bare(x,z), grass(x,z), blade (grass size), crops, shoreW, plow, strata, props, extras(group, this, add) */
  show(desc) {
    const { ctx, T } = this, K = kit(), S = ctx.scene;
    if (this.name === 'valley') this.leave(); else this.drop();
    this.name = desc.name; this.desc = desc; airborne(desc); this.cars = []; this.tickers = []; this.trash = []; this.undo = [];
    this.lift = desc.lift ?? clamp(desc.unit * 1.2, .012, .05);       // how deep snow gets, in proportion to the scene
    const group = this.group = new T.Group(); group.name = 'diorama'; group.userData.d = this; S.add(group);
    const had = new Map([...ctx.events.map].map(([k, v]) => [k, new Set(v)])), hands = new Set(ctx.input.handlers);
    this.undo.push(() => { for (const [k, v] of ctx.events.map) for (const f of [...v]) if (!had.get(k)?.has(f)) v.delete(f); ctx.input.handlers = ctx.input.handlers.filter(h => hands.has(h)); });

    const H = new Float32Array(GX * GZ); for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) H[j * GX + i] = desc.ground((i / (GX - 1) - .5) * W, (j / (GZ - 1) - .5) * D);
    const height = this.height = sampleGrid(H, GX, GZ), wetAt = (x, z) => height(x, z) < .1, _o = this.over = desc.deck ? (x, z) => Math.max(height(x, z), desc.deck(x, z)) : height, anyWater = H.some(v => v < .085), sheet = this.paintSheet(desc);
    const far = anyWater ? distance(wetAt) : () => 9, shoreW = desc.shoreW ?? .6;
    this.wetAt = wetAt; this.grassy = (x, z) => far(x, z) < .06 ? 0 : (1 - sheet.cover(x, z)) * (desc.grass ? desc.grass(x, z) : 1); const edge = [];
    if (anyWater) for (let j = 0; j < 160; j++) for (let i = 0; i < 240; i++) { const x = (i / 240 - .5) * 11.8, z = (j / 160 - .5) * 7.8, d = far(x, z); if (Math.abs(height(x, z) - .1) < .06 && d < .15) edge.push([x, z]); }
    const slope = (x, z) => { const a = height(x + .04, z) - height(x - .04, z), b = height(x, z + .04) - height(x, z - .04); return 1 - .08 / Math.hypot(a, .08, b); };
    const plant = (x, z, h, code, r) => { const rad = h * ([.3, .5, .27, .56, .95, .95][code] ?? .95), y = height(x, z) - .012; return { x, y, z, height: h, radius: rad, kind: ['pine', 'broad', 'broad', 'blossom', 'bush', 'bush'][code] || 'bush', code, seed: Math.floor(r * 1e9), lean: r * 6.28, canopyY: y + h * (code ? .65 : .5) }; };
    const real = treesReady() && (desc.trees?.length || 0) < this.forestBudget / 170, own = real ? [] : desc.heroes || desc.trees?.slice(0, desc.unit > .015 ? 10 : 1) || [], rest = real ? [...(desc.heroes || []).filter(t => t[2] > .05), ...(desc.trees || [])] : desc.heroes ? desc.trees : desc.trees?.slice(own.length), heroes = own.length ? own.map(t => plant(...t)) : [{ ...plant(-5.9, -3.9, .001, 4, .5), y: -.05, canopyY: -.05 }];   // these few bend and can be pulled one by one
    const m = metreOf(desc); K.shape = {
      height, ell: (x, z) => wetAt(x, z) ? .7 : 1 + far(x, z) / shoreW * .5, dry: far, plants: () => heroes, shore: r => desc.reeds === false || !edge.length ? null : edge[Math.floor(r() * edge.length)],
      rocks: () => (desc.rocks?.length ? desc.rocks : [[0, 0, .001]]).map(([x, z, r, moss = .3]) => ({ x, z, r, kind: 'rock', squash: .9, align: .4, waterY: wetAt(x, z) ? .1 : -10, moss })),
      // flowers .2 to .45 m high with heads of 4 to 6 cm, reeds 1.1 to 2.6 m; grass itself is lawn.js's work
      blades: (s, kind) => { const [h, w] = { flower: [4.2 * m, 1.1 * m], reed: [8 * m, 1.3 * m] }[kind] || [m, m]; for (let i = 0; i < s.length; i += 4) { s[i] *= h; s[i + 1] *= w; } },
      key: '-' + m, small: f => f.replaceAll('aShape.y *', 'max(aShape.y, .00055 * distance(cameraPosition, aRoot.xyz)) *').replace('position.x * 0.0035', `position.x * max(${(m * .005).toFixed(6)}, .0005 * distance(cameraPosition, aRoot.xyz))`).replace('position.x * 0.009', `position.x * ${(m * .012).toFixed(6)}`).replace('float rad = 0.0105', `float rad = max(${(m * .014).toFixed(6)}, .0005 * distance(cameraPosition, aRoot.xyz))`).replace('float len = 0.06', `float len = ${(m * .15).toFixed(6)}`),
      suit: (x, z, kind) => { if (kind !== 'grass' && kind !== 'flower' || Math.abs(x) > 5.95 || Math.abs(z) > 3.95 || far(x, z) < .03 || desc.turf !== undefined || kind === 'grass') return 0; const g = (1 - sheet.cover(x, z)) * (desc.grass ? desc.grass(x, z) : 1) * smooth(.4, .14, slope(x, z)); return g * (desc.flowers ?? .5) * smooth(.2, .05, slope(x, z)); },
    };
    this.bake(desc, H, false);
    // ground, soil and stones
    const land = new K.XE(ctx); ctx.modules.terrain = land; const finer = desc.finer || (anyWater && metreOf(desc) < .07 ? [360, 480, 600] : null); if (finer) this.refine(land.mesh.geometry, desc, finer); group.add(land.mesh, land.skirt, land.rockMesh); this.trash.push(land.masks.texture);
    if (desc.bare) { const m = land.masks; for (let j = 0; j < m.resZ; j++) for (let i = 0; i < m.resX; i++) { const q = j * m.resX + i; m.staticBare[q] = Math.max(m.staticBare[q], desc.bare(m._x(i), m._z(j))); } m.bare.set(m.staticBare); m._pack(); }
    this.lamps = this.lampSpots(desc); const light = this.lightSheet(desc);
    const U = { uLift: { value: this.lift }, paintTex: { value: sheet.texture }, lampTex: { value: light }, plow: { value: desc.plow ? 1 : 0 }, dry: { value: +desc.strata || 0 }, ...desc.surface?.uniforms?.(ctx) }; this.lampSheet = light; this.trash.push(sheet.texture, light);
    const earth = earthOf(desc.name); if (earth) Object.assign(U, { earthTex: { value: earth.texture }, earthTile: { value: earth.tile } });
    // boulders seen close: hairline cracks that wander and fade in place of drawn lines, a rougher grain, and speckled lichen in place of patches
    const SMALL = clamp(.2 / metreOf(desc), 1, 8), sized = v => (v / SMALL).toFixed(6);   // grain, lichen and the damp band at the foot are as wide as they would be on a real stone, whatever the scale
    const boulder = f => { for (const [a, b] of [['float fine = 1.0 - smoothstep(0.006, 0.03, fw);', `float fine = 1.0 - smoothstep(${sized(.006)}, ${sized(.03)}, fw);`], ['vec3 sp = p + seed * 13.7;', `vec3 sp = p * ${SMALL.toFixed(4)} + seed * 13.7;`], ['smoothstep(0.0, 0.06, hag)', `smoothstep(0.0, ${sized(.06)}, hag)`], ['crack * 0.008) * (1.0 - snow * 0.7);', `crack * 0.008) * (1.0 - snow * 0.7) * ${sized(1)};`], ['smoothstep(rk2.x + 0.028, rk2.x + 0.004, p.y)', `smoothstep(rk2.x + ${sized(.028)}, rk2.x + ${sized(.004)}, p.y)`],
      ['float crack = (1.0 - smoothstep(0.0, 0.03, cr)) * step(0.35, fract(seed * 11.3));', 'float crack = (1.0 - smoothstep(0.0, 0.014, cr)) * step(0.55, fract(seed * 11.3)) * 0.4 * smoothstep(0.42, 0.62, n1) * fine;'], ['vec3 col = base * (0.76 + 0.34 * n1 + 0.14 * (n2 - 0.5));', 'vec3 col = base * (0.62 + 0.44 * n1 + 0.34 * (n2 - 0.5) + 0.3 * (n3 - 0.5) * fine);'], ['smoothstep(0.66, 0.7, wgNoise3(sp * 16.0))', 'smoothstep(0.55, 0.78, wgNoise3(sp * 16.0) * 0.6 + n3 * 0.45) * 0.8'], ['(n2 - 0.5) * 0.004 + (n3 - 0.5) * 0.0015 * fine', '(n2 - 0.5) * 0.009 + (n3 - 0.5) * 0.0036 * fine'], ['mix(n, fn, 0.22 * (1.0 - snow))', 'mix(n, fn, 0.05 * (1.0 - snow))'], ['col *= 1.0 - wet * 0.45;', 'col *= 1.0 - wet * 0.32;'], ['mix(0.84, 0.22, wet)', 'mix(0.84, 0.32, wet * smoothstep(rk2.x - 0.012, rk2.x, p.y))']]) { if (!f.includes(a)) console.warn('boulder: not found', a.slice(0, 40)); f = f.replace(a, b); } return f; };
    wrap(land.mesh.material, (earth ? desc.sand || desc.tinted ? '-des' + desc.name : '-de' : '-d') + soilKey(desc) + (desc.surface?.key || ''), s => { Object.assign(s.uniforms, U); s.vertexShader = lifted(s.vertexShader); s.fragmentShader = (earth ? EARTH_HEAD : '') + soil(lifted(s.fragmentShader), desc).replace('diffuseColor.rgb = tS.albedo;', earth ? earthy(PAINT).replace('sn = snowCover(vTPos.xz, normalize(vTNrm))', desc.clear ? 'sn = snowCover(vTPos.xz, normalize(vTNrm)) * smoothstep(uWaterLevel - .02, uWaterLevel + .01, vTPos.y)' : '$&').replace('* (.85 + .3 * g2)', `* (.85 + .3 * g2) * ${desc.tinted ? `pow(pc.rgb, vec3(2.2)) / vec3(${desc.tinted.map(v => v.toFixed(3))})` : `vec3(${(desc.sand || [1, 1, 1]).map(v => v.toFixed(2))})`}`) : PAINT).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += texture2D(lampTex, vTPos.xz / vec2(${W}., ${D}.) + .5).rgb * uNight * .6 * (diffuseColor.rgb + .05);`); if (desc.surface) s.fragmentShader = s.fragmentShader.replace('TSurf terrainSurface(', `${desc.surface.tier?.(ctx) || ''}${desc.surface.head}\nTSurf terrainSurface(`).replace('terrainSurface(vTPos,', `${desc.surface.call}(vTPos,`).replaceAll('dry > .5', 'false'); });   // a place may bring its own rock, and pictures for it
    wrap(land.skirt.material, desc.rim ? '-d' + desc.rim : '-d', s => { Object.assign(s.uniforms, U); s.vertexShader = lifted(s.vertexShader); s.fragmentShader = lifted(s.fragmentShader).replace('diffuseColor.rgb = tS.albedo;', `float sn = step(vSSurf + .0005, vSPos.y);\n ${RED('tS.albedo', 'vSPos', 'sn')}\n ${desc.rim ? `{ float gn = smoothstep(.92, 1.12, tS.albedo.g / max(tS.albedo.r, .004)) * (1. - sn); tS.albedo = mix(tS.albedo, (dot(tS.albedo, vec3(.3, .59, .11)) + .02) * vec3(${desc.rim.map(v => v.toFixed(2))}), gn); }` : ''}\n diffuseColor.rgb = tS.albedo;`); });
    wrap(land.rockMesh.material, '-d' + SMALL.toFixed(2), s => { Object.assign(s.uniforms, U); s.fragmentShader = HEAD + boulder(s.fragmentShader).replace('diffuseColor.rgb = tR.albedo;', `float sn = snowCover(vRPos.xz, normalize(vRNrm));\n ${RED('tR.albedo', 'vRPos', 'sn')}\n diffuseColor.rgb = tR.albedo;`); });
    // plants
    const veg = new K.MR(ctx); ctx.modules.vegetation = veg; group.add(veg.group); this.trash.push(veg.atlas, veg.shakeTexture);
    if (desc.crops?.length) veg.group.add(this.crops(desc.crops));
    if (rest?.length) this.forest(rest, veg, group);
    if (real && desc.tufts) this.tufts(desc, group);
    // water
    ctx.modules.water = anyWater ? this.pond(H, group) : { riverFreeze: 1, get ice() { return ctx.fields.lakeFrozen; } };
    this.bake(desc, H, true);
    this.perched.forEach(([p]) => { p.y = height(clamp(p.x, -5.9, 5.9), clamp(p.z, -3.9, 3.9)); });
    // things people made
    this.solid = this.solidMaterial();
    const add = m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; };
    if (desc.solids?.p.length) add(new T.Mesh(desc.solids.geometry(), this.solid));
    for (const { solid, at, shade = true } of desc.props || []) { const o = this.repeat(solid, at, add); if (o && !shade) o.castShadow = false; }
    if (desc.homes?.length) raiseHomes(this, desc.homes, add);
    if (desc.roads?.length) this.traffic(desc, add);
    this.unit = desc.unit; this.prints = desc.marks === false ? null : new Prints(this, desc.marks); if (this.prints) this.tickers.push(dt => this.prints?.tick(dt));   // tracks in snow, sand and dirt
    desc.extras?.(group, this, add); lawn(this, group, desc, sheet.texture, land.masks.texture);
    if (desc.inside) S.traverse(o => { if (/^life-(birds|insects|glow)/.test(o.name)) { const was = o.layers.mask; o.layers.mask = 0; this.undo.push(() => { o.layers.mask = was; }); } });   // nothing flies about in somebody's room
    if (desc.unit < .06 || metreOf(desc) < .06 || desc.sand) S.traverse(o => { if (/^life-(insects|glow)$/.test(o.name)) { const was = o.layers.mask; o.layers.mask = 0; this.undo.push(() => { o.layers.mask = was; }); } });   // butterflies have one size; over a small world they would be as big as houses
    ctx.fields.clear();
  }
  /** Prepares the graphics programs in the background and shows each part as soon as it can be drawn, the ground first, so the glass never stands empty.
      What is not ready is kept out of the picture by its layer and not by hiding it: the programs are made for the number of lights that are on, so the lights have to stay counted. */
  async ready(shown = () => {}) {
    const { ctx, group } = this, kept = this.kept = new Map(), seen = this.seen = new WeakSet();
    const keep = (o, l) => { if (!drawn(o) || kept.has(o)) return; kept.set(o, o.layers.mask); o.layers.mask = 0; seen.add(o); l.push(o); }, take = root => { const l = []; root.traverse(o => keep(o, l)); return l; }, give = l => { for (const o of l) { if (!kept.has(o)) continue; o.layers.mask = kept.get(o); kept.delete(o); } };
    const parts = group.children.map(take), rest = []; ctx.scene.traverseVisible(o => keep(o, rest));   // rest: the case, the base and all that stays from scene to scene
    const first = this.prepare(rest).then(() => give(rest)), jobs = [];
    try { for (const l of parts) { if (this.group !== group) break; jobs.push(this.prepare(l).then(async () => { await first; give(l); if (l === parts[0]) shown(); })); await new Promise(ok => setTimeout(ok, 0)); } await Promise.all([first, ...jobs]); }
    finally { give([...kept.keys()]); } shown(); this.clean();
  }
  /** Makes the graphics programs for some objects, and waits for every one they use, not only the last one of each material: drawing with one that is not ready stops the page until it is. */
  async prepare(list) {
    const { ctx, T, group } = this, r = ctx.renderer, back = r.getRenderTarget(), wait = new Set(), off = this.off ||= new T.WebGLRenderTarget(1, 1), set = { traverse: f => list.forEach(f), traverseVisible() {} };
    try { r.setRenderTarget(off); for (const m of r.compile(set, ctx.camera, ctx.scene)) for (const p of r.properties.get(m).programs?.values() || []) wait.add(p); } catch (e) { console.warn('[scene] drawing without preparing first', e); } finally { r.setRenderTarget(back); }
    for (const end = performance.now() + 45000; this.group === group && performance.now() < end;) { for (const p of wait) if (!p.program || p.isReady()) wait.delete(p); if (!wait.size) break; await new Promise(ok => setTimeout(ok, 25)); }
  }
  /** What is added after the scene stands, such as an animal whose model came later, is prepared out of sight too. A kind of thing that was drawn before shows at once. `userData.fresh` marks a material that was filled in later. */
  late() {
    const { seen, group } = this, kinds = this.kinds ||= new WeakMap(); if (!seen || !group) return; let l = null; const fresh = new Set(); group.traverse(o => { if (!drawn(o)) return; const m = o.material, redo = m?.userData?.fresh; if (redo) fresh.add(m); else if (seen.has(o)) return; seen.add(o); const kind = `${o.isInstancedMesh ? 1 : 0}${o.instanceColor ? 1 : 0}${o.isSkinnedMesh ? 1 : 0}${o.receiveShadow ? 1 : 0}`, known = m && !Array.isArray(m) && (kinds.get(m) || kinds.set(m, new Set()).get(m)); if (!redo && known && known.has(kind)) return; (l ||= []).push([o, o.layers.mask, () => known && known.add(kind)]); });
    fresh.forEach(m => { m.userData.fresh = false; }); if (!l) return; const hid = this.hid ||= new Map(); for (const q of l) { if (hid.has(q[0])) q[1] = hid.get(q[0]); else { if (this.kept?.has(q[0])) { q[1] = this.kept.get(q[0]); this.kept.delete(q[0]); } hid.set(q[0], q[1]); } q[0].layers.mask = 0; }
    this.prepare(l.map(q => q[0])).finally(async () => { for (const [o, mask, done] of l) { if (hid.get(o) === undefined) continue; o.layers.mask = mask; hid.delete(o); done(); await new Promise(ok => setTimeout(ok, 16)); } });   // one at a time: each may need its shadow's program too
  }
  clean() { this.old.splice(0).forEach(m => m.dispose()); }           // the last scene's materials, once nothing new can share them
  /** a closer-knit ground for places with cliffs or a shore, so an edge is a clean line and not a row of teeth */
  refine(g, desc, finer) {
    const n = this.ctx.quality.pick(...finer), m = Math.round(n * D / W), a = g.boundingBox, X = n + 1, Z = m + 1, P = new Float32Array(X * Z * 3), N = new Float32Array(X * Z * 3), I = new Uint32Array(n * m * 6), dx = (a.max.x - a.min.x) / n, dz = (a.max.z - a.min.z) / m; let o = 0;
    for (let j = 0; j < Z; j++) for (let i = 0; i < X; i++) { const k = (j * X + i) * 3, x = a.min.x + i * dx, z = a.min.z + j * dz; P[k] = x; P[k + 1] = desc.ground(x, z); P[k + 2] = z; }
    const y = (i, j) => P[(clamp(j, 0, m) * X + clamp(i, 0, n)) * 3 + 1]; for (let j = 0; j < Z; j++) for (let i = 0; i < X; i++) { const u = (y(i + 1, j) - y(i - 1, j)) / (2 * dx), v = (y(i, j + 1) - y(i, j - 1)) / (2 * dz), l = 1 / Math.hypot(u, 1, v), k = (j * X + i) * 3; N[k] = -u * l; N[k + 1] = l; N[k + 2] = -v * l; }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const h = j * X + i, f = h + X; I.set(Math.abs(y(i, j) - y(i + 1, j + 1)) < Math.abs(y(i, j + 1) - y(i + 1, j)) ? [h, f, f + 1, h, f + 1, h + 1] : [h, f, h + 1, f, f + 1, h + 1], o); o += 6; }
    const A = this.T.BufferAttribute; g.setAttribute('position', new A(P, 3)); g.setAttribute('normal', new A(N, 3)); g.setIndex(new A(I, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); g.boundingSphere.radius += .1;
  }
  bake(desc, H, roofs) {                                              // what the weather sees: height (then with roofs) and water
    const { ctx, height } = this, data = ctx.terrain.data, t = ctx.terrain; let roof = null;
    if (roofs) { const g = this.sheet(RX, RZ); g.fillStyle = '#000'; g.fillRect(0, 0, RX, RZ); for (const b of desc.blocks || []) { const v = Math.round(clamp(b.h / 5, 0, 1) * 255); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); b.ring.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x / W + .5) * RX, (z / D + .5) * RZ)); g.fill(); } roof = g.getImageData(0, 0, RX, RZ).data; }
    for (let j = 0; j < RZ; j++) for (let i = 0; i < RX; i++) {
      const k = (j * RX + i) * 4, x = ((i + .5) / RX - .5) * W, z = ((j + .5) / RZ - .5) * D, h = height(x, z);
      data[k] = h + (roof ? roof[k] / 255 * 5 : 0); data[k + 1] = 0; data[k + 2] = smooth(.12, .06, h);
      if (!roofs) { const a = height(x + .04, z) - height(x - .04, z), b = height(x, z + .04) - height(x, z - .04); data[k + 3] = 1 - .08 / Math.hypot(a, .08, b); }
    }
    t.shape = { ...this.home.shape, highestNear: (x, z, r = 1) => { let best = { x, z, y: t.height(x, z) }; for (let n = 0; n < 160; n++) { const a = n * 2.4, q = r * Math.sqrt(n / 160), px = clamp(x + Math.cos(a) * q, -5.9, 5.9), pz = clamp(z + Math.sin(a) * q, -3.9, 3.9), y = t.height(px, pz); if (y > best.y) best = { x: px, z: pz, y }; } return best; } };
    const f = ctx.fields; for (let j = 0; j < f.rz; j++) for (let i = 0; i < f.rx; i++) { const x = ((i + .5) / f.rx - .5) * W, z = ((j + .5) / f.rz - .5) * D; f.height[j * f.rx + i] = t.height(x, z); f.water[j * f.rx + i] = height(x, z) < .1 ? 1 : 0; }
    this.upload();
  }
  sheet(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: w < 1100 }); }
  paintSheet(desc) {
    const { T, ctx } = this, w = Math.min(ctx.quality.pick(2304, 3072, 4096), ctx.renderer.capabilities.maxTextureSize), h = Math.round(w * D / W), g = this.sheet(w, h); desc.paint?.(g, w, h);
    const s = this.sheet(960, 640); s.drawImage(g.canvas, 0, 0, 960, 640); s.fillStyle = '#000'; for (const b of desc.blocks || []) { s.beginPath(); b.ring.forEach(([x, z], i) => s[i ? 'lineTo' : 'moveTo']((x / W + .5) * 960, (z / D + .5) * 640)); s.fill(); }
    const d = s.getImageData(0, 0, 960, 640).data, texture = new T.CanvasTexture(g.canvas); texture.anisotropy = 8; texture.flipY = false;
    return { texture, cover: (x, z) => d[(clamp(Math.floor((z / D + .5) * 640), 0, 639) * 960 + clamp(Math.floor((x / W + .5) * 960), 0, 959)) * 4 + 3] / 255 };
  }
  lightSheet(desc) {
    const l = this.sheet(1024, 683); l.fillStyle = '#000'; l.fillRect(0, 0, 1024, 683); l.globalCompositeOperation = 'lighter';
    for (const [x, z, far = 1] of this.lamps) { const px = (x / W + .5) * 1024, pz = (z / D + .5) * 683, r = clamp(desc.unit * 17 * 85, 3, 46) * far, q = l.createRadialGradient(px, pz, 0, px, pz, r); q.addColorStop(0, 'rgba(255,190,110,.5)'); q.addColorStop(1, 'rgba(255,150,70,0)'); l.fillStyle = q; l.fillRect(px - r, pz - r, 2 * r, 2 * r); }
    desc.glow?.(l, 1024, 683); const t = new this.T.CanvasTexture(l.canvas); t.flipY = false; return t;
  }
  crops(list) {                                                       // [x, z, height, dry 0-1]: rows of the original's grass blades
    const n = list.length, root = new Float32Array(n * 4), shape = new Float32Array(n * 4), tint = new Float32Array(n * 4), r = random(77);
    list.forEach(([x, z, h, dryness], i) => { root.set([x, this.height(x, z) - .004, z, r()], i * 4); shape.set([h * (.8 + r() * .4), Math.min(.016 + r() * .008, h * (.05 + r() * .03)), r() * 6.28, .1 + r() * .22], i * 4); tint.set([dryness, 0, 0, dryness ? .1 : .5], i * 4); });
    const m = kit().aR(this.ctx, { root, shape, tint, count: n }, this.ctx.quality.pick(3, 4, 5)); m.frustumCulled = false; return m;
  }
  get forestBudget() { return this.ctx.quality.pick(420e3, 800e3, 1400e3); }
  /** clumps of long grass where the ground is grassy; desc.tufts is [how many, height] */
  tufts(desc, group) {
    const r = random(93), out = [], [n, tall] = desc.tufts; for (let i = 0; i < n * 12 && out.length < n; i++) { const x = (r() - .5) * 11.7, z = (r() - .5) * 7.7; if (r() < this.grassy(x, z)) out.push([x, z, tall * (.6 + r() * .8), 6, r()]); }
    realForest(this.planting(group), out, this.ctx.quality.pick(60e3, 160e3, 300e3));
  }
  planting(group) { return { T: this.T, ctx: this.ctx, group, trash: this.trash, ground: (x, z) => this.height(x, z) }; }
  /** Many copies of a few of the original's trees. [x, z, height, code, random] */
  forest(list, veg, group) {
    if (realForest(this.planting(group), list, this.forestBudget)) return;
    const { T, ctx } = this, K = kit(), shake = new T.DataTexture(new Float32Array([0, 0, 0, 1]), 1, 1, T.RGBAFormat, T.FloatType); shake.needsUpdate = true; this.trash.push(shake);
    const uniforms = { uVegShake: { value: shake }, uLeafAtlas: veg.uniforms.uLeafAtlas }, budget = ctx.quality.pick(420e3, 720e3, 1300e3), share = clamp(budget / (list.length * 2100), .035, 1);
    const kinds = new Map(); for (const t of list) { const k = (t[3] === 7 ? 0 : t[3]) * 2 + (t[4] * 977 % 1 < .5 ? 1 : 0); kinds.has(k) ? kinds.get(k).push(t) : kinds.set(k, [t]); }
    // When a tree has fewer, larger leaf cards, each card shows several mirrored leaf clusters, so the leaves stay leaf-sized.
    const fine = (s, tile) => { if (tile > 1) s.fragmentShader = s.fragmentShader.replace('varying vec2 vLeafUv;', `varying vec2 vLeafUv;\nvec2 leafUv() { vec2 c = floor(vLeafUv * 2.) * .5, l = (vLeafUv - c - .005) / .49 * ${tile}.; return c + .005 + (1. - abs(1. - mod(l, 2.))) * .49; }`).replaceAll('texture2D(uLeafAtlas, vLeafUv)', `textureGrad(uLeafAtlas, leafUv(), dFdx(vLeafUv) * ${tile}., dFdy(vLeafUv) * ${tile}.)`).replace('vec2 ts = vLeafUv *', `vec2 ts = vLeafUv * ${tile}. *`); };
    const placed = tile => s => { fine(s, tile);  s.vertexShader = `attribute vec4 iTree;\nattribute vec2 iRot;\nvec3 wgR(vec3 v) { return vec3(v.x * iRot.x - v.z * iRot.y, v.y, v.x * iRot.y + v.z * iRot.x); }\nvec3 wgPos() { return wgR(position) * iTree.w + iTree.xyz; }\nvec3 wgNrm() { return wgR(normal); }\n` + s.vertexShader.replace('void main() {', '#define position wgPos()\n#define normal wgNrm()\nvoid main() {').replace('attribute vec4 aTree;', '#define aTree iTree\n').replace('attribute vec3 aOff;', 'attribute vec3 aOff0;\n#define aOff (wgR(aOff0) * iTree.w)\n'); };
    for (const [k, trees] of kinds) {
      const code = k >> 1, keep = Math.min(1, share * (code ? 1 : 1.8)), tile = Math.max(1, Math.round(Math.min(1 / Math.sqrt(keep), 3.4) * .95)), rad = ([.3, .5, .27, .56, .95, .95][code] ?? .95);
      const f = K.eR(ctx, [{ x: 0, y: 0, z: 0, height: 1, radius: rad, code, kind: 'broad', seed: 100 + k * 7919, lean: k, canopyY: .6 }], uniforms);
      const at = new Float32Array(trees.length * 4), rot = new Float32Array(trees.length * 2);
      trees.forEach(([x, z, h, , r], i) => { at.set([x, this.height(x, z) - h * .012, z, h], i * 4); rot.set([Math.cos(r * 6.28), Math.sin(r * 6.28)], i * 2); });
      for (const m of [f.bark, f.foliage]) {
        const src = m.geometry, g = new T.InstancedBufferGeometry(), leaf = m === f.foliage, pos = src.attributes.position.array, idx = src.index.array, info = src.attributes.aInfo.array, out = [];
        if (leaf) { const off = src.attributes.aOff.array, card = src.attributes.aCard.array, uv = src.attributes.uv.array, grow = Math.min(1 / Math.sqrt(keep), 3.4), r = random(k + 3), on = new Uint8Array(pos.length / 3); let now = 1;
          for (let v = 0; v < on.length; v++) { if (card[v * 4 + 2] === 0 && uv[v * 2] === 0) now = r() < keep ? 1 : 0; on[v] = now; for (let c = 0; c < 3; c++) { const q = v * 3 + c; pos[q] += off[q] * (grow - 1); off[q] *= grow; } }
          for (let i = 0; i < idx.length; i += 3) if (on[idx[i]]) out.push(idx[i], idx[i + 1], idx[i + 2]);
        } else for (let i = 0; i < idx.length; i += 3) if (keep > .6 || info[idx[i] * 4 + 1] < (keep > .3 ? .45 : .24)) out.push(idx[i], idx[i + 1], idx[i + 2]);
        for (const n in src.attributes) if (n !== 'aTree') g.setAttribute(n === 'aOff' ? 'aOff0' : n, src.attributes[n]);
        g.setIndex(out); g.setAttribute('iTree', new T.InstancedBufferAttribute(at, 4)); g.setAttribute('iRot', new T.InstancedBufferAttribute(rot, 2)); g.instanceCount = trees.length;
        wrap(m.material, '-i' + tile, placed(tile)); wrap(m.customDepthMaterial, '-i' + tile, placed(tile)); m.geometry = g; m.frustumCulled = false; group.add(m);
      }
    }
  }
  pond(H, group) {                                                    // the original's lake on whatever ground lies below the water line
    const { ctx, T } = this, K = kit(), box = { minX: 9, maxX: -9, minZ: 9, maxZ: -9 };
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) if (H[j * GX + i] < .1) { const x = (i / (GX - 1) - .5) * W, z = (j / (GZ - 1) - .5) * D; box.minX = Math.min(box.minX, x); box.maxX = Math.max(box.maxX, x); box.minZ = Math.min(box.minZ, z); box.maxZ = Math.max(box.maxZ, z); }
    Object.assign(K.Ne, { minX: Math.max(-5.995, box.minX - .4), maxX: Math.min(5.995, box.maxX + .4), minZ: Math.max(-3.995, box.minZ - .4), maxZ: Math.min(4, box.maxZ + .4) });
    const none = new Proxy({}, { get: () => () => {} }), u = K.ZE(), p = Object.create(K.RC.prototype); let n = 7;
    Object.assign(p, { ctx, u, level: ctx.world.lakeLevel, ice: ctx.fields.lakeFrozen || 0, flow: 1, turbid: this.desc.turbid || 0, iceTemp: ctx.world.seaLevelTemp, impactIndex: 0, _rainAcc: 0, _rand: random(7031), river: none, fish: none, particles: none, flora: none, group: new T.Group() });
    for (const k of ['riverFreeze', 'fallFrozen']) Object.defineProperty(p, k, { get: () => 1, set() {} });   // no waterfall to hear
    if (this.desc.clear && !this.desc.clear.ice) Object.defineProperty(p, 'ice', { get: () => 0, set() {} });   // a warm salt sea never freezes over
    group.add(p.group); p._bindShadow = K.jE(ctx, u); p.ripples = new K.QE(ctx, u); p.lake = new K.rC(ctx, u, p.group); p.lake.lakeAdd.onBeforeRender = p._bindShadow;
    if (this.desc.lilies) { const spots = this.desc.lilies, Pads = class extends K.TC { _place() { return spots; } }; p.flora = new Pads(ctx, u, p.group); p.flora.flowers.geometry = lily(T); }
    this.sides(p, K); p.reflection = ctx.quality.tier > 0 ? new K.lC(ctx, u, () => p.group.children, { ...K.Ne }) : null; p._installInput();
    if (this.desc.clear) p.group.traverse(o => { const m = o.material; if (m?.fragmentShader?.includes('vec3(2.35, 0.62, 0.74)')) { m.fragmentShader = m.fragmentShader.replace('vec3(2.35, 0.62, 0.74) + vec3(0.3)', this.desc.clear.sigma || 'vec3(1.0, .26, .19)').replace('vec3(0.03, 0.2, 0.19)', this.desc.clear.hue || 'vec3(.008, .19, .25)').replace('* 1.7 * veil', `* ${(this.desc.clear.veil || .32).toFixed(2)} * veil`).replace(this.desc.clear.glint ? '+ glint +' : '\0', `+ glint / (1. + glint * ${(1 / (this.desc.clear.glint || 1)).toFixed(2)}) * mix(.12, 1., smoothstep(.5, .8, wgNoise(p * 60. + uTime * .5) * .6 + wgNoise(p * 23. - uTime * .3) * .4)) +`); m.needsUpdate = true; } });   // clear tropical water
    for (const n of ['life-glow', 'life-puffs']) { const o = ctx.scene.getObjectByName(n); if (o) o.userData.noReflect = true; }   // these dots come out far too big in the smaller mirror picture
    this.trash.push(p.ripples.rtA, p.ripples.rtB, p.ripples.material, p.ripples.quad.geometry, p.reflection); return p;
  }
  sides(p, K) {                                                       // cut water where it meets the left, right and back glass
    const { T } = this;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, -1]]) {
      const pos = [], top = [], bed = [], ix = [], n = 300; let last = -1;
      for (let i = 0; i <= n; i++) { const f = i / n - .5, x = nx ? nx * 5.995 : f * W * .999, z = nx ? f * D * .999 : nz * 3.995, b = this.height(x, z); if (b > .39) { last = -1; continue; } const q = pos.length / 3; pos.push(x, 0, z, x, 0, z); top.push(0, 1); bed.push(b, b); if (last >= 0) ix.push(last, q, last + 1, last + 1, q, q + 1); last = q; }
      if (!ix.length) continue;
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aTop', new T.Float32BufferAttribute(top, 1)); g.setAttribute('aBed', new T.Float32BufferAttribute(bed, 1)); g.setIndex(ix);
      for (const m of [p.lake.frontMul, p.lake.frontAdd]) { const a = m.material, c = new T.ShaderMaterial({ uniforms: a.uniforms, vertexShader: a.vertexShader, fragmentShader: a.fragmentShader.replace('refract(D, vec3(0.0, 0.0, 1.0), 0.75)', `refract(D, vec3(${nx}., 0., ${nz}.), .75)`), defines: { ...a.defines }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: a.blending, blendEquation: a.blendEquation, blendSrc: a.blendSrc, blendDst: a.blendDst, blendSrcAlpha: a.blendSrcAlpha, blendDstAlpha: a.blendDstAlpha }), o = new T.Mesh(g, c); o.renderOrder = m.renderOrder; o.frustumCulled = false; p.group.add(o); }
    }
  }
  solidMaterial() {
    const m = new this.T.MeshStandardMaterial({ roughness: .82, vertexColors: true, side: this.T.DoubleSide, envMapIntensity: .8 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.ctx.uniforms);
      s.vertexShader = this.ctx.GLSL_COMMON + s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aw;\n' + VARY).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WORLD + '\nvAw = aw;\n');
      s.fragmentShader = this.ctx.GLSL_COMMON + s.fragmentShader.replace('#include <common>', '#include <common>\n' + VARY + `vec3 wgBump(vec3 p, vec3 n, float h, float k) { vec3 sx = dFdx(p), sy = dFdy(p), a = cross(sy, n), b = cross(n, sx); float d = dot(sx, a); vec2 g = vec2(dFdx(h), dFdy(h)) * k; return normalize(abs(d) * n - sign(d) * (g.x * a + g.y * b)); }\n`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + FACADE).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (k < -4.5) roughnessFactor = .32; roughnessFactor = mix(roughnessFactor, .07, glass); roughnessFactor = mix(roughnessFactor, .35, wet * .7 * (1. - sn));')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (hgt > 0.) normal = wgBump(-vViewPosition, normal, hgt * (1. - sn), .0006);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float afar = mix(.42, 1., smoothstep(.3, 5.5, length(vViewPosition)));   // lights are gentler up close
          float fres = .04 + .96 * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.); totalEmissiveRadiance += glass * fres * uSkyColor * (1. - uNight) * .45;
          if (k > 0.) totalEmissiveRadiance += lit * mix(.6, 1., afar) * mix(vec3(1.,.5,.17), vec3(1.,.78,.48), wgHash(vec2(floor(k), floor(aw.y / 3.1) + floor(aw.x / 3.) * 7.))) * 1.35;
          if (k < -1.) totalEmissiveRadiance += step(-3.5, k) * diffuseColor.rgb * uNight * (k < -3.25 ? .7 : k < -2.5 ? .12 : 5. * afar * afar);`);
    };
    m.customProgramCacheKey = () => 'wg-diorama-solid7'; return m;
  }
  repeat(solid, at, add) {                                            // many copies of one small thing: [x, y, z, scale, turn]
    if (!at.length) return null;
    const T = this.T, m = new T.InstancedMesh(solid.geometry(), this.solid, at.length), o = new T.Object3D();
    at.forEach(([x, y, z, s, r = 0], i) => { o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.set(0, r, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    return add(m);
  }
  lampSpots(desc) {
    if (desc.lampsAt) return desc.lampsAt.map(p => [p[0], p[1], desc.lampReach ? p[2] || 1 : 1]);
    const out = [], gap = Math.max(34 * desc.unit, .16), others = (desc.roads || []).filter(r => r.pts && r.w);
    // near a junction the kerb of one road lies on the next one: no lamp there
    const onRoad = (x, z, own) => others.some(r => r !== own && r.pts.some((b, i) => { if (!i) return false; const a = r.pts[i - 1], X = b[0] - a[0], Z = b[1] - a[1], f = clamp(((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z || 1), 0, 1); return Math.hypot(x - a[0] - X * f, z - a[1] - Z * f) < r.w * .55; }));
    for (const r of desc.roads || []) { if (!r.lamps) continue; let left = gap / 2, side = 1; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (left < l) { const f = left / l, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, x = lerp(a[0], b[0], f) + nx * side * r.w * .62, z = lerp(a[1], b[1], f) + nz * side * r.w * .62; if (Math.abs(x) < 5.9 && Math.abs(z) < 3.9 && out.length < 1500 && !onRoad(x, z, r)) out.push([x, z]); left += gap; side = -side; } left -= l; } }
    return out;
  }
  traffic(desc, add) {
    if (desc.ownTraffic) return;
    const T = this.T, rnd = random(7), ways = desc.roads.filter(r => r.cars).map(r => { let n = 0; const s = r.pts.map((p, i) => i ? n += Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1]) : 0); return { ...r, s, len: n }; }).filter(r => r.len > .5);
    let m = desc.unit; if (m > .006 && this.lamps.length) { const post = new Solid(), k = m > .025 ? .4 : m > .012 ? .65 : 1; post.tube(0, 0, 0, .035 * k, .025 * k, 1, hex(0x3a3d40), 7); post.tube(0, .985, 0, .075 * k, .03 * k, .035 * k, hex(0x3a3d40), 8); post.tube(0, 1 - .07 * k, 0, .045 * k, .06 * k, .055 * k, hex(0xffcf8a), 8, -2); this.repeat(post, this.lamps.slice(0, 500).map(([x, z]) => [x, this.height(x, z), z, (m > .025 ? 5.2 : 6.5) * m * (desc.tall || 1)]), add); }
    if (!ways.length && !desc.parked?.length) return;
    m = carMetre(desc, ways); const total = ways.reduce((n, r) => n + r.len, 0), count = ways.length ? Math.round(clamp(total * .8, 4, 60)) : 0, L = Math.max(4.6 * m, .028);
    const car = new Solid(), dark = hex(0x14181b), Q = (x0, x1, y0, X0, X1, y1, b, B, col, top) => { const P = (x, y, z) => [x, y, z]; car.quad(P(x0, y0, b), P(x1, y0, b), P(X1, y1, B), P(X0, y1, B), col); car.quad(P(x1, y0, -b), P(x0, y0, -b), P(X0, y1, -B), P(X1, y1, -B), col); car.quad(P(x1, y0, b), P(x1, y0, -b), P(X1, y1, -B), P(X1, y1, B), col); car.quad(P(x0, y0, -b), P(x0, y0, b), P(X0, y1, B), P(X0, y1, -B), col); car.quad(P(X0, y1, B), P(X1, y1, B), P(X1, y1, -B), P(X0, y1, -B), top); };
    Q(-.5, .5, .06, -.49, .49, .2, .19, .2, [1, 1, 1], [1, 1, 1]); Q(-.49, .49, .2, -.46, .45, .25, .2, .18, [1, 1, 1], [1, 1, 1]); Q(-.36, .24, .25, -.24, .08, .37, .175, .145, dark, [1, 1, 1]);
    for (const x of [-.31, .31]) for (const z of [-.17, .17]) car.box(x, 0, z, .17, .15, .07, hex(0x0c0c0d));
    for (const z of [-.13, .13]) { car.box(.495, .15, z, .02, .05, .08, hex(0xfff2d0), 0, -2); car.box(-.495, .16, z, .02, .045, .08, hex(0xc01810), 0, -2); }
    const shell = () => car.geometry().scale(1, .855, 1);       // 1.45 m to the roof
    const COLORS = [0xb8bcc0, 0xe8e8e4, 0x26292d, 0x8c1f1a, 0x24466e, 0x4e5a50, 0xc9b48a, 0x6b7075, 0xf0f0ee, 0x15171a];
    // modelled cars wherever they are loaded: light ones far away, fine ones near (lod.js)
    const kit = (desc.realCars || Diorama.carKit)?.(this), names = kit ? Object.keys(kit.long) : [], many = new Map(), choose = () => { const n = names[Math.floor(rnd() * names.length)]; many.set(n, (many.get(n) || 0) + 1); return n; }, size = L / 4.6, up = Math.min(.004, .05 * m);
    const body = (n, q) => { const g = kit.shape(n), e = g.boundingBox || (g.computeBoundingBox(), g.boundingBox); q.kind = n; q.long = kit.long[n] * size; q.hl = (e.max.x - e.min.x) / 2 * q.long; q.hw = (e.max.z - e.min.z) / 2 * q.long; return q; };
    let boxes = desc.parked || []; const parked = []; if (kit && boxes.length) { const near = [...boxes].sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])), most = this.ctx.quality.pick(120, 200, 300); boxes = near.slice(most); for (const [x, z, t] of near.slice(0, most)) { const q = body(choose(), {}), at = settle(new T.Object3D(), this.height, x, z, Math.cos(t), Math.sin(t), q.hl * .62, q.hw * .8, up); at.scale.setScalar(q.long); at.updateMatrix(); q.at = at.matrix; parked.push(q); } }
    if (boxes.length) { const p = add(new T.InstancedMesh(shell(), this.solid, boxes.length)), o = new T.Object3D(), c = new T.Color(); boxes.forEach(([x, z, t], i) => { settle(o, this.height, x, z, Math.cos(t), Math.sin(t), L * .31, L * .16, up); o.scale.setScalar(L); o.updateMatrix(); p.setMatrixAt(i, o.matrix); p.setColorAt(i, c.setRGB(...hex(pick(COLORS, rnd())))); }); }
    const deal = () => new Cars(this, Object.fromEntries([...many].map(([n, k]) => [n, [kit.shape(n), kit.light(n), k]])), kit.skin, add), show = (fleet, list) => { fleet.begin(); for (const q of parked) fleet.put(q.kind, q.at, q.long); for (const q of list) if (q.shown) fleet.put(q.kind, q.at, q.long); fleet.end(); };
    if (!count) { if (parked.length) { const fleet = deal(); show(fleet, []); this.tickers.push(() => show(fleet, [])); } return; }
    const mesh = kit ? null : add(new T.InstancedMesh(shell(), this.solid, count)), o = new T.Object3D(), c = new T.Color(), cars = [];
    for (let i = 0; i < count; i++) { const q = { car: true, pos: new T.Vector3(), hl: L * .505, hw: L * .2, v: Math.max(9 * m, .09) * (.8 + rnd() * .5) }; if (kit) body(choose(), q).at = new T.Matrix4(); else mesh.setColorAt(i, c.setRGB(...hex(pick(COLORS, rnd())))); cars.push(q); }
    const fleet = kit && deal(), next = (w, end) => joint(ways, w, end, .12, rnd); for (const q of cars) q.drive = new Wanderer(this, ways, rnd, { hl: q.hl, hw: q.hw, top: q.v, name: 'Car' }, next);   // road.js keeps them apart
    this.cars = cars; this.tickers.push(dt => { cars.forEach((q, i) => {
      const on = q.drive.update(dt), { x, z, dx, dz } = q.drive.b, inside = on && Math.abs(x) < 5.9 && Math.abs(z) < 3.9, L_ = inside ? q.drive.size : 0;
      settle(o, this.over, x, z, dx, dz, q.hl * .62, q.hw * .8, up + (inside ? Math.min(this.ctx.fields.snowAt(x, z), 1.2) * this.lift : 0)); o.scale.setScalar(Math.max((q.long || L) * L_, 1e-5)); o.updateMatrix(); if (kit) { q.at.copy(o.matrix); q.shown = L_ > .01; } else mesh.setMatrixAt(i, o.matrix); q.live = inside; q.pos.copy(o.position); q.drive.b.y = o.position.y; if (inside) this.prints?.wheels(q.id ??= 'car' + i, x, z, Math.atan2(dz, dx), L * .4, 1.1, .3); }); if (kit) show(fleet, cars); else mesh.instanceMatrix.needsUpdate = true; });
  }
  update(dt) {
    if (!this.group) return;
    this.time += dt; for (const f of this.tickers) f(dt, this.time); this.late();
  }
}
