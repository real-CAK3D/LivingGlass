// The rock of the Grand Canyon. The walls are drawn once, when the canyon opens, into a few pictures: every layer with its beds, joints and stains by how far it lies below the rim,
// and tiles of rubble and of close rock. From then on the ground only looks them up, so the layers lie level round every butte and a frame costs little.
// It takes the place of the usual ground (see desc.surface in diorama.js). One unit is 800 m; e is how far a point lies below the rim, in metres.
const CELLS = `
// smooth noise in space. All eight corners are worked out together, which takes about half the work of wgNoise3
float rfNoise(vec3 x) {
  vec3 f = fract(x); f = f * f * (3. - 2. * f); ivec3 k = ivec3(floor(x)); uvec3 a = uvec3(k) * uvec3(1597334677u, 3812015801u, 2798796415u), b = a + uvec3(1597334677u, 3812015801u, 2798796415u);
  uvec4 n = uvec4(a.x ^ a.y, b.x ^ a.y, a.x ^ b.y, b.x ^ b.y); n = (n ^ (n >> 15u)) * 2246822519u; uvec4 p = n ^ a.z, q = n ^ b.z; p = (p ^ (p >> 13u)) * 3266489917u; q = (q ^ (q >> 13u)) * 3266489917u;
  vec4 m = mix(vec4(p >> 8u), vec4(q >> 8u), f.z) / 16777216.; vec2 r = mix(m.xz, m.yw, f.x); return mix(r.x, r.y, f.y);
}
// cracks between cells: x is the distance to the nearest crack, y a number for the cell, zw where in the cell this is
vec4 rfCells(vec2 q) {
  vec2 i = floor(q), f = fract(q), best = vec2(9.), at = vec2(0.); float id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(float(x), float(y)), h = vec2(wgHash(i + c), wgHash(i + c + 57.31)), r = c + .14 + .72 * h - f; float d = dot(r, r);
    if (d < best.x) { best.y = best.x; best.x = d; id = fract(h.x * 7.13 + h.y * 3.7); at = r; } else if (d < best.y) best.y = d;
  }
  return vec4(sqrt(best.y) - sqrt(best.x), id, at);
}
`;
/** the colour of each layer, by metres below the rim. hard: 1 stands as a cliff, 0 crumbles to a slope */
const LAYER = `
vec3 rfLayer(float e, float v, out float hard) {
  vec3 c = vec3(.350, .305, .230); hard = .9;                                                                     // Kaibab limestone
  float k = smoothstep(82., 92., e); c = mix(c, vec3(.292, .232, .162), k); hard = mix(hard, .35, k);             // Toroweap
  k = smoothstep(149., 155., e); c = mix(c, vec3(.405, .350, .262), k); hard = mix(hard, 1., k);                  // Coconino sandstone
  k = smoothstep(252., 262., e); c = mix(c, vec3(.222, .128, .088), k); hard = mix(hard, .1, k);                  // Hermit shale
  k = smoothstep(334., 350., e); c = mix(c, mix(vec3(.245, .142, .098), vec3(.300, .208, .148), smoothstep(.42, .62, rfNoise(vec3(e * .05, 3., 1.)))), k); hard = mix(hard, .45 + .55 * step(.5, fract(e / 52.)), k);   // Supai group, in steps
  k = smoothstep(620., 630., e); c = mix(c, mix(vec3(.282, .160, .108), vec3(.280, .240, .194), smoothstep(.60, .95, v) * .6), k); hard = mix(hard, 1., k);   // Redwall limestone, gray where it is freshly broken
  k = smoothstep(782., 798., e); c = mix(c, vec3(.262, .208, .148), k); hard = mix(hard, .5, k);                  // Muav limestone
  k = smoothstep(890., 930., e); c = mix(c, vec3(.222, .200, .142), k); hard = mix(hard, .0, k);                  // Bright Angel shale
  k = smoothstep(1028., 1038., e); c = mix(c, vec3(.190, .138, .096), k); hard = mix(hard, 1., k);                // Tapeats sandstone
  return c;
}
`;
const WIDE = 1200, DEEP = 1523, NEAR = 40, SOIL = 60;                  // metres across the picture of the wall and down it, and across the two tiles
const DRAW = `precision highp float; precision highp int; varying vec2 vUv; uniform int what; uniform vec2 dots;
float wgHash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 64. + .5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n = (n ^ (n >> 15u)) * 2246822519u; n = (n ^ (n >> 13u)) * 3266489917u; return float((n ^ (n >> 16u)) >> 8u) / 16777216.; }
` + CELLS + LAYER + `
// beds and joints of several sizes. u: metres along the wall, e: metres down. gives tone, tilt up, tilt along, darkness of cracks and undercuts
vec4 beds(float u, float e, float hard, float T, int many, float fw) {
  float tone = 0., up = 0., along = 0., dark = 0.; vec3 q = vec3(u, -e, 7.);
  for (int i = 0; i < many; i++) {
    float k = (e + (rfNoise(q * vec3(.30, .05, .30) / T + 3.) - .5) * T * .5) / T; k += .27 * sin(k * 1.7); float bi = floor(k), f = fract(k), h = wgHash(vec2(bi, floor(T * 8.))), px = fw / T * 1.2, soft = mix(.35, 1., hard), big = smoothstep(75., 26., T);
    tone += (h - .5) * (T > 20. ? .16 : .26); float under = smoothstep(.80 - px, .97, f) * step(.25, h), lip = 1. - smoothstep(.02, .16 + px, f);
    up += big * soft * (lip * .75 - under * .85); dark = max(dark, big * soft * under * .55);
    vec4 c = rfCells(vec2(u / (T * (1.1 + 1.5 * h)) + bi * 7.31, bi * 3.7 + .5)); float line = 1. - smoothstep(.015, .06 + px * 1.4, c.x); if (T < 30.) { dark = max(dark, line * soft * .40 * smoothstep(34., 9., T)); tone += big * (c.y - .5) * .22 * soft; along += big * soft * (c.y - .5) * .8; }
    T *= 3.1;
  }
  return vec4(tone, up, along, dark);
}
void main() {
  if (what < 2) {                                                     // the whole wall
    float u = vUv.x * ${WIDE}., e = (1. - vUv.y) * ${DEEP}., hard, fw = max(${WIDE}. / dots.x, ${DEEP}. / dots.y); vec3 q = vec3(u, -e, 3.); float v3 = rfNoise(q * vec3(.055, .009, 1.)), deep = smoothstep(1084., 1094., e);
    vec3 col = rfLayer(e + (rfNoise(q * vec3(.03, .006, 1.)) - .5) * 5., v3, hard); vec4 b = beds(u, e, hard, 3.2, 4, fw); float run = rfNoise(q * vec3(.16, .012, 1.)), run2 = rfNoise(q * vec3(.62, .03, 1.) + 5.), grit = rfNoise(q * vec3(.9, .9, 1.)) - .5;
    col *= (.90 + .2 * rfNoise(vec3(e * .11, 3., 9.))) * (1. + b.x) * (.70 + .40 * run + .20 * run2) * (1. - .75 * b.w) * (1. + .22 * grit);
    // the oldest rock at the bottom: no beds, only upright folia and veins of pink granite
    float a = u + (rfNoise(q * vec3(.02, .02, 1.)) - .5) * 60. + e * .16, fo = 0., li = 0., tilt = 0., T = 4.; for (int i = 0; i < 3; i++) { float k = a / T + rfNoise(q * vec3(.35, .35, 1.) / T) * 1.6, h = wgHash(vec2(floor(k), T)); fo += (h - .5) * .34; tilt += (h - .5) * .5; li += (1. - smoothstep(.04, .16 + fw / T, fract(k))) * .4; T *= 3.4; }
    float dyke = (u * .6 + e * .4) / 74. + rfNoise(q * vec3(.013, .013, 1.)) * 2.2, dh = wgHash(vec2(floor(dyke), 4.)), vein = step(.45, dh) * (1. - smoothstep(.03 + .05 * dh, .06 + .06 * dh, abs(fract(dyke) - .5))) * smoothstep(.25, .6, rfNoise(q * vec3(.021, .021, 1.) + 7.));
    vec3 old = mix(vec3(.118, .100, .094), vec3(.165, .132, .112), v3) * (1. + fo) * (1. - .5 * min(li, 1.)); old = mix(old, vec3(.235, .150, .122) * (1. + fo * .6), vein * .6);
    if (what < 1) gl_FragColor = vec4(sqrt(mix(col, old, deep)), hard * (1. - deep)); else gl_FragColor = vec4(.5 + .5 * clamp(vec2(mix(b.y, 0., deep), mix(b.z, tilt, deep)), -1., 1.), 1. - mix(b.w, min(li, 1.) * .4, deep), 1.);
  } else if (what < 3) {                                              // close rock: beds a few hands to a few metres high
    float u = vUv.x * ${NEAR}., e = vUv.y * ${NEAR}., fw = ${NEAR}. / dots.x; vec4 b = beds(u, e, 1., .42, 3, fw); float g = rfNoise(vec3(u * 9., e * 9., 1.)) * .6 + rfNoise(vec3(u * 3.1, e * 3.1, 5.)) * .4;
    gl_FragColor = vec4(.5 + .5 * clamp(b.x * 1.1 + (g - .5) * .5, -1., 1.), .5 + .5 * clamp(b.yz, -1., 1.), 1. - b.w);
  } else if (what < 4) {                                              // loose ground: stones on soil, and the cushions of sage
    vec2 q = vUv * ${SOIL}.; float fw = ${SOIL}. / dots.x, tone = (rfNoise(vec3(q * 5., 1.)) - .5) * .30 + (rfNoise(vec3(q * 1.3, 4.)) - .5) * .26; vec2 n = vec2(0.); float T = .42;
    for (int i = 0; i < 3; i++) { vec4 c = rfCells(q / T + float(i) * 3.7); float r = .20 + .34 * fract(c.y * 5.3), aa = fw / T, on = step(fract(c.y * 11.7), .40 - .15 * float(i)), st = on * smoothstep(r - aa, r + aa * .5 + .03, c.x); vec2 f = vec2(fract(c.y * 23.1), fract(c.y * 41.7)) - .5; tone = mix(tone, -.12 + .55 * (c.y - .3), st); tone -= .38 * on * (1. - st) * smoothstep(r - .22, r, c.x); n = mix(n, f * 1.8, st); T *= 2.1; }
    vec4 b = rfCells(q / 3.6 + 17.); float rb = .13 + .16 * b.y; gl_FragColor = vec4(.5 + .5 * clamp(tone, -1., 1.), .5 + .5 * clamp(n, -1., 1.), 1. - smoothstep(rb - fw / 3.6, rb + fw / 3.6 + .02, length(b.zw)));
  } else { float h; gl_FragColor = vec4(sqrt(rfLayer((1. - vUv.y) * ${DEEP}., .4, h)), 1.); gl_FragColor.a = h; }   // the layers alone
}`;
let done = null;
/** draws the pictures; kept for the next time the canyon is opened */
function pictures(ctx) {
  const k = ctx.quality.pick(1024, 2048, 2048); if (done?.k === k) return done.u; const T = ctx.THREE, r = ctx.renderer, m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { what: { value: 0 }, dots: { value: new T.Vector2() } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: DRAW }), o = new T.Mesh(new T.PlaneGeometry(2, 2), m), s = new T.Scene(), c = new T.Camera(), was = r.getRenderTarget(), clear = r.autoClear; o.frustumCulled = false; s.add(o); done?.all.forEach(t => t.dispose()); const all = [], u = {};
  [['rfWall', k, k], ['rfWallN', k, k], ['rfNear', k / 2, k / 2], ['rfSoil', k / 2, k / 2], ['rfRamp', 8, 1024]].forEach(([name, w, h], i) => { const t = new T.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.MirroredRepeatWrapping, wrapT: i === 2 || i === 3 ? T.MirroredRepeatWrapping : T.ClampToEdgeWrapping, anisotropy: i < 2 ? ctx.quality.pick(4, 8, 8) : 4 }); m.uniforms.what.value = i; m.uniforms.dots.value.set(w, h); r.setRenderTarget(t); r.render(s, c); all.push(t); u[name] = { value: t.texture }; });
  r.setRenderTarget(was); r.autoClear = clear; m.dispose(); o.geometry.dispose(); done = { k, u, all }; return u;
}
const ROCK = `
uniform sampler2D rfWall, rfWallN, rfNear, rfSoil, rfRamp;
vec3 rfAt(float e, float lod) { vec3 c = textureLod(rfRamp, vec2(.5, 1. - clamp(e, 2., ${DEEP - 3}.) / ${DEEP}.), lod).rgb; return c * c; }
TSurf rockFace(vec3 p, vec3 g, float lift) {
  TSurf s; vec3 q = p * 800.; q.y -= lift * 800.; float fw = max(length(dFdx(q)), length(dFdy(q))) * .72 + 1e-4;   // metres, and metres to a pixel
  float broad = wgNoise(p.xz * 3.), mid_ = wgNoise(q.xz * .035), small_ = wgNoise(q.xz * .19), e = ${DEEP}. - q.y - 9.6 * p.x + (broad - .5) * 10. + (mid_ - .5) * 3., deep = smoothstep(1080., 1098., e), row = 1. - e / ${DEEP}.;
  // the wall, looked at from its side
  vec2 a = abs(g.xz);
  #ifdef RF_ONE
  float turn = step(.5, a.x / (a.x + a.y + 1e-4)); vec2 uv_ = vec2(mix(q.x, q.z, turn) / ${WIDE}. + .37 * turn, row), dx_ = mix(dFdx(q.xy), dFdx(q.zy), turn) / vec2(${WIDE}., ${DEEP}.), dy_ = mix(dFdy(q.xy), dFdy(q.zy), turn) / vec2(${WIDE}., ${DEEP}.); vec4 A = textureGrad(rfWall, uv_, dx_, dy_); vec3 B = textureGrad(rfWallN, uv_, dx_, dy_).rgb;   // low quality: one side only
  #else
  float turn = smoothstep(.40, .60, a.x / (a.x + a.y + 1e-4)); vec4 A = mix(texture2D(rfWall, vec2(q.x / ${WIDE}., row)), texture2D(rfWall, vec2(q.z / ${WIDE}. + .37, row)), turn); vec3 B = mix(texture2D(rfWallN, vec2(q.x / ${WIDE}., row)).rgb, texture2D(rfWallN, vec2(q.z / ${WIDE}. + .37, row)).rgb, turn);
  #endif
  float hard = A.a, bench = smoothstep(.84, .97, g.y), wall = 1. - smoothstep(.55, .77, g.y + (mid_ - .5) * .10 + (small_ - .5) * .06), rock = max(wall, .45 * (1. - smoothstep(.64, .78, g.y)) * hard * (1. - deep)); rock = mix(rock, max(rock, 1. - smoothstep(.74, .90, g.y)), deep);
  vec3 col = A.rgb * A.rgb; vec2 tilt = B.rg * 2. - 1.; float ao = B.b;
  // rubble, soil and scree: what lies on a slope came from above, so the layers run into each other there
  float up_ = 55. + 75. * mid_ + 40. * broad, lay_ = e > 905. ? min(e, 1012.) : e; vec3 here = rfAt(lay_, 4.), above = rfAt(e - up_, 5.), dirt = mix(here, above, (.30 + .40 * small_) * (1. - bench)); dirt = mix(dirt, vec3(.235, .200, .140), .28 + .16 * (1. - bench)) * .90;
  float rim = smoothstep(150., 60., e); dirt = mix(dirt, mix(vec3(.205, .150, .096), vec3(.165, .112, .070), broad), rim * bench * .8); dirt *= .74 + .30 * mid_ + .22 * small_; dirt = mix(dirt, dirt * vec3(.62, .60, .62), deep);
  { float rill = mix(wgNoise(vec2(q.x * .06, e * .012)), wgNoise(vec2(q.z * .06, e * .012)), turn); dirt *= 1. - (1. - bench) * .13 * smoothstep(.58, .28, rill); }
  float grow = bench * smoothstep(.2, .7, wgNoise(p.xz * 7.) + .25) * (1. - deep) * (rim * .8 + smoothstep(250., 300., e) * .3 + smoothstep(880., 930., e) * .5);
  vec4 S = texture2D(rfSoil, q.xz / ${SOIL}.); float close = smoothstep(4., .8, fw); dirt *= 1. + (S.r * 2. - 1.) * mix(.55, 1., close) * .95; dirt = mix(dirt, vec3(.082, .090, .052), grow * S.a * smoothstep(.1, .5, fw)); vec2 lie = (S.gb * 2. - 1.) * .55 * close;
  #ifdef RF_NEAR
  float dn = smoothstep(1.5, .35, fw) * rock; if (dn > .01) { vec4 N = mix(textureGrad(rfNear, vec2(q.x, e) / ${NEAR}., dFdx(vec2(q.x, e)) / ${NEAR}., dFdy(vec2(q.x, e)) / ${NEAR}.), textureGrad(rfNear, vec2(q.z, e) / ${NEAR}. + .2, dFdx(vec2(q.z, e)) / ${NEAR}., dFdy(vec2(q.z, e)) / ${NEAR}.), turn); col *= 1. + dn * ((N.r * 2. - 1.) * .9 - (1. - N.a) * .7); tilt += dn * (N.gb * 2. - 1.) * .8; ao *= mix(1., N.a, dn * .6); }
  #endif
  vec3 n = normalize(g + rock * (vec3(0., tilt.x * .55, 0.) + vec3(1. - turn, 0., turn) * tilt.y * .32) + (1. - rock) * vec3(lie.x, 0., lie.y)); col = mix(dirt, col, rock); ao = mix(1., ao, rock);
  // ---- then water, snow and frost
  vec4 G = groundAt(p.xz); float under = smoothstep(.1, .094, p.y); col = mix(col, vec3(.2, .165, .105) * (.8 + .4 * broad), under);
  float wet = max(G.y, smoothstep(.108, .1, p.y)) * (1. - under); col *= 1. - .42 * wet;
  float sn = snowCover(p.xz, n) * smoothstep(.45, .8, n.y) * (1. - under); sn = smoothstep(.12, .6, sn + (small_ - .5) * .35 * step(.01, sn)); col = mix(col, vec3(.58, .61, .66), sn);
  col *= 1. + .4 * smoothstep(.15, -.35, dot(g, uLightDir)) * (1. - uNight); s.albedo = max(col, vec3(.01)); s.rough = mix(mix(.93, .5, wet), .7, sn); s.n = normalize(mix(n, g, sn * .7)); s.sparkle = 0.; s.caustic = 0.; s.ao = mix(1., ao, .6 * (1. - sn)); s.puddle = 0.; s.ripple = 0.; return s;
}
`;
export const rockface = { key: '-rockface', head: ROCK, call: 'rockFace', uniforms: pictures, tier: ctx => ctx.quality.pick('#define RF_ONE\n', '#define RF_NEAR\n', '#define RF_NEAR\n') };

// Machu Picchu's mountains: pale granite that comes off in sheets, split by long upright cracks, black where water runs, green wherever a plant can hold on. The terraces keep the usual turf.
const GRANITE = CELLS + `
TSurf graniteFace(vec3 p, vec3 g, float lift) {
  float built = smoothstep(-1.6, -1.35, p.z) * smoothstep(.72, .9, p.y) * (1. - smoothstep(2.1, 2.25, p.y) * smoothstep(-.8, -1.1, p.z)) * mix(1., smoothstep(.5, .8, g.y), smoothstep(-.85, -1.1, p.z)); TSurf s, t; bool rock_ = built < .999, laid = built > .001;
  s.albedo = vec3(0.); s.rough = .9; s.n = g; s.sparkle = 0.; s.caustic = 0.; s.ao = 1.; s.puddle = 0.; s.ripple = 0.; t = s;
  // the terraces and the town: mown grass, drier in patches, with bare earth where it is steep. (The usual ground would do, but it is a large program and takes seconds to get ready.)
  if (laid) {
    vec3 m = p / .034; float px = max(length(dFdx(m)), length(dFdy(m))) + 1e-4, big = wgFbm(p.xz * 2.6), mid_ = wgNoise(m.xz * .45), fine = mix(.5, wgNoise(m.xz * 7.), smoothstep(.2, .04, px)), tuft = mix(.5, wgNoise(m.xz * 2.1), smoothstep(.7, .15, px));
    vec3 c = mix(vec3(.112, .148, .040), vec3(.185, .190, .068), smoothstep(.3, .72, big)) * (.78 + .22 * mid_ + .26 * tuft + .2 * fine); c = mix(c, vec3(.17, .125, .075) * (.75 + .5 * tuft), smoothstep(.62, .42, g.y + (tuft - .5) * .2));
    vec4 W = groundAt(p.xz); c *= 1. - .35 * W.y; float sn = smoothstep(.12, .6, snowCover(p.xz, g) * smoothstep(.4, .8, g.y) + (mid_ - .5) * .1 * W.y); t.albedo = mix(c, vec3(.58, .61, .66), sn); t.rough = mix(.92, .6, W.y); t.n = normalize(g + vec3(tuft - .5, 0., fine - .5) * .35 * (1. - sn));
  }
  if (rock_) {
  vec3 q = p / .034; float fw = max(length(dFdx(q)), length(dFdy(q))) * .72 + 1e-4, broad = rfNoise(q * .021), m2 = rfNoise(q * vec3(.11, .05, .11)); vec2 out_ = normalize(g.xz + 1e-4); float along = q.x * .8 + q.z * .6 + (broad - .5) * 26.;
  vec3 n = g, col = mix(vec3(.235, .222, .20), vec3(.335, .32, .29), broad) * (.78 + .44 * m2); float lev = max(log(fw * 9.) / 1.2238, -1.6), at = floor(lev) + 1., T = exp(1.2238 * at), w = 1. - fract(lev), crack = 0., tone = 0.;
  for (int i = 0; i < 4; i++) { float big = smoothstep(70., 30., T); vec2 u = vec2(along, q.y * .2 + along * .1) / T + (vec2(rfNoise(q * .7 / T), rfNoise(q * .7 / T + 5.)) - .5) * .55; vec4 c = vec4(1., .5, 0., 0.); if (w * big > .02) c = rfCells(u); float px = fw / T; crack = max(crack, w * big * (1. - smoothstep(.004, .022 + px * 1.6, c.x)) * step(.3, c.y)); tone += w * big * (c.y - .5) * .30; vec2 f_ = vec2(fract(c.y * 23.1), fract(c.y * 41.7)) - .5; n = normalize(n + w * big * .42 * vec3(f_.x, f_.y * .8, f_.x * -.7)); T *= 3.4; w = 1.; }
  float grain = rfNoise(q * exp(-1.2238 * lev) * .9) - .5, streak = smoothstep(.48, .72, rfNoise(q * vec3(.24, .012, .24) + 3.)) * smoothstep(.9, .5, g.y); col *= (1. + tone) * (1. + grain * .42) * (1. - .7 * crack); col = mix(col, vec3(.055, .055, .052), streak * .62); col = mix(col, vec3(.36, .27, .13), .28 * smoothstep(.66, .8, rfNoise(q * .17 + 9.)));
  float hold = smoothstep(.26, .72, g.y + (rfNoise(q * vec3(.09, .06, .09) + 2.) - .5) * .75 + crack * .07 + grain * .3); vec3 green = mix(vec3(.052, .078, .022), vec3(.118, .135, .042), rfNoise(q * .3)) * (.55 + .9 * rfNoise(q * exp(-1.2238 * lev) * .45)); col = mix(col, green, hold); n = normalize(n + hold * grain * .8 * vec3(1., 0., -1.));
  vec4 G = groundAt(p.xz); col = mix(col, vec3(.13, .115, .085), smoothstep(.13, .09, p.y)); col *= 1. - .38 * G.y; float sn = snowCover(p.xz, n) * smoothstep(.4, .8, n.y); col = mix(col, vec3(.58, .61, .66), smoothstep(.12, .6, sn));
  col *= 1. + .55 * smoothstep(.15, -.35, dot(g, uLightDir)) * (1. - uNight); s.albedo = max(col, vec3(.01)); s.rough = mix(.9, .45, G.y * (1. - hold)); s.n = n; s.ao = 1. - .3 * crack; }
  if (laid) { if (!rock_) return t; s.albedo = mix(s.albedo, t.albedo, built); s.rough = mix(s.rough, t.rough, built); s.n = normalize(mix(s.n, t.n, built)); s.ao = mix(s.ao, t.ao, built); }
  return s;
}
`;
export const granite = { key: '-granite', head: GRANITE, call: 'graniteFace' };
