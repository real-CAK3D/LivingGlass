// The rock of the Grand Canyon, worked out for every point of the picture instead of taken from a picture: beds, joints, rubble and soil are drawn at
// whatever size fits the distance, so the rock stays crisp from the far side of the room down to a hand's breadth away.
// It takes the place of the usual ground (see desc.surface in diorama.js). One unit is 800 m; e is how far a point lies below the rim, in metres.
const ROCK = `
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
/** the colour of each layer, by metres below the rim. hard: 1 stands as a cliff, 0 crumbles to a slope */
vec3 rfLayer(float e, float v, out float hard) {
  vec3 c = vec3(.50, .43, .33); hard = .9;                                                                     // Kaibab limestone
  float k = smoothstep(84., 90., e); c = mix(c, vec3(.45, .34, .235), k); hard = mix(hard, .35, k);            // Toroweap
  k = smoothstep(150., 154., e); c = mix(c, vec3(.60, .505, .37), k); hard = mix(hard, 1., k);                 // Coconino sandstone
  k = smoothstep(254., 260., e); c = mix(c, vec3(.35, .145, .085), k); hard = mix(hard, .1, k);                // Hermit shale
  k = smoothstep(338., 346., e); c = mix(c, mix(vec3(.39, .175, .105), vec3(.47, .29, .2), smoothstep(.45, .6, wgNoise(vec2(e * .05, 3.)))), k); hard = mix(hard, .55 + .45 * step(.5, fract(e / 52.)), k);   // Supai group, in steps
  k = smoothstep(622., 628., e); c = mix(c, mix(vec3(.44, .215, .135), vec3(.42, .36, .30), smoothstep(.62, .95, v) * .55), k); hard = mix(hard, 1., k);   // Redwall limestone, gray where it is freshly broken
  k = smoothstep(786., 794., e); c = mix(c, vec3(.385, .30, .21), k); hard = mix(hard, .5, k);                 // Muav limestone
  k = smoothstep(900., 925., e); c = mix(c, vec3(.285, .262, .185), k); hard = mix(hard, .0, k);               // Bright Angel shale
  k = smoothstep(1030., 1036., e); c = mix(c, vec3(.33, .205, .125), k); hard = mix(hard, 1., k);              // Tapeats sandstone
  return c * vec3(.67, .665, .62);
}
TSurf rockFace(vec3 p, vec3 g, float lift) {
  TSurf s; vec3 q = p * 800.; q.y -= lift * 800.; float fw = max(length(dFdx(q)), length(dFdy(q))) * .72 + 1e-4;   // metres, and metres to a pixel
  float broad = wgNoise(p.xz * 3.), v3 = rfNoise(q * vec3(.055, .009, .055)), wob = rfNoise(q * vec3(.021, .004, .021));
  float e = 1523. - q.y - 9.6 * p.x + (broad - .5) * 20. + (wob - .5) * 5., hard, deep = smoothstep(1088., 1094., e);
  vec3 col = rfLayer(e, v3, hard);
  col *= .84 + .32 * wgNoise(vec2(e * .11, broad * 3.)) ; float grit = 0.; { float g_ = exp(-1.2238 * floor(max(log(fw * 3.) / 1.2238, -2.2))), b_ = fract(max(log(fw * 3.) / 1.2238, -2.2)); grit = mix(rfNoise(q * g_ * .8), rfNoise(q * g_ * .2353), b_) - .5; col *= 1. + grit * .55; }   // grain just above the size of a dot, at every distance
  float wall = 1. - smoothstep(.60, .84, g.y + (wob - .5) * .1), bench = smoothstep(.86, .97, g.y);
  vec3 n = g; float cut = 0., tone = 0., up = 0., crack = 0.; vec2 push = vec2(0.);

  // ---- beds and joints at two sizes that suit the distance, and the size above them for tone
  float lev = max(log(fw * 10.) / 1.2238, -1.9), at = floor(lev) + 1., blend = fract(lev);
  float rock = max(wall, .5 * (1. - smoothstep(.72, .88, g.y)) * hard) * (1. - deep);
  if (rock > .01) {
    float T = exp(1.2238 * at), w = 1. - blend;
    for (int i = 0; i < 3; i++) {
      float k = (e + (rfNoise(q * vec3(.30, .05, .30) / T + 3.) - .5) * T * .5) / T; k += .55 * sin(k * 1.7) * .5; float bi = floor(k), f = fract(k), h = wgHash(vec2(bi, T)), px = fw / T * 1.2;
      float level_ = smoothstep(.55, .76, g.y), thin = mix(1., smoothstep(5., 40., T), level_), big = smoothstep(60., 26., T) * thin, fine_ = smoothstep(34., 9., T), soft = mix(.35, 1., hard);
      tone += w * thin * (h - .5) * (T > 20. ? .22 : .34);
      float under = smoothstep(.80 - px, .97, f) * step(.25, h), lip = 1. - smoothstep(.02, .16 + px, f);
      up += w * big * soft * (lip * .75 - under * .85); cut += w * big * soft * under * .6;
      if (i < 2 && w * big > .03) {
        vec2 j = q.xz / (T * (1.1 + 1.5 * h)) + bi * 7.31; vec4 c = rfCells(j); float line = 1. - smoothstep(.015, .06 + px * 1.4, c.x);
        crack = max(crack, w * fine_ * line * soft); tone += w * big * (c.y - .5) * .26 * soft; push += w * big * soft * (c.y - .5) * .5 * c.zw;
      }
      T *= 3.4; w = 1.;
    }
    vec2 out2 = normalize(g.xz + 1e-4);
    n = normalize(n + rock * (vec3(0., up * .55, 0.) + vec3(push.x, 0., push.y) - vec3(out2.x, 0., out2.y) * 0.));
    // dark varnish and pale wash run straight down the big walls
    float run = rfNoise(q * vec3(.16, .012, .16)), run2 = rfNoise(q * vec3(.62, .03, .62));
    col *= mix(1., (1. + tone * 1.5) * (.66 + .46 * run + .24 * run2 * smoothstep(3., .8, fw)) * (1. - .74 * crack) * (1. - .7 * cut), rock);
  }

  // ---- the oldest rock at the bottom: no beds, only upright folia and veins of pink granite
  if (deep > .01) {
    float T = exp(1.2238 * at) * 1.5, w = 1. - blend, fo = 0., li = 0.; vec2 fold = q.xz + (vec2(rfNoise(q * .02), rfNoise(q * .02 + 9.)) - .5) * 60.; float a = fold.x * .82 + fold.y * .57, y = q.y * .16;
    for (int i = 0; i < 3; i++) { float k = (a + y) / T + rfNoise(q * .35 / T) * 1.6, f = fract(k), h = wgHash(vec2(floor(k), T)); fo += w * (h - .5) * .42; li += w * (1. - smoothstep(.04, .16 + fw / T, f)) * .5; n = normalize(n + deep * w * (h - .5) * .5 * vec3(.82, .25, .57)); T *= 3.4; w = 1.; }
    float dyke = (fold.x * .5 - fold.y * .86 + q.y * .22) / 74. + rfNoise(q * .013) * 1.7, dh = wgHash(vec2(floor(dyke), 4.)), vein = step(.45, dh) * (1. - smoothstep(.03 + .05 * dh, .05 + .06 * dh + fw / 74., abs(fract(dyke) - .5))) * smoothstep(.25, .6, rfNoise(q * .021 + 7.));
    vec3 old = mix(vec3(.15, .128, .12), vec3(.21, .165, .14), v3) * (1. + fo) * (1. - .5 * min(li, 1.)); old = mix(old, vec3(.27, .165, .132) * (1. + fo * .6), vein * .7); col = mix(col, old, deep);
  }

  // ---- loose ground: rubble below the cliffs, soil and stones on the level
  float loose = (1. - rock) * mix(1., .75 * (1. - wall), deep);
  if (loose > .01) {
    float up_; vec3 above = rfLayer(e - 45. - 60. * v3, v3, up_); vec3 dirt = mix(col, above, .45 * (1. - bench) * step(110., e)) * .96;
    float rim = smoothstep(150., 60., e); dirt = mix(dirt, mix(vec3(.25, .175, .108), vec3(.195, .125, .076), broad), rim * bench); dirt *= (.62 + .5 * wgNoise(q.xz * .035) + .3 * wgNoise(q.xz * .19)) * (1. + grit * .5); { vec2 fall = normalize(g.xz + 1e-4); float ac = dot(q.xz, vec2(-fall.y, fall.x)), rill = wgNoise(vec2(ac * .09, e * .008)) * .6 + wgNoise(vec2(ac * .31, e * .02)) * .4; dirt *= 1. - (1. - bench) * .5 * smoothstep(.55, .3, rill); }
    float T = exp(1.2238 * at) * .62, w = 1. - blend, many = mix(.62, .30, bench); vec3 low = dirt; float shade = 1.;
    for (int i = 0; i < 2; i++) {
      float big = smoothstep(9., 3., T); if (w * big < .01) { T *= 3.4; w = 1.; continue; }
      vec4 c = rfCells(q.xz / T + float(i) * 3.7); float r = .22 + .34 * fract(c.y * 5.3), aa = fw / T, on = step(fract(c.y * 11.7), many) * w * big, st = on * smoothstep(r - aa, r + aa * .5 + .03, c.x); vec2 face_ = vec2(fract(c.y * 23.1), fract(c.y * 41.7)) - .5;
      shade *= 1. - .5 * on * (1. - st / max(on, .01)) * smoothstep(r - .2, r, c.x); low = mix(low, mix(above, vec3(.30, .25, .185), .35 * c.y + .5 * rim) * (.62 + .7 * c.y) * (1. + grit), st); n = normalize(n + loose * st * vec3(face_.x, 0., face_.y) * .9); T *= 3.4; w = 1.;
    }
    low *= shade * (.86 + .28 * wgNoise(q.xz * exp(-1.2238 * lev) * .8));
    // sage and blackbrush, seen from too far to stand up: they are planted for real near the eye
    float grow = bench * smoothstep(.2, .7, wgNoise(p.xz * 7.) + .25) * (1. - deep) * (rim * .8 + smoothstep(250., 300., e) * .35 + smoothstep(880., 930., e) * .6); float near_ = smoothstep(2.4, 1., fw); if (grow > .01) {
      vec4 b = vec4(1., .5, 0., 0.); float bush = 0.; if (near_ > .01) { b = rfCells(q.xz / 3.6); float rb = .13 + .16 * b.y; bush = (1. - smoothstep(rb - fw / 3.6, rb + fw / 3.6 + .02, length(b.zw))) * smoothstep(.1, 2.2, fw); }
      low = mix(low, vec3(.095, .105, .058) * (.8 + .5 * b.y), grow * mix(.30, bush, near_)); }
    col = mix(col, low, loose);
  }

  // ---- hollows are darker, ridges lighter; then water, snow and frost
  vec4 G = groundAt(p.xz); float under = smoothstep(.1, .094, p.y); col = mix(col, vec3(.2, .165, .105) * (.8 + .4 * broad), under);
  float wet = max(G.y, smoothstep(.108, .1, p.y)) * (1. - under); col *= 1. - .42 * wet;
  float sn = snowCover(p.xz, n) * smoothstep(.45, .8, n.y) * (1. - under); sn = smoothstep(.12, .6, sn + (wgNoise(q.xz * .3) - .5) * .35 * step(.01, sn)); col = mix(col, vec3(.58, .61, .66), sn);
  s.albedo = max(col, vec3(.01)); s.rough = mix(mix(.93, .5, wet), .7, sn); s.n = normalize(mix(n, g, sn * .7)); s.sparkle = 0.; s.caustic = 0.; s.ao = 1. - .35 * min(cut + crack * .5, 1.) * (1. - sn); s.puddle = 0.; s.ripple = 0.; return s;
}
`;
export const rockface = { key: '-rockface', head: ROCK, call: 'rockFace' };

// Machu Picchu's mountains: pale granite that comes off in sheets, split by long upright cracks, black where water runs, green wherever a plant can hold on. The terraces keep the usual turf.
const GRANITE = ROCK.slice(0, ROCK.indexOf('/** the colour of each layer')) + `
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
  s.albedo = max(col, vec3(.01)); s.rough = mix(.9, .45, G.y * (1. - hold)); s.n = n; s.ao = 1. - .3 * crack; }
  if (laid) { if (!rock_) return t; s.albedo = mix(s.albedo, t.albedo, built); s.rough = mix(s.rough, t.rough, built); s.n = normalize(mix(s.n, t.n, built)); s.ao = mix(s.ao, t.ao, built); }
  return s;
}
`;
export const granite = { key: '-granite', head: GRANITE, call: 'graniteFace' };
