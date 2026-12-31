// Lamplight that comes from where the lamps really hang, for the two wizard scenes.
const F = v => v.toFixed(3);
/** how far the lamps are lit, 0 to 1: they come on while the sun is still going down, well before it is night. One number shared by everything in a scene that glows */
export function dusk(d) {
  if (d.lampsLit) return d.lampsLit; const u = d.lampsLit = { value: 0 }, w = d.ctx.world, set = () => { const f = Math.min(1, Math.max(0, (.3 - (w.sunElevation ?? 1)) / .3)); u.value = Math.max(d.ctx.uniforms.uNight.value, f * f * (3 - 2 * f)); };
  set(); d.tickers.push(set); return u;
}
// A small map of the floor: for every quarter unit, the eight lamps that shine most on it. A point looks at those and not at every lamp there is.
const NX = 48, NZ = 32, MOST = 8;
function nearest(T, lamps, reach, scale) {
  const px = new Uint8Array(NX * 2 * NZ * 4).fill(255);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = (i + .5) / 4 - 6, z = (j + .5) / 4 - 4, near = [];
    lamps.forEach(([a, , c, w], k) => { const l = Math.max(0, Math.hypot(a - x, c - z) - .18) * scale; if (l < reach) near.push([w * (1 - l * l / reach / reach) ** 2 / (.2 + l * l * 1.9), k]); });
    near.sort((p, q) => q[0] - p[0]).slice(0, MOST).forEach(([, k], n) => { px[(j * NX * 2 + i * 2 + (n >> 2)) * 4 + n % 4] = k; });
  }
  const t = new T.DataTexture(px, NX * 2, NZ, T.RGBAFormat, T.UnsignedByteType); t.needsUpdate = true; return t;
}
/**
 * lamps: [x, y, z, strength]. `scale`: how many times smaller than the alley the scene is. Returns light(material, power): the same material, lit warmly by those lamps after dark.
 * Wet stone also throws the lamps back at the viewer. `moon` is the faint cold light that is everywhere at night, so nothing goes black.
 */
export function lamplight(d, lamps, { reach = 2.6, moon = [.1, .11, .145], scale = 1 } = {}) {
  const T = d.T, n = lamps.length, list = { value: lamps.map(q => new T.Vector4(...q)) }, map = { value: nearest(T, lamps, reach, scale) }, on = dusk(d);
  const code = `
    vec3 glint_ = vec3(0.);
    vec3 lampsAt(vec3 p, vec3 n, vec3 eye, float shine) {
      float sum = 0., glint = 0.;
      ivec2 cell_ = ivec2(clamp(floor((p.xz + vec2(6., 4.)) * 4.), vec2(0.), vec2(${NX - 1}., ${NZ - 1}.))); vec4 who_ = vec4(1.);
      for (int k = 0; k < ${MOST}; k++) {
        if (k % 4 == 0) who_ = texelFetch(uLampMap, ivec2(cell_.x * 2 + k / 4, cell_.y), 0) * 255. + .5; int i = int(who_[k % 4]); if (i > 254) break;
        vec3 l = (uLamp[i].xyz - p) * ${F(scale)}; float dd = dot(l, l); if (dd > ${F(reach * reach)}) continue;
        float at = inversesqrt(dd + .0004), edge = 1. - dd / ${F(reach * reach)}, near_ = uLamp[i].w * edge * edge / (.12 + dd * 1.9);
        sum += near_ * (.3 + .7 * max(0., dot(n, l) * at));
        if (shine > .02) glint += uLamp[i].w * edge / (.35 + dd * .6) * pow(max(0., dot(n, normalize(l * at + eye))), 34.) * shine;
      }
      glint_ = vec3(1., .66, .34) * (1. - exp(-glint * 1.1)) + vec3(${moon.map(F)}) * shine * pow(1. - max(0., dot(n, eye)), 4.);
      return vec3(1., .62, .3) * (1. - exp(-.95 * sum)) + vec3(${moon.map(F)});
    }`;
  const light = (m, power = 1) => {
    const old = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
    m.onBeforeCompile = (s, r) => {
      old?.call(m, s, r); s.uniforms.uLamp = list; s.uniforms.uLampMap = map; s.uniforms.uNightL = on;
      s.vertexShader = 'varying vec3 vLit;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 lg = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          lg = instanceMatrix * lg;
        #endif
        vLit = (modelMatrix * lg).xyz; }`);
      const wet = /float shine_/.test(s.fragmentShader) ? 'shine_' : '0.';
      s.fragmentShader = `varying vec3 vLit; uniform float uNightL; uniform vec4 uLamp[${n}]; uniform sampler2D uLampMap;\n` + s.fragmentShader.replace('void main() {', code + '\nvoid main() {').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uNightL > .01) { vec3 wn_ = normalize((vec4(normal, 0.) * viewMatrix).xyz), eye_ = normalize(cameraPosition - vLit); totalEmissiveRadiance += diffuseColor.rgb * ${F(power)} * uNightL * lampsAt(vLit, wn_, eye_, ${wet}); totalEmissiveRadiance += glint_ * .5 * uNightL; }`);
    };
    m.customProgramCacheKey = () => (key ? key() : '') + 'lamplight' + n + power + reach + moon + scale; return m;
  };
  return light;
}
/** lanterns that hang from something: at = [x, y, z of the hook, size]. They swing a little, more in the wind */
export function hung(group, d, at, Shape, { colour = [1, .56, .2] } = {}) {
  const T = d.T, frame = new Shape(), core = new Shape(), iron = [.03, .026, .022], brass = [.5, .32, .1], TAU = Math.PI * 2, n = at.length;
  const ring = (y, r) => [0, 1, 2, 3, 4, 5].map(i => [Math.cos(i / 6 * TAU) * r, y, Math.sin(i / 6 * TAU) * r]);
  frame.limb([[0, -1.02, 0], [0, -1, 0], [0, -.95, 0], [0, -.94, 0]], [.02, .25, .25, .02], iron, { sides: 6 }).limb([[0, -.3, 0], [0, -.28, 0], [0, -.16, 0], [0, -.1, 0]], [.31, .29, .1, .03], iron, { sides: 6 }).limb([[0, -.12, 0], [0, 0, 0]], .012, brass, { sides: 5 });
  ring(-.95, .22).forEach((a, i) => frame.limb([a, ring(-.29, .27)[i]], .018, iron, { sides: 4 })); core.limb([[0, -.94, 0], [0, -.62, 0], [0, -.3, 0]], [.2, .22, .24], [1, 1, 1], { sides: 6 });
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), hot = new T.MeshBasicMaterial({ color: 0xffb35c });
  const A = new T.InstancedMesh(frame.geometry(T), new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .5 }), n), B = new T.InstancedMesh(core.geometry(T), hot, n);
  for (const m of [A, B]) { m.frustumCulled = false; group.add(m); } A.castShadow = true;
  const g = new T.BufferGeometry(), pos = new Float32Array(n * 3), u = { uNight: dusk(d), uH: { value: 800 } };
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('size', new T.Float32BufferAttribute(at.map(p => p[3]), 1));
  const halo = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u,
    vertexShader: 'attribute float size; uniform float uH; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = min(150., uH * size * 5. / -q.z); }',
    fragmentShader: 'uniform float uNight; void main() { float r = length(gl_PointCoord - .5) * 2., f = pow(max(0., 1. - r), 2.6) * .32 * uNight; gl_FragColor = vec4(vec3(1., .6, .24) * f, f); }' }));
  halo.frustumCulled = false; halo.renderOrder = 7; group.add(halo);
  d.tickers.push((dt, t) => {
    const night = u.uNight.value, sway = .03 + .1 * Math.min(1, d.ctx.world.windEnergy || 0); u.uH.value = d.ctx.renderer.domElement.height; halo.visible = night > .02; hot.color.setRGB(...colour).multiplyScalar(.45 + 1.05 * night);
    at.forEach(([x, y, z, s], i) => { const a = Math.sin(t * 1.3 + i * 1.7) * sway, b = Math.cos(t * 1.1 + i * 2.3) * sway; P.set(x, y, z); S.setScalar(s); M.compose(P, Q.setFromEuler(E.set(a, i, b)), S); A.setMatrixAt(i, M); B.setMatrixAt(i, M); pos[i * 3] = x + b * s * .6; pos[i * 3 + 1] = y - s * .62; pos[i * 3 + 2] = z - a * s * .6; });
    A.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true; g.attributes.position.needsUpdate = true;
  });
}
