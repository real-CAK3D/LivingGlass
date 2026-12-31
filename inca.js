// Inca stonework and roofs for Machu Picchu: blocks of different sizes fitted edge to edge, each slightly pillowed, and grass thatch laid in layers.
// The fit is worked out per point of the wall, so no two stretches of wall look alike and the joints stay sharp up close.
import { lerp } from './diorama.js';
const f = v => v.toFixed(5);
/** block: how wide a usual block is, in units; high: its height against its width */
export function fitted(T, uniforms, common, { block = .017, high = .62 } = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .93 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'varying vec3 vG, vGn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = (modelMatrix * vec4(position, 1.)).xyz; vGn = normalize(mat3(modelMatrix) * normal);');
    s.fragmentShader = common + `varying vec3 vG, vGn; vec3 icTilt = vec3(0.);
      // the block a point lies in: x how far from the nearest joint (in block widths), y a number for the block, zw from the middle of the block
      vec4 icBlocks(vec2 p) { p.y /= ${f(high)}; float row = floor(p.y); vec2 q = vec2(p.x + .5 * mod(row, 2.), p.y), i = floor(q), g = fract(q), at = vec2(0.); float a = 9., id = 0.; vec2 near_ = vec2(0.);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(y)), k = i + c, h = vec2(wgHash(k), wgHash(k + 31.7)); vec2 r = c + .5 + (h - .5) * vec2(.62, .34) - g; float e = max(abs(r.x) * .92, abs(r.y)) + .12 * dot(r, r); if (e < a) { a = e; near_ = r; id = fract(h.x * 7.7 + h.y * 3.3); at = c; } }
        float edge = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(y)); if (abs(c.x - at.x) + abs(c.y - at.y) < .5) continue; vec2 k = i + c, h = vec2(wgHash(k), wgHash(k + 31.7)), r = c + .5 + (h - .5) * vec2(.62, .34) - g; float e = max(abs(r.x) * .92, abs(r.y)) + .12 * dot(r, r); edge = min(edge, e - a); }
        return vec4(edge, id, -near_); }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 gn = normalize(vGn), an = abs(gn); vec3 side_ = an.y > .8 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), gn)), up_ = an.y > .8 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); vec2 uv_ = vec2(dot(vG, side_), dot(vG, up_)) / ${f(block)}; float px = length(fwidth(uv_)) + 1e-4;
      uv_ += (vec2(wgNoise(uv_ * .9), wgNoise(uv_ * .9 + 7.)) - .5) * .22; float show_ = 1. - smoothstep(.35, 1.1, px); vec4 b = show_ > .01 ? icBlocks(uv_) : vec4(1., .5, 0., 0.); float joint = (1. - smoothstep(.02, .07 + px, b.x)) * show_;
      vec3 p_ = vG / ${f(block)}; float grain = wgNoise3(p_ * 7.) * .6 + wgNoise3(p_ * 17.) * .4, stain = wgNoise3(p_ * vec3(.35, .09, .35)), lichen = smoothstep(.62, .74, wgNoise3(p_ * .8) * .75 + wgNoise3(p_ * 5.) * .25);
      diffuseColor.rgb *= mix(1., .70 + .52 * b.y, .35 + .65 * show_) * (.80 + .4 * grain * (1. - smoothstep(.12, .5, px))) * (.72 + .5 * stain); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.44, .43, .37) * (.8 + .4 * grain), lichen * .4);
      float moss_ = smoothstep(.58, .8, wgNoise3(p_ * .22) * .6 + wgNoise3(p_ * 1.4) * .3 + .22 * max(gn.y, 0.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .095, .032) * (.7 + .7 * grain), moss_ * .75);
      diffuseColor.rgb *= 1. - .72 * joint; icTilt = (side_ * b.z * .75 + up_ * b.w * .75) * smoothstep(.22, .02, b.x) * show_ * 1.5 + (vec3(grain) - .5) * .12 * show_; float wet = clamp(groundAt(vG.xz).y, 0., 1.); diffuseColor.rgb *= 1. - .35 * wet; float sn = snowCover(vG.xz, gn); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .64, .7), smoothstep(.2, .7, sn));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uSkyColor * .16 * (1. - uNight) * (1. - .6 * abs(gn.y));')   // light thrown back by the pale walls and paving opposite
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .5, wet * .6);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(icTilt, 0.)).xyz);');
  };
  m.customProgramCacheKey = () => 'inca-fitted' + block + high; return m;
}
const STRAW = [[.30, .235, .125], [.35, .275, .15], [.24, .185, .10], [.38, .31, .18], [.20, .155, .085]];
/** a steep roof of ichu grass over a house w (along x) by deep (along z): layers of bundles, each hanging over the one below, the ends ragged, the ridge bound with rope */
export function ichu(s, rnd, { x, z, low, high, w, deep, rows = 9 }) {
  const rise = high - low, slope = Math.atan2(rise, deep / 2), n = [0, Math.cos(slope), Math.sin(slope)], per = Math.round(w / .0034), at = (g, e, lift) => [low + rise * (1 - g) + lift * n[1], z + e * (deep / 2 * g + lift * n[2])];
  for (const e of [-1, 1]) {
    const [yt, zt] = at(0, e, 0), [yb, zb] = at(1, e, 0); s.face([x - w / 2, yt, zt], [x + w / 2, yt, zt], [x + w / 2, yb, zb], [x - w / 2, yb, zb], [x, low - 1, z], STRAW[4].map(v => v * .5)); s.face([x - w / 2, yt - .008, zt], [x + w / 2, yt - .008, zt], [x + w / 2, yb - .008, zb], [x - w / 2, yb - .008, zb], [x, high + 1, z], [.05, .035, .02]);
    for (let j = rows - 1; j >= 0; j--) for (let i = 0; i < per; i++) { const u = x - w / 2 + (i + rnd()) / per * w, a = j / rows, b = Math.min(1.07, (j + 1.45 + rnd() * .5) / rows), tone = (.7 + rnd() * .42) * lerp(1.08, .86, a), c = STRAW[Math.floor(rnd() * 5)].map(v => v * tone), wide = .0026 + rnd() * .0022, sway = (rnd() - .5) * .008, [y0, z0] = at(a, e, .002), [y1, z1] = at(b, e, .0055 + rnd() * .004), N = [(rnd() - .5) * .8, n[1], n[2] * e]; s.flat([[u - wide / 2, y0, z0], [u + wide / 2, y0, z0], [u + sway + wide * .4, y1, z1], [u + sway - wide * .4, y1 - rnd() * .004, z1]], c, N); }
  }
  for (let i = 0, k = Math.round(w / .02); i <= k; i++) { const u = x - w / 2 + i / k * w; s.limb([[u, high - .01, z - .016], [u, high + .006, z - .006], [u, high + .008, z], [u, high + .006, z + .006], [u, high - .01, z + .016]], .0036, STRAW[i % 2 ? 0 : 2], { sides: 5 }); }
  s.limb([[x - w / 2 - .006, high + .003, z], [x, high + .004, z], [x + w / 2 + .006, high + .003, z]], .007, STRAW[1], { sides: 6 });
  for (const e of [-1, 1]) for (const f_ of [-1, 1]) { const [y0, z0] = at(-.06, e, -.004), [y1, z1] = at(1.05, e, -.004); s.limb([[x + f_ * (w / 2 - .004), y0, z0], [x + f_ * (w / 2 - .004), (y0 + y1) / 2, (z0 + z1) / 2], [x + f_ * (w / 2 - .004), y1, z1]], .0024, [.13, .085, .05], { sides: 5 }); }
}
/** dry grass: fine stalks running down the roof, each its own tone */
export function straw(T, uniforms, common) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms); s.vertexShader = 'varying vec3 vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = common + 'varying vec3 vG;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float px = length(fwidth(vG)); vec2 k = vec2(vG.x * 2600. + wgNoise(vG.xy * 160.) * 3., (vG.y - vG.z * .6) * 70.); float a = wgNoise(k), b = wgNoise(k * vec2(2.7, 1.9) + 5.), near_ = 1. - smoothstep(.0002, .0009, px);
      diffuseColor.rgb *= mix(1., .52 + .62 * a + .34 * b, near_) * (.78 + .44 * wgNoise(vG.xz * 26.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .165, .13), .35 * smoothstep(.5, .8, wgNoise(vG.xz * 11. + 3.))); float sn = snowCover(vG.xz, vec3(0., 1., 0.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .64, .7), smoothstep(.2, .7, sn));`);
  }; m.customProgramCacheKey = () => 'inca-straw'; return m;
}
