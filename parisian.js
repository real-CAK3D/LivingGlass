// What makes Paris Paris at street level and after dark: tall windows with shutters and iron rails, shops and cafes with awnings,
// lamps on both sides of every street, the clipped avenues of the Champ de Mars and the fountains of the Trocadero.
import { W, D, Solid, lerp, random, hex } from './diorama.js';
import { people, plume } from './world.js';
import { Throng } from './throng.js';
import { seats } from './seine.js';

const { cos, sin, hypot, abs, PI, min, max, floor, atan2 } = Math, O = [0, 0, 0];
const IRON = hex(0x23302b);

// ---------- walls ----------
const HEAD = `
uniform sampler2D uGlow, uStreet; uniform float uMetre;
float floodlit(vec3 n) { return .78 - .62 * n.y + .26 * n.x - .16 * n.z; }   // lamps shine up at the stone from the ground, so carved figures keep their shape at night
float paIn(float v, float half_, float e) { return smoothstep(half_ + e, half_ - e, abs(v)); }
vec3 paPick(float h) { return h < .2 ? vec3(.012, .05, .032) : h < .38 ? vec3(.09, .01, .014) : h < .54 ? vec3(.012, .02, .05) : h < .7 ? vec3(.016, .016, .018) : h < .85 ? vec3(.28, .22, .13) : vec3(.12, .055, .018); }
`;
/* x runs along the wall and y up it, both in metres; the wall starts 1.6 m under the pavement */
const WALL = `
  if (k < -4.5 && k > -5.5) { float b = max(paIn((fract(aw.x / .14) - .5) * .14, .022, .004), max(paIn(aw.y - .92, .05, .004), paIn(aw.y - .1, .03, .004))); b = max(b, paIn(abs(fract(aw.x / 1.4) - .5) * 1.4 - .35, .03, .004)); if (mpp > .07) b = paIn(aw.y - .88, .09, .004); if (b < .5) discard; }   // wrought iron: only the bars are there
  if (k < -5.5 && k > -6.5) { vec2 b = vec2(aw.x / 1.7, aw.y / .82); b.x += .5 * mod(floor(b.y), 2.); vec2 f = fract(b); float j = smoothstep(0., .03, f.x) * smoothstep(0., .06, f.y); base *= mix(1., mix(.72, .95 + .1 * wgHash(floor(b)), j), close) * (.8 + .36 * wgFbm(aw * vec2(.2, .1))); }   // big dressed stones, streaked by rain
  bool paris = k > 0. && k < 100.; float paShop = 0.;
  if (paris) {
    float B = floor(k), y = aw.y - 1.6, x = aw.x, bay = 2.7, id = floor(x / bay), fx = (fract(x / bay) - .5) * bay, G = 4.4, F = 3.15, fl = y < G ? 0. : 1. + floor((y - G) / F), fy = y < G ? y : y - G - (fl - 1.) * F;
    float ex = fw.x * .6 + .008, ey = fw.y * .6 + .008, far_ = clamp(mpp * 1.1 - .45, 0., 1.), win = 0., on_ = 0., bars = 0.;
    base *= (.8 + .24 * wgFbm(aw * .16 + B)) * mix(.8, 1., smoothstep(0., 2.5, y)) * (.94 + .1 * wgNoise(vec2(x * 1.3, y * .1)));   // rain and soot
    float joint = paIn(fract(y / .46) * .46 - .23, .205, ey) , deep = y < G + F ? .34 : .13; base *= 1. - deep * (1. - joint) * close; hgt = joint * close * .7;
    if (y >= G) {                                                     // an upstairs floor: a tall window in every bay
      float up_ = paIn(fy - 1.28, 1.1, ey); win = paIn(fx, .56, ex) * up_; float trim = paIn(fx, .74, ex) * paIn(fy - 1.33, 1.3, ey) * (1. - win); base = mix(base, base * 1.22, trim * mid);
      base *= 1. - .25 * paIn(fy - 3.05, .06, ey) * mid; bars = max(paIn(fx, .045, ex), max(paIn(fy - 1.85, .035, ey), paIn(abs(fx) - .52, .04, ex))) * mid;
      float hs = wgHash(vec2(B, 4.)), leaf = hs < .55 ? paIn(abs(fx) - .87, .27, ex) * up_ * mid : 0.; float slat = .82 + .18 * smoothstep(.2, .6, fract(fy / .07)) ; base = mix(base, (hs < .3 ? vec3(.62, .62, .58) : vec3(.34, .37, .37)) * mix(.92, slat, close), leaf);
      float shut = step(.88, wgHash(vec2(id, fl) + B * 1.3)) * step(hs, .55); base = mix(base, (hs < .3 ? vec3(.6, .6, .56) : vec3(.32, .35, .35)) * mix(.92, slat, close), win * shut * mid); win *= 1. - shut * mid;
      on_ = step(wgHash(vec2(id, fl) + B * 3.7), .46) * (.55 + .6 * wgHash(vec2(id + 3., fl) + B));
    } else {                                                          // the street floor: shops in most houses, stone and a carriage door in others
      float g2 = bay * 2., gid = floor(x / g2), gx = (fract(x / g2) - .5) * g2, hs = wgHash(vec2(gid, B)); bool shop = wgHash(vec2(B, 9.)) < .74 && hs < .84;
      if (shop) { vec3 wood = paPick(wgHash(vec2(gid * 1.7, B + 2.))); float front = paIn(gx, 2.55, ex) * paIn(y - 1.85, 1.85, ey); base = mix(base, wood * (.8 + .4 * wgNoise(aw * 3.)), front); win = paIn(gx, 2.35, ex) * paIn(y - 1.72, 1.18, ey); bars = max(paIn((fract(gx / 1.17) - .5) * 1.17, .05, ex), paIn(y - 2.45, .04, ey)) * mid;
        float door = paIn(gx - 1.75, .5, ex) * paIn(y - 1.1, 1.1, ey); win = max(win, door * .9); float sign_ = paIn(gx, 2.4, ex) * paIn(y - 3.3, .26, ey); base = mix(base, wood * 1.9 + .02, sign_ * .8); paShop = 1.; on_ = step(wgHash(vec2(gid, B + 7.)), .8) * 1.15;
        lit += sign_ * paIn(gx, 1.5, ex) * step(.45, wgHash(vec2(gid, B + 3.))) * .35 * uNight; }
      else if (hs > .92) { float door = paIn(gx, 1.35, ex) * paIn(y - 1.75, 1.75, ey); base = mix(base, vec3(.014, .035, .03) * (1. + .5 * paIn(abs(gx) - .68, .5, ex)), door * step(length(vec2(gx, max(0., y - 2.15))), 1.35 + ex)); }
      else { win = paIn(fx, .55, ex) * paIn(y - 2.15, 1.1, ey); base = mix(base, base * 1.2, paIn(fx, .73, ex) * paIn(y - 2.2, 1.35, ey) * (1. - win) * mid); bars = paIn(fx, .04, ex) * mid; on_ = step(wgHash(vec2(id, 0.) + B * 3.7), .3) * .8; }
    }
    glass = mix(win * (1. - bars), y < G ? .4 : .26, far_); base = mix(base, vec3(.6, .58, .53) * (paShop > .5 ? .25 : 1.), win * bars * (1. - far_));
    float some = wgHash(floor(aw / vec2(8.1, 3.15)) + B * 1.9); lit += mix(win * (1. - bars) * on_, (y < G ? .55 : .3 * some * some + .05), far_) * uNight;
    float drape = y > G ? smoothstep(.2, .5, abs(fx)) * step(.4, wgHash(vec2(id, fl) * 1.7 + 4.)) * mid : 0.; base = mix(base, mix(vec3(.018, .024, .03), vec3(.32, .3, .27), drape * .6), glass); lit *= 1. - drape * .45;
    if (y >= G) { float rail = paIn(fx, .66, ex) * paIn(fy - .5, .47, ey), rod = max(paIn((fract(fx / .13) - .5) * .13, .017, ex), max(paIn(fy - .95, .03, ey), paIn(fy - .1, .02, ey))); rod = mix(rod, .3, smoothstep(.04, .12, fw.x)); float r_ = rail * rod * (1. - far_); base = mix(base, vec3(.012, .015, .014), r_); glass *= 1. - r_; lit *= 1. - r_; }
  } else if (walls) {`;

/** gives the scene's walls their Paris fronts, and lets the street lamps shine on everything that stands beside them */
export function dress(d, metre) {
  const T = d.T, n = 480, m = 320, H = new Float32Array(n * m * 4), Y = new Float32Array(n * m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) Y[j * n + i] = d.over(((i + .5) / n - .5) * W * .998, ((j + .5) / m - .5) * D * .998);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { let y = -9; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) y = max(y, Y[min(m - 1, max(0, j + b)) * n + min(n - 1, max(0, i + a))]); H[(j * n + i) * 4] = y; }   // the highest street close by, so a parapet counts as part of its bridge
  const street = new T.DataTexture(H, n, m, T.RGBAFormat, T.FloatType); street.needsUpdate = true; d.trash?.push(street);
  const old = d.solid.onBeforeCompile; d.solid.onBeforeCompile = (s, g) => {
    old.call(d.solid, s, g); Object.assign(s.uniforms, { uGlow: { value: d.lampSheet }, uStreet: { value: street }, uMetre: { value: metre } }); const f = s.fragmentShader, a = f.includes('if (walls) {');
    if (!a) console.warn('[paris] the walls changed, so they stay plain');
    s.fragmentShader = f.replace('vec3 wgBump(', HEAD + 'vec3 wgBump(').replace('if (walls) {', WALL).replace('if (k > 0.) totalEmissiveRadiance', `vec2 pq = vP.xz / vec2(${W}., ${D}.) + .5; float high_ = max(0., vP.y - texture2D(uStreet, pq).r) / uMetre;
          totalEmissiveRadiance += texture2D(uGlow, pq).rgb * uNight * (diffuseColor.rgb + .015) * (exp(-high_ / 4.5) * .5 + exp(-high_ / 16.) * .24) * (1. - glass * .8);
          if (k < -5.5 && k > -6.5) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .7, .4) * uNight * mix(.34, .2, clamp(high_ / 45., 0., 1.)) * floodlit(inverseTransformDirection(normal, viewMatrix));
          if (k > 0.) totalEmissiveRadiance`);
  }; d.solid.customProgramCacheKey = () => 'wg-diorama-solid5-paris'; d.solid.needsUpdate = true;
}

// ---------- lamps ----------
/** a cast-iron street lamp with a glass lantern, in metres */
export function candelabra(high = 5.4) { const s = new Solid(); s.tube(0, -.4, 0, .26, .22, .7, IRON, 8); s.tube(0, .3, 0, .2, .1, .5, IRON, 8); s.tube(0, .8, 0, .085, .06, high - 1.7, IRON, 6); s.box(0, high - 1.35, 0, .07, .06, .9, IRON); s.tube(0, high - .9, 0, .12, .16, .1, IRON, 6); s.tube(0, high - .8, 0, .16, .27, .58, hex(0xffca82), 6, -2); s.tube(0, high - .22, 0, .3, .06, .2, IRON, 6); s.tube(0, high - .02, 0, .04, .02, .14, IRON, 5); return s; }
export function streetLamps(Q) {
  const { m, roads, wet, within, close, blocked } = Q, out = [], taken = new Map(), key = (x, z) => floor(x / (14 * m)) + ',' + floor(z / (14 * m)); if (!close) return out;
  for (const r of [...roads].sort((a, b) => b.m - a.m)) {
    const park = r.c === 'path'; if (r.over || /rail|transit|motorway|track/.test(r.c)) continue; const gap = (park ? 34 : r.m > 9 ? 25 : 30) * m, off = r.w / 2 + (park ? .8 : 1.1) * m; let left = gap * .4;
    for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = hypot(b[0] - a[0], b[1] - a[1]) || 1e-9, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; while (left < l) { const f = left / l; for (const e of park || r.m < 6 ? [1] : [1, -1]) { const x = lerp(a[0], b[0], f) + nx * off * e, z = lerp(a[1], b[1], f) + nz * off * e; if (!within(x, z, .06) || wet(x, z) || blocked(x, z)) continue; const [i0, j0] = key(x, z).split(',').map(Number); let near = false; for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (const o of taken.get(i0 + p + ',' + (j0 + q)) || []) if (hypot(o[0] - x, o[1] - z) < 12 * m) near = true; if (near) continue; const c = key(x, z); taken.has(c) ? taken.get(c).push([x, z]) : taken.set(c, [[x, z]]); out.push([x, z]); } left += gap; } left -= l; }
  }
  return out;
}
/** the light on the ground: a pool under every lamp, a glow from the shops, gold round the tower */
export function glow(l, w, h, Q) {
  const X = x => (x / W + .5) * w, Z = z => (z / D + .5) * h, k = w / W * Q.m, dab = (x, z, r, c, a) => { const g = l.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(.35, `rgba(${c},${a * .45})`); g.addColorStop(1, `rgba(${c},0)`); l.fillStyle = g; l.fillRect(X(x) - r, Z(z) - r, r * 2, r * 2); };
  l.save(); l.lineCap = l.lineJoin = 'round';
  if (!Q.close) for (const [wide, a] of [[34, .1], [18, .22]]) for (const r of Q.roads) { if (/path|rail|transit/.test(r.c)) continue; l.strokeStyle = `rgba(255,176,96,${a * (r.m > 9 ? 1.5 : 1)})`; l.lineWidth = max(1, wide * k); l.beginPath(); r.pts.forEach(([x, z], i) => l[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); l.stroke(); }
  else for (const b of Q.houses || []) { l.strokeStyle = 'rgba(255,168,88,.1)'; l.lineWidth = 9 * k; l.beginPath(); b.forEach(([x, z], i) => l[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); l.closePath(); l.stroke(); }
  for (const [x, z] of Q.lit || []) dab(x, z, max(3, 15 * k), '255,182,104', .85);
  if (Q.size === 'block') dab(...Q.arc, 60 * k, '255,190,110', .5); if (Q.within(...Q.tower)) { dab(...Q.tower, 170 * k, '255,160,60', .5); }
  l.restore();
}

// ---------- shops and cafes ----------
/** awnings along the streets, and a few cafes with tables on the pavement. Call when the houses stand and the streets are known */
export function terraces(Q) {
  const { m, up, solids, houses, blocked, ground, nearest, close, size } = Q, rnd = random(404), cafes = Q.cafes = []; if (!close) return; let left = size === 'block' ? 900 : 700; const most = size === 'block' ? 9 : 14, cloth = [0x7c1f22, 0x1f4a36, 0x23345a, 0xb9a878, 0x8c3a1c, 0x2a2a2c].map(hex);
  const edges = []; for (const ring of houses) { for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], l = hypot(b[0] - a[0], b[1] - a[1]); if (l > 7 * m) edges.push({ a, b, l, ring }); } } edges.sort((p, q) => hypot(...p.a) - hypot(...q.a));
  for (const { a, b, l, ring } of edges) {
    if (left <= 0) break; const t = atan2(b[1] - a[1], b[0] - a[0]), c = cos(t), s = sin(t), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let o = null; for (const e of [1, -1]) { const p = [mid[0] - s * e * 3 * m, mid[1] + c * e * 3 * m]; if (!blocked(...p) && !inRing(p, ring)) o = e; } if (!o) continue;
    const road = nearest(...mid, r => r.cars); if (!road || road.d > road.w / 2 + (size === 'block' ? 30 : 14) * m || ((road.x - mid[0]) * -s + (road.z - mid[1]) * c) * o < 0) continue; const walk = (road.d - road.w / 2) / m, at = (u, v) => [a[0] + c * u - s * o * v, a[1] + s * u + c * o * v];
    const cafe = cafes.length < most && l > 11 * m && walk > 3.4 && !cafes.some(q => hypot(q.x - mid[0], q.z - mid[1]) < (size === 'block' ? 55 : 80) * m) && Q.within(...mid, .25);
    const col = cloth[floor(rnd() * cloth.length)], step = 5.4 * m, y = max(ground(...at(l * .2, 1.5 * m)), ground(...at(l * .8, 1.5 * m)));
    for (let u = .6 * m; u + 4.6 * m < l; u += step) { if (!cafe && rnd() < .42) continue; left--; const deep = (cafe ? 2 : 1.35) * m, P = (q, v, h) => { const p = at(q, v); return [p[0], y + h * up, p[1]]; }, tint = cafe ? col : cloth[floor(rnd() * cloth.length)], u1 = u + 4.6 * m, flip = o < 0, Qd = (...q) => solids.quad(...(flip ? q.reverse() : q), tint, O, O, O, O);
      Qd(P(u, .04 * m, 3.35), P(u, deep, 2.7), P(u1, deep, 2.7), P(u1, .04 * m, 3.35)); Qd(P(u, deep, 2.7), P(u, deep, 2.42), P(u1, deep, 2.42), P(u1, deep, 2.7)); }
    if (cafe) { const list = []; for (let u = 1.2 * m; u < l - 1 * m; u += 1.75 * m) for (const v of walk > 5 ? [.95, 2.5] : [1.05]) { if (rnd() < .12) continue; const [x, z] = at(u, v * m); if (Q.within(x, z, .08) && !blocked(x, z)) list.push([x, z]); } if (list.length > 3) cafes.push({ x: mid[0], z: mid[1], t, out: [-s * o, c * o], tables: list }); }
  }
}
const inRing = (p, r) => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; return q; };
function cafeLife(group, d, Q) {
  const { m, cafes, blocked, onRoad } = Q; if (!cafes?.length) return []; const rnd = random(77), sets = [], folk = []; seats();
  for (const c of cafes) for (const [x, z] of c.tables) { const y = d.height(x, z), turn = atan2(c.out[0], c.out[1]) + (rnd() - .5) * .3, along = [cos(c.t), sin(c.t)]; sets.push([x, y, z, m, turn]);
    for (const e of [-1, 1]) if (rnd() < .62) folk.push({ kind: floor(rnd() * 18), x: x + along[0] * .55 * m * e, z: z + along[1] * .55 * m * e, y, tall: 1.7 * m * (.93 + rnd() * .13), turn: atan2(-along[0] * e, -along[1] * e) + (rnd() - .5) * .4, act: rnd() < .5 ? 'chairtalk' : 'chair', fixed: true }); }
  for (const c of cafes) { const x = c.x + c.out[0] * 3.3 * m, z = c.z + c.out[1] * 3.3 * m; if (!blocked(x, z) && !onRoad(x, z, .5)) folk.push({ kind: 4, x, z, y: d.height(x, z), tall: 1.78 * m, turn: atan2(-c.out[0], -c.out[1]), fixed: true, waiter: true }); }
  const s = new Solid(), top = hex(0xc9c2b2), cane = hex(0x9a6b3c), red = hex(0x6e2f22); s.tube(0, .7, 0, .33, .33, .04, top, 12); s.tube(0, 0, 0, .035, .035, .7, IRON, 6); s.tube(0, 0, 0, .24, .2, .04, IRON, 8); s.tube(.1, .74, .05, .035, .04, .1, hex(0xe8e4da), 6); s.tube(-.12, .74, -.06, .03, .035, .16, hex(0x8a3d1c), 6); for (const e of [-1, 1]) { s.box(e * .72, .42, 0, .42, .05, .42, cane); s.box(e * .93, .46, 0, .05, .46, .42, red); for (const a of [-.17, .17]) for (const b of [-.17, .17]) s.box(e * .72 + a, 0, b, .035, .42, .035, cane); }
  const o = d.repeat(s, sets, q => { q.castShadow = q.receiveShadow = true; q.frustumCulled = false; group.add(q); return q; }); if (o) o.name = 'cafes';
  return folk;
}
/** everybody who sits, stands or takes pictures is one crowd, and it only throws shadows when somebody is near enough to see them */
function gather(group, d, folk, gone, m) {
  if (!folk.length) return; const crowd = new Throng(group, d, folk, { seed: 61 }); if (!crowd.ok) return; const eye = d.ctx.cameraRig;
  d.tickers.push(dt => { const near = !eye?.goal || eye.goal.radius < 420 * m; for (const q of crowd.sets) q.o.castShadow = near; gone(); crowd.tick(min(dt, .1)); });
}

// ---------- the gardens on either side of the tower ----------
const A = [.7156, .6985];                                              // the great axis: from the Trocadero over the bridge, under the tower and down the Champ de Mars
/** the tower's own turn in the glass: its sides stand square to the axis */
export const TURN = PI / 2 - atan2(A[1], A[0]);
export const axis = Q => { const [x, z] = Q.tower, m = Q.m; return { at: (s, o) => [x + (A[0] * s - A[1] * o) * m, z + (A[1] * s + A[0] * o) * m], of: (X, Z) => { const a = (X - x) / m, b = (Z - z) / m; return [a * A[0] + b * A[1], -a * A[1] + b * A[0]]; } }; };
/** the aquarium of the Trocadero lies under the gardens and its fountain, but the map draws it like any other house */
export const sunken = Q => { const a = axis(Q); for (const l of [Q.builds, Q.pieces]) for (let i = l.length; i--;) if (l[i].ring.every(p => { const [s, o] = a.of(...p); return s < -405 && s > -530 && abs(o) < 45; }) && !l[i].h) l.splice(i, 1);
  const small = b => { let t = 0; b.ring.forEach((p, i) => { const q = b.ring[(i + 1) % b.ring.length]; t += p[0] * q[1] - q[0] * p[1]; }); return abs(t) / 2 < 90 * Q.m * Q.m; };
  for (const b of Q.builds) if ((!b.h || b.h > 8 && small(b)) && b.ring.every(p => { const [s, o] = a.of(...p); return s > -540 && s < 480 && abs(o) < 105; })) { b.h = 3.8; b.look.shape = ''; } };   // kiosks, ticket offices and boat houses of the gardens: one floor, not a house of six
export function gardenPaint(g, w, h, Q) {
  if (Q.size === 'block') return; const a = axis(Q), P = (s, o) => { const [x, z] = a.at(s, o); return [(x / W + .5) * w, (z / D + .5) * h]; }, rect = (s0, s1, o0, o1) => { g.beginPath(); [[s0, o0], [s1, o0], [s1, o1], [s0, o1]].forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...P(...q))); g.closePath(); g.fill(); }, end = Q.size === 'town' ? 800 : 480;
  g.save(); g.fillStyle = '#b3a486'; rect(96, end, -60, 60); g.fillStyle = '#aca08b'; g.beginPath(); g.arc(...P(0, 0), 88 * Q.m * w / W, 0, PI * 2); g.fill(); rect(-150, -40, -20, 20);
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (let s = 104; s < end; s += 122) { rect(s, min(end, s + 108), -22, 22); for (const e of [-1, 1]) rect(s, min(end, s + 108), e * 60 - 7, e * 60 + 7); } rect(-490, -300, -30, 30); g.restore();
  g.fillStyle = '#b3a486'; for (const e of [-1, 1]) rect(-490, -300, e * 20 - 3, e * 20 + 3); g.fillStyle = '#c2b9a6'; rect(-524, -400, -16, 16); g.fillStyle = '#3d6b73'; rect(-522, -403, -13, 13);
}
/** rows of plane trees along the lawns */
export function gardenTrees(Q) {
  const out = []; if (Q.size === 'block') return out; const a = axis(Q), rnd = random(18), end = Q.size === 'town' ? 780 : 480, gap = Q.size === 'town' ? 13 : 7.6; for (const o of [31, 39, 47]) for (const e of [-1, 1]) for (let s = 110; s < end; s += gap) { const [x, z] = a.at(s, o * e); if (Q.within(x, z, .06) && Q.free(x, z) && !Q.onRoad(x, z, 2.5)) out.push([x, z, (o < 35 ? 9.4 : 11.2) * Q.m * (.97 + rnd() * .06), 1, rnd()]); }
  for (const e of [-1, 1]) for (let s = -480; s < -300; s += 9) { const [x, z] = a.at(s, 36 * e); if (Q.within(x, z, .06) && Q.free(x, z) && !Q.onRoad(x, z, 3)) out.push([x, z, 9.5 * Q.m, 1, rnd()]); } return out;
}
/** round the Arc de Triomphe: one ring of trees outside the roundabout, and a row on each side of the twelve avenues */
export function starTrees(Q) {
  const out = [], { m, roads, free } = Q, rnd = random(12), [X, Z] = Q.arc, put = (x, z, h) => { if (Q.within(x, z, .1) && free(x, z) && !Q.onRoad(x, z, 1.6) && !out.some(t => hypot(t[0] - x, t[1] - z) < 6 * m)) out.push([x, z, h * m * (.94 + rnd() * .12), 1, rnd()]); };
  for (let i = 0; i < 76; i++) { const a = i / 76 * 2 * PI; put(X + cos(a) * 98 * m, Z + sin(a) * 98 * m, 9.5); }
  for (const r of roads) if (/primary|secondary|tertiary/.test(r.c) && !r.star) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (let q = 0; q < l; q += 9 * m) for (const e of [-1, 1]) { const o = e * (r.w / 2 + 4.4 * m), x = lerp(a[0], b[0], q / l) + nx * o, z = lerp(a[1], b[1], q / l) + nz * o; if (hypot(x - X, z - Z) > 104 * m) put(x, z, 10.5); } }
  return out;
}
/** paving under the tables of the cafes, where the map has only grass */
export function cafePaint(g, w, h, Q) { const k = Q.m * w / W; g.fillStyle = '#a39d92'; g.beginPath(); for (const c of Q.cafes || []) for (const [x, z] of c.tables) { const u = (x / W + .5) * w, v = (z / D + .5) * h; g.moveTo(u + 4.2 * k, v); g.arc(u, v, 4.2 * k, 0, 7); } g.fill(); }
/** the stone star under the Arc, and the cobbles round it */
export function starPaint(g, w, h, Q) {
  if (Q.size !== 'block') return; const k = Q.m * w / W, x = (Q.arc[0] / W + .5) * w, z = (Q.arc[1] / D + .5) * h; g.save(); g.translate(x, z); g.fillStyle = '#9a9486'; g.beginPath(); g.arc(0, 0, 51 * k, 0, 7); g.fill(); g.strokeStyle = '#c4bba6'; g.lineWidth = 1.1 * k; for (const r of [49, 38, 30]) { g.beginPath(); g.arc(0, 0, r * k, 0, 7); g.stroke(); } g.beginPath(); for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * 2 * PI + .22, r = i % 2 ? 48 : 31; g[i ? 'lineTo' : 'moveTo'](cos(a) * r * k, sin(a) * r * k); } g.closePath(); g.stroke(); g.restore();
}
export const gardenClear = (Q, x, z) => { const [s, o] = axis(Q).of(x, z); return hypot(s, o) < 90 || s > 80 && s < 800 && abs(o) < 68 || s < -285 && s > -500 && abs(o) < 34 || s < -80 && s > -290 && abs(o) < 26; };

export function life(group, d, Q) {
  const { m } = Q, tall = 1.7 * m, seated = cafeLife(group, d, Q) || [], sitting = [...seated], aboard = Q.aboard || [], night = d.ctx.uniforms.uNight, wet = () => (d.ctx.world.rainfall || 0) > .15, sit = () => { const out = wet() ? .12 : 1 - .25 * night.value; sitting.forEach((p, i) => { p.gone = (i * .618) % 1 > out; }); };
  if (Q.size === 'town') return gather(group, d, [...sitting, ...aboard], sit, m); const rnd = random(5);
  // walkers on every bridge, on the pavements
  const ways = []; for (const b of Q.decks || []) if (!b.rails) for (const e of b.road ? [-1, 1] : [0]) { const off = e ? e * (b.w / 2 + (e < 0 ? abs(b.road[0]) : b.road[1])) / 2 : 0, l = b.pts.map((p, i) => [p[0] + b.side[i][0] * off, p[1] + b.side[i][1] * off]).filter(p => abs(p[0]) < 5.9 && abs(p[1]) < 3.9); if (l.length > 4) ways.push(l); }
  const walkers = (ways, n) => ways.length && people(group, d, { ways, n, tall, wide: 1.4 * m, seed: 91, ground: (x, z) => d.over(x, z), when: () => (wet() ? .25 : 1) * (1 - .45 * night.value) });
  if (Q.size !== 'area') { walkers(ways, 56); return gather(group, d, [...sitting, ...aboard], sit, m); } const a = axis(Q), here = (s, o) => a.at(s, o), ok = p => Q.within(...p, .1);
  const paths = [26, -26, 54, -54].map(o => [110, 200, 290, 380, 430].map(s => here(s, o)).filter(ok)).filter(l => l.length > 1); walkers([...ways, ...paths, ...paths, [here(-60, -30), here(0, -8), here(60, 0), here(100, 8)], [here(-60, 32), here(0, 6), here(100, -14)]], 130);
  // picnics on the lawn, and people under the tower taking its picture
  const rugs = [], folk = [], cloth = new Solid(); cloth.box(0, 0, 0, 2.2, .03, 1.9, hex(0x8d2f2a)); for (let i = 0; i < 4; i++) cloth.box(-.83 + i * .55, .031, 0, .16, .004, 1.9, hex(0xd9d2c2)); cloth.box(.5, .03, .3, .4, .22, .28, hex(0x9a6b3c)); cloth.tube(-.1, .03, -.2, .045, .045, .24, hex(0x1f4a2e), 6);
  for (let i = 0; i < 26; i++) { const p = here(112 + rnd() * 320, (rnd() - .5) * 38); if (!ok(p) || Q.onRoad(...p, 4) || rugs.some(q => hypot(q[0] - p[0], q[2] - p[1]) < 6 * m)) continue; const y = d.height(...p), t = rnd() * 6.28; rugs.push([p[0], y + .004, p[1], m, t]); for (let k = 0, n = 2 + floor(rnd() * 3); k < n; k++) { const b = k / n * 6.283 + rnd(), r = .85 * m; folk.push({ kind: floor(rnd() * 18), x: p[0] + cos(b) * r, z: p[1] + sin(b) * r, y: y + .003, tall: tall * (.93 + rnd() * .13), turn: atan2(-cos(b), -sin(b)), act: rnd() < .5 ? 'rugtalk' : 'rug', fixed: true, rug: true }); } }
  for (let i = 0; i < 46; i++) { const back = i % 3 === 0, p = back ? here(-262 - rnd() * 30, (rnd() - .5) * 26) : here(98 + rnd() * 26, (rnd() - .5) * 90); if (!ok(p) || Q.wet(...p) || Q.blocked(...p) || Q.onRoad(...p, .8)) continue; folk.push({ kind: floor(rnd() * 18), x: p[0], z: p[1], y: d.over(...p), tall: tall * (.93 + rnd() * .13), turn: atan2(Q.tower[0] - p[0], Q.tower[1] - p[1]) + (rnd() < .3 ? PI : 0) + (rnd() - .5) * .5, act: rnd() < .55 ? 'photo' : 'gaze', fixed: true }); }
  // a few visitors looking out from the first two floors of the tower
  { const [x, z] = Q.tower, y = d.height(x, z), c = cos(TURN), s = sin(TURN); for (let i = 0; i < 30; i++) { const low = i < 18, f = i % 4, out = low ? 33.2 : 19.3, u = (rnd() - .5) * (low ? 28 : 26), [a0, b0] = [[u, out], [out, u], [u, -out], [-out, u]][f]; folk.push({ kind: floor(rnd() * 18), x: x + (a0 * c + b0 * s) * m, z: z + (-a0 * s + b0 * c) * m, y: y + (low ? 58.1 : 116.1) * Q.up, tall: tall * (.93 + rnd() * .13), turn: [0, PI / 2, PI, -PI / 2][f] + TURN + (rnd() - .5) * .7, act: ['gaze', 'photo', 'rest', 'point'][floor(rnd() * 4)], fixed: true }); } }
  seats(); const rug = d.repeat(cloth, rugs, q => { q.receiveShadow = true; q.frustumCulled = false; group.add(q); return q; }), all = [...sitting, ...folk, ...aboard]; gather(group, d, all, () => { sit(); const n = night.value, cold = (d.ctx.world.temperature ?? 60) < 45; if (rug) rug.visible = n < .4 && !wet() && !cold; folk.forEach((p, i) => { p.gone = p.rug ? n > .4 || wet() || cold : (i * .618) % 1 > (wet() ? .2 : 1 - .4 * n); }); }, m);
  // the fountains of the Trocadero: a long basin with jets along both sides
  const jets = []; for (let s = -516; s < -406; s += 9) for (const e of [-1, 1]) { const p = here(s, e * 9); if (ok(p)) jets.push([p[0], d.height(...p) + .01, p[1]]); } if (jets.length) { plume(group, d, { at: jets, n: 520, up: 7 * m, wide: 5 * m, size: .02, fall: 1, speed: .55, color: [.9, .95, 1], alpha: .5, drift: .05, on: () => (d.ctx.world.temperature ?? 60) < 34 ? 0 : 1 }); }
}
/** the basin's stone rim, built with the rest of the stone */
export function basin(Q) { if (Q.size !== 'area') return; const a = axis(Q), stone = hex(0xb9ae98), y = s => Q.ground(...a.at(s, 0)); for (const [s, o, l, w] of [[-462, 13.4, 118, 1], [-462, -13.4, 118, 1], [-402.6, 0, 1, 27.8]]) { const p = a.at(s, o); if (Q.within(...p, 0)) for (let i = 0; i < (l > 9 ? 10 : 1); i++) { const q = l > 9 ? a.at(s - l / 2 + (i + .5) * l / 10, o) : p, k = l > 9 ? s - l / 2 + (i + .5) * l / 10 : s; if (Q.within(...q, .05)) Q.solids.box(q[0], y(k) - .03, q[1], (l > 9 ? l / 10 : l) * Q.m, .03 + .55 * Q.up, w * Q.m, stone, atan2(A[1], A[0])); } } }
