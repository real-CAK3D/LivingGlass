// Short, dense grass that grows only round the spot being looked at, so a yard can have real turf at the size of its house. The same tufts are used again and again as the view moves:
// each keeps its own place in the ground, so nothing slides.
import { random } from './diorama.js';
const B = 1.4;   // the side of the patch, in glass units
/** desc.turf: how tall the grass stands, in glass units */
export function lawn(d, group, desc, paint, masks) {
  const { T, ctx } = d, tall = desc.turf, n = ctx.quality.pick(20000, 34000, 60000), rnd = random(77), K = 14, P = [], S = [], at = new Float32Array(n * 3);
  for (let k = 0; k < K; k++) { const a = k * 2.4 + rnd(), r = .2 + rnd() * 1.1, x = Math.cos(a) * r, z = Math.sin(a) * r, b = rnd() * 3.14, l = .55 + rnd() * .5, lean = [Math.cos(a) * (.2 + rnd() * .5), Math.sin(a) * (.2 + rnd() * .5)]; for (const [s, h] of [[-1, 0], [1, 0], [0, 1]]) { P.push(x + Math.cos(b) * s * .17 + lean[0] * h, h * l, z + Math.sin(b) * s * .17 + lean[1] * h); S.push(h, rnd()); } }
  for (let i = 0; i < n; i++) at.set([rnd() * B, rnd() * B, rnd()], i * 3);
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('tip', new T.Float32BufferAttribute(S, 2)); g.setAttribute('spot', new T.InstancedBufferAttribute(at, 3)); g.instanceCount = n;
  // where buildings stand, with a little room round them, nothing grows
  const w = 960, h = 640, built = new Uint8Array(w * h); if (desc.top) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = ((i + .5) / w - .5) * 12, z = ((j + .5) / h - .5) * 8; if (desc.top(x, z) > desc.ground(x, z) + tall) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (i + a >= 0 && i + a < w && j + b >= 0 && j + b < h) built[(j + b) * w + i + a] = 255; }
  const plan = new T.DataTexture(built, w, h, T.RedFormat); plan.unpackAlignment = 1; plan.magFilter = plan.minFilter = T.LinearFilter; plan.needsUpdate = true; d.trash.push(plan);
  const U = { builtT: { value: plan }, eye: { value: new T.Vector2() }, tallT: { value: tall }, paintT: { value: paint }, maskT: { value: masks }, showT: { value: 1 } }, m = new T.MeshStandardMaterial({ roughness: .85, side: T.DoubleSide, envMapIntensity: .6 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, ctx.uniforms, U);
    s.vertexShader = `${ctx.GLSL_COMMON || ''}\nattribute vec2 tip; attribute vec3 spot; uniform vec2 eye; uniform float tallT, showT; uniform sampler2D paintT, maskT, builtT; varying vec4 vLawn; varying vec2 vAtL;\n` + s.vertexShader.replace('#include <begin_vertex>', `
      vec2 rel = mod(spot.xy - eye, vec2(${B})) - ${B / 2}, xz = eye + rel; vec2 uv2 = xz / vec2(12., 8.) + .5; float pave = texture2D(paintT, uv2).a, worn = texture2D(maskT, fieldUV(xz)).b; vec4 G = groundAt(xz);
      float keep = showT * (1. - smoothstep(${(B * .34).toFixed(3)}, ${(B * .5).toFixed(3)}, length(rel))) * step(pave, .22) * step(texture2D(builtT, uv2).r, .3) * (1. - smoothstep(.3, .75, worn + (spot.z - .5) * .5)) * (1. - smoothstep(.02, .16, G.x)) * step(abs(xz.x), 5.93) * step(abs(xz.y), 3.93) * step(uWaterLevel + .008, groundHeightAt(xz));
      float high = tallT * (.65 + .7 * wgNoise(xz * 5. + 2.)) * keep, turn = spot.z * 6.28, c = cos(turn), sn = sin(turn); vec3 q = position; q.xz = mat2(c, sn, -sn, c) * q.xz;
      vec2 wind = windAt(xz); vec3 transformed = vec3(xz.x, groundHeightAt(xz), xz.y) + vec3(q.x, q.y, q.z) * high; transformed.xz += wind * tip.x * tip.x * high * .12 * (1. + .5 * sin(uTime * 5. + spot.z * 30. + xz.x * 9.));
      vLawn = vec4(tip.x, tip.y, spot.z, G.w); vAtL = xz;`);
    s.fragmentShader = `${ctx.GLSL_COMMON || ''}\nvarying vec4 vLawn; varying vec2 vAtL;\n` + s.fragmentShader.replace('#include <map_fragment>', `
      { float w = smoothstep(2.55, 3.1, uSeason) * (1. - smoothstep(3.6, 3.95, uSeason)), a = wgNoise(vAtL * 3.1 - 1.3), b = wgNoise(vAtL * 10. + 7.1), patchy = a * .5 + b * .3 + vLawn.z * .3; vec3 c = mix(uGrassColor, uGrassDry, smoothstep(.45, .95, patchy)) * .62; c = mix(c, mix(vec3(.16, .2, .065), vec3(.38, .31, .15), smoothstep(.3, .75, patchy)), w * .88);
        c *= (.5 + .8 * vLawn.x) * (.8 + .4 * vLawn.y); c = mix(c, vec3(.6, .66, .7), vLawn.w * vLawn.x * .22); diffuseColor.rgb = c; }`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse *= cloudShadowAt(vec3(vAtL.x, .2, vAtL.y));'); };
  m.customProgramCacheKey = () => 'lawn'; const o = new T.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.name = 'lawn'; group.add(o); d.trash.push(g, m);
  d.tickers.push(() => { const r = ctx.cameraRig, near = 1 - Math.min(1, Math.max(0, (r.radius - 2.6) / 1.2)); o.visible = near > 0; U.showT.value = near; U.eye.value.set(r.target.x, r.target.z); });
}
