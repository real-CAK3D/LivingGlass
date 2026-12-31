// The Eiffel Tower in iron, built in metres: 330 high, feet 125 apart, floors at 57, 116 and 276 that are 70.7, 41 and 18.7 wide.
// The big members are real bars. The lacework between them is drawn on thin panels by the graphics chip, which knows how much of each
// dot on the screen a bar covers, so from far away the iron turns into an even veil and never shimmers.
import { Solid, clamp, lerp, random, hex } from './diorama.js';
import { mine } from './look.js';
import { beam } from './world.js';

const { sin, cos, PI, hypot, min, max, abs } = Math;

// ---------- the shape ----------
const OUTER = [[0, 62.5], [20, 51.6], [40, 41.6], [57.6, 32.8], [80, 26.8], [100, 21.8], [115.7, 18.2], [135, 15.6], [160, 12], [196, 8.6], [235, 6.3], [276, 5]];
const LEGS = [[0, 25], [57.6, 15.2], [115.7, 10.2], [196, 8.6]];
const along = (list, y) => { let i = 1; while (i < list.length - 1 && list[i][0] < y) i++; const [a, u] = list[i - 1], [b, v] = list[i]; return lerp(u, v, clamp((y - a) / (b - a), 0, 1)); };
/** half the width of the tower at a height */
export const half = y => along(OUTER, y);
const leg = y => along(LEGS, y);
const LOW = [3.8, 14.6, 25, 34.8, 44, 52.4], MIDDLE = [57.6, 68.5, 78.6, 88.2, 97.4, 106.4, 115.7], HIGH = [115.7, 125.5, 134.8, 143.6, 152, 160, 167.8, 175.2, 182.4, 189.4, 196];
const SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]];                     // which way each of the four faces looks: x, z
/** a point on one face of the tower: u to the side, y up, out from the middle */
const face = (f, u, y, out) => { const [nx, nz] = SIDES[f]; return [nx * out + nz * u, y, nz * out - nx * u]; };

// ---------- panels of lacework ----------
const X = 0, TRELLIS = 1, ARCH = 2, ARCADE = 3, RAIL = 4, NAMES = 5, SLIM = 6;
class Lace {
  constructor() { this.p = []; this.n = []; this.at = []; this.size = []; }
  /** four corners: bottom left, bottom right, top right, top left, seen from the side it looks at; out: which way that is. bays: how many times the pattern repeats */
  panel(kind, a, b, c, d, out, bays = 1) {
    const v = b.map((q, i) => q - a[i]), w = d.map((q, i) => q - a[i]), n = [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]], l = hypot(...n) || 1;
    const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0, N = n.map(q => q / l * (flip ? -1 : 1)), far = (p, q) => hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const mid = (p, q) => p.map((e, i) => (e + q[i]) / 2), w0 = far(a, b) / 2, w1 = far(c, d) / 2, h = far(mid(a, b), mid(c, d));
    const all = [[a, -w0, 0], [b, w0, 0], [c, w1, h], [d, -w1, h]], order = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (const i of order) { const [q, x, y] = all[i]; this.p.push(...q); this.n.push(...N); this.at.push(x, y, bays); this.size.push(w0, w1, h, kind); }
  }
  geometry(T) { const g = new T.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); F('position', this.p, 3); F('normal', this.n, 3); F('at', this.at, 3); F('size', this.size, 4); return g; }
}
const LACE = `
float band(float d, float r) { float w = max(fwidth(d), 1e-5); return clamp((min(d + .5 * w, r) - max(d - .5 * w, -r)) / w, 0., 1.); }   // how much of this dot a bar covers
float either(float a, float b) { return 1. - (1. - a) * (1. - b); }
float girder(float d, float s, float r) {                             // a bar that is itself laced: two rails and a zigzag
  float t = r * .24, rails = band(abs(d) - (r - t), t), q = abs(fract(s / (r * 2.6)) * 2. - 1.) * 2. - 1., inside = band(d, r);
  return either(rails, inside * band((d - q * r) * .8, r * .13));
}
float rosette(vec2 p, float r) { return band(length(p), r); }
float lace() {
  float kind = vSize.w, x = vAt.x, y = vAt.y, h = vSize.z, W = mix(vSize.x, vSize.y, clamp(y / h, 0., 1.)), c = 0.;
  if (kind < .5 || kind > 5.5) {                                      // one crossed bay
    float r = kind > 5.5 ? h * .02 : h * .05; vec2 A = vec2(-vSize.x, 0.), B = vec2(vSize.y, h), u = normalize(B - A), p = vec2(x, y) - A, q = vec2(-x, y) - A;
    float d1 = p.x * u.y - p.y * u.x, d2 = q.x * u.y - q.y * u.x; c = either(girder(d1, dot(p, u), r), girder(d2, dot(q, u), r));
    c = either(c, rosette(vec2(x, y - h * vSize.x / (vSize.x + vSize.y)), r * 1.3));
    if (kind < .5) { c = either(c, band(y - h * .5, r * .32)); float b = min(y, h - y); c = either(c, girder(b - r, x, r * .9)); }
  } else if (kind < 1.5) {                                            // a deep girder: posts, and small crosses in every bay
    float cell = 2. * vSize.x / vAt.z, s = x / cell, f = fract(s) - .5, t = cell * f, g = y / h - .5; c = either(band(abs(t) - cell * .5, .14), either(band(y - .16, .16), band(y - h + .16, .16)));
    float k = h / cell, L = inversesqrt(1. + k * k); c = either(c, either(band((g * h - t * k) * L, .1), band((g * h + t * k) * L, .1))); c = either(c, band(y - h * .5, .07)); c = either(c, rosette(vec2(t, g * h), .3));
  } else if (kind < 2.5) {                                            // the band of the great arch
    float cell = vSize.x + vSize.y, t = x, g = y - h * .5; c = either(either(band(y - .22, .22), band(y - h + .22, .22)), band(abs(t) - cell * .5, .1)); float e = length(vec2(t, g)); c = either(c, band(e - h * .3, .11)); c = either(c, either(band((g - t) * .707, .06), band((g + t) * .707, .06)));
  } else if (kind < 3.5) {                                            // little arches side by side
    float cell = 2. * vSize.x / vAt.z, f = (fract(x / cell) - .5) * cell, top = h - cell * .5 - .25, r = cell * .5 - .13, d = y < top ? abs(f) : length(vec2(f, y - top)); float open = clamp((r - d) / max(fwidth(d), 1e-5) + .5, 0., 1.);
    c = max(1. - open, band(y - .12, .12)); float far_ = smoothstep(.5, 2., fwidth(x) / cell * 2.); c = mix(c, .34, far_);
  } else if (kind < 4.5) {                                            // railings
    float cell = .22; c = either(either(band(y - h + .06, .06), band(y - .12, .04)), band((fract(x / cell) - .5) * cell, .016)); c = either(c, band((fract(x / 2.2) - .5) * 2.2, .045));
  } else c = 1.;                                                      // a solid band, with a frame round every name
  return c;
}
`;

/** the iron itself: brown by day, and by night lit by lamps that sit inside it and shine up */
function iron(d, lace) {
  const T = d.T, { uNight } = d.ctx.uniforms, m = new T.MeshStandardMaterial({ color: 0x8a6a4c, roughness: .72, metalness: .15, side: T.DoubleSide, ...(lace && { transparent: true, depthWrite: false }) });
  m.onBeforeCompile = s => {
    s.uniforms.uNight = uNight;
    s.vertexShader = (lace ? 'attribute vec3 at; attribute vec4 size; varying vec3 vAt; varying vec4 vSize;\n' : 'attribute vec3 aw; varying vec3 vAw;\n') + 'varying float vHigh;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vHigh = position.y; ${lace ? 'vAt = at; vSize = size;' : 'vAw = aw;'}`);
    s.fragmentShader = 'uniform float uNight; varying float vHigh;\n' + (lace ? 'varying vec3 vAt; varying vec4 vSize;\n' + LACE : 'varying vec3 vAw;\n') + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb *= mix(.8, 1.12, clamp(vHigh / 300., 0., 1.));   // three shades of brown, the darkest at the foot
        ${lace ? `diffuseColor.a = lace(); if (diffuseColor.a < .004) discard; if (vSize.w > 4.5 && vSize.w < 5.5) { float n = abs(fract(vAt.x / (2. * vSize.x / vAt.z)) - .5) * 2., e = min(vAt.y, vSize.z - vAt.y); diffuseColor.rgb *= 1. - .4 * max(smoothstep(.93, .97, n), smoothstep(.22, .12, e)); }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float step_ = vHigh < 57. ? 10.4 : vHigh < 116. ? 9.7 : vHigh < 196. ? 8. : 6., up_ = fract((vHigh + 1.) / step_), pool = .5 + .8 * smoothstep(0., .12, up_) * exp(-up_ * 2.4);
        float inner = ${lace ? 'gl_FrontFacing ? .26 : 1.' : 'mix(.1, 1.15, vAw.x)'};
        totalEmissiveRadiance += vec3(1., .47, .1) * uNight * pool * inner * .44;`);
  };
  m.customProgramCacheKey = () => 'eiffel' + (lace ? 'lace' : 'bars'); return m;
}

/** all of the iron. detail: false when the tower is only a few centimetres high on the screen */
function build(detail) {
  const bars = new Solid(), lace = new Lace();
  /** a bar; axis: the middle of what it surrounds, where the lamps are */
  const bar = (a, b, r, axis) => { const n = bars.p.length; beam(bars, a, b, r, [1, 1, 1]); for (let i = n; i < bars.p.length; i += 3) { const k = [axis[0] - bars.p[i], (axis[1] ?? bars.p[i + 1]) - bars.p[i + 1], axis[2] - bars.p[i + 2]], l = hypot(...k) || 1; bars.w[i] = clamp(.34 + .8 * (k[0] * bars.n[i] + k[1] * bars.n[i + 1] + k[2] * bars.n[i + 2]) / l, 0, 1); } };
  const slab = (x0, x1, y0, y1, z0, z1, glow = .25) => { const n = bars.w.length; bars.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, [1, 1, 1]); for (let i = n; i < bars.w.length; i += 3) bars.w[i] = bars.n[i + 1] < -.5 ? .8 : glow; };
  const ring = (out, hole, y0, y1, glow) => { slab(-out, out, y0, y1, hole, out, glow); slab(-out, out, y0, y1, -out, -hole, glow); slab(hole, out, y0, y1, -hole, hole, glow); slab(-out, -hole, y0, y1, -hole, hole, glow); };

  // the four legs, each a box of four uprights, up to where they grow together at 196 m
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const at = (y, u, v) => [sx * (half(y) - u * leg(y)), y, sz * (half(y) - v * leg(y))], axis = y => { const c = half(y) - leg(y) / 2; return [sx * c, undefined, sz * c]; };
    for (const levels of [[...LOW, 57.6], MIDDLE, HIGH]) for (let i = 1; i < levels.length; i++) {
      const a = levels[i - 1], b = levels[i], r = lerp(.6, .3, clamp(a / 196, 0, 1)), C = axis((a + b) / 2);
      for (const u of [0, 1]) for (const v of [0, 1]) bar(at(a, u, v), at(b, u, v), r, C);
      const R = r * .45; for (const [p, q] of [[[0, 0], [1, 0]], [[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 1], [1, 1]]]) bar(at(b, ...p), at(b, ...q), R, C);
      if (levels.length > 6 && b === 57.6 && a === 52.4) continue;
      lace.panel(X, at(a, 0, 0), at(a, 1, 0), at(b, 1, 0), at(b, 0, 0), [0, 0, sz]); lace.panel(X, at(a, 0, 0), at(a, 0, 1), at(b, 0, 1), at(b, 0, 0), [sx, 0, 0]);
      if (a < 160) { lace.panel(X, at(a, 0, 1), at(a, 1, 1), at(b, 1, 1), at(b, 0, 1), [0, 0, -sz]); lace.panel(X, at(a, 1, 0), at(a, 1, 1), at(b, 1, 1), at(b, 1, 0), [-sx, 0, 0]); }
    }
  }
  // between the legs above the second floor, then one shaft to the top
  for (let i = 1; i < HIGH.length; i++) for (let f = 0; f < 4; f++) { const a = HIGH[i - 1], b = HIGH[i], u = half(a) - leg(a), v = half(b) - leg(b); if (v > .5) bar(face(f, -v, b, half(b)), face(f, v, b, half(b)), .2, [0, undefined, 0]); if (u > 1) lace.panel(SLIM, face(f, u, a, half(a)), face(f, -u, a, half(a)), face(f, -v, b, half(b)), face(f, v, b, half(b)), face(f, 0, 0, 1)); }
  const n = 14; for (let i = 0; i < n; i++) { const a = lerp(196, 271, (i / n) ** .94), b = lerp(196, 271, ((i + 1) / n) ** .94), r = .27, h = half(a), k = half(b); for (let f = 0; f < 4; f++) { bar(face(f, h, a, h), face(f, k, b, k), r, [0, undefined, 0]); bar(face(f, -k, b, k), face(f, k, b, k), .13, [0, undefined, 0]); lace.panel(X, face(f, 0, a, h), face(f, -h, a, h), face(f, -k, b, k), face(f, 0, b, k), face(f, 0, 0, 1)); lace.panel(X, face(f, h, a, h), face(f, 0, a, h), face(f, 0, b, k), face(f, k, b, k), face(f, 0, 0, 1)); } }

  for (let f = 0; f < 4; f++) {
    const out = face(f, 0, 0, 1), P = (u, y, o) => face(f, u, y, o), wide = (kind, w0, y0, o0, w1, y1, o1, bays, way = out) => lace.panel(kind, P(w0, y0, o0), P(-w0, y0, o0), P(-w1, y1, o1), P(w1, y1, o1), way, bays);
    // the great arch, its band leaning in with the legs, and the open grille above it
    const N = detail ? 34 : 20, A0 = .056, A = i => A0 + (PI - 2 * A0) * i / N, on = (r, t) => { const y = 2 + sin(t) * r; return P(cos(t) * r, y, half(y) + .5); };
    for (let i = 0; i < N; i++) { const a = A(i), b = A(i + 1); lace.panel(ARCH, on(37, a), on(37, b), on(41.2, b), on(41.2, a), out); bar(on(37, a), on(37, b), .26, [0, 0, 0]); bar(on(41.2, a), on(41.2, b), .26, [0, 0, 0]);
      const hi = u => P(u, 52.4, half(52.4) + .5), p = on(41.2, a), q = on(41.2, b), ua = cos(a) * 41.2, ub = cos(b) * 41.2, lim = y => half(y) - leg(y) + 1; if (abs(ua) < lim(p[1]) && abs(ub) < lim(q[1])) lace.panel(SLIM, p, q, hi(ub), hi(ua), out); }
    // first floor: a deep girder all round, the band with the 72 names, a flared gallery under the edge, arcades above it
    const g = half(52.4) + .2; wide(TRELLIS, g, 50.2, g + .4, g, 54.4, g - .4, 22); wide(NAMES, g - .3, 54.4, g + .1, g - .3, 56, g + .1, 18); wide(ARCADE, g - .3, 55.9, g + .15, 35.3, 57.5, 35.3, 36); wide(ARCADE, 34.3, 58.1, 34.3, 34.3, 61.8, 34.3, 28); wide(RAIL, 35.15, 58.1, 35.15, 35.15, 59.3, 35.15); wide(RAIL, 13, 58.1, 13, 13, 59.6, 13, 1, out.map(v => -v)); wide(TRELLIS, 21, 53, 20.5, 21, 57, 20.5, 12);
    // second floor
    const s = half(110) + .5; wide(TRELLIS, s, 109.2, s, half(113) + .5, 113, half(113) + .5, 14); wide(ARCADE, half(113) + .5, 113, half(113) + .5, 20.45, 115.6, 20.45, 18); wide(RAIL, 20.35, 116.1, 20.35, 20.35, 118, 20.35); wide(RAIL, 14.6, 121.2, 14.6, 14.6, 122.6, 14.6);
    wide(RAIL, 9.6, 196.4, 9.6, 9.6, 197.6, 9.6);
    // the top: brackets that flare out, the closed gallery, the open cage above it, and the arches that carry the lantern
    const t = half(268); wide(ARCADE, t, 268, t, 9.2, 275.4, 9.2, 6); wide(RAIL, 8.2, 280.4, 8.2, 7.4, 283.4, 7.4);
    for (const w of [1, -1]) for (let i = 0; i < 7; i++) { const q = k => { const e = k / 7 * PI / 2; return P(w * (1.4 + 2.9 * cos(e)), 286 + 7.4 * sin(e), 1.4 + 2.9 * cos(e)); }; bar(q(i), q(i + 1), .15, [0, 286, 0]); }
  }
  ring(35.35, 13, 57.5, 58.1); ring(34.7, 31.4, 61.8, 62.2); ring(20.5, 6, 115.6, 116.1); ring(14.8, 3.2, 120.7, 121.2); ring(9.8, 3, 195.9, 196.4); slab(-9.35, 9.35, 275.4, 276, -9.35, 9.35); slab(-9.2, 9.2, 279.7, 280.3, -9.2, 9.2); slab(-4.9, 4.9, 285.4, 286, -4.9, 4.9);
  // under each floor, beams from side to side
  if (detail) { for (let i = -5; i <= 5; i++) if (abs(i * 6.4) > 13) for (const e of [0, 1]) { const a = i * 6.4; e ? bar([-34, 57, a], [34, 57, a], .3, [0, 40, 0]) : bar([a, 57, -34], [a, 57, 34], .3, [0, 40, 0]); } }
  // lantern, beacon room and aerial
  const pipe = (y, r0, r1, h, glow = .35, sides = 10) => { const n = bars.w.length; bars.tube(0, y, 0, r0, r1, h, [1, 1, 1], sides); for (let i = n; i < bars.w.length; i += 3) bars.w[i] = glow; };
  pipe(293, 2.4, 2.4, .5); pipe(293.5, 1.7, 1.7, 3, .7); pipe(296.5, 2, .9, 1.4); pipe(297.9, 1, .85, 13); pipe(310.9, .6, .5, 12); pipe(322.9, .22, .1, 7.1); for (let i = 0; i < 5; i++) for (const q of [0, 1]) slab(q ? -1.5 : -.25, q ? 1.5 : .25, 300 + i * 3.2, 301.6 + i * 3.2, q ? -.25 : -1.5, q ? .25 : 1.5, .3);
  // stairs inside one leg, landing by landing, up to the second floor
  if (detail) for (let y = 4.4, i = 0; y < 112; y += 3.4, i++) { const C = q => half(q) - leg(q) / 2, s = i % 2 ? 1 : -1, w = min(4, leg(y) * .3), on = (q, e) => [C(q) + e * .707, q, C(q) - e * .707]; for (const o of [-.6, .6]) bar(on(y, -s * w).map((v, k) => v + (k === 1 ? 0 : o)), on(y + 3.4, s * w).map((v, k) => v + (k === 1 ? 0 : o)), .13, [C(y), undefined, C(y)]); }
  // rails for the lifts
  for (const [sx, sz] of LIFTS) for (const e of [-1.4, 1.4]) for (const [a, b] of [[4, 57.6], [57.6, 115.7]]) { const p = y => { const c = half(y) - leg(y) / 2; return [sx * c + e * .707 * sx, y, sz * c - e * .707 * sz]; }; bar(p(a), p(b), .16, [sx * 40, undefined, sz * 40]); }
  return { bars, lace };
}
const LIFTS = [[1, -1], [-1, 1], [-1, -1]];

/** the parts that are not iron: stone feet, glass houses on the floors, ticket halls. Drawn with the scene's own walls */
function masonry() {
  const s = new Solid(), stone = hex(0xb9ae98), pale = hex(0xcabfa8), dark = hex(0x59544c), red = hex(0x5e2f24), glass = hex(0x2c3a42), warm = hex(0x8a5a26);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const y = 3.8, h = half(y), l = leg(y), feet = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => [sx * (h - u * l), sz * (h - v * l)]);
    for (const [x, z] of feet) { s.box(x, -7, z, 7.4, 8, 7.4, stone); s.box(x, 1, z, 6, 1.7, 6, pale); s.box(x, 2.7, z, 6.5, .35, 6.5, stone); s.box(x, 3.05, z, 3.4, .9, 3.4, dark); }
    // low walls between the feet, with an arched way in on the side of the esplanade, and a ticket hall of glass inside
    const c = h - l / 2; for (const [u, v, w, d] of [[c, h, l - 6, 1.1], [h, c, 1.1, l - 6], [h - l, c, 1.1, l - 6]]) { s.box(sx * u, -7, sz * v, w, 9.1, d, stone); s.box(sx * u, 2.1, sz * v, w, .3, d + .5, pale); }
    s.box(sx * c, 0, sz * c, 11, 3.7, 8, glass, 0, 0); s.box(sx * c, 3.7, sz * c, 11.8, .35, 8.8, pale); s.box(sx * c, 2.5, sz * c, 11.1, .5, 8.1, warm, 0, -2); for (let i = -4; i <= 4; i++) s.box(sx * c + i * 1.35, 0, sz * c, .1, 3.7, 8.12, dark);
  }
  // first floor: three leaning glass pavilions between the legs, and the glass floor
  for (let f = 0; f < 4; f++) {
    const P = (u, y, o) => face(f, u, y, o), quad = (a, b, c, d, col, k = 0) => { const w = [0, 0, k]; s.quad(a, b, c, d, col, w, w, w, w); }; if (f === 2) continue;
    const L = 15.5, y0 = 58.1, y1 = 63.6; for (let i = 0; i < 10; i++) { const a = -L + i * L / 5, b = a + L / 5 - .16; quad(P(a, y0, 32), P(b, y0, 32), P(b, y1, 30), P(a, y1, 30), glass, 0); quad(P(b, y0, 21), P(a, y0, 21), P(a, y1, 23.5), P(b, y1, 23.5), glass, 0); for (const o of [[32, 30], [21, 23.5]]) quad(P(a, y0 + 3.6, lerp(...o, .65) + (o[0] > 30 ? .05 : -.05)), P(b, y0 + 3.6, lerp(...o, .65) + (o[0] > 30 ? .05 : -.05)), P(b, y0 + 4.3, lerp(...o, .78) + (o[0] > 30 ? .05 : -.05)), P(a, y0 + 4.3, lerp(...o, .78) + (o[0] > 30 ? .05 : -.05)), warm, -2); }
    for (const e of [-L, L]) quad(P(e, y0, 21), P(e, y0, 32), P(e, y1, 30), P(e, y1, 23.5), red); quad(P(-L - .6, y1, 22.8), P(-L - .6, y1, 30.8), P(L + .6, y1, 30.8), P(L + .6, y1, 22.8), red); quad(P(-L - .6, y1 + .5, 22.8), P(L + .6, y1 + .5, 22.8), P(L + .6, y1 + .5, 30.8), P(-L - .6, y1 + .5, 30.8), red); quad(P(-L - .6, y1, 30.8), P(L + .6, y1, 30.8), P(L + .6, y1 + .5, 30.8), P(-L - .6, y1 + .5, 30.8), red);
  }
  // second floor: shops round the lift, and the last lift's hall
  s.box(0, 116.1, 0, 21, 4.2, 9, glass); s.box(0, 116.1, 0, 9, 4.2, 21, glass); s.box(0, 118.9, 0, 21.1, .6, 9.1, warm, 0, -2); s.box(0, 118.9, 0, 9.1, .6, 21.1, warm, 0, -2); s.box(0, 121.2, 0, 7.5, 3.4, 7.5, red); s.box(0, 122.6, 0, 7.6, .7, 7.6, warm, 0, -2);
  // the cabin at the top
  s.box(0, 276, 0, 17.6, 1.1, 17.6, hex(0x6b5038)); s.box(0, 277.1, 0, 17.2, 1.6, 17.2, glass); s.box(0, 278.7, 0, 17.7, 1, 17.7, hex(0x6b5038)); s.box(0, 278.2, 0, 17.3, .35, 17.3, warm, 0, -2); s.box(0, 280.3, 0, 8, 5.1, 8, hex(0x6b5038)); s.box(0, 282.4, 0, 8.1, .8, 8.1, warm, 0, -2); s.tube(0, 294, 0, 1.75, 1.75, 1.4, hex(0xffe2b0), 12, -2); return s;
}

/** x, y, z: the middle of its feet. U: glass units in a metre. tall: how much heights are stretched */
export function eiffel(parent, d, { x, y, z, turn, U, tall }) {
  const T = d.T, { uNight } = d.ctx.uniforms, rnd = random(139), group = new T.Group(); group.position.set(x, y, z); group.rotation.y = turn; group.scale.set(U, U * tall, U); parent.add(group);
  const { bars, lace } = build(U > .008), put = (geo, mat, name, order) => { const o = new T.Mesh(geo, mat); o.frustumCulled = false; o.name = name; if (order) o.renderOrder = order; group.add(o); return o; };
  const body = put(bars.geometry(), iron(d, false), 'eiffel'); body.castShadow = true;
  // the far sides of the lace first, then the near ones, so they lie over each other in the right order
  const net = lace.geometry(T); for (const [side, order] of [[T.BackSide, 3.2], [T.FrontSide, 3.3]]) { const m = iron(d, true); m.side = side; if (side === T.BackSide) m.shadowSide = T.FrontSide; put(net, m, 'eiffel-lace', order).receiveShadow = false; }
  const stone = put(masonry().geometry(), d.solid, 'eiffel-stone'); stone.castShadow = stone.receiveShadow = true;

  // the lifts: three that lean with the legs, and one straight up from the second floor
  const cabin = new Solid(); cabin.box(0, 0, 0, 4.2, 5.2, 4.2, hex(0xa8781f)); for (const q of [1, 3.6]) { cabin.box(0, q, 0, 4.3, 1, 4.3, hex(0x26323a)); cabin.box(0, q + 1, 0, 4.32, .2, 4.32, hex(0xffd08a), 0, -2); } const cg = cabin.geometry();
  const lifts = [...LIFTS.map(([sx, sz], i) => ({ o: put(cg, d.solid, 'eiffel-lift'), t: i * 21, long: 62, at(f) { const q = lerp(5, 110, f), c = half(q) - leg(q) / 2; this.o.position.set(sx * c, q, sz * c); } })), { o: put(cg, d.solid, 'eiffel-lift'), t: 9, long: 74, at(f) { this.o.position.set(0, lerp(125, 266, f), 0); this.o.scale.setScalar(.8); } }];

  // the sparkle: for five minutes on every hour after dark
  const n = 1400, S = new Float32Array(n * 3), K = new Float32Array(n), P = bars.p, C = P.length / 3; for (let i = 0; i < n; i++) { let k = 0; for (let j = 0; j < 9; j++) { k = Math.floor(rnd() * C); if (P[k * 3 + 1] < 296) break; } S.set([P[k * 3] * 1.004, P[k * 3 + 1], P[k * 3 + 2] * 1.004], i * 3); K[i] = rnd(); }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(S, 3)); sg.setAttribute('k', new T.BufferAttribute(K, 1)); const u = { t: { value: 0 }, on: { value: 0 }, h: { value: 800 }, U: { value: U } };
  const dots = new T.Points(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: 'attribute float k; uniform float t, on, h, U; varying float a; void main() { a = on * step(.86, fract(sin(floor(t * 7. + k * 9.) * 12.9 + k * 78.2) * 43758.5)); vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = a > 0. ? clamp(h * U * 3. / -q.z, 2., 14.) : 0.; }', fragmentShader: 'varying float a; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .97, .9) * a * smoothstep(1., 0., r), 1.); }' })); dots.frustumCulled = false; dots.renderOrder = 7; dots.visible = false; group.add(dots);

  // two beams from the lantern, back to back
  const long = 3.4 / U, cone = new T.CylinderGeometry(.6, long * .032, long, 14, 1, true).translate(0, -long / 2, 0).rotateZ(PI / 2), light = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uNight, reach: { value: long } }, vertexShader: 'uniform float reach; varying float x; varying vec3 n, e; void main() { x = abs(position.x) / reach; vec4 q = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -q.xyz; gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform float uNight; varying float x; varying vec3 n, e; void main() { float soft = abs(dot(normalize(n), normalize(e))); gl_FragColor = vec4(vec3(.8, .86, 1.) * pow(max(0., 1. - x), 1.8) * soft * soft * .2 * uNight, 1.); }' }), rays = new T.Group(); rays.position.y = 295; group.add(rays);
  for (const a of [0, PI]) { const o = new T.Mesh(cone, light); o.rotation.y = a; o.rotation.z = -.02; o.frustumCulled = false; o.renderOrder = 6; o.userData.noReflect = true; rays.add(o); }

  d.tickers.push((dt, t) => {
    const w = d.ctx.world.timeOfDay * 24, how = mine('paris', 'sparkle', 1), on = uNight.value > .5 && (how > 1 || how && w % 1 < 5 / 60 && !(w > 2 && w < 6)) ? 1 : 0;
    u.t.value = t; u.on.value += (on - u.on.value) * min(1, dt * 3); dots.visible = u.on.value > .01; u.h.value = d.ctx.renderer.domElement.height; rays.rotation.y = t * .16; rays.visible = uNight.value > .05;
    for (const q of lifts) { q.t += dt; const f = q.t / q.long % 2, k = f < 1 ? f : 2 - f, e = clamp((k - .08) / .84, 0, 1); q.at(e * e * (3 - 2 * e)); }
  });
  return group;
}
