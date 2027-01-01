// The frog tank: a wet corner of rainforest with a pool, mossy ground and thick branches, and frogs that climb, hop, hunt and come to a finger on the glass.
// bake_frogs.mjs gives every frog its movements (sitting, looking, walking, jumping); this file decides where it goes, and presses its feet onto whatever it sits on: ground, stone, branch or glass.
import { clamp, lerp, random } from './diorama.js';
import { Terrarium, terrarium, tubeOf, barkSheets, sampled, smooth, wave, add, sub, len, unit, cross, mix } from './terrarium.js';
import { Floor } from './desert.js';
import { Den, leafLitter } from './dens.js';
import { dragonParts } from './dragon.js';
import { loadModels } from './wild.js';
import { anchor, arrange, now } from './layout.js';

const SEA = .1, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], R = Math.random, HOTSPOT = [-3.7, 6.75, -.6]; anchor([HOTSPOT]);
const pool = (x, z) => Math.hypot((x * now.front - 2.5) / 2.75, (z - 1.75) / 1.6) + wave(x * 1.2, z * 1.2) * .07;
const ground = (x, z) => lerp(-.62, .46 + wave(x, z) * .1 + smooth(.8, -3.6, z) * .4 + smooth(-2, -5.5, x * now.back) * .3, smooth(.35, 1.12, pool(x, z)));
const BOUGHS = [                                                       // points along each branch, then its thickness at both ends
  [[[-5.3, .3, -1.5], [-3.4, 1.75, -.9], [-.8, 2.75, -.7], [2, 3.05, -1.2], [5.3, 4.3, -1.9]], .36, .22], [[[-2.4, .3, -3], [-2.9, 2.6, -2.7], [-1.7, 4.6, -2.4], [.9, 5.6, -2.6]], .36, .14],
  [[[4.6, .3, -2.7], [4.2, 2.2, -2.4], [2.9, 4.4, -2.6], [1.9, 6, -2.8]], .32, .12], [[[-5, .55, 1.5], [-3.3, 1.2, 1.35], [-1.5, 1.25, 1.9], [-.2, .35, 2.5]], .27, .17], [[[.9, 2.98, -1], [1.7, 2.3, -.1], [3.1, 2.1, .5], [4.6, 2.55, .7]], .17, .1],
];
anchor(...BOUGHS.map((b, i) => b[0]));   // each keeps to the side its first point is on
export function frogTank() {
  const r = random(23), rocks = [], lilies = []; for (let i = 0; i < 700 && rocks.length < 70; i++) { const x = r() * 11.4 - 5.7, z = r() * 7.4 - 3.7, u = pool(x, z); if (u > .6 && u < 1.12) rocks.push([x, z, .05 + r() ** 2 * .22, .4]); }
  for (let i = 0; i < 400 && lilies.length < 9; i++) { const x = 2.5 * now.front + (r() - .5) * 4.4, z = 1.75 + (r() - .5) * 2.6, s = .2 + r() * .2; if (pool(x, z) < .62 && z < 3.6 && !lilies.some(p => Math.hypot(p.x - x, p.z - z) < p.r + s)) lilies.push({ x, z, r: s, flower: r() < .3 }); }
  return { ...terrarium(), name: 'frogs', turbid: .3, ground, rocks, lilies, grass: (x, z) => smooth(.05, .5, wave(x * 1.3 + 5, z * 1.3)) * smooth(.95, 1.2, pool(x, z)) };
}

//  size: snout to rump in glass units (5 cm); jump: how far it leaps; mouth: where the tongue starts, in body lengths; likes: how much it wants to rest on each kind of place
const KINDS = {
  redeye: { name: 'Red-eyed tree frog', size: 1.2, jump: 4.6, mouth: [.46, .44], night: true, likes: { bough: 3, back: 1.6, side: 1, rock: .3 }, wet: .55, tone: 1.05, fact: 'Sleeps by day with its colours tucked away. When something wakes it, the sudden red eyes startle the hunter for a moment.' },
  schlegel: { name: 'Schlegel’s green tree frog', size: 1, jump: 3.6, mouth: [.46, .38], night: true, likes: { bough: 2.4, rock: 1.4, floor: .5, back: .8 }, wet: .3, tone: 1.15, fact: 'From Japan. The mother whips up a nest of white foam in the mud beside the water and lays her eggs inside.' },
  japan: { name: 'Japanese tree frog', size: .8, jump: 3.4, mouth: [.46, .34], night: true, likes: { bough: 2, rock: 1.6, floor: 1, back: .8 }, wet: .3, tone: 1.15, strike: true, fact: 'Changes between green and brown to match its seat. One has even lived and eaten on a space station.' },
  common: { name: 'Common frog', size: 1.35, jump: 2.6, mouth: [.4, .41], likes: { pool: 3, floor: 1.2, rock: 1 }, wet: .6, tone: 1.2, fact: 'Drinks through the skin of its belly, and pulls its eyes down into its head to push food along.' },
  gold: { name: 'Golden poison frog', size: .84, jump: 1.5, mouth: [.46, .72], likes: { floor: 3, rock: 1.6 }, busy: true, wet: .5, tone: 1.1, fact: 'In the wild it is one of the most poisonous animals there is. The poison comes from its food, so frogs raised in tanks have none.' },
};
export class FrogTank extends Den {
  get start() { return { heat: 27, humid: 80, who: 'redeye' }; }
  get usual() { return { redeye: 4, gold: 5 }[this.set.who] || 3; }
  get limit() { return this.set.who === 'common' ? 5 : 8; }
  get lampAt() { return HOTSPOT; }
  get residents() { return KINDS; }
  resident(who) { return new Troop(this, Array(this.many).fill(who)); }
  get things() { return this.pet.frogs; }
  get care() { return { noHopper: true, night: true, heat: [20, 36], humid: [40, 95], bask: [[23, 29], [18, 23]], air: [[20, 27], [17, 24]], hum: [65, 95], note: (s, day) => s.heat > 31 ? 'That is too hot. Frogs get ill above about 30 °C.' : s.humid < 60 ? 'That is dry. A frog breathes and drinks through its skin, so it must stay damp.' : s.who === 'gold' ? 'Harmless when raised in a tank. Awake by day.' : KINDS[s.who]?.night && day ? 'Night animals. Switch the lamp off to see them get going.' : 'Never handle a frog with dry or soapy hands.' }; }
  get layout() { return [['slab3', -1.35, .55, [1.9, 1.1, 1.6], .4, .12, 0], ['slab', 4.75, .1, [1.8, 1.5, 1.7], 1.9, .14, 0], ['slab2', 2.1, 1.5, [1.5, 1.7, 1.2], .8, -.42, 0], ['stone6', .7, -2.9, [2, 1.9, 1.6], .3, .2, .95], ['stone7', 5.2, -3.2, [1.7, 2, 1.5], 1.1, .2, .9], ['stone1', -5.2, -3.1, [1.8, 2, 1.8], .8, .15, .9], ['stone3', -.1, 3.45, [.7, .7, .7], .2, .1, .35], ['stone0', 5.4, 3.3, [.9, .8, .9], .4, .15, .45]]; }
  get decor() { return [['monstera1', -4.4, -3, 3, .3], ['monstera2', 3.6, -3.15, 2.7, 2], ['banana', -1.1, -3.3, 3.2, 1], ['fern1', 1.9, -3, 2.1, 0], ['fern2', -5.2, -.3, 1.6, 1], ['fern1', -5, 3.1, 1.6, 2], ['fern2', -2.7, 3.4, 1.1, .5], ['fern2', 5.35, -1.2, 1.5, 4], ['fern1', -3.1, -1.9, 1.5, 3], ['monstera1', 5.2, -2.4, 1.7, 4], ['fern2', .1, -1.6, 1.1, 2], ['stick03', -3.2, 2.7, 1.7, .5], ['stick07', .5, .1, 1.6, 2.6], ['pothos', -5.1, -3.3, 1.6, 0, 0, 0, 0, 2.1], ['pothos', 5.2, -3.4, 1.5, 2, 0, 0, 0, 2.3]]; }
  build() {
    const { T, group, k } = this, [bc, bb] = barkSheets(), tube = tubeOf(T); this.bark = new T.MeshStandardMaterial({ map: k.tex(bc), bumpMap: k.tex(bb, false), bumpScale: 2.2, roughness: .88 }); this.green = new T.MeshPhysicalMaterial(); this.dummy = new T.Object3D(); this.land = new Floor((x, z) => this.glass.height(x, z));
    this.boughs = BOUGHS.map(([p, a, b]) => ({ line: sampled(p), a, b })); this.boughs.forEach(({ line, a, b }, i) => { const o = new T.Mesh(tube(line, a, b, 22, i * 2.1), this.bark); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); });
    this.beads = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshPhysicalMaterial({ color: 0x9fb8b4, roughness: .03, transparent: true, opacity: .32, clearcoat: 1 }), 420); this.beads.frustumCulled = false; this.beads.count = 0; this.tips = []; group.add(this.beads);
    const [x, z] = [-2.3 * now.front, 1.05 + 1.9], y = this.land.at(x, z), dish = new T.Mesh(k.dish, new T.MeshPhysicalMaterial({ color: 0x6f6a55, roughness: .5, clearcoat: .4, side: T.DoubleSide })); dish.scale.set(.95, .75, .95); dish.position.set(x, y - .03, z); dish.castShadow = dish.receiveShadow = true; group.add(dish); this.cup = [x, y, z]; this.land.blocks.push([x, z, .5]);
    this.ready = dragonParts(T).then(p => { this.parts = p; this.furnish(p); this.seats(); return p; }).catch(e => { console.warn('Using bare ground:', e); this.land.settle(); this.seats(); });
  }
  dress(p) {
    super.dress(p); const { T } = this, bark = p.tex('bark').clone(), rough = p.tex('barkn').clone(); for (const t of [bark, rough]) { t.repeat.set(1, 1); t.needsUpdate = true; } Object.assign(this.bark, { map: bark, bumpMap: null, normalMap: rough }); this.bark.normalScale.set(1.5, 1.5); this.bark.color.set(0xb9b19a); this.bark.needsUpdate = this.bark.userData.fresh = true; if (!p.wild) return;
    const r = random(6), d = new T.Object3D(), v = new T.Vector3(); for (const [n, x, z, s, t, sink = .04, , , up = 0] of arrange(this.decor)) { if (/stick/.test(n)) continue; d.position.set(x, this.floor(x, z) - sink * s + up, z); d.rotation.set(0, t, 0); d.scale.setScalar(s); d.updateMatrix(); const [g] = p.wild.shapes(n).at(-1), P = g.attributes.position; for (let i = 0; i < 30; i++) { v.fromBufferAttribute(P, Math.floor(r() * P.count)).applyMatrix4(d.matrix); if (v.y > this.floor(v.x, v.z) + .25 && Math.abs(v.x) < 5.8 && Math.abs(v.z) < 3.8) this.tips.push([v.x, v.y - .01, v.z]); } } this.tips.length = Math.min(this.tips.length, 420);
  }
  extra() { leafLitter(this); }
  /** every place a frog can sit: up is the way its back points, bend the roundness of a branch under its feet, axis the way the branch runs */
  seats() {
    const s = this.spots = [], put = (zone, p, up, more = {}) => s.push({ zone, p, up, ...more }); for (const { line, a, b } of this.boughs) for (let w = .9; w < line.L - .5; w += .75) { const d = line.dir(w), side = unit(cross(d, [0, 1, 0])), up = cross(side, d), r = lerp(a, b, w / line.L); if (up[1] > .5) put('bough', add(line.at(w), up, r * .98), up, { bend: r, axis: d }); }
    for (const x of [-4, -2.6, -.6, .8, 2.2, 4]) for (const y of [2.6, 3.9, 5.1]) put('back', [x, y, -3.93], [0, 0, 1]); for (const z of [-2, -.4, 1.4]) for (const y of [2.4, 3.8]) for (const e of [-1, 1]) put('side', [e * 5.93, y, z], [-e, 0, 0]); for (let x = -4.8; x <= 4.9; x += 1.2) for (const y of [1.5, 2.6, 3.7, 4.8]) put('front', [x, y, 3.93], [0, 0, -1]);
    for (let x = -5; x <= 5; x += .85) for (let z = -2.4; z <= 3.3; z += .75) { const q = this.seat(x + Math.sin(x * 7 + z) * .2, z + Math.cos(z * 5 + x) * .15); if (q) s.push(q); }
  }
  /** a place on the ground, on a flat stone or in the shallows; null where there is no room */
  seat(x, z) {
    if (Math.abs(x) > 5.2 || z < -2.7 || z > 3.4 || this.land.blocks.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + .3)) return null; const y = this.land.soft(x, z), base = this.land.base(x, z), stone = this.land.at(x, z) - base > .1; if (y < SEA - .02 && !stone) return y > -.42 ? { zone: 'pool', p: [x, y, z], up: [0, 1, 0] } : null;
    const e = .3, h = (a, b) => this.land.soft(x + a, z + b), up = unit([h(-e, 0) - h(e, 0), 2 * e, h(0, -e) - h(0, e)]); if (up[1] < .8) return null; return { zone: stone ? 'rock' : 'floor', p: [x, y + .01, z], up };
  }
  stuck(x, z) { return Math.abs(x) > 5 || z < -2.4 || z > 3.3 || pool(x, z) < 1.12 || this.land.blocks.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + .3); }
  heatAt(p) { return Terrarium.prototype.heatAt.call(this, p); }
  climate(dt) { Terrarium.prototype.climate.call(this, dt); if (this.hum > 58 || this.spray > 0) this.set.thirst = clamp(this.set.thirst - dt * (this.spray > 0 ? 6 : .6), 0, 100); }
}

/** all the frogs that live here now; the Care panel sees them as one pet */
class Troop {
  constructor(home, kinds) { Object.assign(this, { home, pet: true, live: true, person: false, name: KINDS[kinds[0]].name }); this.frogs = kinds.map((k, i) => new Frog(home, k, i, this)); }
  get pos() { return this.frogs[0].pos; } get warm() { return this.frogs[0].warm; } get x() { return this.pos.x; } get z() { return this.pos.z; }
  leave() { for (const f of this.frogs) f.leave(); }
  startle() { for (const f of this.frogs) f.startle(); }
  update(dt) { if (this.home.ctx.finger?.banging) this.startle(); for (const f of this.frogs) f.update(dt); }
  get words() { const f = this.frogs, s = this.home.set, n = m => f.filter(q => q.mood === m).length; if (f.every(q => q.failed)) return 'The frogs did not load. Check the connection.'; if (f.every(q => !q.o)) return 'Moving in…'; if (f.length === 1) return f[0].words; return n('scared') ? 'Startled, leaping away' : n('eat') ? 'Eating' : n('hunt') ? 'Hunting' : n('watch') ? 'Coming to your finger' : s.hunger > 70 ? 'Hungry' : s.thirst > 60 ? 'Too dry, turn on the mist' : n('sleep') === f.length ? 'Asleep' : n('sleep') ? `${f.length - n('sleep')} awake, ${n('sleep')} asleep` : 'Sitting and looking around'; }
}
class Frog {
  constructor(home, kind, n, troop) {
    const { T, group } = home, k = KINDS[kind]; Object.assign(this, { home, T, kind, k, n, troop, t: R() * 9, wait: 1 + R() * 6, mood: 'rest', pet: true, live: true, person: false, name: k.name, fact: k.fact, big: k.size, warm: 24, pos: new T.Vector3(0, 1.4, 0), fade: 1, clip: 'sit', clock: R() * 5, eat: 0, size: k.size * [1, .92, 1.05, .87, .97, .9, 1.02, .84][n % 8], redo: 0 });
    this.box = new T.Group(); this.box.scale.setScalar(this.size); group.add(this.box); this.q = new T.Quaternion(); this.qa = new T.Quaternion(); this.qi = new T.Quaternion(); this.qb = new T.Quaternion(); this.qm = new T.Quaternion(); this.m = new T.Matrix4(); this.v = [0, 1, 2].map(() => new T.Vector3());
    const pink = new T.MeshPhysicalMaterial({ color: 0xcf7f86, roughness: .22, clearcoat: .9 }), rod = new T.CylinderGeometry(.04, .062, 1, 12, 14); rod.translate(0, .5, 0); { const P = rod.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), w = 1 - .45 * Math.sin(y * Math.PI); P.setX(i, P.getX(i) * w * .42 + Math.sin(y * Math.PI) * .09); P.setZ(i, P.getZ(i) * w); } rod.computeVertexNormals(); } this.rod = new T.Mesh(rod, pink); this.pad = new T.Mesh(new T.SphereGeometry(.062, 16, 12), pink); for (const o of [this.rod, this.pad]) { o.visible = false; o.castShadow = true; o.frustumCulled = false; group.add(o); }
    loadModels(T, 'frogs').then(m => { if (!m) { this.failed = true; return; } if (this.gone) return; const skin = q => { const c = q.clone(); c.side = T.FrontSide; c.roughness = lerp(.6, .34, k.wet); c.clearcoat = k.wet; c.clearcoatRoughness = .28; c.color.setScalar(k.tone); return c; }; this.body = m.moving('f_' + kind, skin); this.cur = this.body.parts.map(([g]) => new Float32Array(g.attributes.position.array.length)); this.body.play('sit', 0); this.rest = this.body.parts.map(([g]) => g.attributes.position.array.slice()); this.o = this.body.copy(); this.o.visible = false; this.box.add(this.o); });
  }
  leave() { this.home.group.remove(this.box, this.rod, this.pad); this.gone = true; if (this.prey) this.prey.by = null; for (const [g, m] of this.body?.parts || []) { g.dispose(); m.dispose(); } }
  startle() { if (!this.seat || this.hop || this.tongue) return; this.scare = 1.8; this.mood = 'scared'; this.drop(); const far = this.near(this.k.jump).filter(s => s.zone !== 'front').sort((a, b) => len(sub(b.p, this.p)) - len(sub(a.p, this.p))); const s = far[Math.floor(R() * Math.min(4, far.length))]; if (s) this.leap(s); }
  drop() { if (this.prey) this.prey.by = null; this.prey = null; }
  // ---------- where to sit
  free(s) { return !this.troop.frogs.some(f => f !== this && f.seat && len(sub(f.seat.p, s.p)) < (f.size + this.size) * .62); }
  /** places within one leap, best liked first when `liked` */
  near(d) { return this.home.spots.filter(s => { const l = len(sub(s.p, this.p)); return l > .35 && l < d && s.p[1] - this.p[1] < d * .62 && this.free(s) && this.clear(s.p); }); }
  /** true when the leap there passes no other frog and no branch */
  clear(to) {
    const l = len(sub(to, this.p)), h = .1 + .2 * l, wood = this.home.wood ||= this.home.boughs.flatMap(({ line, a, b }) => { const o = []; for (let w = 0; w < line.L; w += .3) o.push([line.at(w), lerp(a, b, w / line.L)]); return o; });
    for (const u of [.3, .5, .7]) { const p = add(add(mix(this.p, to, u), [0, 1, 0], 4 * u * (1 - u) * h), [0, 1, 0], .25 * this.size); if (this.troop.frogs.some(f => f !== this && f.p && len(sub(add(f.p, f.up, .3 * f.size), p)) < (f.size + this.size) * .5) || wood.some(([q, r]) => len(sub(q, p)) < r + .22 * this.size)) return false; } return true;
  }
  settle() { const list = this.home.spots.filter(s => this.k.likes[s.zone] && this.free(s)); let sum = 0; for (const s of list) sum += this.weight(s); let r = R() * sum; const s = list.find(q => (r -= this.weight(q)) < 0) || list[0] || this.home.spots[0]; this.seat = s; this.p = this.at(s); this.up = s.up; this.dir = this.heading(s, unit([R() - .5, 0, R() * .8 + .2])); this.face(this.q, this.dir, s.up); this.o.visible = true; }
  weight(s) { const n = { bough: 22, back: 18, side: 12, floor: 60, rock: 8, pool: 12 }[s.zone] || 20; return (this.k.likes[s.zone] || 0) / n * (s.p[2] > -2 ? 1.5 : 1); }
  /** in the shallows it floats with its head out */
  at(s) { return s.zone === 'pool' ? [s.p[0], Math.max(s.p[1], SEA - .3 * this.size), s.p[2]] : s.p; }
  /** the way to face on a seat: as close as possible to where it was going, and head up on glass */
  heading(s, want) { let d = s.up[1] < .5 ? add(want, [0, 1, 0], 1.1) : s.axis && !this.eager ? s.axis.map(v => v * (dot(want, s.axis) < 0 ? -1 : 1)) : want; d = sub(d, s.up.map(v => v * dot(d, s.up))); return len(d) < .05 ? unit(cross(s.up, [1, 0, .01])) : unit(d); }
  face(q, d, up) { const z = unit(cross(d, up)), y = cross(z, d); this.m.makeBasis(this.v[0].set(...d), this.v[1].set(...y), this.v[2].set(...z)); return q.setFromRotationMatrix(this.m); }
  // ---------- moving
  play(clip) { if (this.clip === clip && clip !== 'hop') return; this.last = this.cur.map(a => a.slice()); this.fade = 0; this.clip = clip; this.clock = 0; }
  leap(s, dir) {
    const to = this.at(s), way = sub(to, this.p), l = len(way), flat = l > .1 ? unit([way[0], way[1] * .5, way[2]]) : this.dir; this.hop = { t: 0, a: this.p, b: to, from: this.seat, s, l, d: .34 + .1 * Math.sqrt(l) + .05 * l, high: .1 + .2 * l, amp: clamp(l / 1.1, .28, 1) }; const d = this.dir = dir || this.heading(s, flat); this.qa.copy(this.q); this.face(this.qb, d, s.up); if (l > .5) { const up = unit(add(this.seat.up, [0, 1, 0], .6)); let f = sub(flat, up.map(v => v * dot(flat, up))); this.face(this.qm, len(f) > .1 ? unit(f) : d, len(f) > .1 ? up : s.up); } else this.qm.copy(this.qb); this.seat = s; this.up = s.up; this.play('hop'); this.turn = 0;
  }
  /** one leap that brings it closer to a point; false when it is as close as it can get */
  towards(p, extra) { const now = len(sub(p, this.p)), list = this.near(this.k.jump); if (extra && len(sub(extra.p, this.p)) < this.k.jump && this.free(extra)) list.push(extra); let best = null, d = now - .3; for (const s of list) { if (s.zone === 'front' && !this.eager || s.zone === 'pool' && !this.k.likes.pool || /back|side|front|bough/.test(s.zone) && !this.k.night) continue; const q = len(sub(p, s.p)); if (q < d) { d = q; best = s; } } if (!best) return false; this.leap(best); return true; }
  /** turns on the spot to look at a point; true once it does */
  look(p, dt, near = .22) {
    let d = sub(p, this.p); d = sub(d, this.up.map(v => v * dot(d, this.up))); if (len(d) < .12) return true; d = unit(d); const e = Math.atan2(dot(cross(this.dir, d), this.up), dot(this.dir, d)); if (Math.abs(e) < near) { if (this.clip === 'walk') this.play('sit'); return true; }
    if (!this.body.clips.walk || Math.abs(e) > 1.7) { if ((this.turn = (this.turn || 0) - dt) < 0) { this.turn = .5; this.eager = true; const a = clamp(e, -1.5, 1.5), n = this.spin(a); this.leap({ ...this.seat }, n); this.eager = false; } return false; }
    if (this.clip !== 'walk') this.play('walk'); this.dir = this.spin(Math.sign(e) * Math.min(Math.abs(e), dt * 1.5)); this.face(this.q, this.dir, this.up); return false;
  }
  spin(a) { const s = cross(this.up, this.dir); return unit(add(this.dir.map(v => v * Math.cos(a)), s, Math.sin(a))); }
  get snout() { const [x, y] = this.k.mouth; return add(add(this.p, this.dir, x * this.size), this.up, y * this.size); }
  ring(p, s) { if (p[1] < SEA + .02) this.home.ctx.modules.water?.ripples?.add?.(p[0], p[2], .22 * this.size + .08, s); }
  // ---------- deciding
  update(dt) {
    if (!this.o || !this.home.spots) return; if (!this.seat) this.settle(); this.t += dt; this.clock += dt; this.fade = Math.min(1, this.fade + dt * (this.clip === 'hop' ? 9 : 5)); this.eat = Math.max(0, this.eat - dt); this.scare = Math.max(0, (this.scare || 0) - dt); if (this.hop) this.fly(dt); else if (this.tongue) this.lash(dt); else this.think(dt);
    this.box.position.set(...this.p); this.box.quaternion.copy(this.q); this.pos.set(...add(this.p, this.up, .3 * this.size)); this.warm = this.home.heatAt(this.p); if ((this.redo -= dt) < 0 || this.hop || this.tongue || this.fade < 1) { this.redo = .05; this.shape(); }
  }
  fly(dt) {
    const h = this.hop; h.t += dt; const u = h.t / h.d, go = clamp((u - .22) / .6, 0, 1), w = smooth(0, 1, go) * .4 + go * .6; if (u > .22 && !h.off) { h.off = true; this.ring(h.a, -1); } this.p = mix(h.a, h.b, w); if (h.l > .1) this.p = add(this.p, [0, 1, 0], 4 * w * (1 - w) * h.high); if (u < .5) this.q.slerpQuaternions(this.qa, this.qm, smooth(0, .3, u)); else this.q.slerpQuaternions(this.qm, this.qb, smooth(.55, .85, u));
    if (u >= .82 && !h.down) { h.down = true; this.ring(h.b, -1.6); } if (u >= 1) { this.p = h.b; this.q.copy(this.qb); this.hop = null; this.play('sit'); this.still = .12 + R() * .3; }
  }
  think(dt) {
    const h = this.home, s = h.set, k = this.k, dark = h.glow < .25, f = h.ctx.finger; this.wait -= dt; if ((this.still = (this.still || 0) - dt) > 0) return; const asleep = dark && !k.night;
    if (this.scare > 0) { this.mood = 'scared'; return; } if (this.eat > 0) { this.mood = 'eat'; return; }
    if (this.prey && (this.prey.eaten || this.prey.held)) this.drop(); if (!this.prey && s.hunger > 6 && !asleep) { const list = h.food.filter(q => !q.eaten && !q.held && !q.by && !(q.drop > 0) && !(q.air && q.p[1] > 2.5) && len(sub(q.p, this.p)) < 8); if (list.length) { this.prey = list.reduce((a, b) => len(sub(a.p, this.p)) < len(sub(b.p, this.p)) ? a : b); this.prey.by = this; this.chase = 0; } }
    if (this.prey) {
      const p = this.prey.p, d = len(sub(p, this.snout)), reach = this.size * .75 + .35; this.mood = 'hunt'; this.chase += dt; if (this.chase > 22) { this.drop(); this.wait = 3; return; } if (d < reach) { if (this.look(p, dt, .3) && !this.prey.air) { this.tongue = { t: 0, prey: this.prey }; if (k.strike) this.play('strike'); else if (this.kind === 'common') this.play('croak'); } return; }
      if ((this.pause = (this.pause || 0) - dt) > 0) return; const v = sub(p, this.p), l = Math.hypot(v[0], v[2]) || 1, b = this.size * .95, spot = h.seat(p[0] - v[0] / l * b, p[2] - v[2] / l * b), good = spot && (spot.zone !== 'pool' || k.likes.pool) ? spot : null; this.pause = .5 + R() * .5; if (!this.towards(p, good)) this.look(p, dt); return;
    }
    if (f?.on && !asleep) {                                            // tree frogs climb onto the glass by the finger, the others hop up to it on the ground
      this.mood = 'watch'; this.wait = 3; const goal = k.night && f.at[1] > 1 ? [f.at[0], f.at[1], 3.93] : [clamp(f.spot[0], -4.8, 4.8), 0, clamp(f.spot[2], -2.4, 3)], d = len(sub(goal, this.p)); if (f.taps !== this.taps) { this.taps = f.taps; this.pause = R() * .5; } if (d > 1.3 && (this.pause = (this.pause || 0) - dt) < 0) { this.pause = .35 + R() * .8; this.eager = true; const own = goal[1] > 1 && goal[0] > -5 && goal[0] < 5 && goal[1] < 5.6 ? { zone: 'front', p: goal, up: [0, 0, -1] } : h.seat(goal[0], goal[2]), went = this.towards(goal, own && (own.zone !== 'pool' || k.likes.pool) ? own : null); this.eager = false; if (went) return; } if (this.pause > 0 || d <= 1.3) this.look(f.at, dt, .35); return;
    }
    if (asleep) { this.mood = 'sleep'; if (this.clip !== 'sit') this.play('sit'); return; } if (this.clip === 'walk') this.play('sit');
    this.mood = k.night && !dark ? 'doze' : 'rest'; if (this.seat.zone === 'front') this.wait = Math.min(this.wait, 2); if (this.clip !== 'sit' && this.clock > this.body.clips[this.clip].seconds) this.play('sit');
    if (this.wait < 0) {
      const r = R(); this.wait = (k.night && !dark ? 12 : k.busy ? 3 : 6) * (.5 + R()); if (r < .3 && this.body.clips.look) return this.play('look'); if (r < .25 && this.body.clips.croak) return this.play('croak');
      const list = this.near(k.jump * .85).filter(q => k.likes[q.zone]); let sum = 0; for (const q of list) sum += this.weight(q); let w = R() * sum; const to = list.find(q => (w -= this.weight(q)) < 0); if (to) this.leap(to); else if (this.seat.zone === 'front') this.towards([this.p[0], 0, 1]);
    }
  }
  lash(dt) {
    const q = this.tongue, own = this.k.strike, prey = q.prey, from = this.snout; q.t += dt; const wide = this.kind === 'common', a = own ? .75 : wide ? .36 : .07, b = own ? .82 : wide ? .4 : .1, c = own ? 1 : wide ? .58 : .26, out = q.t < a ? smooth(a - .07, a, q.t) : q.t < b ? 1 : 1 - smooth(b, c, q.t); if (q.t < a) q.to = [...prey.p.slice(0, 1), prey.p[1] + .06, prey.p[2]]; const tip = mix(from, q.to, Math.max(.02, out)), d = sub(tip, from), l = Math.max(.02, len(d)); this.rod.visible = this.pad.visible = out > .03;
    this.rod.position.set(...from); { const y = unit(d), z = unit(cross(this.up, y)), x = cross(y, z); this.m.makeBasis(this.v[0].set(...x), this.v[1].set(...y), this.v[2].set(...z)); this.rod.quaternion.setFromRotationMatrix(this.m); } this.rod.scale.set(this.size, l, this.size); this.pad.position.set(...tip); this.pad.quaternion.copy(this.rod.quaternion); this.pad.scale.set(this.size * .5, this.size * 1.25, this.size); if (q.t >= a) { prey.held = true; prey.p = tip; prey.o.position.set(...tip); prey.o.scale.setScalar(prey.o.scale.x * (1 - dt * 2)); }
    if (q.t > c) { this.rod.visible = this.pad.visible = false; this.tongue = null; prey.eaten = true; this.prey = null; this.eat = 2.2; const s = this.home.set; s.hunger = clamp(s.hunger - (prey.kind === 'worm' ? 8 : 12), 0, 100); s.eaten++; this.home.ctx.audio?.play?.('pop', { volume: .07, pitch: 1.1 }); this.home.keep(); if (!own) this.play('sit'); }
  }
  // ---------- the shape of the skin
  shape() {
    const { body, hop, size } = this, c = body.clips[this.clip]; body.play(this.clip, this.clip === 'hop' ? clamp(hop ? hop.t / hop.d : 1, 0, 1) * c.seconds : c.loop ? this.clock : Math.min(this.clock, c.seconds)); const amp = hop ? hop.amp : 1, f = smooth(0, 1, this.fade), grip = seat => seat?.bend ? seat : null, u = hop ? hop.t / hop.d : 1, on = grip(hop && u < .5 ? hop.from : this.seat), hold = !on ? 0 : !hop ? 1 : u < .5 ? 1 - smooth(.15, .35, u) : smooth(.7, .95, u), gulp = this.eat > 0 ? Math.max(0, Math.sin(this.eat * 9)) * .03 : 0;
    let ax = 0, az = 0, r = 1; if (on) { const v = this.v[0].set(...on.axis).applyQuaternion(this.qi.copy(this.q).invert()); ax = v.x; az = v.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; r = on.bend / size; }
    body.parts.forEach(([g], i) => {
      const P = g.attributes.position, a = P.array, cur = this.cur[i], last = this.last?.[i], rest = this.rest[i]; for (let j = 0; j < a.length; j += 3) {
        let x = a[j], y = a[j + 1], z = a[j + 2]; if (amp < 1) { x = rest[j] + (x - rest[j]) * amp; y = rest[j + 1] + (y - rest[j + 1]) * amp; z = rest[j + 2] + (z - rest[j + 2]) * amp; } if (f < 1 && last) { x = last[j] + (x - last[j]) * f; y = last[j + 1] + (y - last[j + 1]) * f; z = last[j + 2] + (z - last[j + 2]) * f; } cur[j] = x; cur[j + 1] = y; cur[j + 2] = z;
        if (gulp && x > .15 && y < .5 && y > .15) y -= gulp * (x - .15);
        if (hold) { const s = z * ax - x * az, t = Math.max(-2.1, Math.min(2.1, s / r)), low = Math.max(0, Math.min(1, (.42 - y) / .3)), k = hold * low, e = (r * Math.sin(t) - s) * k; x -= az * e; z += ax * e; y += r * (Math.cos(t) - 1) * k; }
        a[j] = x; a[j + 1] = y; a[j + 2] = z;
      } P.needsUpdate = true;
    });
  }
  get words() { const s = this.home.set; return this.failed ? 'The frog did not load. Check the connection.' : !this.o ? 'Moving in…' : this.mood === 'scared' ? 'Startled' : this.tongue || this.mood === 'eat' ? 'Eating' : this.mood === 'hunt' ? 'Hunting' : this.mood === 'watch' ? 'Coming to your finger' : this.mood === 'sleep' ? 'Asleep' : s.hunger > 70 ? 'Hungry' : s.thirst > 60 ? 'Too dry, turn on the mist' : this.seat?.zone === 'pool' ? 'Soaking in the pool' : /back|side|front/.test(this.seat?.zone) ? 'Holding onto the glass with its toe pads' : this.mood === 'doze' ? 'Dozing until dark' : 'Sitting and looking around'; }
}
