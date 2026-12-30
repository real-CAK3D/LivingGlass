// What the seasons bring to the streets: plows, trick-or-treaters, egg hunts, mowers, leaf raking, ice cream trucks, school buses, Santa.
// The dates, hours and weather that start them are real for the place on show. The people and trucks are made up.
import { Solid, clamp, hex, pick, random } from './diorama.js';

const easter = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return [Math.floor(n / 31), n % 31 + 1]; };
const from = (c, m1, d1, m2, d2) => { const n = c.month * 100 + c.day, a = m1 * 100 + d1, b = m2 * 100 + d2; return a <= b ? n >= a && n <= b : n >= a || n <= b; };
const nearEaster = c => { const [m, d] = easter(c.year); return Math.abs(Date.UTC(c.year, m - 1, d) - Date.UTC(c.year, c.month - 1, c.day)) <= 864e5; };
export const EVENTS = {
  plow: ['Plow trucks', c => c.ground > .12 || c.snow > .15],
  shovel: ['Shoveling snow', c => c.ground > .25 && c.hour > 6.5 && c.hour < 20],
  snowplay: ['Snowball fights', c => c.ground > .3 && c.hour > 9 && c.hour < 18 && c.temp > -14 && !c.storm],
  eggs: ['Easter egg hunt', c => nearEaster(c) && c.hour > 8.5 && c.hour < 17 && c.dry],
  mow: ['Lawn mowing', c => from(c, 4, 1, 10, 5) && c.temp > 13 && c.dry && c.hour > 9 && c.hour < 18.5],
  sprinkler: ['Sprinklers', c => from(c, 6, 1, 9, 5) && c.temp > 20 && c.dry && (c.hour > 5.5 && c.hour < 9.5 || c.hour > 17.5 && c.hour < 20.5)],
  icecream: ['Ice cream truck', c => from(c, 5, 20, 9, 15) && c.temp > 21 && c.dry && c.hour > 12 && c.hour < 20],
  flags: ['Fourth of July flags', c => from(c, 7, 1, 7, 5)],
  school: ['School buses', c => c.week > 0 && c.week < 6 && !from(c, 6, 5, 8, 12) && !from(c, 12, 20, 1, 3) && !(c.month === 11 && c.week > 3 && c.day > 21 && c.day < 30) && c.snow < .5 && (c.hour > 6.6 && c.hour < 8.7 || c.hour > 14.6 && c.hour < 16.4)],
  rake: ['Raking leaves', c => from(c, 10, 10, 12, 1) && c.ground < .1],
  pumpkins: ['Pumpkins', c => from(c, 10, 1, 11, 27)],
  treat: ['Trick-or-treaters', c => c.month === 10 && c.day === 31 && c.hour > 17 && c.hour < 21.3],
  trot: ['Turkey trot', c => c.month === 11 && c.week === 4 && c.day > 21 && c.day < 29 && c.hour > 7.5 && c.hour < 11],
  santa: ["Santa's sleigh", c => c.month === 12 && c.day === 24 && c.hour > 17 || c.month === 12 && c.day === 25 && c.hour < 6],
  trash: ['Garbage day', c => c.week === 2 && c.hour > 6 && c.hour < 14],
  utility: ['Power repair truck', c => c.storm > .4],
};
let forced = null; export const force = k => (forced = k); export const isForced = k => forced === k;
/** date() gives { year, month, day, week 0-6, hour } where the scene is; weather() and snow() as for the streets */
export class Calendar {
  constructor(hooks) { this.hooks = hooks; this.live = {}; }
  read() { const w = this.hooks.weather(), g = this.hooks.snow(0, 0), c = { ...this.hooks.date(), temp: w.temp ?? 12, snow: w.snow || 0, storm: w.storm || 0, ground: g, dry: !(w.rain > .1) && !(w.snow > .1) && g < .1 }; for (const k in EVENTS) this.live[k] = !!EVENTS[k][1](c); }
  on(k) { return forced === k || !!this.live[k]; }
  get now() { return Object.keys(EVENTS).filter(k => this.on(k)); }
}

const COSTUMES = [['a ghost', 0xe8e8ea], ['a witch', 0x2c1c3c], ['a pumpkin', 0xe07a1c], ['a superhero', 0xb01c22], ['a dinosaur', 0x3f8a3a], ['a skeleton', 0x18181a], ['a princess', 0xe48ab8], ['an astronaut', 0xd8dde2]];
/** Adds the seasonal people, trucks and yard things to a street scene. */
export class Season {
  constructor(st) {
    const { desc, d } = st, m = desc.unit, rnd = random(97); this.st = st; this.k = st.H / 1.75; this.cal = st.calendar;
    const roads = (desc.roads || []).filter(r => r.pts), offRoad = (x, z) => roads.every(r => { for (let i = 1; i < r.pts.length; i++) { const [a, b] = r.pts[i - 1], [c, e] = r.pts[i], X = c - a, Z = e - b, t = clamp(((x - a) * X + (z - b) * Z) / (X * X + Z * Z || 1), 0, 1); if (Math.hypot(x - a - X * t, z - b - Z * t) < r.w / 2 + 3 * m) return false; } return true; }), open = (x, z) => Math.abs(x) < 5.6 && Math.abs(z) < 3.6 && !d.wetAt(x, z) && !desc.index?.at(x, z);
    let yards = desc.yards || []; if (!yards.length && !desc.crowd && desc.blocks?.length) { yards = []; for (let i = 0; i < 1500 && yards.length < 26; i++) { const b = pick(desc.blocks, rnd()), ring = b.ring || b.pts, c = ring?.[0] || [b.x, b.z], a = rnd() * 6.28, x = c?.[0] + Math.cos(a) * 6 * m, z = c?.[1] + Math.sin(a) * 6 * m; if (isFinite(x) && isFinite(z) && open(x, z) && offRoad(x, z)) yards.push([x, z, rnd()]); } }
    this.yards = yards; const at = (i, n) => yards.length ? yards[(i * 7 + n) % yards.length] : null, few = Math.min(yards.length, 60);
    // only a real lawn gets mown: grass under the whole patch, dry, level, and no road, house or sand in it
    const R = 1.8 * this.k, lawn = (x, z) => { const y = d.height(x, z); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = i ? R * (i < 7 ? .6 : 1.15) : 0, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (!open(X, Z) || !offRoad(X, Z) || Math.abs(d.height(X, Z) - y) > R * .5 || (desc.bare?.(X, Z) || 0) > .15 || (d.grassy ? d.grassy(X, Z) : desc.grass ? desc.grass(X, Z) : 1) < .8) return false; } return true; }, lawns = yards.filter(y => lawn(y[0], y[1]));
    if (few) {
      for (let i = 0; i < Math.min(6, few); i++) { const y = at(i, 0); st.person({ kind: 'work', when: 'shovel', x: y[0], z: y[1], face: y[2] * 6, say: 'Shoveling snow' }); }
      for (let i = 0; i < Math.min(6, few); i++) { const y = at(i, 1); st.person({ kind: 'work', when: 'rake', x: y[0] - this.k * 1.1, z: y[1], face: 0, say: 'Raking leaves' }); }
      for (let i = 0; i < Math.min(5, lawns.length); i++) { const y = lawns[Math.floor(i * lawns.length / Math.min(5, lawns.length))]; st.person({ kind: 'mow', when: 'mow', x: y[0], z: y[1], r: 1.8 * this.k, say: 'Mowing the lawn' }); }
      for (let i = 0; i < Math.min(4, few); i++) { const y = at(i, 3); for (let j = 0; j < 3; j++) { st.person({ kind: 'play', when: 'snowplay', x: y[0], z: y[1], r: (1.5 + j) * this.k, k: .8 + rnd(), small: .72, say: 'Having a snowball fight' }); st.person({ kind: 'play', when: 'eggs', x: y[0], z: y[1], r: (1.4 + j * .7) * this.k, k: .5 + rnd() * .4, small: .68, say: 'Hunting for Easter eggs' }); } }
    }
    const walk = o => { const w = pick(st.walks, rnd()); return st.person({ kind: 'walk', w, s: rnd() * w.len, dir: rnd() < .5 ? 1 : -1, side: rnd() < .5 ? 1 : -1, off: rnd() * .5, v: 1.1 / 1.75 * st.H, ...o }); };
    if (st.walks.length) { const near = st.walks.filter(w => w.pts.some(p => Math.abs(p[0]) < 4.5 && Math.abs(p[1]) < 3)), w = near.length ? near.reduce((a, b) => a.len > b.len ? a : b) : st.walks[0];
      for (let i = 0; i < 9; i++) { const base = rnd(), g = near.length ? pick(near, rnd()) : w, dir = rnd() < .5 ? 1 : -1, side = rnd() < .5 ? 1 : -1; for (let j = 0; j < 2 + (i % 2); j++) { const c = pick(COSTUMES, rnd()); walk({ when: 'treat', w: g, dir, side, s: clamp(base * g.len + j * st.H * .7, 0, g.len), small: .66 + rnd() * .14, costume: hex(c[1]), hat: true, say: `Trick-or-treating as ${c[0]}` }); } }
      for (let i = 0; i < 24; i++) walk({ when: 'trot', w, dir: 1, side: 1, s: rnd() * Math.min(w.len, st.H * 40), off: rnd() * .9 - .6, v: (2.6 + rnd() * .7) / 1.75 * st.H, jog: true, say: 'Running the turkey trot' }); }
  }
  build() {                                                           // after the crowd is made: tools, yard things, trucks, lights
    const { st, yards, k } = this, T = st.T, d = st.d, box = (draw, n, colors) => { const s = new Solid(); draw(s); const o = new T.InstancedMesh(s.geometry(), st.skin, Math.max(1, n)); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.visible = false; if (colors) o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); st.group.add(o); return o; }, W = [1, 1, 1], o = this.o = new T.Object3D(); this.sets = []; if (!st.skin) return;
    const work = this.work = st.all.filter(p => p.kind === 'work' || p.kind === 'mow' || p.hat), rk = work.filter(p => p.when === 'rake'), sh = work.filter(p => p.when === 'shovel'), mo = work.filter(p => p.kind === 'mow'), ha = work.filter(p => p.hat);
    const stick = hex(0x9a7444); this.tools = [['rake', rk, box(s => { s.box(0, 0, 0, .02, .85, .02, stick); s.box(0, 0, 0, .03, .03, .34, hex(0x3d7a3a)); }, rk.length)], ['shovel', sh, box(s => { s.box(0, 0, 0, .02, .8, .02, stick); s.box(.05, 0, 0, .14, .03, .26, hex(0x2d4f7a)); }, sh.length)], ['mow', mo, box(s => { s.box(.1, .05, 0, .34, .12, .28, hex(0xb8281e)); s.box(.1, .17, 0, .16, .08, .14, hex(0x1a1a1c)); for (const z of [-.1, .1]) s.box(-.14, .12, z, .02, .42, .02, hex(0x2a2a2c)); for (const x of [-.03, .23]) for (const z of [-.15, .15]) s.box(x, .0, z, .1, .1, .03, hex(0x141414)); }, mo.length)], ['treat', ha, box(s => { s.tube(0, .97, 0, .1, .095, .015, hex(0x17131c), 9); s.tube(0, .98, 0, .058, .004, .17, hex(0x17131c), 8); }, ha.length)]].filter(t => t[1].length);
    const put = (key, mesh, list, colors) => { list.forEach(([x, z, size, turn = 0], i) => { o.position.set(x, d.height(x, z) + .002, z); o.rotation.set(0, turn, 0); o.scale.setScalar(size * k); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); if (colors) mesh.instanceColor.setXYZ(i, ...colors[i % colors.length]); }); this.sets.push([key, mesh]); return list; }, rnd = random(7), spots = (n, r) => yards.flatMap(([x, z]) => [...Array(n)].map(() => { const a = rnd() * 6.28, l = rnd() * r * k; return [x + Math.cos(a) * l, z + Math.sin(a) * l, .8 + rnd() * .5, rnd() * 6]; })).filter(([x, z]) => !d.wetAt(x, z) && !st.desc.index?.at(x, z));
    if (yards.length) {
      const pk = spots(3, 1.6); this.lamps = put('pumpkins', box(s => { s.tube(0, 0, 0, .2, .3, .14, hex(0xd9691a), 10); s.tube(0, .14, 0, .3, .29, .1, hex(0xe27a22), 10); s.tube(0, .24, 0, .29, .12, .1, hex(0xd9691a), 10); s.tube(0, .32, 0, .035, .025, .1, hex(0x4d6a2c), 5); }, pk.length), pk);
      const lf = yards.map(([x, z, r]) => [x, z, .8 + r * .6, r * 6]); put('rake', box(s => { s.tube(0, 0, 0, .95, .62, .22, hex(0x9a5a1e), 11); s.tube(0, .22, 0, .62, .1, .26, hex(0xb9782a), 11); s.tube(.3, 0, .3, .6, .1, .3, hex(0xa8421c), 8); }, lf.length), lf);
      const eg = spots(7, 2.6); put('eggs', box(s => { s.tube(0, 0, 0, .06, .11, .08, W, 7); s.tube(0, .08, 0, .11, .03, .15, W, 7); }, eg.length, true), eg, [0xf5a3c0, 0x8fd0f0, 0xf6e27a, 0xa9e08a, 0xc5a4ee].map(hex));
      const fl = yards.map(([x, z, r]) => [x, z, 1, r * .6]); put('flags', box(s => { s.box(0, 0, 0, .07, 3.4, .07, hex(0xd8d8d8)); for (let i = 0; i < 7; i++) s.box(.72, 3.24 - i * .13, 0, 1.4, .13, .02, hex(i % 2 ? 0xf0eee8 : 0xb0202a)); s.box(.32, 2.85, 0, .6, .52, .035, hex(0x24386e)); }, fl.length), fl);
    }
    this.vehicles();
    const n = this.most = 900, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3)); this.glow = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { high: { value: 800 }, size: { value: Math.max(.035, .55 * k) } }, vertexShader: 'attribute vec3 color; varying vec3 vC; uniform float high, size; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = clamp(size * length(color) * projectionMatrix[1][1] * high * .5 / -p.z, 2., 60.); vC = color * mix(.2, 1., smoothstep(.3, 5.5, -p.z)); }', fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * (smoothstep(.35, .05, r) * 1.6 + pow(max(0., 1. - r), 2.5)), 1.); }' })); this.glow.frustumCulled = false; this.glow.userData.noReflect = true; this.glow.renderOrder = 5; st.group.add(this.glow); this.size = new T.Vector2();
  }
  vehicles() {
    const { st } = this; if (!st.lanes.length) return; const dark = hex(0x12161a), w = hex(0xe9e8e2), wheels = (s, xs, z = 1, r = .46) => { for (const x of xs) for (const q of [-z, z]) s.box(x, 0, q, r * 1.8, r * 1.8, .3, hex(0x0c0c0d)); }, lamps = (s, x, z) => { for (const q of [-z, z]) { s.box(x, .9, q, .06, .2, .24, hex(0xfff2d0), 0, -2); s.box(-x, .9, q, .06, .2, .2, hex(0xc01810), 0, -2); } }, make = draw => { const s = new Solid(); draw(s); return s; }, yel = hex(0xe9a512);
    st.ride(make(s => { s.box(-.6, .5, 0, 9.2, 2.5, 2.4, yel); s.box(4.7, .5, 0, 1.5, 1.3, 2.2, yel); s.box(-.6, 1.75, 0, 8.9, .8, 2.44, dark); s.box(-.6, 1.2, 0, 9.24, .12, 2.46, dark); s.box(4.02, 1.7, 0, .1, .9, 2.2, dark); lamps(s, 5.46, .8); wheels(s, [-3.2, 3.9]); }), { key: 'school', name: 'School bus', say: 'On the morning or afternoon run', v: 7, n: 2, flash: [[2, .1, .05]], stop: [9, 4], up: 3.2 });
    st.ride(make(s => { s.box(-.5, .5, 0, 4.4, 2.5, 2.1, hex(0xf4eef0)); s.box(2.3, .5, 0, 1.3, 1.6, 2, hex(0xe88fb0)); s.box(2.3, 1.6, 0, 1, .7, 1.94, dark); s.box(-.5, 1.6, 0, 2.2, .9, 2.14, hex(0x9adfe0)); s.tube(-.5, 3, 0, .06, .3, .7, hex(0xc98d4a), 8); s.tube(-.5, 3.7, 0, .36, .2, .42, hex(0xf6c6d6), 9); lamps(s, 2.98, .75); wheels(s, [-1.8, 2]); }), { key: 'icecream', name: 'Ice cream truck', say: 'You can almost hear the music', v: 3.6, n: 1, stop: [7, 7], up: 4 });
    st.ride(make(s => { s.box(-1, .8, 0, 6, 2.7, 2.4, hex(0x2f6a42)); s.box(3, .7, 0, 1.7, 2.3, 2.3, w); s.box(3.4, 1.8, 0, 1, .8, 2.34, dark); s.box(-4.2, .9, 0, .8, 2, 2.2, hex(0x24523a)); lamps(s, 3.9, .85); wheels(s, [-2.8, -1.6, 2.8]); }), { key: 'trash', name: 'Garbage truck', say: 'Collecting the bins', v: 4, n: 1, flash: [[1.5, .7, .1]], stop: [5, 4], up: 3.6 });
    st.ride(make(s => { s.box(-1, .7, 0, 4.4, 1.1, 2.2, w); s.box(2, .7, 0, 1.8, 1.9, 2.1, w); s.box(2.3, 1.7, 0, 1.2, .7, 2.14, dark); s.box(-.6, 1.8, 0, .5, .7, .5, hex(0xd8761c)); s.box(-1.6, 2.4, .1, 3.4, .28, .28, hex(0xd8761c)); s.box(-3.3, 2.2, .1, .9, .9, .9, w); lamps(s, 2.98, .8); wheels(s, [-2, 1.9]); }), { key: 'utility', name: 'Power repair truck', say: 'Out fixing lines after the storm', v: 6, n: 1, flash: [[1.8, .9, .1]], stop: [8, 14], up: 3.4 });
  }
  update(dt) {
    const { st, cal, o, k } = this, d = st.d, on = key => cal.on(key), t = st.clock, night = d.ctx.uniforms.uNight.value; if (!this.glow) return; const P = this.glow.geometry.attributes.position, C = this.glow.geometry.attributes.color; let n = 0; const dot = (x, y, z, r, g, b) => { if (n < this.most) { P.setXYZ(n, x, y, z); C.setXYZ(n++, r, g, b); } };
    for (const [key, mesh] of this.sets) mesh.visible = on(key);
    for (const [key, list, mesh] of this.tools) { mesh.visible = list.some(p => p.size > .01); if (!mesh.visible) continue; list.forEach((p, i) => { const h = st.H * p.tall * Math.max(p.size, 1e-4), c = Math.cos(p.turn), s = Math.sin(p.turn), a = key === 'treat' ? 0 : key === 'mow' ? .42 : .34 + Math.sin(p.phase * 2) * .12; o.position.set(p.x + c * a * h, p.y + (key === 'treat' ? Math.abs(Math.sin(p.phase)) * 0 : key === 'shovel' ? Math.max(0, Math.sin(p.phase * 2 + 1)) * .12 * h : 0), p.z + s * a * h); o.rotation.set(0, -p.turn, key === 'treat' || key === 'mow' ? 0 : .32, 'YZX'); o.scale.setScalar(h); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); if (key === 'treat' && p.size > .5) dot(p.x + c * .2 * h - s * .16 * h, p.y + h * .36, p.z + s * .2 * h + c * .16 * h, .5 + night * .5, .24 + night * .2, .03); }); mesh.instanceMatrix.needsUpdate = true; }
    if (this.lamps && on('pumpkins') && night > .1) for (const [x, z, s] of this.lamps) { const f = night * (.75 + .25 * Math.sin(t * 9 + x * 40)); dot(x, d.height(x, z) + .3 * k * s, z, f, f * .5, f * .1); }
    if (on('sprinkler')) this.yards.slice(0, 14).forEach(([x, z, r]) => { const a = t * .8 + r * 6; for (let i = 0; i < 22; i++) { const u = (i / 22 + t * .9) % 1, R = u * 3.4 * k; dot(x + Math.cos(a - u * .35) * R, d.height(x, z) + (.15 + 5 * u * (1 - u)) * k * .9, z + Math.sin(a - u * .35) * R, .5, .62, .7); } });
    for (const r of st.rides) if (r.live && r.flash && (!r.stop || r.hold > 0 || r.key !== 'school')) for (const f of r.flash) { const b = (t * 1.7 + r.s) % 1 < .5 ? 1 : .12; dot(r.pos.x, r.pos.y + (r.up - 1.5) * r.L * r.size, r.pos.z, f[0] * b, f[1] * b, f[2] * b); }
    this.glow.geometry.setDrawRange(0, n); P.needsUpdate = C.needsUpdate = true; this.glow.material.uniforms.high.value = d.ctx.renderer.getDrawingBufferSize(this.size).y;
  }
}

/** Santa crosses the sky of any scene on Christmas Eve night. */
export class Santa {
  constructor(ctx, cal, spark) {
    const T = ctx.THREE; Object.assign(this, { ctx, cal, spark, t: 0, wait: 0, dir: 1, person: false, ride: true, name: 'Santa Claus', say: 'Eight tiny reindeer, and one with a red nose', pos: new T.Vector3(), live: false }); Solid.T ||= T;
    const s = new Solid(), red = hex(0xb01a1c), gold = hex(0xd9a63a), brown = hex(0x7a4c28), white = hex(0xf2efe8), sk = hex(0xe8b690); s.box(-.62, .02, 0, .34, .1, .17, red); s.box(-.8, .06, 0, .05, .2, .17, red); s.box(-.46, .06, 0, .03, .1, .17, red); for (const z of [-.08, .08]) { s.box(-.6, -.04, z, .5, .015, .015, gold); s.box(-.34, -.04, z, .015, .08, .015, gold); s.box(-.5, -.04, z, .012, .07, .012, gold); s.box(-.7, -.04, z, .012, .07, .012, gold); }
    s.tube(-.73, .1, 0, .09, .06, .17, hex(0x6b4a2c), 8); s.tube(-.57, .1, 0, .06, .045, .11, red, 8); s.tube(-.57, .21, 0, .035, .03, .06, sk, 7); s.box(-.54, .2, 0, .035, .04, .05, white); s.tube(-.57, .265, 0, .042, .036, .018, white, 8); s.tube(-.575, .28, 0, .034, .004, .07, red, 7);
    for (let i = 0; i < 9; i++) { const lead = i === 8, x = lead ? .72 : -.14 + Math.floor(i / 2) * .21, z = lead ? 0 : i % 2 ? .055 : -.055; s.box(x, .05, z, .12, .05, .035, brown); s.box(x + .065, .08, z, .03, .07, .025, brown); s.box(x + .09, .135, z, .055, .03, .025, brown); if (lead) s.box(x + .122, .142, z, .014, .014, .014, hex(0xff2010)); for (const q of [-.014, .014]) { s.box(x + .07, .16, z + q, .006, .06, .006, hex(0xc8a878)); s.box(x + .055, .19, z + q * 1.7, .03, .006, .006, hex(0xc8a878)); } for (const a of [-.05, .045]) for (const q of [-.011, .011]) s.box(x + a + (a > 0 ? .02 : -.02), -.01, z + q, .012, .065, .01, brown, .4); }
    for (const z of [-.02, .02]) s.box(.1, .085, z, .95, .005, .005, hex(0x3a2414)); this.o = new T.Mesh(s.geometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .7, emissive: 0xffe2c0, emissiveIntensity: .07 })); this.o.visible = false; this.o.frustumCulled = false; ctx.scene.add(this.o);
  }
  update(dt) {
    const on = this.cal.on('santa'); if (!this.live) { this.o.visible = false; if (!on) { this.wait = 0; return; } if ((this.wait -= dt) > 0) return; this.live = true; this.t = 0; this.dir = -this.dir; this.z = (Math.random() - .5) * 3; this.bend = (Math.random() - .5) * 2.4; this.ctx.audio?.play?.('chime', { volume: .08, pitch: 1.8 }); }
    this.t += dt / 15; if (this.t >= 1) { this.live = false; this.wait = 9; return; } const at = t => [this.dir * (t * 10.6 - 5.3), 3.9 + Math.sin(t * 3.14) * .9 + Math.sin(t * 19) * .05, clamp(this.z + Math.sin(t * 3.14) * this.bend, -3, 3)], a = at(this.t), b = at(this.t + .01), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], size = Math.min(1, this.t / .06, (1 - this.t) / .06);
    this.o.visible = true; this.o.position.set(...a); this.pos.set(...a); this.o.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), 'YZX'); this.o.scale.setScalar(Math.max(size, .001)); const l = Math.hypot(dx, dz) || 1, X = dx / l, Z = dz / l; if (size < .6) return;
    this.spark(a[0] - X * .85, a[1], a[2] - Z * .85, (Math.random() - .5) * .25, -.05, (Math.random() - .5) * .25, Math.random() < .3 ? [.7, .7, .75] : [.8, .55, .15], 1.1); this.spark(a[0] + X * .85, a[1] + .14 + dy * 7, a[2] + Z * .85, 0, .01, 0, [1.4, .08, .04], .07);
  }
}
