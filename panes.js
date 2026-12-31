// Windows you can look into. Every pane is one flat piece, and the room behind it is worked out in the shader: walls, floor, a lamp, curtains or a blind,
// so a street of windows costs one drawing. Also here: lamp light that falls on walls and people, and the soft halo round a lamp at night.
const W = 12, D = 8;

export const ROOM = 0, SHOP = 1, STAINED = 2, CLOCK = 3;
export class Panes {
  constructor() { this.p = []; this.n = []; this.uv = []; this.a = []; this.b = []; this.i = []; }
  get size() { return this.a.length / 16; }
  /** p: bottom left corner in the scene, right: unit vector along the glass seen from outside [x, z], w and h: size in the scene, wide and high: size in metres.
      lit: how bright the room is at night (0 to 1), bars: columns * 10 + rows, seed: which room. A shop's kind is SHOP + .1 * what it sells: 0 bread, 1 books and tins, 2 bottles, 3 flowers and toys. Add .02 for a round top */
  add(p, right, w, h, { wide, high, kind = ROOM, seed = 0, lit = 0, bars = 22 }) {
    const q = this.p.length / 3, [rx, rz] = right;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { this.p.push(p[0] + rx * w * u, p[1] + h * v, p[2] + rz * w * u); this.n.push(-rz, 0, rx); this.uv.push(u, v); this.a.push(wide, high, seed, kind); this.b.push(rx, rz, lit, bars); }
    this.i.push(q, q + 1, q + 2, q, q + 2, q + 3);
  }
  mesh(d) {
    const { T, ctx } = d, g = new T.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); F('position', this.p, 3); F('normal', this.n, 3); F('uv', this.uv, 2); F('pA', this.a, 4); F('pB', this.b, 4); g.setIndex(this.i);
    const m = new T.MeshStandardMaterial({ roughness: .5, side: T.DoubleSide, envMapIntensity: .9 }), hour = { value: .42 };
    m.onBeforeCompile = s => {
      s.uniforms.uNight = ctx.uniforms.uNight; s.uniforms.uSkyColor = ctx.uniforms.uSkyColor; s.uniforms.uHour = hour;
      s.vertexShader = 'attribute vec4 pA, pB; flat varying vec4 vA, vB; varying vec2 vU; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vA = pA; vB = pB; vU = uv; vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = HEAD + s.fragmentShader.replace('#include <color_fragment>', LOOK).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.75, .09, glass);').replace('#include <emissivemap_fragment>', GLOW);
    };
    m.customProgramCacheKey = () => 'panes2'; const o = new T.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; o.name = 'panes'; d.tickers.push(() => { hour.value = ctx.world.timeOfDay; }); return o;
  }
}
const HEAD = `flat varying vec4 vA, vB; varying vec2 vU; varying vec3 vW; uniform float uNight, uHour; uniform vec3 uSkyColor;
float h1(float n) { return fract(sin(n * 91.345 + 3.1) * 47453.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
vec3 paint(float n) { float k = floor(n * 6.); return k < 1. ? vec3(.62, .5, .36) : k < 2. ? vec3(.45, .55, .5) : k < 3. ? vec3(.7, .62, .5) : k < 4. ? vec3(.5, .55, .66) : k < 5. ? vec3(.68, .46, .4) : vec3(.72, .68, .58); }
vec3 cloth(float n) { float k = floor(n * 6.); return k < 1. ? vec3(.82, .79, .7) : k < 2. ? vec3(.7, .2, .16) : k < 3. ? vec3(.3, .45, .62) : k < 4. ? vec3(.84, .72, .42) : k < 5. ? vec3(.42, .55, .4) : vec3(.88, .86, .82); }
// a row of goods on a shelf: q is metres from the shelf's left end and up from it. Gives their colour and how much of the spot they cover
vec4 goods(vec2 q, float type, float s, float e) {
  float wide = type < 1. ? .34 : type < 2. ? .15 : type < 3. ? .2 : .42; float id = floor(q.x / wide), r = h2(vec2(id, s)), r2 = h2(vec2(id, s + 7.)); vec2 f = vec2((fract(q.x / wide) - .5) * wide, q.y); vec3 c; float on;
  if (type < 1.) { float hh = .1 + .08 * r; on = 1. - smoothstep(1. - e * 8., 1. + e * 8., length(vec2(f.x / .145, (f.y - hh * .55) / hh))); c = mix(vec3(.72, .42, .16), vec3(.9, .68, .36), smoothstep(0., hh, f.y)) * (.8 + .4 * r); }          // loaves
  else if (type < 2.) { float hh = .2 + .14 * r; on = (1. - smoothstep(.058 - e, .058 + e, abs(f.x))) * (1. - smoothstep(hh - e, hh + e, f.y)); c = .25 + .6 * vec3(h1(r * 9.), h1(r * 17. + 2.), h1(r * 23. + 5.)); c *= f.y > hh * .3 && f.y < hh * .62 ? 1.35 : .85; }   // books, tins and packets
  else if (type < 3.) { float hh = .26 + .1 * r, w = f.y < hh * .62 ? .055 : .022; on = (1. - smoothstep(w - e, w + e, abs(f.x))) * (1. - smoothstep(hh - e, hh + e, f.y)); c = r2 < .34 ? vec3(.2, .42, .26) : r2 < .67 ? vec3(.6, .3, .1) : vec3(.35, .5, .62); if (f.y > hh * .15 && f.y < hh * .42) c = vec3(.86, .82, .7); }   // bottles
  else { float hh = .5 + .2 * r; float stem = (1. - smoothstep(.02, .02 + e, abs(f.x))) * step(f.y, hh); float a = atan(f.y - hh, f.x), rr = length(vec2(f.x, f.y - hh)); float head = 1. - smoothstep(-e, e, rr - .13 - .02 * sin(a * 7.)); float pot = (1. - smoothstep(-e, e, abs(f.x) - .1 + f.y * .15)) * step(f.y, .2); on = max(max(stem, head), pot); c = pot > .5 ? vec3(.66, .34, .2) : head > .5 ? (r2 < .3 ? vec3(.85, .2, .2) : r2 < .55 ? vec3(.95, .75, .2) : r2 < .8 ? vec3(.9, .5, .65) : vec3(.93, .92, .86)) : vec3(.2, .42, .16); }   // flowers and toys on sticks
  return vec4(c, on * step(0., q.y));
}
`;
const LOOK = `
  vec2 size = vA.xy, m = vU * size; float seed = vA.z, kind = vA.w, lit = vB.z, s1 = h1(seed), s2 = h1(seed + 1.7), s3 = h1(seed + 4.1), s4 = h1(seed + 9.3); vec2 fw2 = fwidth(m); float fw = max(fw2.x, fw2.y) + .002, near_ = 1. - smoothstep(.05, .22, fw);
  vec3 look_ = normalize(vW - cameraPosition), rt = vec3(vB.x, 0., vB.y), outw = vec3(-vB.y, 0., vB.x), dir = vec3(dot(look_, rt), look_.y, max(.12, -dot(look_, outw)));
  float glass = 1., thin = 0.; vec3 room = vec3(0.), front = vec3(0.);   // thin: cloth that the lamp behind it shines through
  float arched = 9., mark = fract(kind * 10.); if (kind < 1.5 && mark > .1 && mark < .5) { float up_ = size.x * .42, y_ = m.y - size.y + up_, r_ = size.x * .5; arched = y_ < 0. ? r_ - abs(m.x - r_) : (1. - length(vec2((m.x - r_) / r_, y_ / up_))) * up_; if (arched < 0.) discard; }   // a round top
  if (kind < 1.5) {
    bool shop = kind > .5; float deep = shop ? 2.6 : 3.2; vec2 lo = shop ? vec2(-.05, -.02) : vec2(-.6 - s1, -.85), hi = shop ? vec2(size.x + .05, size.y + .1) : vec2(size.x + .6 + s2, size.y + .6);
    vec3 t3 = vec3((mix(lo.x, hi.x, step(0., dir.x)) - m.x) / (abs(dir.x) < .001 ? .001 : dir.x), (mix(lo.y, hi.y, step(0., dir.y)) - m.y) / (abs(dir.y) < .001 ? .001 : dir.y), deep / dir.z); float t = min(t3.x, min(t3.y, t3.z)); vec3 p = vec3(m, 0.) + dir * t;
    vec3 wall = paint(s3); vec3 c;
    if (t == t3.z) { c = wall; vec2 g = p.xy - vec2(size.x * (.2 + .6 * s4), .55); float pic = step(abs(g.x), .3) * step(abs(g.y), .24); c = mix(c, s2 < .5 ? vec3(.25, .38, .45) : vec3(.55, .35, .25), pic * step(max(abs(g.x) - .25, abs(g.y) - .19), 0.)); if (pic > .5 && max(abs(g.x) - .25, abs(g.y) - .19) > 0.) c = vec3(.35, .22, .1); if (s4 > .55 && p.x < size.x * .35) { float k = floor(p.x / .07); c = mix(vec3(.3, .18, .1), .2 + .5 * vec3(h1(k), h1(k + .5), h1(k + .9)), step(.12, fract(p.y / .34)) * near_); } }
    else if (t == t3.y) c = dir.y > 0. ? vec3(.72, .7, .64) : mix(vec3(.3, .18, .09), s1 < .4 ? vec3(.45, .16, .13) : vec3(.3, .18, .09), step(.5, p.z) * step(p.z, 2.4)); else c = wall * .78;
    vec2 lp = m + dir.xy / dir.z * 1.5 - vec2(size.x * (.25 + .5 * s2), .42); float shade_ = step(abs(lp.x), .17 - lp.y * .3) * step(0., lp.y) * step(lp.y, .26); float bright = .5 + .85 / (1. + 1.2 * dot(lp, lp)); c *= mix(1., bright, .8); c = mix(c, vec3(1.7, 1.25, .75), shade_ * (shop ? 0. : 1.)); if (!shop) { c = mix(c, vec3(.16, .1, .06), step(abs(lp.x), .018) * step(-.5, lp.y) * step(lp.y, 0.)); float sofa = step(m.y + dir.y / dir.z * 2., -.05 + .12 * s4); c = mix(c, cloth(s2) * .5, sofa * step(t3.z, t + .001)); }
    room = c; float e = fw * .7;
    if (shop) { float type = floor((kind - 1.) * 10. + .5); vec2 q2 = m + dir.xy / dir.z * .95; float shelf = floor(q2.y / .56), in2 = step(shelf, 2.5) * step(0., q2.y); vec4 g2_ = goods(vec2(q2.x, q2.y - shelf * .56), mod(type + shelf, 4.), seed + shelf * 3., e); room = mix(room, mix(vec3(.55, .42, .28), vec3(.8, .74, .62), step(.04, fract(q2.y / .56))) * .7, in2); room = mix(room, g2_.rgb, g2_.a * in2); vec2 q1 = m + dir.xy / dir.z * .3; vec4 g1 = goods(vec2(q1.x + .1, q1.y * .8), type, seed + 11., e); room = mix(room, g1.rgb * 1.1, g1.a * near_ + g1.a * .5 * (1. - near_)); }
    else { // curtains, a blind or a plant on the sill
      float ww = size.x * (.14 + .16 * s1), fold = .5 + .5 * sin(m.x * 42. + 1.5 * sin(m.y * 2.)), swing_ = .05 * sin(m.y * 4. / size.y + s2 * 6.); float side_ = max(1. - smoothstep(ww + swing_ - e, ww + swing_ + e, m.x), smoothstep(size.x - ww - swing_ - e, size.x - ww - swing_ + e, m.x)), top_ = smoothstep(-e, e, m.y - size.y + .2 + .035 * abs(sin(m.x * 11.))); vec3 cl = cloth(s2) * mix(1., .72 + .4 * fold, near_); if (s2 > .34 && s2 < .5) cl *= mix(1., .86 + .28 * step(.5, fract(m.y * 9.)), near_);
      float on = s3 < .72 ? max(side_, top_) : 0.; if (s3 > .66) { float down = size.y * (.35 + .5 * s4); on = max(on, smoothstep(-e, e, m.y - down)); cl = mix(cl, vec3(.8, .76, .64) * mix(1., .85 + .2 * fract(m.y * 14.), near_), step(.72, s3)); }
      if (s4 > .7) { vec2 v = m + dir.xy / dir.z * .12 - vec2(size.x * .5, 0.); float pot = step(abs(v.x), .09) * step(v.y, .14) * step(0., v.y), leaf = step(length((v - vec2(0., .28)) * vec2(1., .9)), .14 + .05 * sin(atan(v.y - .28, v.x) * 6.)); room = mix(room, vec3(.6, .3, .18), pot); room = mix(room, vec3(.16, .3, .1), leaf * near_); }
      front = cl; glass = 1. - on; thin = on * .75; }
    // wooden bars and the edge of the sash
    vec2 n = vec2(floor(vB.w / 10.), mod(vB.w, 10.)), cell = m / size * n, away = abs(fract(cell + .5) - .5) * size / n, rim = min(min(m, size - m), vec2(arched)); float half_ = shop ? .03 : .021; float bar = max(1. - smoothstep(half_ - e, half_ + e, away.x), 1. - smoothstep(half_ - e, half_ + e, away.y)), sash = 1. - smoothstep(.055 - e, .055 + e, min(rim.x, rim.y)); if (!shop && n.y > 1.5) sash = max(sash, 1. - smoothstep(.035 - e, .035 + e, abs(m.y - size.y * .5)));
    float wood = max(bar, sash); vec3 woodc = shop ? vec3(.5, .44, .36) : vec3(.84, .82, .76); woodc *= .82 + .18 * smoothstep(0., .03, min(rim.x, rim.y)); front = mix(front, woodc, wood); glass *= 1. - wood; thin *= 1. - wood;
    float hood = smoothstep(0., .22, size.y - m.y); room *= .55 + .45 * hood; front *= .72 + .28 * hood;
  } else if (kind < 2.5) { // stained glass under a pointed arch
    vec2 q = m - vec2(size.x * .5, 0.); float r = size.x * .5, spring = size.y - size.x * .87, arch = m.y < spring ? r - abs(q.x) : size.x - length(vec2(abs(q.x) + r, m.y - spring)); vec2 g = m / vec2(.16, .22); g.x += .5 * mod(floor(g.y), 2.); vec2 id = floor(g), f = fract(g); float lead = max(1. - smoothstep(.05, .05 + fw * 6., min(f.x, 1. - f.x)), 1. - smoothstep(.05, .05 + fw * 5., min(f.y, 1. - f.y))); float r_ = h2(id + seed); vec3 c = r_ < .22 ? vec3(.75, .12, .1) : r_ < .45 ? vec3(.1, .22, .7) : r_ < .62 ? vec3(.9, .65, .15) : r_ < .8 ? vec3(.12, .5, .3) : vec3(.5, .2, .6); room = mix(c, vec3(.4, .3, .32), 1. - near_) * (1. - lead * near_ * .9); glass = smoothstep(.03, .05, arch); front = arch > -.03 ? vec3(.3, .3, .3) : vec3(.86, .84, .79); room *= 1.4;
  } else { // the dial of a clock that shows the hour of the day
    vec2 q = (vU - .5) * 2.; float r = length(q), a = atan(q.x, q.y); glass = 0.; float e = fw * 1.6 / size.x * 2.; front = r < 1. ? vec3(.93, .9, .8) : vec3(.86, .84, .79); front = mix(front, vec3(.12), smoothstep(.93 - e, .93, r) * step(r, 1.)); float tick_ = abs(fract(a / 6.28318 * 12. + .5) - .5) / 12. * 6.28318 * r; front = mix(front, vec3(.1), step(.7, r) * step(r, .87) * (1. - smoothstep(.028, .028 + e, tick_)));
    float hh = uHour * 24.; vec2 A = vec2(sin(hh / 12. * 6.28318), cos(hh / 12. * 6.28318)), B = vec2(sin(hh * 6.28318), cos(hh * 6.28318)); float da = step(0., dot(q, A)) * step(dot(q, A), .5) * (1. - smoothstep(.055, .055 + e, abs(q.x * A.y - q.y * A.x))), db = step(0., dot(q, B)) * step(dot(q, B), .76) * (1. - smoothstep(.035, .035 + e, abs(q.x * B.y - q.y * B.x))); front = mix(front, vec3(.06), max(da, db)); thin = step(r, .93) * .8;
  }
  diffuseColor.rgb = mix(front, vec3(.012, .016, .02), glass);`;
const GLOW = `#include <emissivemap_fragment>
  { vec3 warm = mix(vec3(1., .6, .27), vec3(1., .8, .52), s4); float far_ = mix(.75, 1.15, smoothstep(.5, 6., length(vViewPosition)));
    totalEmissiveRadiance += glass * room * uSkyColor * (1. - uNight) * .2;
    totalEmissiveRadiance += uNight * lit * far_ * (glass * room * (kind > 1.5 ? vec3(1.) : warm) * 1.25 + thin * front * warm * .8);
    totalEmissiveRadiance += (1. - glass) * front * uNight * vec3(.018, .024, .036); }`;

/** Lamp light on anything drawn with a standard material: the same sheet that lights the ground, fading with height. low: the ground's height, tall: how high the light reaches, moon: a little blue light everywhere */
export function lamplit(d, m, { low = 0, tall = .3, power = 1.5, moon = 1 } = {}) {
  if (m.userData.sheetL) { m.userData.sheetL.value = d.lampSheet; return m; }   // a crowd shares its materials: once is enough
  const old = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m), sheet = m.userData.sheetL = { value: d.lampSheet }, F = v => v.toFixed(3);
  m.onBeforeCompile = (s, r) => {
    old?.call(m, s, r); s.uniforms.sheetL = sheet; s.uniforms.nightL = d.ctx.uniforms.uNight;
    s.vertexShader = 'varying vec3 vToL;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 gL = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n gL = instanceMatrix * gL;\n#endif\n vToL = (modelMatrix * gL).xyz; }');
    s.fragmentShader = 'varying vec3 vToL; uniform sampler2D sheetL; uniform float nightL;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (nightL > .01) { vec3 nL = normalize((vec4(normal, 0.) * viewMatrix).xyz); vec2 atL = (vToL.xz + nL.xz * .07) / vec2(${W}., ${D}.) + .5; float upL = max(0., vToL.y - ${F(low)}) / ${F(tall)}; vec3 litL = texture2D(sheetL, atL).rgb * exp(-upL * upL) * (.7 + .3 * abs(nL.y)); totalEmissiveRadiance += diffuseColor.rgb * nightL * (litL * ${F(power)} + vec3(.035, .05, .085) * ${F(moon)} * (.6 + .4 * nL.y)); }`);
  };
  m.customProgramCacheKey = () => (key ? key() : '') + `lamplit${F(low)}${F(tall)}${F(power)}${F(moon)}`; return m;
}

/** soft light round lamps at night, one drawing for all. list: [x, y, z, size, colour?]. Those from `loose` on can be moved: call .put(i, x, y, z) and .sent() */
export function halos(group, d, list, colour = [1, .72, .4]) {
  const { T, ctx } = d, g = new T.BufferGeometry(), P = new Float32Array(list.length * 3), S = new Float32Array(list.length), K = new Float32Array(list.length * 3); list.forEach((q, i) => { P.set([q[0], q[1], q[2]], i * 3); S[i] = q[3]; K.set(q[4] || colour, i * 3); });
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('big', new T.BufferAttribute(S, 1)); g.setAttribute('tone', new T.BufferAttribute(K, 3)); const u = { uNight: ctx.uniforms.uNight, uH: { value: 800 } };
  const o = new T.Points(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute float big; attribute vec3 tone; uniform float uH, uNight; varying vec3 k; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); q.z += .012; gl_Position = projectionMatrix * q; float s = uH * projectionMatrix[1][1] * .5 * big / -q.z; gl_PointSize = clamp(s, 2., 90.); k = tone * uNight * min(1., s / 3.) * mix(1., .35, smoothstep(30., 90., s)); }', fragmentShader: 'varying vec3 k; void main() { float r = length(gl_PointCoord - .5) * 2.; float f = pow(max(0., 1. - r), 2.6); gl_FragColor = vec4(k * f * .8, 1.); }' }));
  o.frustumCulled = false; o.renderOrder = 7; o.name = 'halos'; group.add(o); d.tickers.push(() => { o.visible = u.uNight.value > .02; u.uH.value = ctx.renderer.domElement.height; });
  o.put = (i, x, y, z) => { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; }; o.sent = () => { g.attributes.position.needsUpdate = true; }; return o;
}
