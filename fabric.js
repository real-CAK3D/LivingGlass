// What the houses, walls and pavements of the wizard scenes are made of, all in one material: plaster, brick, squared stone, grained timber, slates, setts, flagstones, paint and metal.
// Every point knows how far along and how far up its own wall it is, so the courses follow a crooked wall; snow settles on it, rain darkens it and stands between the setts.
import { Stone } from './ashlar.js';
import { dusk } from './lamps.js';
export const PAINT = 0, PLASTER = 1, BRICK = 2, RUBBLE = 3, TIMBER = 4, SLATE = 5, SETTS = 6, FLAGS = 7, GOODS = 8, METAL = 9, BALLAST = 10, CLOTH = 11;
export const OPEN = 0, COVERED = 1, INDOORS = 2;                         // under the sky, under a roof, or in a lit room
/** a Stone that writes its surface onto its points, and may pass them through a bend */
export class Build extends Stone {
  constructor(rnd, bend = { on: false }) { super(rnd); this.bend = bend; this.kind = PAINT; this.cover = OPEN; }
  as(kind, cover = OPEN) { this.kind = kind; this.cover = cover; return this; }
  point(p, n, c) {
    const flat = Math.abs(n[1]) > .8, side = Math.abs(n[0]) > Math.abs(n[2]), q = [flat || !side ? p[0] : p[2], flat ? p[2] : p[1], this.kind, this.cover];
    return this.bend.on ? super.point(this.bend.at(p), this.bend.dir(n), c, q) : super.point(p, n, c, q);
  }
  /** round things of stone or brick count their courses along the way round */
  limb(pts, radii, col, o = {}) {
    const s = this.size, sides = o.sides || 6; super.limb(pts, radii, col, o); if (this.kind !== RUBBLE && this.kind !== BRICK && this.kind !== SLATE) return this; const r = Array.isArray(radii) ? Math.max(...radii) : radii;
    for (let k = s; k < this.size; k++) this.q[k * 4] = (k - s) % (sides + 1) / sides * Math.max(1, Math.round(6.28318 * r / .115)) * .115; return this;
  }
  /** how the last four points lie on their own surface */
  uv(...list) { const s = (this.size - 4) * 4; list.forEach(([u, v], i) => { this.q[s + i * 4] = u; this.q[s + i * 4 + 1] = v; }); return this; }
}
/** scale: how many times smaller than the alley's five metres to the unit; damp: how wet open cobbles are even in dry weather; dry: a roofed place [x0, x1, z0, z1] */
/** several builders that all write into one: each has its own surface, so a scene can keep a brush for brick, one for iron, and still be one mesh */
export function brush(all, kind, cover = OPEN) {
  const b = { all, kind, cover, as(k, c = OPEN) { b.kind = k; b.cover = c; return b; } };
  for (const f of ['block', 'limb', 'ball', 'face']) b[f] = (...a) => { all.as(b.kind, b.cover)[f](...a); return b; };
  return b;
}
export function fabric(d, { scale = 1, damp = 0, dry } = {}) {
  const T = d.T, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), LOW = d.ctx.quality.tier === 0, lit = dusk(d); m.customProgramCacheKey = () => 'crooked-fabric' + scale + damp + dry + LOW;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, d.ctx.uniforms); s.uniforms.uLampsLit = lit;
    s.vertexShader = 'attribute vec4 part; varying vec4 vPart; varying vec3 vPos, vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPart = part; vPos = (modelMatrix * vec4(position, 1.)).xyz; vUp = mat3(modelMatrix) * objectNormal;');
    s.fragmentShader = d.ctx.GLSL_COMMON + `
      varying vec4 vPart; varying vec3 vPos, vUp; uniform float uLampsLit; vec2 bev_ = vec2(0.); float shine_ = 0., snow_ = 0., pool_ = 0., metal_ = 0., rough_ = .9;
      float ha(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float h3(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float grain_(vec2 q) { return n3(vec3(q.x * 260., q.y * 11., q.x * 31.)) * .65 + n3(vec3(q.x * 620., q.y * 24., 4.)) * .35; }
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { int kind = int(vPart.z + .5); vec3 vAt = vPos * ${scale.toFixed(2)}; vec2 q = vPart.xy * ${scale.toFixed(2)}; float px = max(length(fwidth(vAt)), .0002), close = 1. - smoothstep(.002, .01, px), stain = n3(vAt * vec3(2.7, 1.5, 2.7)) * .6 + ${LOW ? '.2' : '(px < .03 ? n3(vAt * vec3(8., 3.4, 8.)) * .4 : .2)'};
      if (kind == ${PAINT}) { rough_ = .55; if (close > .01) diffuseColor.rgb *= 1. + (.2 * n3(vAt * 30.) - .1) * close; }
      if (kind == ${PLASTER}) { diffuseColor.rgb *= (.8 + .28 * stain) * (1. - .3 * smoothstep(.62, .8, stain)); if (close > .01) { float a = n3(vAt * 26.), b = n3(vAt * 70.); diffuseColor.rgb *= 1. + .13 * (a - .5) * close; bev_ = (vec2(n3(vAt * 26. + vec3(.3, 0., 0.)), n3(vAt * 26. + vec3(0., .3, 0.))) - a) * 1.1 * close + (b - .5) * .12 * close; } }
      if (kind == ${TIMBER}) { rough_ = .82; diffuseColor.rgb *= .84 + .32 * stain; if (close > .01) { float g = grain_(q), e = grain_(q + vec2(.0006, 0.)); diffuseColor.rgb *= mix(1., .62 + .76 * g, close); diffuseColor.rgb *= 1. - .55 * close * smoothstep(.74, .84, n3(vec3(q.x * 190., q.y * 4.5, 9.))); bev_.x = (g - e) * 2.2 * close; } }
      if (kind == ${METAL}) { metal_ = .55; rough_ = .38; }
      if (kind == ${GOODS}) rough_ = .55; if (kind == ${CLOTH}) rough_ = .85;
      if (kind == ${BALLAST}) { rough_ = .95; float a = .5, b = n3(vAt * 21. + 3.); if (close > .01) { a = mix(.5, n3(vAt * 74.), close); bev_ = vec2(n3(vAt * 74. + vec3(.35, 0., 0.)) - a, n3(vAt * 74. + vec3(0., 0., .35)) - a) * 3. * close; } diffuseColor.rgb *= mix(1., (.5 + .7 * smoothstep(.12, .75, a)) * (.8 + .4 * b), .25 + .75 * close); }
      if (kind == ${BRICK} || kind == ${RUBBLE} || kind == ${SLATE} || kind == ${SETTS} || kind == ${FLAGS}) {
        vec2 size = kind == ${BRICK} ? vec2(.046, .0155) : kind == ${RUBBLE} ? vec2(.115, .062) : kind == ${SLATE} ? vec2(.043, .034) : kind == ${SETTS} ? vec2(.05, .037) : vec2(.2, .12);
        float wave = kind == ${BRICK} || kind == ${SLATE} ? .0012 : .006; if (close > .01) q += (vec2(n3(vAt * 19.), n3(vAt * 19. + 7.)) - .5) * 2. * wave * close; if (kind == ${SETTS}) q.y += .018 * sin(q.x * 2.1) + .01 * sin(q.x * 5.3 + 1.);
        float row = floor(q.y / size.y), w = size.x * (kind == ${BRICK} ? 1. : kind == ${SLATE} ? .85 + .3 * ha(vec2(row, 3.)) : .74 + .52 * ha(vec2(row, 3.))); vec2 g = vec2(q.x / w + .5 * mod(row, 2.) + (kind == ${BRICK} ? 0. : .4 * ha(vec2(row, 7.))), q.y / size.y), f = fract(g), id = floor(g), box = vec2(w, size.y), c = (f - .5) * box;
        float round_ = kind == ${SETTS} ? .009 : kind == ${RUBBLE} ? .008 : kind == ${SLATE} ? .006 : .0015; vec2 e = abs(c) - box * .5 + round_; float gap = kind == ${BRICK} ? .0009 : kind == ${SETTS} ? .0026 : kind == ${SLATE} ? .0007 : .0022, out_ = -(length(max(e, 0.)) + min(max(e.x, e.y), 0.) - round_); if (kind == ${SLATE}) out_ = f.y > .5 ? box.x * .5 - abs(c.x) : out_;
        float line = (1. - smoothstep(gap, gap + max(px, .0009), out_)) * clamp(gap * 3. / px, 0., 1.), tone = ha(id + 17.), hue = ha(id + 5.);
        diffuseColor.rgb *= (.72 + .5 * tone) * (.86 + .28 * stain) * mix(vec3(1.05, .99, .92), vec3(.94, .985, 1.05), hue);
        float dome = kind == ${SETTS} ? .95 : kind == ${RUBBLE} ? .5 : kind == ${FLAGS} ? .12 : .3, lip = 1. - smoothstep(gap, gap + (kind == ${SETTS} ? .012 : kind == ${RUBBLE} ? .009 : .003), out_);
        bev_ = (c / box * 2. * dome + (abs(c.x) / box.x > abs(c.y) / box.y ? vec2(sign(c.x), 0.) : vec2(0., sign(c.y))) * lip * dome) * close; if (close > .01) { float pit = n3(vAt * 95.); bev_ += (pit - .5) * .28 * close; diffuseColor.rgb *= 1. - .16 * close * pit; }
        vec3 mortar = kind == ${BRICK} ? vec3(.3, .27, .23) : kind == ${SETTS} ? vec3(.032, .03, .024) : kind == ${SLATE} ? diffuseColor.rgb * .3 : diffuseColor.rgb * .42; diffuseColor.rgb = mix(diffuseColor.rgb, mortar, line * (kind == ${BRICK} ? .75 : .85));
        if (kind == ${SLATE}) { diffuseColor.rgb *= .72 + .5 * f.y; bev_.y -= .35 * close; rough_ = .7; float moss = smoothstep(.6, .78, n3(vAt * 7.) * .6 + (close > .01 ? n3(vAt * 33.) * .4 : .2) + .06); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .066, .024), moss * .6); }
        if (kind == ${SETTS}) { rough_ = .72; if (vPart.w < .5 && groundAt(vPos.xz).y > .02) pool_ = smoothstep(.5, .68, n3(vec3(vAt.xz * 1.3, 2.)) * .75 + n3(vec3(vAt.xz * 4.1, 5.)) * .25); shine_ = 1. - line; } if (kind == ${FLAGS}) shine_ = .8; }
      vec4 gnd_ = groundAt(vPos.xz); vec3 up_ = normalize(vUp); float open_ = clamp(1. - vPart.w, 0., 1.)${dry ? ` * (1. - step(${dry[0].toFixed(2)}, vPos.x) * step(vPos.x, ${dry[1].toFixed(2)}) * step(${dry[2].toFixed(2)}, vPos.z) * step(vPos.z, ${dry[3].toFixed(2)}))` : ''}, wet = clamp(max(gnd_.y, kind == ${SETTS} || kind == ${FLAGS} ? ${damp.toFixed(2)} : 0.), 0., 1.) * open_ * smoothstep(-.4, .6, up_.y) * (.45 + .55 * step(.75, up_.y)); pool_ *= wet;
      diffuseColor.rgb *= 1. - .38 * wet - .25 * pool_; rough_ = mix(rough_, .3, wet * .85); rough_ = mix(rough_, .05, pool_); bev_ *= 1. - .92 * pool_; shine_ = wet * (.35 + .65 * step(.75, up_.y)) * (.25 + shine_);
      snow_ = open_ > 0. && up_.y > .04 ? open_ * snowCover(vPos.xz, vec3(0., 1., 0.)) : 0.; if (snow_ > .002) { snow_ *= smoothstep(.22, .55, up_.y + (wgNoise(vAt.xz * 34.) - .5) * .35); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .9, .96) * (.93 + .1 * wgNoise(vAt.xz * 90.)), snow_); bev_ *= 1. - .85 * snow_; shine_ *= 1. - snow_; } }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(rough_, .95, snow_);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = metal_ * (1. - snow_);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 dpx = dFdx(vPos), dpy = dFdy(vPos); vec2 dux = dFdx(vPart.xy), duy = dFdy(vPart.xy); float det = dux.x * duy.y - dux.y * duy.x; if (abs(det) > 1e-14 && dot(bev_, bev_) > 0.) { vec3 tu = normalize((dpx * duy.y - dpy * dux.y) / det), tv = normalize((dpy * dux.x - dpx * duy.x) / det); normal = normalize(normal + (viewMatrix * vec4(tu * bev_.x + tv * bev_.y, 0.)).xyz * .6); } }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (vPart.w > 1.5) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .74, .46) * (.3 + .72 * uLampsLit);');
  }; return m;
}
/** Thin sheets (slates, awning cloth) would throw their shadow onto themselves in smudges and scribbles: they are drawn a little lower into the shadow map */
export function sunk(d, mesh, deep = .007) {
  const T = d.T, m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); m.customProgramCacheKey = () => 'sunk' + deep;
  m.onBeforeCompile = s => { s.vertexShader = 'attribute vec4 part;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n if (abs(part.z - ${SLATE}.) < .5 || abs(part.z - ${CLOTH}.) < .5) transformed -= normal * (abs(part.z - ${CLOTH}.) < .5 ? .022 : ${deep.toFixed(4)});`); };
  mesh.customDepthMaterial = m; return mesh;
}
/** leaded windows. Each point carries where it is on its pane [across, up], what it is (0 curtained, 1 plain) and a number of its own; its colour is [half the width, the height, 0] */
export function leaded(d, { scale = 1 } = {}) {
  const T = d.T, lit = dusk(d), m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .1 }); m.customProgramCacheKey = () => 'leaded' + scale;
  m.onBeforeCompile = s => {
    s.uniforms.uNight = lit; s.vertexShader = 'attribute vec4 part; varying vec4 vPart;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPart = part;');
    s.fragmentShader = 'uniform float uNight; varying vec4 vPart; vec3 lit_ = vec3(0.); float lead_ = 0.;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      { vec2 v = vPart.xy * ${scale.toFixed(2)}; float half_ = vColor.x * ${scale.toFixed(2)}, tall = vColor.y * ${scale.toFixed(2)}, seed = vPart.w, px = length(fwidth(v)) + .00005; vec2 k = vec2(v.x / .034 + v.y / .046, v.x / .034 - v.y / .046); vec2 e = .5 - abs(fract(k) - .5); lead_ = (1. - smoothstep(.0009, .0009 + px, min(e.x, e.y) * .026)) * clamp(.0045 / px, 0., 1.);
      float fold = v.x + .004 * sin(v.y * 55. + seed * 40.), drawn = half_ * (.42 + .34 * fract(seed * 7.7)), cloth = vPart.z > .5 ? 0. : smoothstep(drawn, drawn + .012, abs(fold) + .05 * smoothstep(tall * .7, tall, v.y)), folds = .72 + .28 * sin(fold * 420.);
      vec3 dye = mix(vec3(.5, .42, .3), fract(seed * 3.3) > .5 ? vec3(.42, .12, .1) : vec3(.14, .22, .3), step(.45, fract(seed * 5.1))); float pane = .82 + .36 * fract(sin(dot(floor(k), vec2(12.9, 78.2)) + seed * 9.) * 4375.5);
      vec3 room = vec3(1., .6, .25) * (.5 + .55 * smoothstep(0., tall, v.y)) * (.75 + .5 * exp(-18. * length(v - vec2(half_ * (fract(seed * 9.1) - .5), tall * .62))));
      float awake = smoothstep(.2, .24, seed); lit_ = mix(room, dye * vec3(1.5, .95, .5) * folds, cloth) * mix(vec3(.035, .05, .08), vec3(1.), awake) * pane * (1. - lead_) * uNight * 1.15;
      diffuseColor.rgb = mix(mix(vec3(.03, .034, .036) * pane, dye * folds * .4, cloth * .8), vec3(.03), lead_); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.1, .55, lead_);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += lit_;');
  }; return m;
}
