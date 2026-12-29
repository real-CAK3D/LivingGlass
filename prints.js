// Ground that remembers: whatever walks, slides or rolls over snow, sand or loose dirt leaves its mark and throws some of it up. Fresh snow, rain and wind wear the marks away.
import { clamp } from './diorama.js';
export const MARK = { shoe: 0, paw: 1, hoof: 2, groove: 3, edge: 4, tyre: 5, drag: 6, bird: 7, dot: 8, claw: 9, pad: 10, scuff: 11, bare: 12 };
/** how each kind of creature walks, in metres: feet, length of a step, half the width between feet, size of a print, and how far apart fore and hind feet are */
export const GAITS = {
  person: { kind: 'shoe', step: .72, wide: .11, l: .3, w: .115 }, barefoot: { kind: 'bare', step: .68, wide: .11, l: .26, w: .1 }, dog: { kind: 'paw', step: .42, wide: .09, l: .085, w: .075, four: .62 }, cat: { kind: 'paw', step: .3, wide: .045, l: .04, w: .038, four: .32 }, bigcat: { kind: 'paw', step: .8, wide: .13, l: .14, w: .14, four: 1 }, cow: { kind: 'hoof', step: .75, wide: .2, l: .13, w: .11, four: 1.35 }, sheep: { kind: 'hoof', step: .42, wide: .11, l: .065, w: .05, four: .65 }, deer: { kind: 'hoof', step: .75, wide: .11, l: .085, w: .06, four: 1.1 }, moose: { kind: 'hoof', step: 1.05, wide: .19, l: .16, w: .12, four: 1.5 }, camel: { kind: 'pad', step: 1.15, wide: .24, l: .2, w: .18, four: 1.5 }, elephant: { kind: 'pad', step: 1.4, wide: .42, l: .46, w: .42, four: 2 }, bird: { kind: 'bird', step: .12, wide: .03, l: .07, w: .07 }, penguin: { kind: 'bird', step: .16, wide: .07, l: .1, w: .09 },
};
const SPOTS = 520;
export class Prints {
  /** soft(x, z): how loose the bare ground is, 0 to 1; tint: colour of what flies up from it */
  constructor(d, more) {
    const s = d.desc, loose = { desert: 1, scorpions: 1, spiders: .7, snakes: .85 }[s.name] ?? (s.sand ? 1 : s.strata ? .75 : 0), { soft = loose && ((x, z) => loose * (s.bare ? s.bare(x, z) : 1)), tint = s.name === 'spiders' ? '#5d4631' : s.strata && s.name !== 'desert' ? '#b5683f' : '#c8a874' } = more || {};
    const { ctx, T } = d; Object.assign(this, { d, T, soft: typeof soft === 'function' ? soft : () => soft, loose: typeof soft === 'function' || soft > 0, n: ctx.quality.pick(2000, 4500, 7000), next: 0, who: new Map(), age: { value: 0 }, m: d.unit || d.desc.unit });
    const g = new T.InstancedBufferGeometry(), q = [], ix = [], K = 3; for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++) q.push(i / K * 2 - 1, 0, j / K * 2 - 1); for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i; ix.push(a, a + K + 1, a + 1, a + 1, a + K + 1, a + K + 2); } g.setAttribute('position', new T.Float32BufferAttribute(q, 3)); g.setIndex(ix);
    this.at = ['aA', 'aB', 'aC'].map(k => { /* only what is new goes to the graphics card */ const a = new T.InstancedBufferAttribute(new Float32Array(this.n * 4), 4); a.setUsage(35048); g.setAttribute(k, a); return a; }); g.instanceCount = 0; this.g = g;
    const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide,
      uniforms: { ...ctx.uniforms, uLift: { value: d.lift }, uAge: this.age, uEps: { value: this.m * .012 } },
      vertexShader: ctx.GLSL_COMMON + `
attribute vec4 aA, aB, aC; uniform float uLift, uAge, uEps; varying vec2 q; varying vec4 vA; varying vec2 vW; varying vec4 vC; varying vec2 vS;
void main() { vec2 dir = vec2(cos(aB.x), sin(aB.x)), p = position.x * aB.y * dir + position.z * aB.z * vec2(-dir.y, dir.x); vec2 xz = aA.xz + p; float ny = inversesqrt(1. + dot(aC.xy, aC.xy)), snow = groundAt(xz).x;
  float y = aA.y + dot(aC.xy, p) + min(snow, 1.2) * uLift * (.3 + .7 * smoothstep(.45, .9, ny)) + uEps; float old = (uAge - aA.w) / aC.w; q = position.xz; vA = vec4(aB.w, clamp(1. - smoothstep(.55, 1., old), 0., 1.), aB.x, aC.z); vC = vec4(aC.xy, snow, 0.); vS = vec2(aB.y, aB.z); vW = xz; if (old > 1.) y = -99.;
  gl_Position = projectionMatrix * viewMatrix * vec4(xz.x, y, xz.y, 1.); }`,
      fragmentShader: ctx.GLSL_COMMON + `
varying vec2 q; varying vec4 vA; varying vec2 vW; varying vec4 vC; varying vec2 vS;
float hit(vec2 p, vec2 c, vec2 r) { return length((p - c) / r) - 1.; }                       // below 0: inside
float shape(vec2 p) { int k = int(vA.x + .5); p *= 1.32;
  if (k == 0) return min(hit(p, vec2(.36, .02), vec2(.62, .82)), hit(p, vec2(-.62, 0.), vec2(.38, .6)));
  if (k == 12) { float a = min(hit(p, vec2(.22, 0.), vec2(.42, .78)), min(hit(p, vec2(-.62, 0.), vec2(.36, .52)), hit(p, vec2(-.2, .3), vec2(.5, .3)))); for (int i = 0; i < 5; i++) { float f = float(i); a = min(a, hit(p, vec2(.8 - f * f * .018, .55 - f * .3), vec2(.15, .15))); } return a; }
  if (k == 1) { float a = hit(p, vec2(-.32, 0.), vec2(.5, .6)); a = min(a, hit(p, vec2(.35, -.7), vec2(.3, .22))); a = min(a, hit(p, vec2(.35, .7), vec2(.3, .22))); a = min(a, hit(p, vec2(.72, -.27), vec2(.3, .22))); return min(a, hit(p, vec2(.72, .27), vec2(.3, .22))); }
  if (k == 2) { p.y = abs(p.y); return hit(p, vec2(.0, .44 - .12 * p.x), vec2(.98, .38)); }
  if (k == 3) return max(abs(p.y) * 1.5 - .75, abs(p.x) - 1.4);
  if (k == 4) return max(abs(p.y) - .95, abs(p.x) - 1.4) + .25 * wgNoise(vW / vS.y * 1.7);
  if (k == 5) { float t = abs(fract(p.x * 3.5 + abs(p.y) * .8) - .5); return max(max(abs(p.y) - .95, abs(p.x) - 1.4), .22 - t); }
  if (k == 6) return abs(p.y) - .7;
  if (k == 7) { float a = 9.; for (int i = -1; i < 3; i++) { float f = i == 2 ? 3.14 : float(i) * .62; vec2 u = vec2(cos(f), sin(f)); float t = clamp(dot(p + vec2(.3, 0.), u), 0., i == 2 ? .5 : 1.25); a = min(a, length(p + vec2(.3, 0.) - u * t) / .13 - 1.); } return a; }
  if (k == 8) return hit(p, vec2(0.), vec2(.75));
  if (k == 9) { float a = hit(p, vec2(-.3, 0.), vec2(.34)); for (int i = 0; i < 5; i++) { float f = (float(i) - 2.) * .58; vec2 u = vec2(cos(f), sin(f)); float t = clamp(dot(p + vec2(.3, 0.), u), 0., 1.05); a = min(a, length(p + vec2(.3, 0.) - u * t) / .1 - 1.); } return a; }
  if (k == 10) return hit(p, vec2(0.), vec2(1., .95));
  return hit(p, vec2(0.), vec2(1.)) + .7 * (wgNoise(vW / vS.x * 2.3) - .35) + .4 * (wgNoise(vW / vS.x * 7.) - .5); }
float relief(vec2 p) { float s = shape(p); return -smoothstep(.22, -.28, s) + .42 * smoothstep(.0, .2, s) * smoothstep(.62, .2, s); }   // pressed in, with a raised rim
void main() {
  float snow = smoothstep(.015, .14, vC.z), on = max(snow, vA.w) * vA.y; if (on < .01) discard; int kind = int(vA.x + .5); vec2 e = vec2(.07, 0.); float h = relief(q), hx = relief(q + e.xy) - relief(q - e.xy), hz = relief(q + e.yx) - relief(q - e.yx); bool flow = kind == 3 || kind == 4 || kind == 5 || kind == 6; if (kind == 3 || kind == 4 || kind == 6) hx = 0.;
  float ends = flow ? smoothstep(1., .86, abs(q.x)) : smoothstep(1., .88, max(abs(q.x), abs(q.y))), c = cos(vA.z), s = sin(vA.z); vec2 g = vec2(hx * c - hz * s, hx * s + hz * c) * (kind == 11 ? 1.1 : 2.1); vec3 n0 = normalize(vec3(-vC.x, 1., -vC.y)), n = normalize(vec3(-vC.x - g.x, 1., -vC.y - g.y)); vec3 L = normalize(uLightDir);
  float shade = (dot(n, L) - max(dot(n0, L), .05)), deep = max(0., -h); shade = clamp(shade, -.7, .5); vec3 dark = mix(vec3(.0), vec3(.05, .09, .19) * dot(uSkyColor + .15, vec3(.33)), snow); float a = clamp(max(0., -shade) * .95 + deep * mix(.34, .17, snow), 0., .8) * on * ends; vec3 glow = max(0., shade) * mix(vec3(.5, .42, .32), vec3(.62, .66, .74), snow) * min(vec3(1.), uLightColor * .5) * (1. - uNight * .8) * on * ends;
  gl_FragColor = vec4(dark * a + glow, a + dot(glow, vec3(.33)) * .3); }` });
    this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.name = 'prints'; d.group.add(this.mesh);
    // what flies up
    const pg = new T.BufferGeometry(); this.pos = new Float32Array(SPOTS * 3); this.look = new Float32Array(SPOTS * 4); this.fly = Array.from({ length: SPOTS }, () => ({ t: 1, v: [0, 0, 0], life: 1 })); this.spot = 0; pg.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(35048)); pg.setAttribute('look', new T.BufferAttribute(this.look, 4).setUsage(35048)); this.pg = pg; const tc = new T.Color(tint);
    this.puffs = new T.Points(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...ctx.uniforms, uH: this.tall = { value: 800 }, uTint: { value: new T.Vector3(tc.r, tc.g, tc.b) } }, vertexShader: 'attribute vec4 look; uniform float uH; varying vec3 v; void main(){ v = look.yzw; vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = clamp(uH * look.x / -q.z, 0., 60.); }', fragmentShader: 'uniform vec3 uTint, uLightColor, uSkyColor; uniform float uNight; varying vec3 v; void main(){ float r = length(gl_PointCoord - .5) * 2., a = v.x * smoothstep(1., .25, r); if (a < .01) discard; vec3 c = mix(uTint, vec3(.93, .96, 1.), v.y) * (min(vec3(1.), uLightColor * .34 + uSkyColor * .4 + .12)) * mix(1., .42, uNight); gl_FragColor = vec4(c, a); }' })); this.puffs.frustumCulled = false; this.puffs.renderOrder = 6; d.group.add(this.puffs); this.any = false;
  }
  snow(x, z) { return this.d.ctx.fields.snowAt(clamp(x, -5.9, 5.9), clamp(z, -3.9, 3.9)); }
  /** leaves one mark; l and w are its full length and width in glass units */
  stamp(kind, x, z, turn, l, w, { life = 240, force = false } = {}) {
    if (Math.abs(x) > 5.93 || Math.abs(z) > 3.93) return false; const { d } = this, cam = d.ctx.camera.position; if (w < Math.hypot(x - cam.x, z - cam.z, cam.y - 1) * .0011 && !force) return false; const soft = this.soft(x, z), snow = this.snow(x, z); if (!force && snow < .02 && soft < .05) return false; if (d.wetAt?.(x, z) && !(d.ctx.fields.lakeFrozen > .5 && snow > .02)) return false;
    const i = this.next, e = Math.max(l, .012) * .6, y = d.height(x, z), gx = clamp((d.height(x + e, z) - d.height(x - e, z)) / (2 * e), -3, 3), gz = clamp((d.height(x, z + e) - d.height(x, z - e)) / (2 * e), -3, 3); this.next = (i + 1) % this.n; this.g.instanceCount = Math.max(this.g.instanceCount, i + 1);
    const S = kind === 'groove' || kind === 'edge' || kind === 'tyre' || kind === 'drag' ? .5 : .66; this.at[0].setXYZW(i, x, y, z, this.age.value); this.at[1].setXYZW(i, turn, l * S, w * .66, MARK[kind]); this.at[2].setXYZW(i, gx, gz, soft, life); for (const a of this.at) { a.addUpdateRange?.(i * 4, 4); a.needsUpdate = true; } return true;
  }
  /** a walker, told where it is every frame; g is a gait, size how much bigger than life, in glass units per metre */
  walk(id, x, z, turn, g, size = this.m, more = {}) {
    let w = this.who.get(id); if (!w) this.who.set(id, w = { x, z, n: 0 }); const dx = x - w.x, dz = z - w.z, gone = Math.hypot(dx, dz), step = g.step * size; if (gone < step) return; if (gone > step * 5) { w.x = x; w.z = z; return; }
    const n = Math.min(4, Math.floor(gone / step)), way = Math.atan2(dz, dx), back = Math.abs(Math.atan2(Math.sin(way - turn), Math.cos(way - turn))) > 2; if (back && !more.back) turn = way; const s = Math.sin(turn), c = Math.cos(turn); for (let k = 1; k <= n; k++) { const X = w.x + dx / gone * step * k, Z = w.z + dz / gone * step * k, e = w.n++ % 2 ? 1 : -1, o = g.wide * size * e, wob = (Math.random() - .5) * .14; const did = this.stamp(g.kind, X - s * o, Z + c * o, turn + wob + e * .07, g.l * size, g.w * size, more); if (g.four) this.stamp(g.kind, X - c * g.four * size + s * o * .9, Z - s * g.four * size - c * o * .9, turn - wob, g.l * size * .94, g.w * size * .94, more); if (did && more.puff !== 0) this.puff(X - s * o, Z + c * o, (more.puff ?? 1) * 2, turn + Math.PI, .5 * size, g.l * size * .5); }
    w.x += dx / gone * step * n; w.z += dz / gone * step * n;
  }
  /** a line that follows something sliding or rolling: a ski, a tyre, a tail */
  trail(id, kind, x, z, w, more = {}) { let q = this.who.get(id); if (!q) { this.who.set(id, { x, z }); return; } const dx = x - q.x, dz = z - q.z, gone = Math.hypot(dx, dz), step = more.step || w * 2.2; if (gone < step) return; if (gone < step * 6) this.stamp(kind, (x + q.x) / 2, (z + q.z) / 2, Math.atan2(dz, dx), gone * 1.16, w, more); q.x = x; q.z = z; }
  /** both wheel tracks of a car: long, wide in metres */
  wheels(id, x, z, turn, m = this.m, wide = 1.7, w = .24) { const s = Math.sin(turn) * wide / 2 * m, c = Math.cos(turn) * wide / 2 * m; for (const e of [-1, 1]) this.trail(id + e, 'tyre', x - s * e, z + c * e, w * m, { step: m * 2.6 }); }
  forget(id) { this.who.delete(id); }
  /** throws up a little of the ground: n grains, mostly towards a, at speed v */
  puff(x, z, n, a, v, size, rise = .8, y = null) {
    const cam = this.d.ctx.cameraRig; if (Math.hypot(x - cam.target.x, z - cam.target.z) > cam.radius * .9 + .4 || cam.radius > 260 * size + 1.5 && Math.random() < .7) return; const snow = clamp(this.snow(x, z) * 8, 0, 1); if (snow < .1 && (this.soft(x, z) < .3 || this.d.ctx.world.rainfall > .15)) return; const base = y ?? this.d.height(x, z) + Math.min(this.snow(x, z), 1.2) * this.d.lift * .8;
    for (let k = 0; k < n; k++) { const i = this.spot; this.spot = (i + 1) % SPOTS; const f = this.fly[i], b = a + (Math.random() - .5) * 1.5, q = v * (.35 + Math.random() * .9); this.pos.set([x + (Math.random() - .5) * size, base, z + (Math.random() - .5) * size], i * 3); f.v = [Math.cos(b) * q, q * rise * (.5 + Math.random()), Math.sin(b) * q]; f.t = 0; f.life = .35 + Math.random() * .55; f.size = size * (.35 + Math.random() * .8); f.snow = snow; f.g = v * 2.4; } this.any = true;
  }
  tick(dt) {
    const { ctx } = this.d, w = window.__wgWeather?.() ?? {}; this.age.value += dt * (1 + (w.snow || 0) * 7 + (w.rain || 0) * (this.loose ? 5 : 1) + clamp((w.wind || 0) - 12, 0, 40) * .06); if (!this.any) return; this.tall.value = ctx.renderer.domElement.height / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)); let live = false; dt = Math.min(dt, .05);
    this.fly.forEach((f, i) => { if (f.t >= 1) { this.look[i * 4] = 0; return; } live = true; f.t = Math.min(1, f.t + dt / f.life); const k = i * 3; f.v[1] -= f.g * dt; const drag = Math.exp(-dt * 2.2); f.v[0] *= drag; f.v[2] *= drag; for (let j = 0; j < 3; j++) this.pos[k + j] += f.v[j] * dt; this.look.set([f.size * (1 + f.t * 1.6) * 2, (1 - f.t) ** 1.3 * .75, f.snow, 0], i * 4); }); this.any = live; this.pg.attributes.position.needsUpdate = this.pg.attributes.look.needsUpdate = true;
  }
}
