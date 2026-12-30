// The phone as the glass box itself: tilt it and the water runs to the low side and swings back; shake it and the snow flies up, the trees shiver and the tanks' animals take fright.
import { clamp } from './diorama.js';
/** the slope of the water, and how far the tide has taken it down. Everything that floats asks waterRise() */
export const sea = window.__wgSea ||= { x: 0, z: 0, tide: 0 };
export const waterRise = (x, z) => sea.tide + x * sea.x + z * sea.z;
const STEEP = .052, SWING = Math.PI * 2 * .62, CALM = .16;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent), R = Math.random;
export const able = () => typeof DeviceMotionEvent !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export class Motion {
  /** h: { opt(key, usual), height(x, z), water(x, z), tank() -> true for a tank, busy(), cold() -> true when snow stays, heard(kind, strength) } */
  constructor(ctx, T, h) {
    Object.assign(this, { ctx, T, h, up: null, rest: null, v: [0, 0], aim: [0, 0], shook: 0, last: 0, quiet: 0, side: 0 }); this.flakes = null;
    addEventListener('devicemotion', e => this.feel(e)); document.addEventListener('visibilitychange', () => { this.rest = null; });
  }
  /** iPhones ask first, and only after a tap */
  static async ask() { try { return !DeviceMotionEvent.requestPermission || await DeviceMotionEvent.requestPermission() === 'granted'; } catch { return false; } }
  feel(e) {
    const g = e.accelerationIncludingGravity; if (!g || g.x === null || document.hidden) return; const now = performance.now(); if (now < this.quiet) return;
    const s = apple ? -1 : 1, a = (screen.orientation?.angle || 0) * Math.PI / 180, x = (g.x * Math.cos(a) - g.y * Math.sin(a)) * s, y = (g.x * Math.sin(a) + g.y * Math.cos(a)) * s, z = g.z * s, dt = clamp((now - this.last) / 1000, .001, .1); this.last = now; this.heard = true;
    const u = this.up ||= [x, y, z], old = [...u], k = 1 - Math.exp(-dt / .09); [x, y, z].forEach((q, i) => { u[i] += (q - u[i]) * k; }); const jerk = Math.hypot(x - old[0], y - old[1], z - old[2]);
    const r = this.rest ||= [...u], c = 1 - Math.exp(-dt / 6); for (let i = 0; i < 3; i++) r[i] += (u[i] - r[i]) * c;   // however the phone is held becomes level after a few seconds
    const roll = -(u[0] - r[0]) / 9.8, lean = Math.atan2(u[2], Math.hypot(u[0], u[1])) - Math.atan2(r[2], Math.hypot(r[0], r[1])); this.aim = this.h.opt('tilt', true) ? [roll, lean] : [0, 0];
    this.shook = Math.max(0, this.shook - dt * 14) + (jerk > 9 ? jerk * .12 : 0); if (this.shook > 5 && this.h.opt('shake', true) && now - (this.shaken || 0) > 650) { this.shook = 0; this.shaken = now; this.shake(clamp(jerk / 22, .5, 1)); }
  }
  buzz(p) { if (!this.heard || !this.h.opt('buzz', true) || !navigator.vibrate) return; const long = [p].flat().reduce((a, b) => a + b, 0); this.quiet = performance.now() + long + 60; navigator.vibrate(p); }
  shake(force = 1) {
    const { ctx, h } = this, a = R() * 6.28, w = ctx.wind; this.v[0] += Math.cos(a) * .2 * force; this.v[1] += Math.sin(a) * .22 * force; this.buzz([18, 40, 26]); h.heard?.('shake', force);
    if (h.tank()) { const f = ctx.finger, now = performance.now(); if (f) f.knocks = [now, now, now]; return; }
    if (w?.u) for (let i = 0; i < w.u.length; i++) { w.u[i] += Math.cos(a) * 2.2 * force; w.w[i] += Math.sin(a) * 2.2 * force; }
    for (const m of Object.values(ctx.modules)) for (const t of [m, m?.trees]) if (typeof t?.shake === 'function' && t.plants) try { t.shake(0, 0, 9, .8 * force); } catch { /* nothing planted here */ }
    const rip = ctx.modules.water?.ripples; if (rip) for (let i = 0; i < 26; i++) { const x = R() * 11 - 5.5, z = R() * 7 - 3.5; if (h.water(x, z)) rip.add(x, z, .1 + R() * .22, (.5 + R()) * force); }
    const how = h.opt('globe', 'always'); if (how !== 'never' && !this.h.busy()) this.snow(force, how === 'always');
  }
  snow(force, always) {
    const { T, ctx, h } = this, N = ctx.quality.pick(2600, 5000, 8000); let f = this.flakes;
    if (!f) { const g = new T.BufferGeometry(), P = new Float32Array(N * 3).fill(-99), S = new Float32Array(N * 2); for (let i = 0; i < N; i++) S[i * 2] = .55 + R() * R() * 1.3; g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('look', new T.BufferAttribute(S, 2)); const high = { value: 800 };
      const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNight: ctx.uniforms.uNight, high }, vertexShader: 'attribute vec2 look; uniform float high; varying float a; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; float s = .034 * look.x * projectionMatrix[1][1] * high * .5 / max(-q.z, .2); a = look.y * min(1., s * .7) * smoothstep(.25, .9, -q.z); gl_PointSize = clamp(s, 1.2, 26.); }', fragmentShader: 'uniform float uNight; varying float a; void main() { float r = length(gl_PointCoord - .5); if (r > .5 || a < .01) discard; gl_FragColor = vec4(mix(vec3(.93, .96, 1.), vec3(.2, .24, .33), uNight), smoothstep(.5, .16, r) * a * .92); }' })); m.frustumCulled = false; m.renderOrder = 7; ctx.scene.add(m);
      f = this.flakes = { m, P, S, high, V: new Float32Array(N * 3), on: new Uint8Array(N), n: 0, live: 0, swirl: 0, turn: 1 }; }
    f.swirl = Math.min(2.2, f.swirl + 1.8 * force); f.turn = R() < .5 ? -1 : 1; const fields = ctx.fields;
    for (let i = 0, made = 0, tries = 0; made < N * .75 * force && tries < N * 3; tries++) { const x = R() * 11.6 - 5.8, z = R() * 7.6 - 3.8, lying = fields.snowAt(x, z); if (!always && lying < .12) continue; const k = f.n++ % N, y = h.height(x, z) + .03; made++; if (lying > .15 && i++ % 3 === 0) fields.addSnow(x, z, .28, -.035);
      f.P.set([x, y + R() * .5, z], k * 3); f.V.set([(R() - .5) * 2, (1 + R() * 6.5) * force, (R() - .5) * 2], k * 3); f.S[k * 2 + 1] = 1; f.on[k] = 1; }
    f.live = 1; f.m.visible = true;
  }
  fall(dt) {
    const f = this.flakes; if (!f?.live) return; const { ctx, h } = this, { P, V, S, on } = f, t = performance.now() / 1000, cold = h.cold(), drag = Math.exp(-dt * 1.7); f.swirl *= Math.exp(-dt * .2); f.high.value = ctx.renderer.domElement.height; let live = 0;
    for (let i = 0; i < on.length; i++) { if (!on[i]) continue; const a = i * 3; if (on[i] === 2) { S[a / 3 * 2 + 1] -= dt * (cold ? .5 : 1.6); if (S[i * 2 + 1] <= 0) { on[i] = 0; P[a + 1] = -99; } live++; continue; } live++;
      const x = P[a], y = P[a + 1], z = P[a + 2], s = f.swirl * f.turn, wx = -z * s * .55 + Math.sin(y * 2.1 + t * 1.3 + i) * .16 * (1 + f.swirl), wz = x * s * .3 + Math.cos(y * 1.8 - t * 1.1 + i * 1.7) * .16 * (1 + f.swirl), wy = -.2 - S[i * 2] * .13 + (Math.sin(x * 1.3 + z * 1.7 + t * 1.6) * .5 + .1) * f.swirl;
      V[a] = wx + (V[a] - wx) * drag; V[a + 1] = wy + (V[a + 1] - wy) * drag; V[a + 2] = wz + (V[a + 2] - wz) * drag; let X = x + V[a] * dt, Y = y + V[a + 1] * dt, Z = z + V[a + 2] * dt;
      if (Math.abs(X) > 5.9) { X = Math.sign(X) * 5.9; V[a] *= -.4; } if (Math.abs(Z) > 3.9) { Z = Math.sign(Z) * 3.9; V[a + 2] *= -.4; } if (Y > 7.2) { Y = 7.2; V[a + 1] *= -.2; }
      const wet = h.water(X, Z), low = wet ? .1 + waterRise(X, Z) : h.height(X, Z); if (Y < low + .008 && V[a + 1] < 0) { Y = low + .008; on[i] = 2; if (wet || !cold) S[i * 2 + 1] = Math.min(S[i * 2 + 1], .5); else if (i % 3 === 0) ctx.fields.addSnow(X, Z, .22, .02); } P[a] = X; P[a + 1] = Y; P[a + 2] = Z; }
    f.live = live; f.m.visible = live > 0; f.m.geometry.attributes.position.needsUpdate = f.m.geometry.attributes.look.needsUpdate = true;
  }
  update(dt) {
    dt = Math.min(dt, .05); const { ctx, v, aim } = this, c = ctx.camera, t = ctx.cameraRig.target; let fx = t.x - c.position.x, fz = t.z - c.position.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; const soft = q => STEEP * Math.tanh(q * .3 / STEEP), r = soft(aim[0]), f = soft(aim[1]);
    const to = [-fz * r + fx * f, fx * r + fz * f], s = [sea.x, sea.z]; for (let i = 0; i < 2; i++) { v[i] += ((to[i] - s[i]) * SWING * SWING - v[i] * 2 * CALM * SWING) * dt; s[i] = clamp(s[i] + v[i] * dt, -STEEP * 1.25, STEEP * 1.25); if (Math.abs(s[i]) >= STEEP * 1.25) v[i] *= -.3; } if (Math.abs(s[0]) + Math.abs(s[1]) + Math.abs(v[0]) + Math.abs(v[1]) < 2e-5 && !r && !f) { s.fill(0); v.fill(0); } [sea.x, sea.z] = s;
    const far = Math.hypot(s[0], s[1] * .8), now = performance.now(); if (far > STEEP * .62 && now - this.side > 900) { this.side = now; this.h.heard?.('slosh', Math.min(1, far / STEEP)); this.buzz(14); const rip = ctx.modules.water?.ripples; if (rip && !this.h.tank()) for (let i = 0; i < 9; i++) { const x = Math.abs(s[0]) > Math.abs(s[1]) ? Math.sign(s[0]) * 5.75 : R() * 11 - 5.5, z = Math.abs(s[0]) > Math.abs(s[1]) ? R() * 7 - 3.5 : Math.sign(s[1]) * 3.75; if (this.h.water(x, z)) rip.add(x, z, .16, .5 + R() * .5); } }
    this.fall(dt);
  }
  clear() { const f = this.flakes; if (f) { f.on.fill(0); f.P.fill(-99); f.live = 0; f.m.visible = false; } }
}
