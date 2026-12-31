// Two real lions that any scene can use: the male and the lioness of models/lions.* (made by bake_lions.mjs). They look along +z when their heading is 0.
//   await loadLions(T);  const leo = new Lion(T, group, { kind: 'lion', unit: .2 });  leo.enter(x, z, heading);  leo.walk([[x, z], ...], speed);  each frame: leo.tick(dt, floor)
// unit: scene units in a metre. floor: a height, or a function of x and z. leo.want.crouch, .roar, .rear and .lie run from 0 to 1; leo.spring(x, z) jumps, leo.swipe() strikes with a paw.
// The paws decide everything: one that stands on the ground stays there until its turn comes, so they never slide, whatever the speed.
import { clamp } from './diorama.js';
import { stored } from './stored.js';
import { v3, sub, dot, aim, cross, unit, off, go, copy, rx, ry, rz, IDENT, JOINT, END, reach, Puppet, Feet, TAU, RAD, wrap, smooth, lerp } from './joints.js';
const { sin, cos, PI, min, max, exp, hypot, atan2, sqrt } = Math;

const TIP = { lion: [.05, -.19, -.33], lioness: [0, -.02, -.156] };                 // the tuft, from the last joint of the tail
let asked = null; const ready = {};
export const haveLions = () => !!ready.lion;
export const loadLions = T => asked ||= (async () => {
  const get = async (name, kind) => { const r = await fetch(stored(name)); if (!r.ok) throw Error(name + ' ' + r.status); return r[kind](); }, [info, bin] = await Promise.all([get('lions.json', 'json'), get('lions.bin', 'arrayBuffer')]);
  const loader = new T.TextureLoader(), skin = (name, colour) => { const t = loader.load(stored('lions_' + name + '.jpg')); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (colour) t.colorSpace = T.SRGBColorSpace; return t; };
  const floats = ([at, n, top]) => { const a = new Int16Array(bin, at, n), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] / 32767 * top; return o; };
  for (const [name, b] of Object.entries(info)) {
    const shapes = b.bodies.map(q => { const g = new T.BufferGeometry(), set = (k, a, n, norm) => g.setAttribute(k, new T.BufferAttribute(a, n, norm)); set('position', floats(q.position), 3); set('normal', new Int8Array(bin, ...q.normal), 4, true); set('uv', floats(q.uv), 2); set('skinIndex', new Uint8Array(bin, ...q.joint), 4); set('skinWeight', new Uint8Array(bin, ...q.weight), 4, true); g.setIndex(new T.BufferAttribute(new Uint16Array(bin, ...q.index), 1)); return g; });
    const id = Object.fromEntries(b.bones.map((n, i) => [n, i])), far = (p, q) => Math.hypot(...b.at[p].map((v, k) => v - b.at[q][k]));
    // a leg: [upper bone, lower bone, the long foot (or -1), the paw], and how long they are
    const legs = ['FR', 'FL', 'BR', 'BL'].map((s, i) => { const front = i < 2, a = id[(front ? 'arm' : 'thigh') + s], l = id[(front ? 'fore' : 'shin') + s], m = id['meta' + s] ?? -1, w = id['paw' + s]; return { front, side: i % 2 ? 1 : -1, a, l, m, w, A: far(a, l), B: far(l, m < 0 ? w : m), C: m < 0 ? 0 : far(m, w), high: b.at[w][1], back: front ? 7 : 20 }; });
    const material = () => new T.MeshStandardMaterial({ map: skin(name, true), normalMap: name === 'lion' ? skin('lion_normal') : null, normalScale: new T.Vector2(.5, .5), roughness: .88, side: T.DoubleSide });
    ready[name] = { ...b, id, legs, shapes, material };
  }
})().catch(e => { asked = null; console.warn('No lions today:', e); });

export class Lion {
  /** kind: lion or lioness; light: the body with fewer triangles; dress: a function that may change the material (lamp light and so on) */
  constructor(T, group, { kind = 'lion', unit: m = .2, size = 1, light = false, dress = q => q, name = '', fact = '' } = {}) {
    const b = ready[kind]; b.skin ||= dress(b.material());
    Object.assign(this, { kind, m: m * size, tall: b.shoulder * m * size, name, fact, b, puppet: new Puppet(T, b.at, b.shapes[light ? 1 : 0], b.skin), x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, v: 0, on: false, path: null, speed: 0, look: null, clock: Math.random() * 9, feet: new Feet([.25, .75, 0, .5]), crouch: 0, roar: 0, rear: 0, lie: 0, want: { crouch: 0, roar: 0, rear: 0, lie: 0 }, air: 0, dip: 0, spin: 0, bend: 0, hit: 1, sag: 0, headTurn: 0, pushX: 0, pushZ: 0, homes: [0, 1, 2, 3].map(() => [0, 0, 0]), ankles: [0, 1, 2, 3].map(() => new Float64Array(3)), lean: [0, 0, 0, 0], nose: new Float64Array(3) });
    this.tris = b.bodies[light ? 1 : 0].index[1] / 3; group.add(this.puppet.mesh);
  }
  enter(x, z, h) { Object.assign(this, { x, z, h, on: true, path: null, look: null, vx: 0, vz: 0, v: 0, leap: null, y: 0, crouch: 0, roar: 0, rear: 0, lie: 0, sag: 0, hit: 1, spin: 0 }); Object.assign(this.want, { crouch: 0, roar: 0, rear: 0, lie: 0 }); this.feet.new = true; }
  leave() { this.on = false; this.path = null; this.leap = null; this.puppet.mesh.visible = false; }
  walk(path, speed) { this.path = path.map(p => [...p]); this.speed = speed; return this; }
  get there() { return !this.path && !this.leap; }
  /** jumps to a place in an arc */
  spring(x, z, long = .7, high = .7 * this.m) { this.path = null; this.leap = { x0: this.x, z0: this.z, x, z, t: 0, long, high, y0: this.y }; return this; }
  swipe() { this.hit = 0; return this; }
  tick(dt, floor = 0) {
    if (!this.on || dt <= 0) return; this.clock += dt; const m = this.m; let turn = this.h, goal = 0;
    if (this.leap) { const l = this.leap; l.t += dt / l.long; const q = min(1, l.t), x = lerp(l.x0, l.x, q), z = lerp(l.z0, l.z, q); this.vx = (x - this.x) / dt; this.vz = (z - this.z) / dt; this.x = x; this.z = z; this.y = l.high * 4 * q * (1 - q); this.air = smooth(0, .12, q) * smooth(1, .84, q); this.dip = (.5 - q) * 2; turn = atan2(l.x - l.x0, l.z - l.z0); if (q >= 1) { this.leap = null; this.y = 0; this.v = hypot(this.vx, this.vz) * .5; this.feet.new = true; } }
    else {
      this.air += (0 - this.air) * (1 - exp(-dt * 14)); this.dip = 0;
      if (this.path) { const [gx, gz] = this.path[0], dx = gx - this.x, dz = gz - this.z, l = hypot(dx, dz), last = this.path.length === 1; if (l < (last ? .3 : 1.3) * m) { this.path.shift(); if (!this.path.length) this.path = null; } else { turn = atan2(dx, dz); goal = this.speed * (last ? min(1, .3 + l / (m * 2.5)) : 1); } } else if (this.look) turn = atan2(this.look[0] - this.x, this.look[1] - this.z);
      goal *= max(.25, cos(wrap(turn - this.h))) * (1 - this.lie); this.v += (goal - this.v) * (1 - exp(-dt * 4)); this.vx = sin(this.h) * this.v + this.pushX; this.vz = cos(this.h) * this.v + this.pushZ; this.pushX = this.pushZ = 0; this.x += this.vx * dt; this.z += this.vz * dt;
    }
    const e = wrap(turn - this.h) * (1 - this.lie); this.spin += (clamp(e * 5, -3, 3) - this.spin) * (1 - exp(-dt * 9)); this.h += this.spin * dt; this.bend += (clamp(this.spin * 9, -22, 22) - this.bend) * (1 - exp(-dt * 6)); this.hit = min(1, this.hit + dt / .62);
    const gaze = this.look ? clamp(wrap(atan2(this.look[0] - this.x, this.look[1] - this.z) - this.h) / RAD, -55, 55) : 0; this.headTurn += (gaze - this.headTurn) * (1 - exp(-dt * 4));
    for (const k of ['crouch', 'roar', 'rear', 'lie']) this[k] += (this.want[k] - this[k]) * (1 - exp(-dt * (k === 'lie' ? 2.2 : k === 'crouch' ? 5 : 8))); this.pose(dt, floor);
  }
  pose(dt, floor) {
    const { m, b, puppet: p, feet } = this, { R, P } = p, { at, id, legs } = b, sh = sin(this.h), ch = cos(this.h), mps = this.leap ? 0 : hypot(this.vx, this.vz) / m, run = smooth(1.6, 4, mps), moving = smooth(.1, .6, mps), t = this.clock, f = feet.f, lie = this.lie, still = 1 - moving, ground = typeof floor === 'function' ? floor : null, y0 = ground ? ground(this.x, this.z) : floor;
    // a walk moves the legs one after the other; a gallop sends the front pair after the back pair
    const order = run > .5 ? [.55, .66, .02, .13] : [.25, .75, 0, .5]; for (let i = 0; i < 4; i++) f[i].shift += wrap((order[i] - f[i].shift) * TAU) / TAU * min(1, dt * 5);
    const duty = lerp(.64, .25, smooth(1.2, 3.8, mps)), long = min(.60, .32 + .25 * mps) * b.shoulder / 1.2, pace = max(.55, duty * mps / long);
    legs.forEach((l, i) => { const q = at[l.a], out = lerp(lerp(.115, .085, moving), .15, lie), x = l.side * out * m, z = (q[2] + (l.front ? .05 + this.crouch * .16 + lie * .30 : -.11 + this.crouch * .10 + lie * .36)) * m; this.homes[i][0] = this.x + ch * x + sh * z; this.homes[i][1] = this.z - sh * x + ch * z; this.homes[i][2] = this.h; });
    if (!this.leap) feet.step(dt, this.homes, this.vx, this.vz, pace, duty, .05 * m, (.05 + .05 * moving + .10 * run) * m);
    else if (this.leap.t > this.leap.long * .3) f.forEach((q, i) => { q.x = this.homes[i][0]; q.z = this.homes[i][1]; q.up = 0; q.air = false; });   // in the air the paws leave the place he jumped from and come down under him
    // the back: it rocks in a gallop, sinks in a crouch and lifts in front when he rears
    const beat = sin(feet.u * TAU + .6), rock = run * beat, breath = sin(t * 1.5), low = this.crouch * (b.shoulder > 1.1 ? .18 : .13) + lie * (at[0][1] - .27 * b.shoulder), arch = -9 * rock, rear = this.rear * 40, pitch = -5 * rock + this.air * this.dip * -30 - rear + lie * 1 + this.crouch * 3;
    copy(R[0], IDENT); ry(R[0], -this.bend * .5); rx(R[0], pitch - arch); rz(R[0], 2.5 * sin(feet.u * TAU) * moving * (1 - run)); P[0][0] = at[0][0]; P[0][1] = at[0][1] - low + .010 * sin(feet.u * 2 * TAU) * moving * (1 - run) + .05 * run * sin(feet.u * TAU + 2.2) - this.sag + rear * .001; P[0][2] = at[0][2] + this.crouch * .03;
    copy(R[1], R[0]); ry(R[1], this.bend * .5); rx(R[1], arch + this.crouch * 3 - this.air * 5 + .3 * breath); p.hang(1, 0); copy(R[2], R[1]); ry(R[2], this.bend * .5); rx(R[2], arch * .7 + this.crouch * 2 - this.air * 4 - lie * 5 + .4 * breath); p.hang(2, 1);
    const turn = this.bend * .7 + this.headTurn + 6 * sin(t * .5) * still * (this.look ? .3 : 1), nod = 6 * this.crouch + 5 * rock - 13 * this.roar + 9 * moving * (1 - run) + 6 * run + rear * .6 - lie * 8 + 1.2 * sin(feet.u * 2 * TAU) * moving; copy(R[3], R[2]); ry(R[3], turn * .3); rx(R[3], nod); p.hang(3, 2); copy(R[4], R[3]); ry(R[4], turn * .3); rx(R[4], nod * .4 - 6 * this.roar); p.hang(4, 3); copy(R[5], R[4]); ry(R[5], turn * .4); rx(R[5], -nod * 1.05 - 10 * this.roar + 1.5 * sin(t * 1.1) * still - this.crouch * 7 + this.roar * 3 * sin(t * 23)); rz(R[5], 2 * this.roar * sin(t * 17)); p.hang(5, 4);
    { const n = go(R[5], v3(0, -.07, .27)); for (let k = 0; k < 3; k++) this.nose[k] = P[5][k] + n[k]; }
    if (id.jaw) { copy(R[id.jaw], R[5]); rx(R[id.jaw], 34 * this.roar + 14 * this.air + 5 * run); p.hang(id.jaw, 5); }
    // where the four paws are, seen from the lion, and how far the body must sink for all of them to reach the ground
    let need = 0; const punch = this.hit < 1 ? sin(min(1, this.hit * 1.15) * PI) : 0;
    legs.forEach((l, i) => {
      const q = f[i], w = this.ankles[i], root = p.hang(l.a, l.front ? 2 : 0), dx = (q.x - this.x) / m, dz = (q.z - this.z) / m, slope = ground ? (ground(q.x, q.z) - y0) / m : 0; w[0] = ch * dx - sh * dz; w[2] = sh * dx + ch * dz; w[1] = q.up / m + l.high + slope; let lean = q.air ? lerp(52, -14, smooth(0, .9, q.q)) * (.45 + .55 * run) * moving : 32 * smooth(.55, 1, q.late) * moving * (l.front ? .7 : 1);
      root[2] += clamp((w[2] - at[l.a][2]) * .22, -.07, .07) * (l.front ? 1 : .3) * (1 - lie);              // the shoulder blade slides along the ribs
      const fly = max(this.air, l.front ? this.rear : 0, l.front && i === 0 ? punch : 0); if (fly > .01) { let u; if (l.front) { const s = i === 0 && punch ? smooth(.25, .75, this.hit) : 0; u = i === 0 && punch ? v3(lerp(-.34, .16, s), root[1] + lerp(.12, -.18, s), root[2] + lerp(.36, .50, s)) : v3(l.side * .13, root[1] - .12 - .16 * this.dip + .10 * this.rear, root[2] + .46 - .08 * this.rear); } else u = v3(l.side * .12, root[1] - .50 + .1 * this.dip, root[2] - lerp(-.25, .42, (this.dip + 1) / 2)); w[0] = lerp(w[0], u[0], fly); w[1] = lerp(w[1], u[1], fly); w[2] = lerp(w[2], u[2], fly); lean = lerp(lean, l.front ? -30 : 40, fly); w[1] = max(w[1], l.high + .03 * fly); } else w[1] += (q.air ? .13 * smooth(0, .25, q.q) : .04) * sin(max(0, lean) * RAD) + (q.air ? .06 * sin(max(0, -lean) * RAD) : 0);
      this.lean[i] = lean; const a = this.angle(l, lean), hx = w[0], hy = w[1] + l.C * cos(a), hz = w[2] - l.C * sin(a), ex = hypot(hx - root[0], hz - root[2]), L = (l.A + l.B) * .992; if (!q.air && fly < .5) need = max(need, root[1] - hy - sqrt(max(.01, L * L - ex * ex)));
    });
    this.sag = clamp(this.sag + max(0, need) * .5 - dt * .15, 0, .22); need = min(need, max(0, P[0][1] - at[0][1] * .66)); this.nose[1] -= max(0, need); if (need > .001) for (let i = 0; i < p.n; i++) P[i][1] -= need;
    legs.forEach((l, i) => {
      const w = this.ankles[i], lean = this.lean[i], a = this.angle(l, lean), hock = v3(w[0], w[1] + l.C * cos(a), w[2] - l.C * sin(a)), pole = go(R[l.front ? 2 : 0], v3(l.side * lerp(.1, .4, lie), 0, l.front ? -1 : 1)); reach(P[l.a], hock, l.A, l.B, pole); if (l.front && JOINT[1] < .10) reach(P[l.a], hock, l.A, l.B, v3(l.side * .7, 1, -.5)); this.bone(l.a, P[l.a], JOINT, l.l); this.bone(l.l, JOINT, END, l.m < 0 ? l.w : l.m); p.put(l.l, JOINT); if (l.m >= 0) { p.put(l.m, END); this.bone(l.m, END, w, l.w); } p.put(l.w, l.m < 0 ? END : w); copy(R[l.w], IDENT); const up = f[i].air || this.air > .3 || (i === 0 && punch) || this.rear > .3 && l.front; rx(R[l.w], up ? lean * 1.1 * (f[i].air ? smooth(0, .25, f[i].q) : 1) : 0);
    });
    const t0 = id.tail1; for (let i = 0; i < 6; i++) { const q = t0 + i; copy(R[q], i ? R[q - 1] : R[0]); ry(R[q], (5 + 5 * i) * .5 * sin(t * (1.5 + 2.4 * this.crouch) - i * .75) - this.bend * .3); rx(R[q], i === 0 ? 12 * moving + 24 * run + 30 * this.air + 34 * lie * 0 - (P[0][1] < at[0][1] * .7 ? -44 * lie : 0) : (i < 4 ? 5 * run - 8 * lie * 0 : -4 * run) + (i > 3 ? 10 * lie : 0)); p.hang(q, i ? q - 1 : 0);
      // the end of this piece stays above the ground: it bends up along the sand
      const v = go(R[q], i < 5 ? sub(at[q + 1], at[q]) : TIP[this.kind]), l = sqrt(dot(v, v)), low = .035 + .012 * i - P[q][1]; if (v[1] < low) { const y = clamp(low / l, -1, .9), f = sqrt(1 - y * y), h = hypot(v[0], v[2]) || 1; aim(R[q], unit(v), v3(v[0] / h * f, y, v[2] / h * f)); } }
    p.place(this.x, y0 + this.y, this.z, this.h, m);
  }
  /** how far the long foot leans back from upright */
  angle(l, lean) { return (lerp(l.back, l.front ? 12 : 82, this.lie) + (l.front ? 0 : this.crouch * 16) - lean) * RAD; }
  /** turns bone i so that it runs from a to b, the way it runs to its child on the resting body */
  bone(i, a, b, child) { const at = this.b.at, r0 = unit(sub(at[child], at[i])), x0 = unit(off(v3(1, 0, 0), r0)), z0 = cross(x0, r0), r1 = unit(sub(b, a)), x1 = unit(off(v3(1, 0, 0), r1)), z1 = cross(x1, r1), m = this.puppet.R[i]; for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) m[c * 3 + k] = x1[k] * x0[c] + r1[k] * r0[c] + z1[k] * z0[c]; }
}
