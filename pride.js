// A small pride of lions on the Serengeti: one male and two or three lionesses at their true size. They sleep in the shade of an acacia,
// get up, stroll about, and now and then a lioness creeps towards the zebras, watches them and comes back. Nobody is caught.
//   pride(d, group, { m, way })    m: scene units in a metre; way: the road, a function that gives [x, z] at a distance along it
import { clamp } from './diorama.js';
import { loadLions, haveLions, Lion } from './lions.js';
import { part } from './look.js';
import { outdoors } from './wild.js';

const { sin, cos, PI, hypot, atan2, min, max, random, sqrt } = Math, TAU = PI * 2;
const WALK = 1.1, CREEP = .42;                                                  // metres a second
const FACT = {
  lion: 'He is 1.2 m high at the shoulder and weighs about 190 kg. Lions sleep and rest for up to 20 hours a day.',
  lioness: 'She is about 1.05 m high at the shoulder. The lionesses of a pride are sisters, cousins and aunts, and they do most of the hunting.',
};

/** where the acacia trunks and the termite mounds stand: the lowest corners of everything drawn in their browns. The mounds are the redder ones */
function trunks(d) {
  const { p, c } = d.desc.solids, found = [];
  for (let i = 0; i < p.length; i += 3) {
    if (c[i] < c[i + 2] * 1.6 || p[i + 1] > d.height(clamp(p[i], -5.95, 5.95), clamp(p[i + 2], -3.95, 3.95)) + .004) continue;
    const t = found.find(q => hypot(q.x - p[i], q.z - p[i + 2]) < .08); if (!t) found.push({ x: p[i], z: p[i + 2], tree: c[i] < c[i + 1] * 2.3 });
  }
  return found;
}

export function pride(d, group, { m, way }) {
  const T = d.T, road = Array.from({ length: 130 }, (_, i) => way(i * .1)), offRoad = (x, z) => { let l = 9; for (const q of road) l = min(l, hypot(q[0] - x, q[1] - z)); return l; };
  const trees = trunks(d), dry = (x, z) => d.height(x, z) > .125 && d.height(x + .15, z) > .11 && d.height(x - .15, z) > .11 && d.height(x, z + .15) > .11 && d.height(x, z - .15) > .11;
  const steep = (x, z) => hypot(d.height(x + .2, z) - d.height(x - .2, z), d.height(x, z + .2) - d.height(x, z - .2)) / .4 > .4;
  const open = (x, z) => Math.abs(x) < 5.4 && Math.abs(z) < 3.4 && dry(x, z) && !steep(x, z) && offRoad(x, z) > .3 && !trees.some(t => hypot(t.x - x, t.z - z) < .11);
  // the tree they lie under: as far from the herds as there is one, 4 to 14 m from the road so that the people in the truck can see them
  const homes = (d.desc.herds || []).flat().map(q => q.home || [q.x, q.z]);
  let den = null, best = -9; for (const t of trees) { const r = offRoad(t.x, t.z); if (!t.tree || Math.abs(t.x) > 4.9 || Math.abs(t.z) > 2.9 || r < .5 || !open(t.x + .2, t.z)) continue; const free = min(2, ...homes.map(q => hypot(q[0] - t.x, q[1] - t.z))), v = free - max(0, r - 1.4) * .8; if (v > best) { best = v; den = t; } }
  if (!den) return;
  // places to lie, a body apart, under the crown and a little to the side where its shadow falls now
  const sun = d.ctx.uniforms.uLightDir?.value, slant = sun && sun.y > .25 ? .55 / sun.y : 0, long = hypot(sun?.x || 0, sun?.z || 0) * slant, k = long > .2 ? .2 / long : 1, cx = den.x - (sun?.x || 0) * slant * k, cz = den.z - (sun?.z || 0) * slant * k;
  const beds = []; for (let i = 0; beds.length < 6 && i < 90; i++) { const a = i * 2.4 + 1, r = .08 + .45 * sqrt((i % 18) / 18) * (1 + i / 90), x = cx + cos(a) * r, z = cz + sin(a) * r; if (open(x, z) && trees.every(t => hypot(t.x - x, t.z - z) > .24) && beds.every(b => hypot(b[0] - x, b[1] - z) > .27)) beds.push([x, z]); }
  // they have flattened the grass there
  const grassy = d.grassy; d.grassy = (x, z) => { let l = 9; for (const b of beds) l = min(l, hypot(b[0] - x, b[1] - z)); const k = clamp((l - .1 + .05 * sin(x * 31) * sin(z * 27)) / .16, 0, 1); return grassy(x, z) * (.08 + .92 * k * k * (3 - 2 * k)); };

  loadLions(T).then(() => {
    if (!haveLions() || !group.parent) return;
    const [g, e] = part(group, d, 'animals'), q = d.ctx.quality, cast = ['lion', 'lioness', 'lioness', ...(q.pick(0, 1, 1) ? ['lioness'] : [])], made = new Set(), skins = {};
    const all = cast.map((kind, i) => {
      const leo = new Lion(T, g, { kind, unit: m, size: [1, 1, .97, 1.03][i], light: q.pick(1, 1, 0) === 1, dress: o => { made.add(kind); return o; }, name: kind === 'lion' ? 'Lion' : 'Lioness', fact: FACT[kind] });
      leo.puppet.mesh.material = skins[kind] ||= outdoors(d.ctx, { userData: { warm: true } })(leo.b.skin.clone()); leo.puppet.mesh.name = kind;
      const b = beds[i % beds.length], a = atan2(den.x - b[0], den.z - b[1]); leo.enter(b[0], b[1], a + (i % 2 ? 1.3 : -1.4)); leo.bed = b;
      leo.lie = leo.want.lie = 1; leo.wait = i === 2 ? 6 : 25 + random() * 50; leo.does = 'rest'; leo.pos = new T.Vector3(); leo.wide = .34; leo.live = leo.car = true; leo.big = .8; leo.seen = [0, 0]; return leo;
    });
    for (const leo of all) if (made.has(leo.kind)) delete leo.b.skin;                 // the arena lights its lions with lamps: it must make its own
    (d.desc.herds ||= []).push(all); e.cars = [...(e.cars || []), ...all];

    const others = () => d.desc.herds.filter(h => h !== all).flat();
    const way2 = (x0, z0, x1, z1) => { const n = Math.ceil(hypot(x1 - x0, z1 - z0) / .08); for (let i = 1; i <= n; i++) if (!open(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false; return true; };
    const path = (l, x, z) => { if (way2(l.x, l.z, x, z)) return [[x, z]]; for (let i = 0; i < 14; i++) { const a = random() * TAU, r = .5 + random(), u = (l.x + x) / 2 + cos(a) * r, w = (l.z + z) / 2 + sin(a) * r; if (way2(l.x, l.z, u, w) && way2(u, w, x, z)) return [[u, w], [x, z]]; } return null; };
    const near = (x, z) => { let r = 9, who = null; for (const o of others()) { const l = hypot(o.x - x, o.z - z) - (o.wide || 0); if (l < r) { r = l; who = o; } } return [r, who]; };
    const state = (l, does, wait) => { l.does = does; l.wait = wait; };
    const stand = l => { l.want.lie = l.want.crouch = l.want.roar = 0; };
    const home = l => { stand(l); const free = beds.filter(b => all.every(o => o === l || hypot(o.x - b[0], o.z - b[1]) > .26 && o.bed !== b)), b = free.find(b => b === l.bed) || free[Math.floor(random() * free.length)] || l.bed, p = path(l, ...b); l.bed = b; l.look = null; if (p) { l.walk(p, WALK * m); state(l, 'home', 60); } else state(l, 'stand', 4); };
    const stroll = l => { for (let i = 0; i < 20; i++) { const a = random() * TAU, r = .8 + random() * 1.3, x = den.x + cos(a) * r, z = den.z + sin(a) * r, p = open(x, z) && near(x, z)[0] > 1 && path(l, x, z); if (p) { l.look = null; l.walk(p, WALK * m); return state(l, 'stroll', 50); } } state(l, 'stand', 5); };
    /** creeps up to 15 m from the nearest zebra or giraffe, and no closer */
    const stalk = l => { const [r, who] = near(l.x, l.z); if (!who || r > 5 || r < 2.1 || all.some(o => o.does === 'creep')) return stroll(l); const a = atan2(l.x - who.x, l.z - who.z), x = who.x + sin(a) * 1.9, z = who.z + cos(a) * 1.9, far = hypot(x - l.x, z - l.z), f = min(1, 1.6 / far), X = l.x + (x - l.x) * f, Z = l.z + (z - l.z) * f; if (!open(X, Z) || !way2(l.x, l.z, X, Z)) return stroll(l); l.prey = who; l.look = null; l.want.crouch = .75; l.walk([[X, Z]], CREEP * m); state(l, 'creep', 45); };

    const night = d.ctx.uniforms.uNight, floor = (x, z) => d.height(clamp(x, -5.95, 5.95), clamp(z, -3.95, 3.95));
    e.tickers.push(dt => {
      dt = min(dt, .1);
      for (const l of all) {
        l.wait -= dt;
        if (l.does === 'rest') { if (l.wait < 0) { stand(l); state(l, 'rise', 2.6 + random() * 2); } }
        else if (l.does === 'rise') { if (l.wait < 0) { if (l.kind === 'lioness' && random() < .4) stalk(l); else stroll(l); } }
        else if (l.does === 'stroll') { if (l.there || l.wait < 0) { l.path = null; state(l, 'stand', 6 + random() * 10); const [, who] = near(l.x, l.z); l.look = who ? (l.seen[0] = who.x, l.seen[1] = who.z, l.seen) : null; if (l.kind === 'lion' && random() < (night.value > .5 ? .8 : .35)) l.call = 3.2; } }
        else if (l.does === 'stand') { if (l.call > 0) { l.call -= dt; l.want.roar = l.call > .5 ? .8 : 0; } if (l.wait < 0) { l.want.roar = 0; if (random() < .3) stroll(l); else home(l); } }
        else if (l.does === 'creep') { if (l.there || l.wait < 0) { l.path = null; l.look = l.seen; state(l, 'watch', 8 + random() * 8); } }
        else if (l.does === 'watch') { l.want.crouch = 1; l.seen[0] = l.prey.x; l.seen[1] = l.prey.z; if (l.wait < 0) { stand(l); state(l, 'stand', 3); } }
        else if (l.does === 'home') { if (l.there || l.wait < 0) { l.path = null; if (hypot(l.x - l.bed[0], l.z - l.bed[1]) < .16) { l.want.lie = 1; state(l, 'rest', 40 + random() * 70); } else home(l); } }
        // an elephant that comes too near is given way to; nobody lies in the road of anybody
        if ((l.odd = (l.odd || random()) - dt) < 0) { l.odd = .7; if (l.path && l.does !== 'home') { const X = l.x + sin(l.h) * .45, Z = l.z + cos(l.h) * .45; if (near(X, Z)[0] < .35) { l.path = null; home(l); } } }
        if (l.path) for (const o of all) if (o !== l) { const x = l.x - o.x, z = l.z - o.z, r = hypot(x, z) || 1; if (r < .26) { l.pushX += x / r * (.26 - r) * .9; l.pushZ += z / r * (.26 - r) * .9; } }
        l.tick(dt, floor); l.pos.set(l.x, floor(l.x, l.z) + l.tall * (.75 - .4 * l.lie), l.z);
      }
    });
    all.den = den; d.pride = all;
  });
}
