// The bearded dragon's desert: sand, sandstone, cacti, a hot basking rock, a water bowl, live food, and the dragon that lives in it.
// One glass unit is about 5 cm here. Good ranges are the usual ones for a pet bearded dragon.
import { moveCricket } from './tank.js';
import { clamp, lerp, random } from './diorama.js';
import { Terrarium, smooth, wave, add, sub, len } from './terrarium.js';
import { Pack } from './pack.js';
import { anchor, arrange, now } from './layout.js';
import { dragonParts, DragonBody } from './dragon.js';
const DRAGON = { kind: 'claw', step: .5, wide: .5, l: .34, w: .32, four: 1.1 };       // in glass units: the tanks are far larger than life

const LAMP = [3.1, 6.75, -.7], BASK = [3.1, -.7], BOWL = [-3.7, 1.9], DISH = [.5, 2.75], BED = [-1.7, -1.1]; anchor([LAMP, BASK, BOWL, DISH, BED]);
const ground = (x, z) => .42 + wave(x * .8, z * .8) * .07 + smooth(2.6, .9, Math.hypot(x - BASK[0], (z - BASK[1]) * 1.1)) * .34 + smooth(-1.6, -3.6, z) * .25 + smooth(-3.4, -5.6, x * now.back) * .12;
//             shape, x, z, size [wide, tall, deep], turn, how deep it sits, radius nothing walks into (0 = can be walked on, null = brushed past)
const PROPS = [
  ['slab3', 3.1, -.7, [3.1, 1.9, 2.8], .5, .14, 0], ['slab', -.2, 1, [2.5, 2, 2.6], .35, .16, 0],
  ['stone6', .5, -3, [2.1, 2, 1.7], .3, .2, 1], ['stone7', 5, -3.1, [1.9, 2.1, 1.7], 1.1, .2, 1], ['stone1', -5.1, -2.9, [1.9, 2.3, 2], .8, .15, 1], ['stone4', -2.8, -3.2, [1.7, 1.9, 1.4], 2.1, .15, .85], ['slab2', -3.95, -2.95, [3.5, .9, 2.4], .12, -.95, 0.9],
  ['stone0', 5.3, 2.9, [1.1, 1, 1.1], .4, .15, .6], ['stone5', -5.3, .3, [1, .9, 1], 2.4, .12, .55], ['stone2', 2.2, 3.4, [.8, .7, .8], 1.9, .1, .45], ['stone3', -1.7, 3.4, [.7, .7, .7], .2, .1, .4],
  ['cactus3', -1.1, -3.3, 3.5, .6, .08, .5], ['cactus2', 2.5, -3.3, 2.9, 1.2, .1, .55], ['cactus0', 5.25, 1.2, 1.9, 0, .06, .5], ['cactus1', -5.05, 3.05, 1.35, 1, .1, .7],
  ['plant0', -4.9, -1.2, 1.7, .4, .05, .35], ['plant1', 3.9, -3.2, 1.5, .2, .05, .5], ['plant2', 1.7, -2.5, 1, 1, .03, null], ['plant4', 4.6, 2.4, 1.3, 2.5, .03, null], ['plant3', -3.3, 3.3, 1.3, .6, .03, null],
];

export function desert() {
  return { name: 'desert', unit: .02, lift: .02, strata: true, ground, rocks: [], heroes: [[-5.75, -3.8, .02, 4, .5]], trees: [], blade: .5, flowers: 0, reeds: false, shoreW: 0, grass: () => 0, bare: () => 1,
    paint: (g, w, h) => { const r = random(9), X = x => (x / 12 + .5) * w, Z = z => (z / 8 + .5) * h; g.fillStyle = '#b98d5c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) { const x = r() * w, y = r() * h, R = w * (.02 + r() * .06), c = ['146,98,58', '206,166,116', '170,112,66', '222,190,146'][Math.floor(r() * 4)], q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${c},.2)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); }
      g.lineWidth = w * .0012; for (let j = 0; j < 190; j++) { const z = -4 + j * .045; g.strokeStyle = `rgba(${j % 2 ? '120,80,46' : '236,206,160'},.16)`; g.beginPath(); for (let x = -6; x <= 6; x += .1) g.lineTo(X(x), Z(z + Math.sin(x * 1.3 + z) * .12 + Math.sin(x * 3.1 - z * 2) * .035)); g.stroke(); }
      for (let i = 0; i < 90000; i++) { const v = r(), s = w * (.0004 + r() ** 5 * .0016); g.fillStyle = v < .4 ? `rgba(96,62,36,${.2 + r() * .4})` : v < .85 ? `rgba(240,212,168,${.2 + r() * .4})` : `rgba(180,92,52,${.3 + r() * .4})`; g.fillRect(r() * w, r() * h, s, s); } } };
}

/** The height of everything that can be walked on, taken from the real shapes of the slabs. */
export class Floor {
  constructor(base) { this.w = 201; this.d = 135; this.g = new Float32Array(this.w * this.d); this.base = base; this.each((x, z, i) => { this.g[i] = base(x, z); }); this.s = this.g; this.blocks = []; }
  each(f) { for (let j = 0; j < this.d; j++) for (let i = 0; i < this.w; i++) f(-6 + i * .06, -4.02 + j * .06, j * this.w + i); }
  /** lays a shape's triangles over the grid */
  lay(geo, m, v) { const P = geo.attributes.position, I = geo.index.array, p = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(p, i * 3); for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], ax = p[a], az = p[a + 2], bx = p[b], bz = p[b + 2], cx = p[c], cz = p[c + 2], D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-9) continue; for (let j = Math.max(0, Math.ceil((Math.min(az, bz, cz) + 4.02) / .06)); j <= Math.min(this.d - 1, (Math.max(az, bz, cz) + 4.02) / .06); j++) for (let i = Math.max(0, Math.ceil((Math.min(ax, bx, cx) + 6) / .06)); i <= Math.min(this.w - 1, (Math.max(ax, bx, cx) + 6) / .06); i++) { const x = -6 + i * .06, z = -4.02 + j * .06, u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D; if (u < -.001 || w < -.001 || u + w > 1.001) continue; const y = u * p[a + 1] + w * p[b + 1] + (1 - u - w) * p[c + 1], q = j * this.w + i; if (y > this.g[q]) this.g[q] = y; } } }
  settle() { let a = this.g; for (let n = 0; n < 4; n++) { const b = new Float32Array(a.length); for (let j = 0; j < this.d; j++) for (let i = 0; i < this.w; i++) { let s = 0, c = 0; for (let q = -2; q <= 2; q++) for (let e = -2; e <= 2; e++) { const x = i + q, z = j + e; if (x >= 0 && z >= 0 && x < this.w && z < this.d) { s += a[z * this.w + x]; c++; } } b[j * this.w + i] = s / c; } a = b; } this.s = a; }
  read(g, x, z) { const u = clamp((x + 6) / .06, 0, this.w - 1.001), v = clamp((z + 4.02) / .06, 0, this.d - 1.001), i = Math.floor(u), j = Math.floor(v), q = j * this.w + i, a = u - i, b = v - j; return lerp(lerp(g[q], g[q + 1], a), lerp(g[q + this.w], g[q + this.w + 1], a), b); }
  at(x, z) { return this.read(this.g, x, z); }
  soft(x, z) { return this.read(this.s, x, z); }
  push(p, r) { let [x, z] = p; for (const [bx, bz, br] of this.blocks) { const d = Math.hypot(x - bx, z - bz), m = br + r; if (d < m) { const k = d > .001 ? m / d : 1; x = bx + (x - bx) * k + (d > .001 ? 0 : m); z = bz + (z - bz) * k; } } return [clamp(x, -5.7, 5.7), clamp(z, -3.7, 3.7)]; }
}

export class Desert extends Terrarium {
  get start() { return { heat: 41, humid: 35, bowl: 100 }; }
  get residents() { return null; }
  get lampAt() { return LAMP; }
  get props() { return PROPS; }
  get care() { return { bowl: true, heat: [28, 48], humid: [20, 60], bask: [[38, 43], [18, 25]], air: [[25, 32], [18, 25]], hum: [25, 45], note: (s, day, late) => !s.uvb && day ? 'The UV light is off. Bearded dragons need strong UV by day for their bones.' : s.heat > 44 ? 'That is hotter than a bearded dragon should bask.' : s.heat < 37 ? 'That is cool for basking. It cannot digest well without a hot spot.' : s.humid > 45 ? 'That is damp for a desert animal.' : late ? 'It needs a dark night to sleep well.' : s.bowl < 25 ? 'The water bowl is getting low.' : '' }; }
  get dishes() { return true; }
  get dishWide() { return .62; }
  makePet() { const n = this.many; return new Pack(this, n, { zoom: [.82, .7, .6][n - 1], room: 1.25, hull: [[1.45, .34], [.8, .5], [0, .62], [-.8, .5], [-1.5, .28], [-2.2, .2], [-2.9, .14]], make: v => new Dragon(v) }); }
  build() {
    const { T, group, k } = this; this.bark = new T.MeshStandardMaterial(); this.green = new T.MeshPhysicalMaterial(); this.dummy = new T.Object3D(); this.land = new Floor((x, z) => this.glass.height(x, z)); const glaze = (color, s, [x, z]) => { const o = new T.Mesh(k.dish, new T.MeshPhysicalMaterial({ color, roughness: .5, clearcoat: .35, side: T.DoubleSide })), y = this.land.at(x, z); o.scale.set(...s); o.position.set(x, y - .03, z); o.castShadow = o.receiveShadow = true; group.add(o); return y; };
    const y = glaze(0x9a6f4c, [1.7, 1.5, 1.7], BOWL); this.bowlY = y; this.pool = new T.Mesh(new T.CircleGeometry(.5, 40), new T.MeshPhysicalMaterial({ color: 0x48676a, roughness: .04, clearcoat: 1, transparent: true, opacity: .72 })); this.pool.rotation.x = -Math.PI / 2; this.pool.position.set(BOWL[0], y + .25, BOWL[1]); this.pool.receiveShadow = true; group.add(this.pool); this.cup = [DISH[0], this.dishes ? glaze(0x8a5a3c, [1.15, .9, 1.15], DISH) + .02 : 0, DISH[1]]; this.land.blocks.push([...BOWL, .92]); if (this.dishes) this.land.blocks.push([...DISH, this.dishWide]);
    this.ready = dragonParts(T).then(p => { this.parts = p; this.furnish(p); return p; });
  }
  furnish({ shapes, mats }) {
    const { T, group, land } = this, o = new T.Object3D(), v = new T.Vector3(), put = (name, x, z, size, turn, sink) => { o.position.set(x, land.base(x, z) - sink, z); o.rotation.set(0, turn, 0); o.scale.set(...(Array.isArray(size) ? size : [size, size, size])); o.updateMatrix(); return shapes(name).map(([g, m]) => { const q = new T.Mesh(g, m); q.matrixAutoUpdate = false; q.matrix.copy(o.matrix); q.castShadow = q.receiveShadow = true; group.add(q); return [g, o.matrix]; }); };
    for (const [name, x, z, size, turn, sink, block] of arrange(this.props)) { const made = put(name, x, z, size, turn, sink); if (block === 0) made.forEach(([g, m]) => land.lay(g, m, v)); else if (block) land.blocks.push([x, z, block]); } land.settle();
    // loose pebbles
    const [[g, m]] = shapes('stone3'), r = random(5), n = this.small ? 40 : 90, stones = new T.InstancedMesh(g, m, n); for (let i = 0; i < n; i++) { let x, z; do { x = r() * 11.4 - 5.7; z = r() * 7.4 - 3.7; } while (Math.hypot(x, z * 1.4) < 2.4 && r() < .8); const s = .05 + r() ** 3 * .26; o.position.set(x, land.at(x, z) - s * .25, z); o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.set(s, s * (.6 + r() * .4), s); o.updateMatrix(); stones.setMatrixAt(i, o.matrix); } stones.castShadow = stones.receiveShadow = true; stones.frustumCulled = false; group.add(stones); this.green = mats[4];
  }
  /** a horned skull and some driftwood, in the emptiest spots */
  dress(p) { const w = p.wild, spots = []; if (!w) return; for (let x = -4.4; x <= 4.4; x += .4) for (let z = -2.2; z <= 2.9; z += .3) spots.push([x, z]); for (const [n, s, turn, r, sink] of [['skull', 1.25, .5, .75, .1], ['stick07', 1.5, 1.1, 0, .05], ['stick05', 1.3, 2.4, 0, .02]]) { const room = ([x, z]) => Math.min(1.5, ...this.land.blocks.map(([a, b, q]) => Math.hypot(x - a, z - b) - q)) + z * .06 + Math.abs(x) * .05, [x, z] = spots.reduce((a, b) => room(b) > room(a) ? b : a), q = w.still(n); q.position.set(x, this.floor(x, z) - sink * s, z); q.rotation.y = turn; q.scale.setScalar(s); this.group.add(q); this.land.blocks.push([x, z, r || .3]); } }
  floor(x, z) { return this.land.at(x, z); }
  heatAt(p) { return lerp(this.air, this.bask, Math.exp(-((p[0] - LAMP[0]) ** 2 + (p[2] - LAMP[2]) ** 2) / 4)); }
  pour() { this.set.bowl = 100; this.keep(); }
  climate(dt) {
    const s = this.set, on = this.lit, go = tau => 1 - Math.exp(-dt / tau); this.glow += ((on ? 1 : 0) - this.glow) * go(1.3); this.bask += ((on ? s.heat : 21) - this.bask) * go(16); this.air += ((on ? 24 + (s.heat - 28) * .3 : 21) - (this.spray > 0 ? 2 : 0) - this.air) * go(30);
    this.hum += (27 + (on ? 0 : 6) - this.hum) * go(260); if (this.spray > 0) { this.spray -= dt; this.hum += (90 - this.hum) * go(24); this.wet += (1 - this.wet) * go(5); } else { this.wet += -this.wet * go(on ? 25 : 60); this.rest = (this.rest || 0) - dt; if (this.hum < s.humid - 5 && this.rest < 0) { this.spritz(3); this.rest = 25; } }
    s.hunger = clamp(s.hunger + dt / 800, 0, 100); s.thirst = clamp(s.thirst + dt / 900, 0, 100); s.bowl = clamp(s.bowl - dt / 2400, 0, 100); if ((this.saveIn -= dt) < 0) { this.saveIn = 10; this.keep(); } this.pool.visible = s.bowl > 3; const f = s.bowl / 100; this.pool.position.y = this.bowlY + .06 + .2 * f; this.pool.scale.setScalar(1.42 + .24 * f);
    const w = this.ctx.world; w.season = 1; w.seasonTarget = null; w.dayCycle = false; w.storminess = 0; w.timeOfDay = lerp(.02, .5, this.glow); w.humidity = clamp(this.hum / 100, 0, .5); w.tempOffset = 0;
  }
  feed(kind) {
    if (kind === 'worm') return super.feed(kind); if (this.food.filter(f => !f.eaten).length >= 14 || !this.parts) return false; const { T, group } = this, r = Math.random, hop = kind === 'hopper', o = hop ? new T.Mesh(...this.parts.shapes('hopper')[0]) : this.makeCricket(); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); let p; do p = [r() * 8 - 4, r() * 4.4 - 1.6]; while (this.stuck(...p) || Math.hypot(p[0] - this.pet.x, p[1] - this.pet.z) < 1.5);
    this.food.push({ kind, o, size: hop ? .62 : 1.15, t: r() * 9, turn: r() * 6.28, wait: 1, v: [0, 0, 0], p: [p[0], 6.4, p[1]], air: true }); return true;
  }
  stuck(x, z) { return Math.abs(x) > 4.7 || z < -2.1 || z > 3 || this.land.blocks.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + .35); }
  insects(dt) {
    for (const f of this.food) { f.t += dt; if (f.held) continue; if (f.kind === 'worm') { this.wriggle(f, dt); continue; } const hop = f.kind === 'hopper'; if (!hop) moveCricket(f.o, f.t, !!f.go && !f.air, f.air);
      if (f.air) { f.v[1] -= 9 * dt; const n = add(f.p, f.v, dt); if (this.stuck(n[0], n[2]) && !this.stuck(f.p[0], f.p[2])) { f.v[0] *= -.4; f.v[2] *= -.4; n[0] = f.p[0]; n[2] = f.p[2]; } f.p = n; const y = this.floor(n[0], n[2]); if (n[1] <= y) { n[1] = y; f.air = false; f.wait = 1 + Math.random() * 3; f.go = 0; f.v = [0, 0, 0]; } }
      else { f.wait -= dt; if (f.wait < 0) { const k = Math.random(), out = this.stuck(f.p[0], f.p[2]); f.wait = .6 + Math.random() * 2.6; f.go = k < .5 ? 1 : 0; f.turn = out || Math.random() < .2 ? Math.atan2(.6 - f.p[2], -f.p[0]) : f.turn + (Math.random() - .5) * 2.4; if (k > (hop ? .72 : .86)) { const s = hop ? 2 : 1.4; f.air = true; f.v = [Math.cos(f.turn) * s, 2.2 + Math.random() * (hop ? 1.6 : .8), Math.sin(f.turn) * s]; f.p[1] += .02; } } if (f.go) { const s = hop ? .3 : .7, n = [f.p[0] + Math.cos(f.turn) * s * dt, 0, f.p[2] + Math.sin(f.turn) * s * dt]; if (this.stuck(n[0], n[2]) && !this.stuck(f.p[0], f.p[2])) f.turn += 2; else f.p = [n[0], this.floor(n[0], n[2]), n[2]]; } }
      this.basis(f.o, [Math.cos(f.turn), f.air ? clamp(f.v[1] * .15, -.4, .4) : 0, Math.sin(f.turn)], [0, 1, 0], f.p, f.size); }
    this.clear();
  }
}

// ---------- the bearded dragon ----------
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
class Dragon {
  constructor(home) {
    const { T, group } = home; Object.assign(this, { home, T, x: [-.6, 1.5, -2.4][home.index] * home.edge, z: [.2, 1.3, -.7][home.index] * home.edge, h: [-.3, 2.6, 1][home.index], rise: 0, alert: .5, speed: 0, gait: 0, turn: 0, yaw: 0, pitch: 0, gape: 0, lid: 0, bob: 0, wave: 0, tilt: 0, t: 0, mood: 'look', wait: 3, goal: null, chew: 0, core: 31, warm: 28, pet: true, live: true, person: false, name: 'Bearded dragon', pos: new T.Vector3(-.6, .9, .2), act: null, gy: 0, gp: 0 });
    const pink = new T.MeshPhysicalMaterial({ color: 0xc9828a, roughness: .25, clearcoat: .8 }), rod = new T.CylinderGeometry(.05, .06, 1, 10); rod.translate(0, .5, 0); this.rod = new T.Mesh(rod, pink); this.pad = new T.Mesh(new T.SphereGeometry(1, 14, 10), pink); for (const o of [this.rod, this.pad]) { o.visible = false; o.castShadow = true; o.frustumCulled = false; group.add(o); } this.Y = new T.Vector3(0, 1, 0); this.v = new T.Vector3();
    const E = this.E = home.edge, put = ([x, z], a = 0, b = 0) => [(x + a) * E, (z + b) * E]; this.bowl = put(BOWL); this.rock = put(BASK); this.bed = put(BED, [0, -1.7, 1.9][home.index], [0, .3, .5][home.index]); this.sip = 1.95 + (E - 1) * .95;
    home.ready.then(p => { const own = { skin: p.mats.skin.clone(), eye: p.mats.eye.clone() }, mine = { ...p, mats: { ...p.mats, ...own }, shapes: n => p.shapes(n).map(([g, m]) => [g, m === p.mats.skin ? own.skin : m === p.mats.eye ? own.eye : m]) }; this.body = new DragonBody(T, group, mine, home.land); this.skin = own.skin; }, e => { console.warn('The bearded dragon could not be loaded:', e); this.failed = true; });
  }
  update(dt) {
    if (!this.body) return; const h = this.home; this.t += dt; this.warm = h.heatAt([this.x, 0, this.z]); this.core += (this.warm - this.core) * (1 - Math.exp(-dt / 45)); this.want = { speed: 0, turn: 0, yaw: 0, pitch: 0, rise: 0, alert: .35, gape: 0 }; this.think(dt); const w = this.want, ease = (k, to, rate) => { this[k] += (to - this[k]) * Math.min(1, dt * rate); };
    ease('speed', w.speed, 6); ease('turn', w.turn, 6); ease('rise', Math.abs(w.speed) > .05 || Math.abs(w.turn) > .2 ? 1 : w.rise, 4); ease('alert', w.alert, 2.5); ease('yaw', clamp(w.yaw, -1, 1), this.strike ? 14 : 4); ease('pitch', clamp(w.pitch, -.85, .5), this.strike ? 16 : 4); ease('lid', this.mood === 'sleep' ? 1 : Math.sin(this.t * .9) > .992 ? 1 : 0, 12); this.chew = Math.max(0, this.chew - dt); ease('gape', this.strike ? w.gape : Math.max(w.gape, this.chew > 0 ? Math.max(0, Math.sin(this.chew * 10)) * .3 : 0), this.strike ? 26 : 9); ease('tilt', w.tilt || 0, 3);
    this.h += this.turn * dt; const step = this.speed * dt, nx = this.x + Math.cos(this.h) * step, nz = this.z + Math.sin(this.h) * step; [this.x, this.z] = h.land.push([clamp(nx, -4.6 * this.E, 4.6 * this.E), clamp(nz, -2.6 * this.E, 2.9 * this.E)], .5); const fx = this.x + Math.cos(this.h) * 1.75, fz = this.z + Math.sin(this.h) * 1.75; this.x -= fx - clamp(fx, -5.5 * this.E, 5.5 * this.E); this.z -= fz - clamp(fz, -3.5 * this.E, 3.5 * this.E); this.gait += dt * (this.speed * 4.4 + Math.abs(this.turn) * 1.5); this.body.update(this, dt); this.lash(dt); if (this.speed > .05) { const P = h.glass.prints, E = this.E, c = Math.cos(this.h), s = Math.sin(this.h); P?.walk(this, this.x, this.z, this.h, DRAGON, E, { life: 150 }); P?.trail(this.tailId ||= {}, 'drag', this.x - c * 2 * E, this.z - s * 2 * E, .13 * E, { life: 150, step: .16 }); } this.pos.set(...this.body.heart);
    const cold = smooth(27, 20, this.core), hot = smooth(36, 41, this.core), b = 1.75 - cold * .6 + hot * .45, dull = Math.max(smooth(75, 100, h.set.hunger), smooth(75, 100, h.set.thirst)) * .2; this.skin.color.setRGB(b - dull, (b - dull) * .94, (b - dull) * .82);   // dark when cold, pale when hot
  }
  /** steers towards a spot, round the rocks; true once there */
  go(x, z, pace, stop = .25) {
    const w = this.want, dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz); if (d < stop) return true; let vx = dx / d, vz = dz / d; for (const [bx, bz, r] of this.home.land.blocks) { const ex = this.x + Math.cos(this.h) * .5 - bx, ez = this.z + Math.sin(this.h) * .5 - bz, e = Math.hypot(ex, ez), near = r + 1; if (e < near && Math.hypot(x - bx, z - bz) > .2) { const k = (near - e) / near * 2.4, side = Math.sign(ex * vz - ez * vx) || 1; vx += ex / e * k + -vz * -side * k * .5; vz += ez / e * k + vx * -side * k * .3; } }
    const e = turnTo(this.h, Math.atan2(vz, vx)); w.turn = clamp(e * 2.6, -2, 2); w.speed = pace * clamp(Math.cos(e) * 1.3 - .2, 0, 1) * clamp((d - stop) * 2 + .25, .25, 1) * clamp((this.core - 14) / 14, .3, 1); w.yaw = clamp(e * .7, -.7, .7); w.alert = .25; return false;
  }
  look(p) { const n = this.body.neck, dx = p[0] - n[0], dz = p[2] - n[2]; return [turnTo(this.h, Math.atan2(dz, dx)), Math.atan2(p[1] - n[1] - .1, Math.hypot(dx, dz))]; }
  think(dt) {
    const h = this.home, s = h.set, w = this.want, dark = h.glow < .25; this.wait -= dt; this.wave += ((this.act === 'wave' && this.wait > 0 ? 1 : 0) - this.wave) * Math.min(1, dt * 4); this.bob = this.act === 'bob' && this.wait > 0 ? Math.sin(this.t * 9) : this.bob * .9; if (this.strike) return this.hit(dt);
    if (dark) { this.act = null; this.prey = null; if (this.mood !== 'sleep') { this.mood = 'bed'; this.late = (this.late || 0) + dt; if (this.go(...this.bed, .7, .35) || this.late > 25) this.mood = 'sleep'; } else { w.alert = 0; w.pitch = -.1; w.yaw = .2; } return; } this.late = 0; if (this.mood === 'sleep' || this.mood === 'bed') { this.mood = 'look'; this.wait = 3; }
    const food = s.hunger > 8 && this.chew <= 0 ? h.food.filter(f => !f.eaten && !(f.drop > 0) && !(f.air && f.p[1] > 3 * this.E)) : []; if (this.prey && !food.includes(this.prey)) this.prey = null; if (!this.prey && food.length) { const far = f => Math.hypot(f.p[0] - this.x, f.p[2] - this.z); this.prey = food.reduce((a, b) => far(a) < far(b) ? a : b); this.chase = 0; this.act = null; }
    if (this.prey) {
      const p = this.prey.p, d = Math.hypot(p[0] - this.x, p[2] - this.z), e = turnTo(this.h, Math.atan2(p[2] - this.z, p[0] - this.x)), m = this.body.mouth, reach = len(sub(p, m)); this.mood = 'hunt'; this.goal = null; this.chase += dt; const [y, a] = this.look(p);
      if (d < 2.05) { w.turn = clamp(e * 3, -1.8, 1.8); w.speed = d < 1.25 && Math.abs(e) < .7 ? -.5 : d > 1.75 && Math.abs(e) < .5 ? .5 : 0; w.rise = .5; } else this.go(p[0], p[2], d > 3 ? 2 : 1.3, 1.9); w.yaw = y; w.pitch = a; w.alert = .1; w.tilt = d < 2.6 ? .12 : 0;
      if (reach < 1.15 && Math.abs(e) < .5 && !this.prey.air) { this.strike = { t: 0, prey: this.prey }; } else if (this.chase > 14) { this.chase = 0; if (this.prey.kind === 'worm') { this.away = 1.2; } else { this.prey.turn = Math.atan2(.4 - p[2], -p[0]); this.prey.go = 1; this.prey.wait = 1.5; } } if (this.away > 0) { this.away -= dt; w.speed = -.7; w.turn = .5; } return;
    }
    if (this.mood === 'hunt') { this.mood = 'look'; this.wait = 2; } if (this.chew > 0) { w.alert = .6; w.rise = .2; return; }
    if ((s.thirst > 55 || this.mood === 'drink' && s.thirst > 6) && s.bowl > 5) {                                                                     // walks over and laps from the bowl
      const a = Math.atan2(this.z - this.bowl[1], this.x - this.bowl[0]), away = clamp(a, -1.1, .5), x = this.bowl[0] + Math.cos(away) * this.sip, z = this.bowl[1] + Math.sin(away) * this.sip, face = turnTo(this.h, Math.atan2(this.bowl[1] - this.z, this.bowl[0] - this.x)); this.act = null; this.goal = null; this.mood = 'drink'; if (Math.hypot(this.x - this.bowl[0], this.z - this.bowl[1]) > this.sip + .25 ? this.go(x, z, .9, .3) : true) { w.turn = clamp(face * 2.6, -1.6, 1.6); if (Math.abs(face) < .25) { const [y, q] = this.look([this.bowl[0] + Math.cos(this.h + Math.PI) * .3, h.bowlY + .3, this.bowl[1] + Math.sin(this.h + Math.PI) * .3]); w.yaw = y; w.pitch = q; w.alert = 0; w.rise = .3; if (this.pitch < q * .7 + .1) { w.gape = Math.max(0, Math.sin(this.t * 8)) * .25; s.thirst = clamp(s.thirst - dt * 5, 0, 100); s.bowl = clamp(s.bowl - dt * .8, 0, 100); } } } return;
    }
    if (this.mood === 'drink') { this.mood = 'look'; this.wait = 3; }
    const f = h.ctx.finger; if (f?.on) {                              // trots over to a finger on the glass, then sits up and looks at it
      const [gx, gz] = h.land.push([clamp(f.spot[0], -4.3 * this.E, 4.3 * this.E), clamp(f.spot[2], -2.4 * this.E, 2.7 * this.E)], .7), d = Math.hypot(gx - this.x, gz - this.z), [y, a] = this.look(f.at); this.goal = null; this.act = null; this.mood = 'watch'; this.wait = 2.5; this.near = d < (this.near ? 1.9 : 1.35); if (f.taps !== this.taps) { this.taps = f.taps; this.stare = .7; } if ((this.stare = (this.stare || 0) - dt) < 0 && !this.near) { this.go(gx, gz, d > 2.5 ? 1.7 : 1.1, 1.2); w.pitch = clamp(a, -.2, .3); }
      else { const e = turnTo(this.h, Math.atan2(f.at[2] - this.z, f.at[0] - this.x)); w.turn = Math.abs(e) > .5 ? clamp(e * 2, -1.7, 1.7) : 0; w.yaw = clamp(y, -.95, .95); w.pitch = clamp(a, -.4, .5); w.alert = 1; w.rise = .75; w.tilt = Math.sin(this.t * .8) > .3 ? .16 : 0; } return;
    } if (this.mood === 'watch') { this.mood = 'look'; this.near = false; this.wait = 1.5; }
    // warms up on the rock, cools off away from it, and wanders in between
    const onRock = Math.hypot(this.x - this.rock[0], this.z - this.rock[1]) < .8; if (!this.goal && this.wait < 0) { this.act = null; if (this.core < 32 && !onRock && h.bask > h.air + 2) this.goal = [...this.rock, 'bask']; else if (onRock && this.core < 36.5) { this.mood = 'bask'; this.wait = 6 + Math.random() * 8; } else { const r = Math.random(); if (r < .22) { this.act = 'bob'; this.wait = 2; } else if (r < .42) { this.act = 'wave'; this.wait = 3.2; } else if (r < .55 && !onRock) this.wait = 4 + Math.random() * 6; else { let x, z, n = 0; do { x = (Math.random() * 7.4 - 3.7) * this.E; z = (Math.random() * 4 - 1.5) * this.E; } while ((h.stuck(x, z) || onRock && Math.hypot(x - this.rock[0], z - this.rock[1]) < 2) && n++ < 60); this.goal = [x, z, 'walk']; } this.mood = this.goal ? 'walk' : 'look'; } this.gy = (Math.random() - .5) * 1.3; this.gp = (Math.random() - .4) * .35; this.stray = 0; }
    if (this.goal) { this.mood = 'walk'; this.stray += dt; if (this.go(this.goal[0], this.goal[1], .8, .3) || this.stray > 14) { this.mood = this.goal[2] === 'bask' ? 'bask' : 'look'; this.goal = null; this.wait = 5 + Math.random() * 8; } return; }
    w.yaw = this.gy; w.pitch = this.gp; w.alert = this.mood === 'bask' ? .55 : .8; w.rise = this.act ? .7 : .12; if (this.act === 'wave') { w.yaw = .2; w.alert = 1; } if (this.core > 36.8) { w.gape = .7; w.pitch = .15; }                       // a hot dragon sits with its mouth open
  }
  /** the strike: a lunge and a sticky tongue, then the jaws */
  hit(dt) {
    const q = this.strike, w = this.want, p = q.prey.p, [y, a] = this.look(p); q.t += dt; w.yaw = y; w.pitch = a; w.alert = 0; w.rise = .5; w.gape = q.t < .34 ? 1 : 0; w.speed = q.t < .16 ? .4 : q.t < .32 ? 1.6 : -.3; if (q.t > .2) q.prey.held = true;
    if (q.t > .46) { q.prey.eaten = true; this.strike = null; this.prey = null; this.chew = 2.4; this.wait = 3; const s = this.home.set; s.hunger = clamp(s.hunger - { worm: 9, cricket: 13, hopper: 24 }[q.prey.kind], 0, 100); s.eaten++; this.home.ctx.audio?.play?.('pop', { volume: .07, pitch: .7 }); this.home.keep(); }
  }
  lash() {
    const q = this.strike; this.rod.visible = this.pad.visible = !!q && q.t > .1; if (!this.rod.visible) return; const from = this.body.spot(24, [2.45, 2.35, 0]), out = q.t < .2 ? smooth(.1, .2, q.t) : 1 - smooth(.22, .42, q.t); if (!q.to || q.t < .2) q.to = [...q.prey.p.slice(0, 1), q.prey.p[1] + .08, q.prey.p[2]]; const tip = from.map((v, i) => lerp(v, q.to[i], Math.max(.05, out))), d = sub(tip, from), l = Math.max(.02, len(d)); this.rod.position.set(...from); this.rod.quaternion.setFromUnitVectors(this.Y, this.v.set(...d.map(v => v / l))); this.rod.scale.set(1, l, 1); this.pad.position.set(...tip); this.pad.scale.set(.085, .06, .085); if (q.prey.held) { q.prey.p = tip; q.prey.o.position.set(...tip); }
  }
  get words() { const s = this.home.set; if (this.failed) return 'The dragon did not load. Check the connection.'; if (!this.body) return 'Moving in…'; if (this.mood === 'sleep') return 'Asleep'; if (this.strike || this.prey) return 'Hunting'; if (this.chew > 0) return 'Eating'; if (this.wave > .3) return 'Waving'; if (this.act === 'bob' && this.wait > 0) return 'Bobbing its head'; if (this.mood === 'drink') return 'Drinking'; if (this.mood === 'watch') return this.near ? 'Watching your finger' : 'Coming to see you'; return s.thirst > 60 ? 'Thirsty, fill its bowl' : this.core < 25 ? 'Cold and slow, wants to warm up' : this.core > 36.8 ? 'Hot, cooling off with its mouth open' : s.hunger > 70 ? 'Hungry' : this.mood === 'bed' ? 'Going to bed' : this.mood === 'bask' ? 'Basking' : this.goal?.[2] === 'bask' ? 'Heading for the warm rock' : this.mood === 'walk' ? 'Out for a walk' : 'Looking around'; }
}
