// An island in a warm, clear sea: palms, a hut and a jetty on top; a sunken ship, a coral reef, fish and dolphins below. The models are baked by bake_city.mjs --only=sea.
import { thatch } from './thatch.js';
import { W, D, Solid, clamp, lerp, smooth, random, fbm, noise, hex } from './diorama.js';
import { models, outdoors } from './wild.js';
import { fleet } from './boats.js';
import { Lure } from './finger.js';
import { wetness, spray } from './wet.js';
const SEA = .1, MID = [.75, -.95], FLOOR = -1.55, WRECK = [-2.75, 2.72], REEF = [3.55, 2.3];
const far = (x, z) => Math.hypot((x - MID[0]) / 1.2, z - MID[1]) + (noise(x * 1.1 + 3, z * 1.1) - .5) * .55;
const SHORE = 1.62;
export function island() {
  const rnd = random(17), U = .06, solids = new Solid(), blocks = [], rocks = [], at = (x, z, r) => Math.hypot(x - REEF[0], (z - REEF[1]) * 1.15) / r;
  const ground = (x, z) => {
    const r = far(x, z), up = SHORE - r; let y;
    if (up > 0) y = SEA + smooth(0, .5, up) * .12 + up * .1 + smooth(.55, 1.5, up) * (.42 + fbm(x * 1.4, z * 1.4, 3) * .35);
    else { const o = -up; y = SEA - o * .32 - smooth(.35, 1.5, o) * 1.25; y += (fbm(x * .8 + 9, z * .8, 4) - .5) * .3 * smooth(.4, 1.6, o); y = Math.max(y, lerp(FLOOR, -.62, smooth(1, .25, at(x, z, 1.75))) + noise(x * 2.6, z * 2.6) * .14); y += Math.sin((x * .5 + z) * 21 + noise(x * 2, z * 2) * 5) * .006 * smooth(.2, .8, o); }
    return clamp(y, -1.62, 3);
  };
  const jut = 2.2, jx = -1.15, jz = MID[1] + .55; // the jetty runs left from the beach
  const wood = hex(0x8a7255), dark = hex(0x5e4b38), x1 = jx + .15, x0 = jx - .95; for (let i = 0; i < 26; i++) solids.box(lerp(x0, x1, i / 25), SEA + .075, jz, .038, .012, .21, i % 3 ? wood : dark, (rnd() - .5) * .05);
  for (const e of [-.09, .09]) { solids.box((x0 + x1) / 2, SEA + .06, jz + e, x1 - x0, .014, .014, dark); for (let i = 0; i < 6; i++) { const x = lerp(x0 + .02, x1 - .1, i / 5), y = ground(x, jz + e) - .05; solids.tube(x, y, jz + e, .013, .012, SEA + .13 - y, dark, 7); } }
  // a small beach hut on posts, with a thatched roof
  const hx = MID[0] - .72, hz = MID[1] + .38, hy = ground(hx, hz) + .05, thatch = hex(0xa58a55), wall = hex(0xb79a6c); for (const a of [-.15, .15]) for (const b of [-.11, .11]) solids.tube(hx + a, ground(hx + a, hz + b) - .04, hz + b, .01, .01, .4, dark, 6);
  solids.box(hx, hy, hz, .4, .016, .3, wood); solids.box(hx + .03, hy + .016, hz - .04, .28, .17, .18, wall); solids.box(hx - .02, hy + .016, hz + .053, .06, .13, .006, dark); solids.box(hx + .1, hy + .08, hz + .053, .06, .055, .006, hex(0xffd99a), 0, -2);
  solids.gable({ x: hx, z: hz, w: .48, d: .4, turn: 0 }, hy + .17, hy + .185, .15, wall, thatch, 0, 0); blocks.push({ ring: [[hx - .2, hz - .15], [hx + .2, hz - .15], [hx + .2, hz + .15], [hx - .2, hz + .15]], h: .3 });
  for (let i = 0; i < 1500 && rocks.length < 80; i++) { const x = (rnd() - .5) * 11.6, z = (rnd() - .5) * 7.6, r = far(x, z) - SHORE, a = Math.atan2(z - MID[1], x - MID[0]); if (Math.abs(r) < .16 && noise(a * 2 + 8, 1) > .56 && Math.hypot(x - jx, z - jz) > .8) rocks.push([x, z, .04 + rnd() * .11, .15]); else if (r > 1 && rnd() < .06) rocks.push([x, z, .04 + rnd() * .13, 0]); }
  const inland = (x, z) => smooth(.36, .62, SHORE - far(x, z));
  return { name: 'island', unit: U, tall: 1, clear: true, sand: [1.45, 1.5, 1.62], ground, solids, blocks, rocks, trees: [], reeds: false, shoreW: .35, blade: .62, flowers: .5, grass: inland, bare: (x, z) => 1 - inland(x, z), view: { theta: .16, phi: 1.36, radius: 13.6, target: [0, .1, .6] },
    paint: (g, w, h) => { const c = document.createElement('canvas'); c.width = 600; c.height = 400; const q = c.getContext('2d'), m = q.createImageData(600, 400); for (let j = 0; j < 400; j++) for (let i = 0; i < 600; i++) { const x = ((i + .5) / 600 - .5) * W, z = ((j + .5) / 400 - .5) * D, k = (j * 600 + i) * 4; m.data.set([214, 192, 146, 255 * smooth(.62, .3, inland(x, z) + (noise(x * 9, z * 9) - .5) * .5)], k); } q.putImageData(m, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, w, h); },
    extras: (group, d) => { thatch(d, group, { x: hx, z: hz, low: hy + .165, high: hy + .345, w: .52, deep: .46 }); const g = models('sea'), people = models('crowd'); if (models('ocean')) fisher(models('ocean'), group, d, x0 + .03, SEA + .087, jz - .03); else if (people) angler(people, group, d, x0 + .03, SEA + .087, jz - .03); fleet(group, d, null, null, BOATS(jz, x0)); if (g) { plant(g, group, d, ground, [hx, hz]); below(g, group, d, ground, rocks); } } };
}
const BOATS = (jz, x0) => [
  { name: 'fisher', say: 'Fishing boat', L: .82, sink: .11, loop: [.2, -.55, 4.95, 2.8, .15, 2.6] },
  { name: 'riva', say: 'Wooden speedboat', L: .52, sink: .034, loop: [.2, -.55, 4.95, 2.8, .15, 5.6] },
  { name: 'riva', say: 'Speedboat, tied up', L: .5, sink: .033, at: [x0 + .32, jz + .235, 0] }];

/** many copies of one shape, each at [x, y, z, size, turn, lean] */
function copies(T, group, [geo, mat], list, shade = true) {
  const m = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(); list.forEach(([x, y, z, s, turn = 0, lean = 0, roll = 0], i) => { o.position.set(x, y, z); o.rotation.set(lean, turn, roll, 'YXZ'); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = shade; m.receiveShadow = true; m.frustumCulled = false; if (mat.alphaTest) m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: mat.map, alphaTest: .4, side: T.DoubleSide }); group.add(m); return m;
}
/** the real fishing model, casting from the end of the jetty */
function fisher(oc, group, d, x, y, z) {
  const T = d.T, skins = new Map(), a = oc.moving('angler', m => skins.get(m) || skins.set(m, outdoors(d.ctx)(m)).get(m)), man = a.copy(); a.play('fish', 0); man.scale.setScalar(.115); man.position.set(x, y, z); man.rotation.y = ANGLER_FACE; group.add(man);
  let beat = 0; d.tickers.push((dt, t) => { if ((beat += dt) > .04) { beat = 0; a.play('fish', t); } }); d.cars = [...(d.cars || []), { live: true, car: true, pos: new T.Vector3(x, y + .08, z), name: 'Fishing off the jetty', fact: 'Been here since dawn. Nothing yet.' }];
}
const ANGLER_FACE = -Math.PI / 2;
/** someone fishing off the end of the jetty, until the real fisherman model arrives: one of the crowd, stopped mid-stride with the feet together */
function angler(people, group, d, x, y, z) {
  const T = d.T, H = .118, a = people.moving('p3'), man = new T.Group(); let best = 9, still; for (let f = 0; f < 12; f++) { a.play('walk', f * .1); const g = a.parts[0][0], p = g.attributes.position; let lo = 9, hi = -9; for (let i = 0; i < p.count; i++) if (p.getY(i) < .12) { lo = Math.min(lo, p.getZ(i)); hi = Math.max(hi, p.getZ(i)); } if (hi - lo < best) { best = hi - lo; still = g.clone(); } }
  const body = new T.Mesh(still, outdoors(d.ctx)(people.mat('p3', 0))); body.scale.setScalar(H); body.castShadow = true; man.add(body); const s = new Solid(); s.tube(0, 0, 0, .0022, .0006, .23, hex(0x2d2218), 5); const rod = new T.Mesh(s.geometry(), d.solid); rod.position.set(-.024, H * .5, .02); rod.rotation.x = .95; rod.castShadow = true; man.add(rod);
  man.position.set(x, y, z); man.rotation.y = -Math.PI / 2; group.add(man); const line = new T.Line(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(36), 3)), new T.LineBasicMaterial({ color: 0xcfd6da, transparent: true, opacity: .55 })), cork = new T.Mesh(new T.SphereGeometry(.007, 10, 8), new T.MeshStandardMaterial({ color: 0xd8321e, roughness: .4 })); line.frustumCulled = false; group.add(line, cork);
  const tip = new T.Vector3(), end = new T.Vector3(); d.tickers.push((dt, t) => { const bite = Math.max(0, Math.sin(t * .37) - .93) * 12; rod.rotation.x = .95 - bite * .12 + Math.sin(t * .8) * .02; man.updateMatrixWorld(true); tip.set(0, .23, 0).applyMatrix4(rod.matrixWorld); group.worldToLocal(tip); end.set(x - .52 + Math.sin(t * .3) * .02, SEA + .002 + Math.sin(t * 1.9) * .003 - bite * .012, z + Math.cos(t * .23) * .03); cork.position.copy(end); const p = line.geometry.attributes.position; for (let i = 0; i < 12; i++) { const k = i / 11; p.setXYZ(i, lerp(tip.x, end.x, k), lerp(tip.y, end.y, k) - Math.sin(k * Math.PI) * .02 * (1 - bite * .8), lerp(tip.z, end.z, k)); } p.needsUpdate = true; });
  d.cars = [...(d.cars || []), { live: true, car: true, pos: new T.Vector3(x, y + H * .6, z), name: 'Fishing off the jetty', fact: 'Been here since dawn. Nothing yet.' }];
}
/** palms, bananas and ferns that bend in the wind */
/** palms and other sea-shore plants that bend in the wind; spots: { palm1: [[x, y, z, size, turn, lean], ...], ... } */
export function palms(g, group, d, spots) {
  const T = d.T, [, m0] = g.shapes('palm1')[0], blow = { value: 0 }, time = { value: 0 }, skin = outdoors(d.ctx)(m0), was = skin.onBeforeCompile; skin.roughness = .55; skin.color.setRGB(1.75, 1.7, 1.45); skin.alphaToCoverage = true;
  skin.onBeforeCompile = s => { was(s); Object.assign(s.uniforms, { blow, palmTime: time }); s.vertexShader = 'uniform float blow, palmTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    { float ph = instanceMatrix[3].x * 3. + instanceMatrix[3].z * 5., h = max(transformed.y, 0.), away = length(transformed.xz); transformed.x += h * h * (blow * .22 + sin(palmTime * 1.3 + ph) * (.008 + blow * .05)); transformed.y += sin(palmTime * 2.6 + ph + transformed.x * 9. + transformed.z * 7.) * away * h * (.02 + blow * .09) - away * h * blow * .12; }`); }; skin.customProgramCacheKey = () => 'wg-palm';
  for (const n in spots) if (spots[n].length) copies(T, group, [g.shapes(n)[0][0], skin], spots[n]);
  d.tickers.push((dt, t) => { time.value = t; blow.value += (clamp(d.ctx.world.windEnergy || 0, 0, 1.4) - blow.value) * Math.min(1, dt); });
}
function plant(g, group, d, ground, hut) {
  const rnd = random(5);
  const spots = { palm1: [], palm2: [], palm3: [], seabanana1: [], seabanana2: [], seafern: [] }, put = [];
  const clear = (x, z, r) => Math.hypot(x - hut[0], z - hut[1]) > .32 && put.every(p => Math.hypot(p[0] - x, p[1] - z) > r);
  for (let i = 0; i < 4000 && put.length < 34; i++) { const x = MID[0] + (rnd() - .5) * 4.2, z = MID[1] + (rnd() - .5) * 3.4, up = SHORE - far(x, z); if (up < .2 || up > .9 && rnd() < .45 || !clear(x, z, .23)) continue; put.push([x, z]); const out = Math.atan2(x - MID[0], z - MID[1]), s = .62 + rnd() * .42; spots['palm' + (1 + i % 3)].push([x, ground(x, z) - .02, z, s, out + (rnd() - .5), up < .5 ? .1 + rnd() * .2 : rnd() * .08]); }
  for (let i = 0, n = 0; i < 5000 && n < 90; i++) { const x = MID[0] + (rnd() - .5) * 3.8, z = MID[1] + (rnd() - .5) * 3, up = SHORE - far(x, z); if (up < .5 || Math.hypot(x - hut[0], z - hut[1]) < .34) continue; n++; const k = n % 3; spots[['seabanana1', 'seabanana2', 'seafern'][k]].push([x, ground(x, z) - .01, z, k === 2 ? .07 + rnd() * .06 : .16 + rnd() * .14, rnd() * 6.28]); }
  palms(g, group, d, spots);
}

/** everything under the surface */
function below(g, group, d, ground, rocks) {
  const T = d.T, ctx = d.ctx, rnd = random(29), clock = { value: 0 };
  // Light ripples over whatever the sun reaches; deeper things are dimmer and bluer. fish: the body swings from side to side as it swims.
  const wet = wetness(T, ctx, clock);
  const shape = n => g.shapes(n)[0], still = (n, opt) => [shape(n)[0], wet(shape(n)[1], opt)];

  // the wreck, heeled over and half buried
  const ship = new T.Group(), hull = new T.Mesh(...still('wreck', { look: { roughness: .85 } })); hull.castShadow = hull.receiveShadow = true; hull.frustumCulled = false; hull.scale.setScalar(3.1); hull.position.y = -.16; ship.add(hull); ship.position.set(WRECK[0], ground(...WRECK), WRECK[1]); ship.rotation.set(.42, .1, .075, 'YXZ'); group.add(ship);

  // the reef: big coral heads on the shelf, small ones and anemones scattered round it and on the wreck's sand
  const heads = [[REEF[0], REEF[1], .86, .4], [REEF[0] - 1.05, REEF[1] + .35, .8, 2.2], [REEF[0] + 1.15, REEF[1] + .5, .9, 4], [REEF[0] + .5, REEF[1] - .95, .8, 5.2], [-4.95, .9, .7, 1]], dots = { coral: [], blue: [], pink: [] };
  copies(T, group, still('reef', { tint: true }), heads.map(([x, z, s, t]) => [x, ground(x, z) - .07 * s, z, s, t]));
  for (let i = 0; i < 3000 && dots.coral.length + dots.blue.length + dots.pink.length < 74; i++) { const near = rnd() < .75, a = rnd() * 6.28, q = Math.sqrt(rnd()) * 2, x = near ? REEF[0] + Math.cos(a) * q : (rnd() - .5) * 11.2, z = near ? REEF[1] + Math.sin(a) * q * .8 : .9 + rnd() * 2.8; if (Math.abs(x) > 5.75 || Math.abs(z) > 3.78 || ground(x, z) > -.45 || Math.hypot(x - WRECK[0], (z - WRECK[1]) * 2) < 1.5) continue; const k = ['coral', 'blue', 'pink'][Math.floor(rnd() * 3)]; dots[k].push([x, ground(x, z) - .015, z, k === 'coral' ? .16 + rnd() * .2 : .13 + rnd() * .14, rnd() * 6.28]); }
  copies(T, group, still('coral', { tint: true }), dots.coral, false); copies(T, group, still('blue', { tint: true, sway: .12 }), dots.blue, false); copies(T, group, still('pink', { tint: true, sway: .12 }), dots.pink, false);

  const swimmable = (x, z, deep) => Math.abs(x) < 5.75 && Math.abs(z) < 3.75 && ground(x, z) < SEA - deep;   // water deep enough to swim in
  // schools of fish: each fish follows its school's wandering path at its own place in it
  const o = new T.Object3D(), tmp = new T.Vector3(), schools = [], seen = [];
  const FINE = { fish0: 'clown', fish1: 'powder', fish2: 'idol', fish3: 'yellow' };   // single fish; the ones in 'sea' are small clumps
  const KINDS = [['fish0', 'Clownfish', .11, 16, REEF[0] - .3, REEF[1] + .3, .55, .35, -.35], ['fish1', 'Powder blue tang', .17, 14, REEF[0], REEF[1] + .2, 1.5, .8, -.32], ['fish2', 'Moorish idol', .19, 12, -.2, 2.75, 2.3, .55, -.75], ['fish3', 'Yellow tang', .16, 28, -2.3, 2.5, 2.2, .8, -.5], ['tang', 'Powder blue tang', .17, 9, 1.2, 2.9, 2.6, .5, -.95]];
  for (const [n, say, L, count, cx, cz, rx, rz, cy] of KINDS) {
    let geo, m0; if (FINE[n]) { [geo, m0] = models('school').shapes(FINE[n])[0]; geo = geo.clone(); } else { const a = g.moving(n); a.play('swim', 0); [geo, m0] = a.parts[0]; } geo.center(); geo.computeBoundingBox(); const b = geo.boundingBox, len = b.max.z - b.min.z, swim = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2); geo.setAttribute('aSwim', swim);
    const mesh = new T.InstancedMesh(geo, wet(m0, { fish: len, look: { roughness: .38 } }), count); mesh.frustumCulled = false; mesh.castShadow = true; group.add(mesh);
    const fish = [...Array(count)].map((_, i) => ({ lag: rnd() * 1.1, off: [(rnd() - .5) * .75, (rnd() - .5) * .38, (rnd() - .5) * .42], s: (.8 + rnd() * .4) * L / len, beat: rnd() * 6, wob: rnd() * 6, p: new T.Vector3(), turn: 0, up: 0 }));
    const q = { say, mesh, swim, fish, lure: new Lure({ near: 3, speed: .85, round: .2, open: (x, z) => swimmable(x, z, .22) }), speed: (.16 + rnd() * .07) / Math.sqrt(rx), t: rnd() * 20, path: t => [cx + Math.sin(t) * rx, cy + Math.sin(t * 1.7 + cx) * .16, cz + Math.sin(t * 2 + cx) * rz * .5] }; schools.push(q); seen.push({ live: true, car: true, pos: fish[0].p, name: say, fact: { Clownfish: 'Lives among anemones, whose sting does not hurt it.', 'Moorish idol': 'Uses its long snout to pick sponges out of cracks.', 'Yellow tang': 'Grazes algae off the reef all day.', 'Powder blue tang': 'Keeps to shallow, sunny reefs.' }[say] });
  }
  const floorAt = (x, z) => ground(clamp(x, -5.9, 5.9), clamp(z, -3.9, 3.9));
  const shoal = (dt, t) => { for (const q of schools) { q.t += dt * q.speed; const off = q.lure.update(dt, ctx.finger, ...q.path(q.t)); q.fish.forEach((f, i) => {
    const [x1, y1, z1] = q.path(q.t - f.lag * .3), x0 = x1 + off[0], y0 = y1 + off[1], z0 = z1 + off[2], x = clamp(x0 + f.off[0] + Math.sin(t * .5 + f.wob) * .06, -5.8, 5.8), z = clamp(z0 + f.off[2] + Math.cos(t * .43 + f.wob) * .06, -3.8, 3.82), y = Math.min(SEA - .12, Math.max(floorAt(x, z) + .1, y0 + f.off[1] + Math.sin(t * .7 + f.wob) * .03));
    const vx = x - f.p.x, vy = y - f.p.y, vz = z - f.p.z, v = Math.hypot(vx, vz) / Math.max(dt, .001); if (f.p.lengthSq() && v > .004) { const to = Math.atan2(vx, vz); f.turn += Math.atan2(Math.sin(to - f.turn), Math.cos(to - f.turn)) * Math.min(1, dt * 3); f.up += (clamp(-Math.atan2(vy, Math.hypot(vx, vz)), -.5, .5) - f.up) * Math.min(1, dt * 2); } f.p.set(x, y, z);
    f.beat += dt * (5 + Math.min(v, .6) * 26); o.position.copy(f.p); o.rotation.set(f.up, f.turn, 0, 'YXZ'); o.scale.setScalar(f.s); o.updateMatrix(); q.mesh.setMatrixAt(i, o.matrix); q.swim.setXY(i, f.beat, .7 + Math.min(v, .5)); }); q.mesh.instanceMatrix.needsUpdate = q.swim.needsUpdate = true; } };

  // seahorses holding on near the coral
  { const a = g.moving('seahorse'), skin = new Map(), dress = m => skin.get(m) || skin.set(m, wet(m)).get(m), spots = [[REEF[0] - 1.6, REEF[1] + .95], [REEF[0] - .45, REEF[1] + 1.2]]; for (const [i, [x, z]] of spots.entries()) { const b = a.copy(); b.traverse(m => { if (m.isMesh) m.material = dress(m.material); }); b.scale.setScalar(.24); b.position.set(x, ground(x, z) + .07, z); b.rotation.y = i * 2 + .6; group.add(b); d.tickers.push((dt, t) => { b.position.y = ground(x, z) + .09 + Math.sin(t * .8 + i * 2) * .025; b.rotation.y = i * 2 + .6 + Math.sin(t * .3 + i) * .5; }); if (!i) seen.push({ live: true, car: true, pos: b.position, name: 'Seahorse', fact: 'The fathers carry the babies.' }); } let beat = 0; d.tickers.push((dt, t) => { if ((beat += dt) > .05) { beat = 0; a.play('swim', t); } }); }

  // dolphins circle the island together and leap
  const splash = spray(T, ctx, group), pod = [0, 1, 2].map(i => { const skin = new Map(), a = g.moving('dolphin', m => skin.get(m) || skin.set(m, wet(m, { look: { roughness: .28, envMapIntensity: .9 } })).get(m)), body = a.copy(), b = new T.Group(); a.play('swim', 0); let lo = 9, hi = -9, bx = 0; for (const [q] of a.parts) { q.computeBoundingBox(); lo = Math.min(lo, q.boundingBox.min.z); hi = Math.max(hi, q.boundingBox.max.z); } const s = [.62, .56, .44][i] / (hi - lo); body.scale.setScalar(s); body.position.set(0, -.5 * s, -(lo + hi) / 2 * s); b.add(body); group.add(b); return { a, b, s, i, t: 0, lag: i * .17, side: [0, .3, -.24][i], leap: 3 + i * .5, in: true, pos: b.position, live: true, car: true, name: 'Dolphin', fact: 'Sleeps with half its brain at a time, so it can keep coming up for air.' }; }); seen.push(...pod);
  let way = 2.2, wait = 5; const ring = (a, side) => { const rx = 4.35 + side, rz = 2.95 + side * .55; return [.15 + Math.cos(a) * rx, -.3 + Math.sin(a) * rz * (Math.sin(a) > 0 ? 1.13 : 1)]; };
  const draw = new Lure({ near: 2.6, speed: .95, round: .5, open: (x, z) => swimmable(x, z, .5) }); let tapped = ctx.finger?.taps || 0;
  const swimAll = (dt, t) => { way -= dt * .115; wait -= dt; const mid = ring(way + .17, 0), off = draw.update(dt, ctx.finger, mid[0], 0, mid[1]); if (ctx.finger && ctx.finger.taps !== tapped) { tapped = ctx.finger.taps; const q = ctx.finger.spot; if (ground(q[0], q[2]) < SEA) splash.at(q[0], q[2], .3); if (draw.keen) wait = Math.min(wait, .8); } if (wait < 0 && (d.boats || []).every(q => Math.hypot(q.x - pod[1].pos.x, q.z - pod[1].pos.z) > 1.5)) { wait = 9 + Math.random() * 7; pod.forEach((p, i) => { p.go = -i * .38; }); }
    for (const p of pod) { const a = way + p.lag, r0 = ring(a, p.side), r1 = ring(a - .01, p.side); let x = r0[0] + off[0], z = r0[1] + off[2]; if (!swimmable(x, z, .3)) { x = lerp(p.pos.x || x, x, .05); z = lerp(p.pos.z || z, z, .05); } const x2 = x + (r1[0] - r0[0]) * 11.5 + draw.v[0], z2 = z + (r1[1] - r0[1]) * 11.5 + draw.v[2], want = Math.atan2(x2 - x, z2 - z); p.yaw = p.yaw === undefined ? want : p.yaw + Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * 4); if (p.go !== undefined) { p.go += dt; if (p.go > 2.3) p.go = undefined; }
      const deep = -.36 + Math.sin(t * .5 + p.i * 2) * .1, high = q => { if (q === undefined || q < 0) return Math.min(SEA - .16, Math.max(deep, floorAt(x, z) + .2)); const f = q / 2.3, base = Math.max(deep, floorAt(x, z) + .2); return base + (.42 - p.i * .05 - base) * Math.sin(f * Math.PI) ** 2.2; }, y = high(p.go), slope = p.go === undefined ? 0 : (high(p.go + .05) - high(p.go - .05)) / .1, speed = .47;
      const y1 = y; p.b.position.set(x, y1, z); p.b.rotation.set(-Math.atan2(slope, speed) * .85, p.yaw, Math.sin(t * .6 + p.i) * .12, 'YXZ'); const out = y1 > SEA; if (out !== !!p.out) { p.out = out; splash.at(x, z, out ? .7 : 1); } p.t += dt * (p.go > 0 ? 1.5 : 1); p.a.play('swim', p.t); } };

  // from the ocean set: a white shark on patrol, a turtle, an octopus on the sand, gulls overhead, a rowing boat on the beach
  const oc = models('ocean'); if (oc) {
    const body = (name, L, look, opt = {}) => { const skins = new Map(), a = oc.moving(name, m => skins.get(m) || skins.set(m, opt.air ? outdoors(ctx)(m) : wet(m, { look })).get(m)), b = new T.Group(), q = a.copy(); a.play(Object.keys(a.clips)[0], 0); const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const [g] of a.parts) { g.computeBoundingBox(); const e = g.boundingBox; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], e.min.getComponent(i)); hi[i] = Math.max(hi[i], e.max.getComponent(i)); } } const s = L / (opt.span ? hi[0] - lo[0] : hi[2] - lo[2]); q.scale.setScalar(s); q.position.set(-(lo[0] + hi[0]) / 2 * s, -(opt.stand ? lo[1] : (lo[1] + hi[1]) / 2) * s, -(lo[2] + hi[2]) / 2 * s); q.rotation.y = 0; b.add(q); group.add(b); return { a, b, skins }; };
    /** something swimming round an oval, always facing the way it goes */
    const patrol = (p, clip, path, speed, beat, lure) => { let k = rnd() * 6, wait = 0, yaw; const pull = p.lure = new Lure(lure); d.tickers.push(dt => { dt = Math.min(dt, .05); k += dt * speed; const [x0, y0, z0] = path(k), n = path(k + .02 * Math.sign(speed)), off = pull.update(dt, ctx.finger, x0, y0, z0), x = x0 + off[0], z = z0 + off[2], y = Math.min(SEA - .15, Math.max(y0, floorAt(x, z) + lure.up)), e = Math.abs(speed) / .02, vx = (n[0] - x0) * e + pull.v[0], vz = (n[2] - z0) * e + pull.v[2], v = Math.hypot(vx, vz), to = Math.atan2(vx, vz); yaw = yaw === undefined ? to : yaw + Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)) * Math.min(1, dt * 3); p.b.position.set(x, y, z); p.b.rotation.set(-Math.atan2((n[1] - y0) * e, Math.max(v, .05)) * .8, yaw, 0, 'YXZ'); p.t = (p.t || 0) + dt * beat * (1 + Math.min(1, Math.hypot(...pull.v))); if ((wait += dt) > .03) { wait = 0; p.a.play(clip, p.t); } }); };
    const shark = body('shark', 1.02, { roughness: .42 }), turtle = body('turtle', .42, { roughness: .6 }), octo = body('octopus', .56, { roughness: .35 }, { stand: true });
    patrol(shark, 'swim', k => [-4.15 + Math.cos(k) * 1.15, Math.max(-.86 + Math.sin(k * .7) * .07, floorAt(-4.15 + Math.cos(k) * 1.15, -.5 + Math.sin(k) * 2.7) + .3), -.5 + Math.sin(k) * 2.7], .16, .8, { near: 3.2, speed: .75, round: .55, up: .3, open: (x, z) => swimmable(x, z, .75) });
    patrol(turtle, 'swim', k => [.5 + Math.cos(k) * 1.7, -.86 + Math.sin(k * 1.3) * .1, 3.42 + Math.sin(k) * .3], -.085, .34, { near: 2.4, speed: .32, round: .3, up: .15, open: (x, z) => swimmable(x, z, .4) });
    const [ox, oz] = [-.95, 3.3], calm = new T.Color(1, 1, 1), pale = new T.Color(1.5, 1.35, 1.2), deep = new T.Color(.75, .5, .5); let beat = 0; d.tickers.push((dt, t) => { const x = ox + Math.sin(t * .05) * .3, z = oz + Math.sin(t * .037 + 1) * .15; octo.b.position.set(x, floorAt(x, z) + .005, z); octo.b.rotation.y = Math.sin(t * .06) * .8; const F = ctx.finger, shy = F?.on && Math.hypot(F.spot[0] - x, F.spot[2] - z) < 1.3, m = shy ? Math.sin(t * 5) * 1.6 : Math.sin(t * .21) + Math.sin(t * .13 + 2) * .6; for (const c of octo.skins.values()) c.color.copy(calm).lerp(m > 0 ? pale : deep, Math.min(1, Math.abs(m) * .8)); if ((beat += dt) > .04) { beat = 0; octo.a.play('sway', t); } });
    const gull = body('gull', .24, {}, { air: true, span: true }), flock = [gull.b, ...[1, 2, 3, 4].map(() => { const q = gull.b.clone(); group.add(q); return q; })]; let flap = 0; const over = new Lure({ near: 9, speed: .9, round: .01 }); d.tickers.push((dt, t) => { const F = ctx.finger, off = over.update(Math.min(dt, .05), F && ground(F.spot[0], F.spot[2]) > SEA - .3 ? F : null, MID[0], 0, MID[1]), tight = over.tight = (over.tight || 0) + ((over.keen ? 1 : 0) - (over.tight || 0)) * Math.min(1, dt); flock.forEach((b, i) => { const r = lerp(1.5 + i * .42, .5 + i * .16, tight), w = (i % 2 ? -1 : 1) * (.24 - i * .02), k = t * w + i * 1.9, X = clamp(MID[0] + off[0] + Math.cos(k) * r * 1.2, -5.7, 5.7), Z = clamp(MID[1] + off[2] + Math.sin(k) * r * .72, -3.7, 3.7), Yy = 1.75 - tight * .35 + i * .22 + Math.sin(t * .4 + i) * .12; b.position.set(X, Yy, Z); b.rotation.set(0, Math.atan2(-Math.sin(k) * r * 1.2 * w, Math.cos(k) * r * .72 * w), (w > 0 ? 1 : -1) * -.28, 'YXZ'); }); if ((flap += dt) > .03) { flap = 0; gull.a.play('fly', t); } });
    let bx = MID[0], bz = MID[1], room = -1; for (let a = .35; a < 1.9; a += .04) for (let r = .5; r < 4; r += .02) { const x = MID[0] + Math.cos(a) * r * 1.2, z = MID[1] + Math.sin(a) * r; if (far(x, z) < SHORE - .14) continue; const q = Math.min(...rocks.map(k => Math.hypot(k[0] - x, k[1] - z) - k[2])); if (q > room) { room = q; bx = x; bz = z; } break; } const row = oc.still('rowboat', outdoors(ctx)); row.scale.setScalar(.36); row.position.set(bx, ground(bx, bz) - .035, bz); row.rotation.set(.1, -.75, .2, 'YXZ'); group.add(row);
    const say = (p, name, fact) => seen.push({ live: true, car: true, pos: p, name, fact }); say(shark.b.position, 'Great white shark', 'It has to keep swimming to breathe.'); say(turtle.b.position, 'Flatback sea turtle', 'Nests only on Australian beaches.'); say(octo.b.position, 'Octopus', 'Three hearts, blue blood, and it can change colour in under a second.'); say(gull.b.position, 'Gull', 'Drinks sea water and sneezes out the salt.'); group.userData.row = row; say(row.position, 'Old rowing boat', 'Washed up years ago, and half full of sand.');
  }

  // bubbles from the wreck
  const N = 46, seeds = [...Array(N)].map(() => [WRECK[0] + (rnd() - .5) * 2.2, WRECK[1] + (rnd() - .5) * .5, rnd(), .5 + rnd()]), air = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshPhysicalMaterial({ color: 0xdff4ff, roughness: .05, transparent: true, opacity: .45, envMapIntensity: 1.6 }), N); air.frustumCulled = false; group.add(air);
  d.tickers.push((dt, t) => { clock.value = t; shoal(Math.min(dt, .05), t); swimAll(Math.min(dt, .05), t); splash.tick(dt); seeds.forEach(([x, z, f, v], i) => { const k = (t * .11 * v + f) % 1, burst = Math.sin(Math.floor(t * .11 * v + f) * 7.3 + i) > -.2 ? 1 : 0, y = lerp(ground(x, z) + .3, SEA - .01, k); o.position.set(x + Math.sin(k * 22 + i) * .025, y, z + Math.cos(k * 19 + i) * .02); o.rotation.set(0, 0, 0); o.scale.setScalar(Math.max(1e-5, burst * (.006 + k * .007) * v)); o.updateMatrix(); air.setMatrixAt(i, o.matrix); }); air.instanceMatrix.needsUpdate = true; });
  seen.push({ live: true, car: true, pos: new T.Vector3(WRECK[0], -.6, WRECK[1]), name: 'The wreck', fact: 'An old sailing ship. Nobody knows who sank it.', still: true });
  d.cars = [...(d.cars || []), ...seen]; group.userData.sea = { boats: () => d.boats || [], pod, schools, splash, leap: () => { wait = 0; } };
}
