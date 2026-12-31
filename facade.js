// Town buildings with real windows: each wall is divided into whole bays and storeys, and every window has a frame, a sill, a reveal
// and a room behind it with walls, a floor, a ceiling and a lamp. All worked out in the shader, so it is as sharp close by as far away and needs no pictures.
import { hex, random } from './diorama.js';

const BRICK = [0x7a5448, 0x876552, 0x674c43, 0x92785f, 0x625049, 0x9f8a74].map(hex), STONE = [0xb9ab93, 0xa79d8c, 0xc7bca6, 0x9a958c, 0xb3a48c].map(hex), METAL = [0x2c3a44, 0x3d4a50, 0x26313a, 0x55616a, 0x40372f].map(hex), LIGHT = [0xc9c5ba, 0xb7b9b8, 0xd2cabb].map(hex);
// kinds of wall: metres to a bay, metres to a storey, colours
const WALLS = [[2.6, 3.1, BRICK], [2, 3.5, STONE], [1.6, 3.8, METAL], [1.7, 3.6, LIGHT], [3.5, 4, [...BRICK, ...STONE]], [2.9, 3.3, LIGHT]];
/** which kinds of wall suit the old photographed models: the low ones were brick and stone, the high ones glass */
const OLD = [0, 5, 4, 1, 0, 0, 2, 2, 3, 2, 2, 2, 1, 3, 1, 2, 1, 1, 5];

const HEAD = `varying vec4 vCell; varying vec4 vLook; varying vec3 vTint, vWP, vWN;
float band(float a, float b, float x, float e) { return smoothstep(a - e, a + e, x) * (1. - smoothstep(b - e, b + e, x)); }
struct Wall { vec3 rgb; vec3 glow; float rough; vec3 sky; };
Wall wallAt(vec3 N) {
  Wall o; o.glow = vec3(0.); o.sky = vec3(0.); o.rough = .9; vec3 tint = vTint; float kind = vLook.x, seed = vLook.y, floors = vLook.z;
  if (abs(N.y) > .5) { float g = wgFbm(vWP.xz / vLook.w * .35 + seed); o.rgb = mix(vec3(.17, .165, .16), tint, .25) * (.7 + .6 * g); return o; }
  vec2 cell = vCell.zw, c = vCell.xy, m = c * cell, px = fwidth(m) * .6 + 1e-4, id = floor(c), f = fract(c); float mp = max(px.x, px.y), near = 1. - smoothstep(.02, .07, mp), mid = 1. - smoothstep(.25, .8, mp), far = smoothstep(.45, 1.7, mp);
  // the wall itself
  vec3 base = tint; float grime = wgFbm(m * .11 + seed * 3.); base *= .8 + .4 * grime; base *= mix(1., .82 + .18 * smoothstep(0., 7., m.y), .8);
  if (kind < .5 || kind > 3.5 && kind < 4.5) { vec2 b = vec2(m.x / .24, m.y / .08); b.x += .5 * mod(floor(b.y), 2.); vec2 q = fract(b); base *= mix(1., mix(1.25, .78 + .4 * wgHash(floor(b)), smoothstep(0., .08, q.x) * smoothstep(0., .16, q.y)), near); base *= .92 + .16 * wgNoise(vec2(m.x * 1.3, m.y * 7.)); }
  else if (kind < 1.5 || kind > 4.5) { vec2 b = vec2(m.x / 1.1, m.y / .55); b.x += .5 * mod(floor(b.y), 2.); vec2 q = fract(b); base *= mix(1., mix(.7, .94 + .12 * wgHash(floor(b)), smoothstep(0., .025, q.x) * smoothstep(0., .05, q.y)), near); }
  bool street = id.y < .5, attic = c.y > floors - .3; vec4 r; float deep, bars = 1., rows = 2.;
  if (kind < .5) { r = vec4(.27, .73, .24, .8); deep = .16; } else if (kind < 1.5) { r = vec4(.24, .76, .26, .84); deep = .34; } else if (kind < 2.5) { r = vec4(.03, .97, .24, .985); deep = .05; bars = 0.; rows = 1.; } else if (kind < 3.5) { r = vec4(.02, .98, .3, .84); deep = .14; bars = 0.; rows = 1.; } else if (kind < 4.5) { r = vec4(.12, .88, .16, .86); deep = .3; bars = 3.; rows = 3.; } else { r = vec4(.1, .9, .12, .88); deep = .5; bars = 2.; rows = 1.; }
  if (street) { r = vec4(.07, .93, .05, .8); deep = .3; bars = 1.; rows = 1.; }
  if (attic) { o.rgb = base * (.86 + .34 * band(.1, .16, fract((c.y - floors) * cell.y * .9), .02)) * 1.08; return o; }
  // stone sills and heads, piers between the bays
  vec2 lo = r.xz * cell, hi = r.yw * cell, p = f * cell; float trim = 0.;
  if (kind < .5 && !street) trim = max(band(lo.x - .12, hi.x + .12, p.x, px.x) * band(lo.y - .16, lo.y, p.y, px.y), band(lo.x - .1, hi.x + .1, p.x, px.x) * band(hi.y, hi.y + .22, p.y, px.y));
  else if (kind > .5 && kind < 1.5) { float pier = 1. - band(lo.x - .1, hi.x + .1, p.x, px.x); base = mix(base * .72, base * 1.08, pier); }
  else if (kind > 3.5 && kind < 4.5) trim = band(hi.y + .1, hi.y + .3, p.y, px.y);
  base = mix(base, vec3(.62, .58, .5) * (.8 + .3 * grime), trim * .75 * (1. - far));
  // through the opening: first the reveal, then the glass, then the room
  float open = band(lo.x, hi.x, p.x, px.x) * band(lo.y, hi.y, p.y, px.y); if (kind > 3.5 && kind < 4.5 && !street) { float top = hi.y - .5 * (hi.x - lo.x) * .5, ax = (p.x - .5 * (lo.x + hi.x)) / (hi.x - lo.x) * 2.; open *= 1. - smoothstep(-px.y, px.y, p.y - (top + .25 * (hi.x - lo.x) * sqrt(max(0., 1. - ax * ax)))); }
  vec3 T = vec3(N.z, 0., -N.x), V = normalize(vWP - cameraPosition), L = vec3(dot(V, T), V.y, max(.06, -dot(V, N))); vec2 g = p + L.xy / L.z * deep, wide = hi - lo; float inner = band(lo.x, hi.x, g.x, px.x) * band(lo.y, hi.y, g.y, px.y);
  vec3 reveal = base * (g.y > hi.y ? .35 : g.y < lo.y ? 1.05 : .6); if (kind > 1.5 && kind < 3.5) reveal = vec3(.05);
  // one room takes in two bays of a glass wall
  float span = kind > 1.5 && kind < 3.5 ? 3. : 1.; vec2 room = vec2(floor(id.x / span), id.y); float h = wgHash(room * 1.37 + seed * 7.1), h2 = wgHash(room + seed + 41.), h3 = wgHash(id + seed + 9.);
  float share = street ? .85 : (kind > 1.5 && kind < 3.5 ? mix(.22, .72, step(.55, wgHash(vec2(id.y, seed)))) : .42), on = step(h, share) * uNight; float temp = fract(h * 17.3); vec3 lamp = temp < .55 ? vec3(1., .66, .34) : temp < .82 ? vec3(1., .82, .58) : temp < .95 ? vec3(.86, .93, 1.) : vec3(.45, .6, 1.); float strong = .35 + .75 * fract(h * 57.) * fract(h * 57.) + (street ? .5 : 0.);
  vec3 size = vec3(cell.x * span, cell.y, 4.2 + 2. * h2), at = vec3((c.x / span - room.x) * size.x + (g.x - p.x), g.y, 0.); at.xy = clamp(at.xy, vec2(.001), size.xy - .001);
  vec3 way = vec3(L.xy + 1e-5, L.z), t3 = (vec3(step(0., way.xy), 1.) * size - at) / way; float t = min(t3.x, min(t3.y, t3.z)); vec3 q = at + way * t;
  vec3 paint = mix(vec3(.62, .55, .45), vec3(.5, .56, .58), fract(h2 * 7.)); vec3 in_ = t3.y <= t + 1e-4 ? (way.y > 0. ? vec3(.8) : vec3(.2, .13, .08)) : paint; float back = step(t3.z, t + 1e-4);
  in_ *= mix(1., .22, back * max(band(.12, .5, fract(q.x / size.x + h2), .01) * step(q.y, 1.05 + h2 * .8), band(.6, .8, fract(q.x / size.x + h3), .01) * band(1.4, 2.1, q.y, .02))); vec2 ld = (q.xz - vec2(.5, .45) * size.xz) / size.xz; float pool = 1. / (1. + 5. * dot(ld, ld) + 1.6 * pow((size.y - q.y) / size.y, 2.)); in_ = mix(in_ * pool * 1.5, paint * .72, far);
  // blinds and curtains
  float dressed_ = street ? 0. : step(.38, h3), drop = kind > 1.5 && kind < 3.5 ? .25 + .75 * fract(h3 * 9.) : .2 + .6 * fract(h3 * 9.), y01 = (g.y - lo.y) / wide.y, x01 = (g.x - lo.x) / wide.x, cloth = 0.; vec3 fabric = mix(vec3(.72, .68, .6), vec3(.55, .5, .46), fract(h3 * 23.));
  if (dressed_ > .5) { if (fract(h3 * 5.) < .6) { cloth = smoothstep(1. - drop - .01, 1. - drop + .01, y01); fabric *= mix(1., .72 + .4 * step(.35, fract(g.y / .07)), near); } else { cloth = 1. - band(.22, .78, x01, .02); fabric *= .8 + .3 * sin(g.x * 42.) * near; } }
  // frame and glazing bars
  float e = kind > 1.5 && kind < 3.5 ? .035 : .055, fr = 1. - band(lo.x + e, hi.x - e, g.x, px.x) * band(lo.y + e, hi.y - e, g.y, px.y); if (bars > .5) { float b = abs(fract(x01 * (bars + 1.) + .5) - .5) * wide.x / (bars + 1.); fr = max(fr, 1. - smoothstep(.018, .018 + px.x * 1.5, b)); } if (rows > 1.5) { float b = abs(fract(y01 * rows + .5) - .5) * wide.y / rows; fr = max(fr, 1. - smoothstep(.028, .028 + px.y * 1.5, b)); } fr *= 1. - far * .7;
  vec3 frame = kind < .5 ? vec3(.5, .48, .44) : kind < 1.5 ? vec3(.07, .09, .08) : kind < 3.5 ? tint * 1.2 : vec3(.09, .1, .11); if (street) frame = mix(vec3(.05), vec3(.1, .06, .03), step(.5, h2));
  float fres = .05 + .95 * pow(1. - clamp(-dot(V, N), 0., 1.), 4.); bool glassy = kind > 1.5 && kind < 3.5; vec3 day = mix(vec3(.02, .028, .034), in_ * .16, .6); day = mix(day, fabric * .5, cloth * .85); if (glassy) day = mix(day, tint * .55, .45);
  float wob = .86 + .28 * wgHash(id * 3.1 + seed); vec3 glassRgb = mix(day, frame, fr), light = mix(in_, fabric * .55, cloth * .8) * lamp * strong * on * (1. - fr);
  o.rgb = mix(base, mix(reveal, glassRgb, inner), open); float pane = open * inner * (1. - fr);
  o.glow = light * open * inner * 1.35; o.rough = mix(.9, glassy ? .12 : .16, pane); o.sky = vec3(fres * wob + (glassy ? .1 : .02)) * pane;
  if (glassy) { float sp = 1. - band(lo.y - .02, hi.y + .02, p.y, px.y); o.rgb = mix(o.rgb, tint * .5 * (.85 + .3 * wgHash(id + 3.)), sp * (kind < 2.5 ? .9 : 0.)); if (kind < 2.5) { o.rough = mix(o.rough, .3, sp); o.sky += vec3(fres * .5) * sp; } }
  return o;
}
`;

/** towers: [{ n or look, x, z, turn, sx, sz, h }]; glow is the picture of the street lights on the ground, Y the pavement, U scene units for a metre */
export function raiseTowers(d, add, towers, glow, Y, U) {
  const T = d.T, P = [], N = [], C = [], L = [], K = [], I = [], push = (v, n, c, l, k) => { P.push(...v); N.push(...n); C.push(...c); L.push(...l); K.push(...k); return P.length / 3 - 1; };
  const block = (t, ring, y0, y1, look, col, plain) => {                // one part of a building: a ring of corners, standing between y0 and y1 (in units above the pavement)
    const c = Math.cos(t.turn), s = Math.sin(t.turn), at = ([a, b], y) => [t.x + a * c + b * s, Y + y, t.z - a * s + b * c], [bay, storey] = WALLS[look], floors = Math.max(1, Math.round(t.h / U / storey)), high = t.h / floors, w = [look, t.seed, plain ? -9 : floors, U];
    ring.forEach((a, j) => {
      const b = ring[(j + 1) % ring.length], X = b[0] - a[0], Z = b[1] - a[1], l = Math.hypot(X, Z), n = [-Z / l, X / l], bays = Math.max(1, Math.round(l / U / bay)), nn = [n[0] * c + n[1] * s, 0, -n[0] * s + n[1] * c], e = [look, t.seed + j * 3.7, plain ? -9 : floors, U], v = (q, y, u) => push(at(q, y), nn, [u, y / high, l / U / bays, high / U], e, col), i = v(a, y0, 0); v(b, y0, bays); v(b, y1, bays); v(a, y1, 0); I.push(i, i + 1, i + 2, i, i + 2, i + 3);
    });
    const i = P.length / 3; ring.forEach(q => push(at(q, y1), [0, 1, 0], [0, 0, 1, 1], w, col)); for (let j = 2; j < ring.length; j++) I.push(i, i + j - 1, i + j);
  };
  const corners = (x0, z0, x1, z1, cut = 0) => { const q = cut * Math.min(x1 - x0, z1 - z0) / 2; return q < .004 ? [[x0, z1], [x1, z1], [x1, z0], [x0, z0]] : [[x0 + q, z1], [x1 - q, z1], [x1, z1 - q], [x1, z0 + q], [x1 - q, z0], [x0 + q, z0], [x0, z0 + q], [x0, z1 - q]]; };
  const box = (t, x0, z0, x1, z1, y0, y1, look, col, plain) => block(t, corners(x0, z0, x1, z1), y0, y1, look, col, plain);
  towers.forEach((t0, i) => {
    const look = t0.look ?? OLD[+String(t0.n).slice(5)] ?? 0, r = random(i * 71 + 13), t = { ...t0, seed: i * 1.37 + 2 }, all = WALLS[look][2], tone = .85 + r() * .3, col = all[Math.floor(r() * all.length)].map(v => v * tone), X = t.sx / 2, Z = t.sz / 2, h = t.h, m = h / U, edge = col.map(v => Math.min(1, v * 1.22)), high = h / Math.max(1, Math.round(m / WALLS[look][1]));
    const tiers = t0.tiers || (m > 60 && look === 1 ? [[1, .55], [.82, .8], [.62, 1]] : m > 90 && r() < .6 ? [[1, .62 + r() * .15], [.86, 1]] : [[1, 1]]); let y = 0;
    for (const [k, top] of tiers) { const y1 = top === 1 ? h : Math.round(h * top / high) * high; block(t, corners(-X * k, -Z * k, X * k, Z * k, t0.cut && k < 1 ? t0.cut : 0), y, y1, look, col); if (look !== 2 && !t0.cut) { const o = Math.min(.35 * U, .02), c = .28 * U; for (const [a, b, e, f] of [[-X * k - o, Z * k - c, X * k + o, Z * k + o], [-X * k - o, -Z * k - o, X * k + o, -Z * k + c], [-X * k - o, -Z * k + c, -X * k + c, Z * k - c], [X * k - c, -Z * k + c, X * k + o, Z * k - c]]) box(t, a, b, e, f, y1 - .5 * U, y1 + .7 * U, look, edge, true); } y = y1; }
    const k = tiers.at(-1)[0]; if (t0.roof !== false && Math.min(X, Z) * k > 3 * U) { const a = (r() - .5) * X * .5, b = (r() - .5) * Z * .5, w = Math.min(X * k * .4, 4 * U), e = Math.min(Z * k * .4, 3 * U); box(t, a - w, b - e, a + w, b + e, h, h + 3 * U, look, col.map(v => v * .8), true); for (let j = 0; j < 3; j++) { const p = (r() - .5) * X * k * 1.4, q = (r() - .5) * Z * k * 1.4, g = (.7 + r()) * U; box(t, p - g, q - g * .7, p + g, q + g * .7, h, h + g * 1.5, look, [.4, .41, .42], true); } }
  });
  const g = new T.BufferGeometry(), put = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s)); put('position', P, 3); put('normal', N, 3); put('aCell', C, 4); put('aLook', L, 4); put('aTint', K, 3); g.setIndex(I);
  const m = new T.MeshStandardMaterial({ roughness: .9, envMapIntensity: .8 }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, d.ctx.uniforms, { lampTex: { value: glow } });
    s.vertexShader = 'attribute vec4 aCell, aLook; attribute vec3 aTint; varying vec4 vCell, vLook; varying vec3 vTint, vWP, vWN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vCell = aCell; vLook = aLook; vTint = aTint; vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = d.ctx.GLSL_COMMON + '\nuniform sampler2D lampTex;\n' + HEAD + s.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (abs(vWP.x) > 5.96 || abs(vWP.z) > 3.96) discard;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 wn = normalize(vWN); Wall wall = wallAt(wn); diffuseColor.rgb = wall.rgb * (1. - .2 * clamp(groundAt(vWP.xz).y, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.88, .92, .98), snowCover(vWP.xz, wn) * smoothstep(.3, .75, wn.y));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = wall.rough;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += wall.glow + wall.sky * uSkyColor * mix(.55, .22, uNight); { vec3 near_ = texture2D(lampTex, (vWP.xz + wn.xz * .22) / vec2(12., 8.) + .5).rgb; totalEmissiveRadiance += diffuseColor.rgb * near_ * uNight * exp(-max(vWP.y - .3, 0.) * .0275 / vLook.w) * mix(.75, 1.5, step(.04, vLook.w)); }')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse *= cloudShadowAt(vWP);');
  }; m.customProgramCacheKey = () => 'wg-facade1';
  const o = add(new T.Mesh(g, m)); o.name = 'towers'; return o;
}
