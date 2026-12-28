// Koi: every fish has its own markings and steers itself. They gather under a finger, come up for food, and rest near the bottom in cold water. Used by the Koi pond and by the shrine garden in Tokyo.
import { clamp, lerp, smooth, random } from './diorama.js';
import { models } from './wild.js';
import { wetness } from './wet.js';
const SEA = .1;
// name, fact, base colour, pattern colour, how much pattern, how much black, metal shine, spot on the head only, net of dark scale edges
const KINDS = [
  ['Kohaku', 'White with red. Growers say koi keeping begins and ends with this one.', [.93, .9, .86], [.86, .12, .025], .55, 0, 0, 0, 0],
  ['Taisho Sanke', 'White with red and a few black spots, first shown in the 1910s.', [.93, .9, .86], [.84, .1, .02], .5, .3, 0, 0, 0],
  ['Yamabuki Ogon', 'One plain, shining gold. Yamabuki is a yellow Japanese rose.', [.95, .62, .1], [.95, .62, .1], 0, 0, 1, 0, 0],
  ['Showa', 'A black fish with red and white, and black that wraps right around the body.', [.9, .87, .83], [.82, .1, .02], .5, .56, 0, 0, 0],
  ['Tancho', 'One red spot on the head, like the red-crowned crane it is named after.', [.95, .92, .9], [.86, .07, .02], 0, 0, 0, 1, 0],
  ['Asagi', 'A blue-grey net over the back and orange along the sides. One of the oldest kinds.', [.33, .42, .5], [.84, .3, .08], -1, 0, 0, 0, 1],
  ['Platinum Ogon', 'Plain, shining white from nose to tail.', [.93, .93, .92], [.9, .9, .9], 0, 0, 1, 0, 0],
  ['Chagoi', 'Tea-brown and very calm. Often the first to eat from a hand, and the others follow it.', [.42, .27, .12], [.42, .27, .12], 0, 0, .25, 0, .7],
  ['Shiro Utsuri', 'Black with white, like an ink drawing.', [.93, .91, .88], [.9, .9, .9], 0, .62, 0, 0, 0],
  ['Hi Utsuri', 'Black with deep orange.', [.9, .24, .03], [.9, .24, .03], 0, .5, 0, 0, 0],
];
const PAINT = {
  name: 'koi', glint: .8,
  vertexHead: 'attribute float aPart; attribute float aBend; attribute vec3 aBase; attribute vec4 aHi; attribute vec4 aInk; varying vec3 vKoi, vBase; varying float vPart; varying vec4 vHi, vInk;\n',
  // the spine follows the turn, and the fins by the head row
  vertex: `{ vKoi = position; vPart = aPart; vBase = aBase; vHi = aHi; vInk = aInk; float z = transformed.z, a = z - .12; transformed.x += aBend * a * a * (z < .12 ? 1. : .45);
    if (aPart > .5 && aPart < 1.5 && abs(position.x) > .05 && z > -.05) { float out_ = abs(position.x) - .05; transformed.y += sin(aSwim.x * .55 + (position.x > 0. ? 0. : .9)) * out_ * .5; transformed.z += cos(aSwim.x * .55) * out_ * .25; } }`,
  head: 'varying vec3 vKoi, vBase; varying float vPart; varying vec4 vHi, vInk; float koiShine = 0.;\n',
  colour: `{ vec3 k = vKoi, s = vec3(vInk.w * 7.3, vInk.w * 3.1, vInk.w * 11.7); float back = smoothstep(-.075, .02, k.y), scales = texture2D(map, vMapUv * vec2(4.6, 3.4)).r * 1.05, headless = smoothstep(.36, .3, k.z), rough = (texture2D(map, vMapUv * vec2(4.6, 3.4) + .02).r - .5) * .05;
    vec3 col = vBase; float n = wgNoise3(vec3(k.x * 5., k.y * 4., k.z * 5.2) + s) * .72 + wgNoise3(vec3(k.x * 13., k.y * 9., k.z * 14.) + s) * .28 + rough;
    float hi = vHi.w < 0. ? smoothstep(-.005, -.04, k.y + (n - .5) * .07) : smoothstep(0., .018, n - (1. - vHi.w) + (back - 1.) * .3) * step(.01, vHi.w); hi = max(hi, vInk.y * smoothstep(.052, .044, length(vec2(k.x, (k.z - .345) * .8)) + rough * .2) * step(0., k.y)); col = mix(col, vHi.rgb, hi);
    float m = wgNoise3(vec3(k.x * 7., k.y * 4., k.z * 6.5) + s.zxy + 4.) * .7 + wgNoise3(vec3(k * 17.) + s) * .3 + rough, ink = smoothstep(0., .022, m - (1. - vInk.x * .92)) * step(.01, vInk.x); col = mix(col, vec3(.018, .018, .024), ink);
    if (vPart < .5) { col *= mix(1., mix(1. - (1. - scales) * .95, 1. - (1. - scales) * 1.4, vHi.w < 0. ? .8 : 0.), headless * (1. - ink * .5)); col = mix(col, col * vec3(1., .93, .88) + .03, smoothstep(.0, -.09, k.y) * .5); col *= 1. - .3 * smoothstep(.01, .002, abs(length(vec2((k.y + .012) * .72, k.z - .262)) - .062)) * step(k.z, .27) * step(.02, abs(k.x)); }
    else if (vPart < 1.5) { float ray = .5 + .5 * sin(atan(k.y, k.z + (k.z < -.2 ? .22 : -.1)) * 95.); vec3 fin = mix(vBase, vHi.w < 0. ? vHi.rgb : vBase, .5); col = mix(fin, col, .22 + .3 * smoothstep(-.4, -.25, k.z) * step(k.z, -.2)) * (.72 + .3 * ray); }
    else col = vec3(.012, .011, .012);
    koiShine = vPart < .5 ? vInk.z * headless * scales : 0.; diffuseColor.rgb = col * .5; }`,
  rough: 'roughnessFactor = vPart > 1.5 ? .1 : mix(.42, .24, koiShine);',
};
let made = 0;
/** where: { open(x, z, deep) water at least that deep, floor(x, z), home [x, z], reach [rx, rz] } ; list: numbers into KINDS ; size: length of a grown koi */
export function koi(group, d, { open, floor, home, reach, list, size, clock = { value: 0 }, near = 4, tap = true }) {
  const g = models('koi'); if (!g) return null;
  const T = d.T, ctx = d.ctx, rnd = random(41 + made++ % 5), N = list.length, [geo0, m0] = g.shapes('koi')[0], geo = geo0.clone(), part = new Float32Array(geo.attributes.position.count), nn = geo.attributes.normal; for (let i = 0; i < part.length; i++) part[i] = nn.array[i * 4 + 3]; geo.setAttribute('aPart', new T.BufferAttribute(part, 1));
  const inst = (n, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(N * k), k); geo.setAttribute(n, a); return a; }, swim = inst('aSwim', 2), bend = inst('aBend', 1), base = inst('aBase', 3), hi = inst('aHi', 4), ink = inst('aInk', 4);
  list.forEach((k, i) => { const [, , a, b, h, s, metal, spot] = KINDS[k], v = () => .93 + rnd() * .12; base.setXYZ(i, a[0] * v(), a[1] * v(), a[2] * v()); hi.setXYZW(i, b[0], b[1], b[2], h > 0 ? h + (rnd() - .5) * .08 : h); ink.setXYZW(i, s, spot, metal, 1 + rnd() * 9); });
  const mat = wetness(T, ctx, clock)(m0, { fish: 1, look: { roughness: .3, envMapIntensity: .8 }, more: PAINT }), mesh = new T.InstancedMesh(geo, mat, N); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'koi'; group.add(mesh);
  const deep = size * .34, free = (x, z) => Math.abs(x) < 5.86 && Math.abs(z) < 3.86 && open(x, z, deep), spot = () => { for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()), x = home[0] + Math.cos(a) * reach[0] * q, z = home[1] + Math.sin(a) * reach[1] * q; if (free(x, z)) return [x, z]; } return home; };
  let group_ = spot(), regroup = 8, mood = 1, scared = 0; const o = new T.Object3D(), water = () => ctx.modules.water, ring = (x, z, r, s) => water()?.ripples?.add?.(x, z, r, s);
  const fish = list.map((k, i) => { const p = spot(); return { i, kind: KINDS[k], L: size * (.68 + rnd() * .42), pos: new T.Vector3(p[0], SEA - .3, p[1]), yaw: rnd() * 6.28, up: 0, v: 0, turn: 0, beat: rnd() * 6, to: spot(), until: rnd() * 8, slot: i * 2.4, low: rnd(), eaten: 0, wait: 0 }; });
  // floating food
  const M = 70, food = [], bits = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ color: 0x7a4a22, roughness: .8 }), M); bits.frustumCulled = false; bits.castShadow = true; for (let i = 0; i < M; i++) food.push({ on: false, x: 0, y: 0, z: 0, v: 0, age: 0, r: 0 }); group.add(bits);
  const cold = () => { const t = ctx.world.seaLevelTemp; return Number.isFinite(t) ? smooth(3, 15, t) : 1; };
  const tick = (dt, t) => {
    clock.value = t; dt = Math.min(dt, .05); if (!dt) return; mood += (lerp(.22, 1, cold()) * (1 - .55 * clamp(water()?.ice || 0, 0, 1)) - mood) * Math.min(1, dt); scared = Math.max(0, scared - dt);
    if ((regroup -= dt) < 0) { regroup = 9 + Math.random() * 14; group_ = spot(); } const F = ctx.finger, call = F?.on && open(F.spot[0], F.spot[2], .02) ? F.spot : null, bitesLeft = food.some(b => b.on);
    for (const b of food) if (b.on) { b.age += dt; if (b.y > SEA + .004) { b.v -= 3 * dt; b.y = Math.max(SEA + .004, b.y + b.v * dt); if (b.y <= SEA + .004) ring(b.x, b.z, .035, -1.2); } else { b.x += Math.sin(t * .6 + b.r * 9) * dt * .012; b.z += Math.cos(t * .5 + b.r * 7) * dt * .012; if (b.age > 45) b.y -= dt * .05; if (b.age > 52) b.on = false; } }
    for (const f of fish) {
      const L = f.L, p = f.pos, nose = [p.x + Math.sin(f.yaw) * L * .46, p.z + Math.cos(f.yaw) * L * .46]; let tx, tz, ty, pace, bite = null, best = 9; f.wait -= dt;
      if (bitesLeft && mood > .4 && !scared) for (const b of food) if (b.on && b.y < SEA + .02) { const q = Math.hypot(b.x - nose[0], b.z - nose[1]) + ((b.r * 97 + f.i * 13) % 1) * .35; if (q < best && q < near) { best = q; bite = b; } }
      const off = call ? Math.hypot(call[0] - p.x, call[2] - p.z) : 99, called = !bite && !scared && off < near * (.55 + .45 * mood);
      if (bite) { tx = bite.x; tz = bite.z; const q = Math.hypot(tx - nose[0], tz - nose[1]); ty = q < L * 1.1 ? SEA - L * .2 : SEA - L * .5; pace = clamp(q * 1.6 / L, .35, 1.75); if (Math.hypot(tx - nose[0], tz - nose[1]) < L * .16 && f.wait < 0) { bite.on = false; f.eaten++; f.wait = .5 + Math.random() * .5; ring(tx, tz, .05, -3); } }
      else if (called) { const a = f.slot + t * .22 * mood, r = L * (.55 + (f.i % 3) * .42); tx = call[0] + Math.cos(a) * r; tz = call[2] + Math.sin(a) * r; const q = Math.hypot(tx - p.x, tz - p.z); ty = call[1] < SEA - .02 ? call[1] + ((f.i % 3) - 1) * L * .28 : SEA - L * (.3 + (f.i % 3) * .28); pace = clamp(q * 1.3 / L, .22, 1.35); }
      else { f.until -= dt; if (f.until < 0 || Math.hypot(f.to[0] - p.x, f.to[1] - p.z) < L) { f.until = 6 + Math.random() * 12; f.to = Math.random() < .62 ? [group_[0] + (Math.random() - .5) * L * 5, group_[1] + (Math.random() - .5) * L * 4] : spot(); } [tx, tz] = f.to; pace = scared ? 2.4 : .42 + .16 * Math.sin(t * .23 + f.slot); ty = lerp(SEA - L * .42, floor(p.x, p.z) + L * .3, clamp(f.low * .7 + (1 - mood) * .9, 0, 1)); }
      pace *= bite || scared ? Math.max(.6, mood) : mood;
      // keep apart, then look ahead for the bank
      let wx = tx - p.x, wz = tz - p.z; const wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl; for (const e of fish) if (e !== f) { const ex = p.x - e.pos.x, ez = p.z - e.pos.z, q = Math.hypot(ex, ez), room = (L + e.L) * .42; if (q < room && Math.abs(p.y - e.pos.y) < L * .3) { const s = (1 - q / room) * (bite ? .5 : 1.3) / (q || 1); wx += ex * s; wz += ez * s; } }
      let want = Math.atan2(wx, wz); const clear = a => free(p.x + Math.sin(a) * L * .75, p.z + Math.cos(a) * L * .75) && free(p.x + Math.sin(a) * L * .4, p.z + Math.cos(a) * L * .4); if (!clear(want)) for (const s of [.4, -.4, .8, -.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6, 3.14]) if (clear(want + s)) { want += s; break; }
      const err = Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw)), top = (scared ? 5 : 1.9) * (.35 + .65 * mood), rate = clamp(err * 2.2, -top, top); f.turn += (rate - f.turn) * Math.min(1, dt * 4); f.yaw += f.turn * dt;
      const v = pace * size * .85 * (Math.abs(err) > 1.4 ? .45 : 1) * (clear(f.yaw) ? 1 : .3); f.v += (v - f.v) * Math.min(1, dt * 2.2); const nx = p.x + Math.sin(f.yaw) * f.v * dt, nz = p.z + Math.cos(f.yaw) * f.v * dt;
      if (free(nx, nz)) { p.x = nx; p.z = nz; } else if (free(nx, p.z)) p.x = nx; else if (free(p.x, nz)) p.z = nz; else if (!free(p.x, p.z)) { p.x += (home[0] - p.x) * dt * .4; p.z += (home[1] - p.z) * dt * .4; }
      const lowest = Math.max(floor(p.x, p.z), floor(nose[0], nose[1])) + L * .17, high = SEA - L * (bite ? .15 : .22), y = Math.max(Math.min(ty, high), Math.min(lowest, high)), dy = clamp((y - p.y) * 1.8, -L * .7, L * .7); p.y += dy * dt; f.up += (clamp(-dy / Math.max(f.v, L * .25), -.5, .5) - (bite && best < L ? .28 : 0) - f.up) * Math.min(1, dt * 3);
      f.beat += dt * (1.6 + f.v / L * 7.5 + Math.abs(f.turn)); o.position.copy(p); o.rotation.set(f.up, f.yaw, clamp(-f.turn * .12, -.3, .3), 'YXZ'); o.scale.setScalar(L); o.updateMatrix(); mesh.setMatrixAt(f.i, o.matrix); swim.setXY(f.i, f.beat, .35 + Math.min(1, f.v / L) * .75); bend.setX(f.i, f.b = lerp(f.b || 0, clamp(-f.turn * .55, -.9, .9), Math.min(1, dt * 5)));
      if (p.y > SEA - L * .26 && f.v > L * .5 && Math.random() < dt * 2.5) ring(nose[0], nose[1], .04, -.7);
    }
    food.forEach((b, i) => { o.position.set(b.x, b.on ? b.y : -9, b.z); o.rotation.set(0, 0, 0); o.scale.setScalar(size * .017 * (b.on ? 1 : 0) + 1e-6); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = swim.needsUpdate = bend.needsUpdate = bits.instanceMatrix.needsUpdate = true;
  };
  d.tickers.push(tick); if (tap) d.cars = [...(d.cars || []), ...fish.map(f => ({ live: true, car: true, pos: f.pos, name: f.kind[0] + ' koi', fact: f.kind[1] }))];
  const all = { fish, food, mood: () => mood, startle() { scared = 1.6; for (const f of fish) { f.to = spot(); f.until = 6; } },
    /** a handful of pellets; returns what to tell the person, or '' */
    feed(x, z) { if ((water()?.ice || 0) > .5) return 'The pond is frozen over. The koi rest under the ice until it melts.'; if (mood < .45) return 'The water is too cold. Koi stop eating below about 10 °C (50 °F).'; if (x === undefined || !free(x, z)) [x, z] = home; let n = 0; for (const b of food) if (!b.on && n < 16) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * size * .8, bx = x + Math.cos(a) * q, bz = z + Math.sin(a) * q; n++; if (!open(bx, bz, .03) || Math.abs(bz) > 3.9) continue; Object.assign(b, { on: true, x: bx, z: bz, y: SEA + .5 + Math.random() * .35, v: 0, age: 0, r: Math.random() }); } return n ? '' : 'That is plenty of food for now.'; } };
  group.userData.koi = all; return all;
}
