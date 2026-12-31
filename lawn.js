// Real grass at its real size, wherever a scene has any. A blade of grass is a hand high and thinner than a pencil, so a whole glass full of it cannot be drawn. Instead the blades stand only
// where the camera is looking: a few patches, each twice as far away and twice as wide as the one before, so that from any distance the picture holds about the same number of blades.
// Every tuft keeps its own place in the ground, so nothing slides while the view moves. What is too far away to be seen as blades is left to the colour of the ground, which the blades take on.
import { random, smooth, clamp } from './diorama.js';

/** What grows where. low and high: height in metres of the shortest and tallest; wide: a blade's width in metres; many: blades to the square metre; tuft: how far a tuft spreads, in metres;
    stalks: how many blades carry seed; bend: how far they lean; gold: how much dry straw is among the green */
export const GRASSES = {
  lawn:    { low: .045, high: .08, wide: .004,  many: 9000, tuft: .07, stalks: 0,   bend: .45, gold: .04 },
  park:    { low: .06,  high: .13, wide: .0045, many: 6000, tuft: .08, stalks: .02, bend: .5,  gold: .06 },
  pasture: { low: .08,  high: .24, wide: .005,  many: 3000, tuft: .09, stalks: .08, bend: .6,  gold: .12 },
  meadow:  { low: .22,  high: .52, wide: .006,  many: 1500, tuft: .1,  stalks: .18, bend: .55, gold: .16 },
  savanna: { low: .4,   high: 1,   wide: .008,  many: 700,  tuft: .1,  stalks: .24, bend: .45, gold: .3 },
  beach:   { low: .3,   high: .75, wide: .006,  many: 700,  tuft: .09, stalks: .1,  bend: .75, gold: .22 },
  forest:  { low: .08,  high: .3,  wide: .006,  many: 700,  tuft: .1,  stalks: .05, bend: .8,  gold: .12 },
  alpine:  { low: .05,  high: .16, wide: .004,  many: 2600, tuft: .06, stalks: .06, bend: .5,  gold: .22 },
};
/** the grass of each scene: [what grows round houses and on the greens, what grows everywhere else] */
const GROWS = { area: ['lawn', 'pasture'], bay: ['lawn', 'meadow'], city: ['park', 'park'], park: ['park', 'park'], tokyo: ['park', 'park'], paris: ['park', 'park'], farm: ['lawn', 'pasture'], serengeti: ['savanna', 'savanna'], sequoia: ['forest', 'meadow'], yellowstone: ['pasture', 'meadow'], island: ['beach', 'beach'], hawaii: ['meadow', 'meadow'], lake: ['forest', 'meadow'], pond: ['park', 'pasture'], stonehenge: ['pasture', 'pasture'], machu: ['lawn', 'pasture'], iceland: ['alpine', 'alpine'], jay: ['alpine', 'meadow'], canyon: ['meadow', 'savanna'], angkor: ['park', 'park'], chichen: ['lawn', 'pasture'], moai: ['pasture', 'pasture'], gobekli: ['pasture', 'savanna'], truman: ['lawn', 'lawn'], wizstation: ['park', 'park'], waldo: ['pasture', 'meadow'], room: ['lawn', 'lawn'], garden: ['lawn', 'lawn'] };
export const grassesOf = desc => (desc.sward || GROWS[desc.name] || ['pasture', 'meadow']).map(k => typeof k === 'string' ? GRASSES[k] : k);

const BLADES = 9, LEVELS = 4, GW = 720, GH = 480;

/** one tuft: nine blades of five corners each, all of them unpacked by the graphics chip */
function tuftShape(T) {
  const rnd = random(77), root = [], corner = [], index = [];
  for (let k = 0; k < BLADES; k++) {
    const a = k * 2.4 + rnd(), r = Math.sqrt((k + rnd()) / BLADES), first = k * 5;
    for (const [side, up] of [[-1, 0], [1, 0], [-.82, .5], [.82, .5], [0, 1]]) { root.push(Math.cos(a) * r, Math.sin(a) * r, 0); corner.push(side, up, (k + .5) / BLADES, a); }
    index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2, first + 2, first + 3, first + 4);
  }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(root, 3)); g.setAttribute('corner', new T.Float32BufferAttribute(corner, 4));
  g.setAttribute('normal', new T.Float32BufferAttribute(root.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(index); return g;
}

/** where grass grows and how it stands, in one small picture: how thick, how tall (0 the short kind, 1 the tall kind), and the lean of the ground */
function sward(d, desc) {
  const { T } = d, map = new Uint8Array(GW * GH * 4), built = new Uint8Array(GW * GH), at = (i, j) => [((i + .5) / GW - .5) * 12, ((j + .5) / GH - .5) * 8];
  const homes = (desc.homes || []).map(h => h.at || h.o || h).filter(h => Number.isFinite(h.x) && Number.isFinite(h.z)), yard = 14 * desc.unit; let any = 0;
  if (desc.top) for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const [x, z] = at(i, j); if (desc.top(x, z) > desc.ground(x, z) + .1 * desc.unit) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (i + a >= 0 && i + a < GW && j + b >= 0 && j + b < GH) built[(j + b) * GW + i + a] = 1; }
  // the height the blades are given has the roofs in it, for the rain: no turf on the ramp round a house, or it hangs in the air
  const air = d.ctx.terrain; for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const [x, z] = at(i, j); if (air.height(x, z) > d.height(x, z) + .25 * (desc.metre || desc.unit)) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (i + a >= 0 && i + a < GW && j + b >= 0 && j + b < GH) built[(j + b) * GW + i + a] = 1; }
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const k = j * GW + i, [x, z] = at(i, j), e = .03; if (built[k] || Math.abs(x) > 5.95 || Math.abs(z) > 3.95) continue;
    let much = clamp(desc.turfAt ? desc.turfAt(x, z) : d.grassy(x, z), 0, 1); if (much <= .02) continue;
    const u = (d.height(x + e, z) - d.height(x - e, z)) / (2 * e), v = (d.height(x, z + e) - d.height(x, z - e)) / (2 * e); much *= smooth(1.1, .7, Math.hypot(u, v));
    let near = 9; for (const h of homes) near = Math.min(near, Math.hypot(h.x - x, h.z - z)); const tall = desc.mown ? 1 - clamp(desc.mown(x, z), 0, 1) : homes.length ? smooth(yard, yard * 1.5, near) : 1;
    map.set([much * 255, tall * 255, clamp(u * .5 + .5, 0, 1) * 255, clamp(v * .5 + .5, 0, 1) * 255], k * 4); any++;
  }
  if (!any) return null; const t = new T.DataTexture(map, GW, GH, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; d.trash.push(t); return t;
}

const F = v => { const s = String(+v.toFixed(6)); return /[.e]/.test(s) ? s : s + '.'; };

export function lawn(d, group, desc, paint, masks) {
  const map = sward(d, desc); if (!map) return null;
  const { T, ctx } = d, m = desc.metre || desc.unit, [short, long] = grassesOf(desc), top = Math.max(short.high, long.high), each = ctx.quality.pick(4200, 7000, 12000), n = each * LEVELS, rnd = random(78), spots = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) spots.set([rnd(), rnd(), rnd(), i % LEVELS], i * 4);
  const g = tuftShape(T); g.setAttribute('spot', new T.InstancedBufferAttribute(spots, 4)); g.instanceCount = n;
  const U = { swardT: { value: map }, paintT: { value: paint }, maskT: { value: masks }, patchT: { value: Array.from({ length: LEVELS }, () => new T.Vector4()) }, eyeT: { value: new T.Vector3() }, dotT: { value: .001 } };
  const pair = k => `vec2(${F(short[k])}, ${F(long[k])})`, mat = new T.MeshStandardMaterial({ roughness: .85, side: T.DoubleSide, envMapIntensity: .5 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, ctx.uniforms, U);
    // patchT: middle x, middle z, side, distance at which this patch begins
    s.vertexShader = `${ctx.GLSL_COMMON || ''}
      attribute vec4 corner, spot; uniform sampler2D swardT, paintT, maskT; uniform vec4 patchT[${LEVELS}]; uniform vec3 eyeT; uniform float dotT; varying vec3 vLawn, vRoot; varying vec2 vAtL; varying float vRim;
      float lawnKind(vec2 k, float t) { return mix(k.x, k.y, t); }\n` + s.vertexShader.replace('#include <begin_vertex>', `
      vec4 bed = patchT[int(spot.w + .5)]; vec2 rel = mod(spot.xy * bed.z - bed.xy, vec2(bed.z)) - bed.z * .5, xz = bed.xy + rel, uv2 = xz / vec2(12., 8.) + .5;
      vec4 P = texture2D(paintT, uv2), S = texture2D(swardT, uv2), G = groundAt(xz); float M = ${F(m)}, tallK = S.g, floorY = groundHeightAt(xz), away = distance(eyeT, vec3(xz.x, floorY, xz.y));
      float clump = wgNoise(xz / M * .55 + 3.1), big = lawnKind(${pair('high')}, tallK), small = lawnKind(${pair('low')}, tallK), many = lawnKind(${pair('many')}, tallK) * bed.z * bed.z / (M * M * ${F(each * BLADES)});
      // thick where the ground is grassy, in drifts, and never more than really grows
      float keep = step(spot.z, min(1., many) * mix(1., .35 + 1.1 * smoothstep(.25, .7, clump), smoothstep(.12, .3, big))) * step(fract(spot.z * 71.3 + .37), S.r * 2.2);
      keep *= step(fract(spot.z * 53.1 + spot.x * 7.), smoothstep(bed.w * .72, bed.w * 1.28, away)) * step(smoothstep(bed.w * 1.44, bed.w * 2.56, away), fract(spot.z * 31.9 + spot.y * 11.)) ${desc.turfAt ? '' : '* (1. - smoothstep(.8, .9, P.a)) * (1. - smoothstep(.35, .8, texture2D(maskT, fieldUV(xz)).b))'} * (1. - smoothstep(.02, .3, G.x)) * step(abs(xz.x), 5.95) * step(abs(xz.y), 3.95) * step(uWaterLevel + .004, floorY);
      float id = fract(spot.z * 37.7 + corner.z * 5.3), id2 = fract(id * 91.7 + spot.x * 13.), stalk = step(id2, lawnKind(${pair('stalks')}, tallK));
      float high = M * mix(small, big, clamp(.75 * clump + .6 * id - .2, 0., 1.)) * (1. + .3 * stalk) * mix(.7, 1., S.r); keep *= smoothstep(1.7, 3.2, high / (dotT * away)); high = (high + ${F(desc.turfLift || 0)}) * keep;
      float spread = max(M * lawnKind(${pair('tuft')}, tallK), bed.z * ${F(.62 / Math.sqrt(each))}), t = corner.y, turn = spot.z * 40.; vec2 off = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * spread * (.6 + .5 * id);
      vec2 ground = (S.ba - .5) * 2., lean = vec2(cos(id * 6.28 + turn), sin(id * 6.28 + turn)) * lawnKind(${pair('bend')}, tallK) * (.35 + .9 * id2) * (1. - .55 * stalk), wind = windAt(xz);
      lean += wind * .16 * (1. + .6 * sin(uTime * (3.2 + id) + spot.z * 30. + dot(xz, wind) / M * .22)) + vec2(sin(uTime * 2.1 + id * 40.), cos(uTime * 1.7 + id2 * 40.)) * .03; float bent = min(1., length(lean) * .5); lean = lean / max(1., length(lean) * .9);
      vec3 foot = vec3(xz.x + off.x, floorY + dot(off, ground), xz.y + off.y), stem = vec3(lean.x * t * t * high, (t - .42 * bent * t * t) * high, lean.y * t * t * high), look3 = normalize(eyeT - foot);
      // a blade is at least one dot wide on the screen, so that far grass is a soft pile and not a flicker
      vec3 across = normalize(cross(vec3(0., 1., 0.), look3) + vec3(1e-4, 0., 0.)); float swing = (id2 - .5) * 1.5; across = across * cos(swing) + normalize(vec3(look3.x, 0., look3.z)) * sin(swing);
      float wide = max(M * lawnKind(${pair('wide')}, tallK) * (stalk > .5 ? .45 : 1.), dotT * away * .85) * step(.001, keep) * (1. - .75 * smoothstep(.5, 1., t));
      vec3 transformed = foot + stem + across * corner.x * wide * .5 - vec3(0., high * .03, 0.); if (keep < .01) transformed = vec3(0., -60., 0.);
      vLawn = vec3(t, id, stalk); vRim = G.w; vAtL = xz;
      { float nA = wgNoise(xz * .85 + 3.7), nB = wgNoise(xz * 3.1 - 1.3), nC = wgNoise(xz * 10. + 7.1), winter = smoothstep(2.55, 3.1, uSeason) * (1. - smoothstep(3.6, 3.95, uSeason)), autumn = smoothstep(1.35, 2., uSeason) * (1. - smoothstep(2.6, 3.2, uSeason));
        vRoot = mix(uGrassColor, uGrassDry, smoothstep(.32, .78, nA * .55 + nB * .3 + nC * .15)) * .58; vRoot = mix(vRoot, vec3(.28, .14, .05) * .85, autumn * smoothstep(.4, .85, nB * .5 + nA * .3 + .1) * .5); vRoot = mix(vRoot, mix(vec3(.17, .2, .07), vec3(.36, .3, .14), smoothstep(.3, .72, nB * .5 + nC * .3 + .1)) * .85, winter * .85); vRoot = mix(vRoot, pow(P.rgb, vec3(2.2)) * .95, P.a); vRoot *= 1. - G.y * .3;
        float gold = step(1. - lawnKind(${pair('gold')}, tallK), fract(id * 7.7 + id2)); vRoot = mix(vRoot, vec3(.4, .33, .17) * (.8 + .4 * id2), max(gold * .55, stalk * smoothstep(.3, 1., t) * .75)); }`)
      .replace('#include <beginnormal_vertex>', `vec4 lie = texture2D(swardT, (patchT[int(spot.w + .5)].xy + mod(spot.xy * patchT[int(spot.w + .5)].z - patchT[int(spot.w + .5)].xy, vec2(patchT[int(spot.w + .5)].z)) - patchT[int(spot.w + .5)].z * .5) / vec2(12., 8.) + .5); vec3 objectNormal = normalize(vec3(1. - 2. * lie.b, 1., 1. - 2. * lie.a));`);
    s.fragmentShader = `${ctx.GLSL_COMMON || ''}\nvarying vec3 vLawn, vRoot; varying vec2 vAtL; varying float vRim;\n` + s.fragmentShader
      .replace('#include <map_fragment>', `{ vec3 c = vRoot * mix(.82, 1.32, vLawn.x) * (.82 + .36 * vLawn.y); c = mix(c, vec3(.6, .66, .7), vRim * vLawn.x * .22); c = mix(c, dot(c, vec3(.3, .59, .11)) * vec3(.98, .92, .5), .6 * uNight)${desc.turfAt ? ' * (1. - .5 * uNight)' : ''}; diffuseColor.rgb = c; }   // by moonlight the eye sees hardly any green`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse *= cloudShadowAt(vec3(vAtL.x, .2, vAtL.y));');
  };
  mat.customProgramCacheKey = () => 'lawn' + [m, each, !!desc.turfAt, desc.turfLift, ...Object.values(short), ...Object.values(long)].join();
  const o = new T.Mesh(g, mat); o.frustumCulled = false; o.receiveShadow = true; o.name = 'lawn'; o.userData.noReflect = true; o.userData.grass = { metre: m, short, long, map }; group.add(o); d.trash.push(g, mat);

  const size = new T.Vector2(), way = new T.Vector3();
  d.tickers.push(() => {
    const cam = ctx.camera, p = cam.position; cam.getWorldDirection(way); ctx.renderer.getDrawingBufferSize(size);
    const half = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1), wide = half * cam.aspect, flat = Math.hypot(way.x, way.z) || 1e-3, fx = way.x / flat, fz = way.z / flat, floor = (x, z) => d.height(clamp(x, -5.95, 5.95), clamp(z, -3.95, 3.95));
    U.eyeT.value.copy(p); U.dotT.value = 2 * half / size.y; const reach = m * top * 1.3 / (U.dotT.value * 1.9);   // beyond this a blade is less than two dots high
    // the nearest ground in the picture: down the lowest line of sight
    const low = Math.atan2(-way.y, flat) + Math.atan(half); let first = 40; for (let q = .02 * (1 + p.length()), k = 0; k < 60; k++, q *= 1.13) if (p.y - Math.sin(low) * q <= floor(p.x + fx * Math.cos(low) * q, p.z + fz * Math.cos(low) * q)) { first = q; break; }
    o.visible = first < reach && first < 40; if (!o.visible) return;
    const base = Math.floor(Math.log2(Math.max(first, .7 * m) / m)); for (let i = 0; i < LEVELS; i++) {
      const lv = base + ((i - base) % LEVELS + LEVELS) % LEVELS, D = m * 2 ** lv, side = D * Math.max(2, 5.6 * wide); let r = D * 1.5; for (let k = 0; k < 4; k++) { const h = p.y - floor(p.x + fx * r, p.z + fz * r); const lo = Math.sqrt(Math.max(0, .52 * D * D - h * h)), hi = Math.sqrt(Math.max(0, 6.5 * D * D - h * h)); r = (lo + hi) / 2; }
      U.patchT.value[i].set(p.x + fx * r, p.z + fz * r, side, D);
    }
  });
  return o;
}
