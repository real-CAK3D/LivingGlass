// The real boats in Lighthouse bay (models/boats.*): a fishing boat and a wooden speedboat, and the hand-built tug of tug.js, under way with wakes or tied up at the piers.
import { waterRise } from './motion.js';
import { models, outdoors } from './wild.js';
import { part } from './look.js';
import { tug } from './tug.js';
const SEA = .1;
// name, length in the glass, how far it sits in the water, and either a loop [middle x, z, width, depth, speed, start] or a mooring [x, z, turn]
const BOATS = [
  { name: 'tug', say: 'Harbour tug', L: .54, sink: 0, loop: [-.35, 2.82, 4.35, .78, .055, 2.2] },
  { name: 'fisher', say: 'Fishing boat', L: .34, sink: .046, loop: [-.35, 2.82, 4.35, .78, .055, 5.1] },
  { name: 'riva', say: 'Wooden speedboat', L: .17, sink: .011, loop: [-.5, 2.85, 2.5, .3, -.19, 0] },
  { name: 'fisher', say: 'Fishing boat, tied up', L: .32, sink: .044, dock: 0 }, { name: 'riva', say: 'Speedboat, tied up', L: .16, sink: .0105, dock: 1 }, { name: 'fisher', say: 'Fishing boat, tied up', L: .33, sink: .045, dock: 2 }];
export function fleet(group, d, coast, sea, list = BOATS) {
  [group, d] = part(group, d, 'boats');
  const f = models('boats'), T = d.T; if (!f) return; const skin = outdoors(d.ctx), night = d.ctx.uniforms.uNight, out = [];
  const lamp = (r, g, b) => new T.ShaderMaterial({ uniforms: { uNight: night }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform float uNight; void main() { gl_FragColor = vec4(mix(vec3(${r * .25}, ${g * .25}, ${b * .25}), vec3(${r}.0, ${g}.0, ${b}.0), uNight), 1.); }` }), dot = new T.SphereGeometry(.0042, 8, 6), RED = lamp(6, 0, 0), GREEN = lamp(0, 5, 1), WHITE = lamp(6, 5, 3);
  const wakeGeo = new T.PlaneGeometry(1, 1, 24, 12); wakeGeo.rotateX(-Math.PI / 2); wakeGeo.translate(-.5, 0, 0);   // from the bow (0) back to 1
  const wake = push => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNight: night, uSkyColor: d.ctx.uniforms.uSkyColor, t: { value: 0 }, push: { value: push } }, vertexShader: 'uniform float t, push; varying vec2 v; void main() { v = vec2(-position.x, position.z * 2.); vec3 p = position; float arm = abs(abs(v.y) - v.x * .85); p.y += .012 * push * smoothstep(.16, 0., arm) * (1. - v.x); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: 'uniform float uNight, t, push; varying vec2 v; float h(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 64. + .5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n = (n ^ (n >> 15u)) * 2246822519u; n = (n ^ (n >> 13u)) * 3266489917u; return float((n ^ (n >> 16u)) >> 8u) / 16777216.; } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); } void main() { float side = abs(v.y), fade = pow(1. - v.x, 1.5), foam = n(vec2(v.x * 26. + t * 5., v.y * 16.)) * .6 + n(vec2(v.x * 60. + t * 9., v.y * 38.)) * .4; float arms = smoothstep(.13, 0., abs(side - (.03 + v.x * .82))) * smoothstep(.02, .1, v.x), churn = smoothstep(.2 + v.x * .1, 0., side) * smoothstep(.36, .46, v.x); float a = (arms * .75 + churn) * fade * smoothstep(.36, .7, foam) * push; gl_FragColor = vec4(mix(vec3(.8, .86, .9), vec3(.08, .1, .14), uNight), min(a, .85)); }' });
  for (const b of list) {
    const o = new T.Group(), made = b.name === 'tug', body = made ? tug(d) : f.still(b.name, skin), size = made ? [1, .3, .3] : f.size(b.name); body.scale.setScalar(b.L); body.position.y = -b.sink; o.add(body); const light = (m, x, y, z) => { const l = new T.Mesh(dot, m); l.position.set(x * b.L, y * b.L - b.sink, z * b.L); o.add(l); };
    const top = { tug: [.068, .368], fisher: [.22, .5], riva: [-.46, .2] }[b.name]; light(WHITE, top[0], top[1], 0); if (b.loop) { const y = { tug: .175, fisher: .42, riva: .15 }[b.name], z = size[2] * .3; light(RED, .24, y, -z); light(GREEN, .24, y, z); }
    group.add(o); const q = { ...b, o, live: true, car: true, pos: new T.Vector3(), name: b.say, kindName: b.name, roll: Math.random() * 6 };
    if (b.loop) { const fast = b.name === 'riva', w = new T.Mesh(wakeGeo, wake(fast ? 1 : .55)); w.frustumCulled = false; w.renderOrder = 3; w.scale.set(b.L * (fast ? 3.4 : 2.1), 1, b.L * (fast ? 1.7 : 1.05)); w.position.set(b.L * .42, .006, 0); q.wake = w; const flat = q.flat = new T.Group(); flat.add(w); group.add(flat); q.a = b.loop[5]; }
    else if (b.at) [q.x, q.z, q.turn] = b.at;
    else { const x = -3.6 + b.dock * 1.5 + (b.dock === 1 ? -.137 : .165), z = coast(x) - .15 + .62; q.x = x; q.z = z; q.turn = b.dock === 1 ? -Math.PI / 2 : Math.PI / 2; }
    out.push(q);
  }
  d.boats = out; d.cars = [...(d.cars || []), ...out];
  d.tickers.push((dt, t) => { const wind = d.ctx.world.windEnergy || 0; for (const q of out) {
    let vx = 0; if (q.loop) { const [cx, cz, rx, rz, v] = q.loop, len = Math.hypot(rx * Math.sin(q.a), rz * Math.cos(q.a)); q.a += v * dt / Math.max(len, rz * .8); const s = Math.sign(v), dx = -Math.sin(q.a) * rx * s, dz = Math.cos(q.a) * rz * s; q.x = cx + Math.cos(q.a) * rx; q.z = cz + Math.sin(q.a) * rz; const to = Math.atan2(-dz, dx); q.turn ??= to; q.turn += Math.atan2(Math.sin(to - q.turn), Math.cos(to - q.turn)) * (1 - Math.exp(-dt * 2)); vx = Math.abs(v); q.flat.position.set(q.x, SEA, q.z); q.flat.rotation.y = q.turn; q.wake.material.uniforms.t.value = t; }
    const sway = (.012 + wind * .07) * (q.kindName === 'tug' ? .35 : 1), fast = vx > .1; q.o.position.set(q.x, SEA + waterRise(q.x, q.z) + Math.sin(t * 1.25 + q.roll) * (.003 + wind * .012), q.z); q.o.rotation.set(Math.sin(t * 1.05 + q.roll * 2) * sway, q.turn, Math.sin(t * .85 + q.roll) * sway * .6 + (fast ? .055 : 0), 'YXZ'); q.pos.set(q.x, SEA + .08, q.z); } });
}
