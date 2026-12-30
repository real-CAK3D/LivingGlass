// Wonders that stand round a photo scan of the real thing. Each scan brings the height and colour of its own ground (made by bake_wonders_pics.py), and the land here carries on from its edges.
import { Solid, clamp, lerp, smooth, random, fbm, noise, hex } from './diorama.js';
import { models, outdoors } from './wild.js';
import { people, sight, scatter, plume } from './world.js';
import { roam } from './beasts.js';
import { ridged } from './erosion.js';
import { mine } from './look.js';
import { petra, ellora, christ, colosseum } from './carved.js';
const sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2, G = 64;
const painted = (g, w, h, f) => { const c = document.createElement('canvas'); c.width = 1080; c.height = 720; const q = c.getContext('2d'), m = q.createImageData(1080, 720); for (let j = 0; j < 720; j++) for (let i = 0; i < 1080; i++) { const [r, k, b, a] = f(((i + .5) / 1080 - .5) * 12, ((j + .5) / 720 - .5) * 8); m.data.set([r, k, b, 255 * clamp(a, 0, 1)], (j * 1080 + i) * 4); } q.putImageData(m, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, w, h); };
/** a scan standing in the glass: k units wide, its middle at (x, z), lifted by y. Gives the land under and round it */
function site(name, { k, x = 0, y = 0, z = 0, sink = .035 }) {
  const rig = models(name)?.rig, floor = rig?.floor, tint = rig?.tint, known = rig?.known, at = (X, Z) => [((X - x) / k + 1) / 2 * G - .5, ((Z - z) / k + 1) / 2 * G - .5];
  const read = (A, n, X, Z) => { const [u, v] = at(X, Z).map(q => clamp(q, 0, G - 1.001)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = []; for (let c = 0; c < n; c++) { const p = (a, b) => A[((j + b) * G + i + a) * n + c]; o.push(lerp(lerp(p(0, 0), p(1, 0), f), lerp(p(0, 1), p(1, 1), f), g)); } return o; };
  const inside = (X, Z) => { if (!known) return 0; const [u, v] = at(X, Z), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, p = (a, b) => i + a < 0 || j + b < 0 || i + a >= G || j + b >= G ? 0 : +known[(j + b) * G + i + a]; return lerp(lerp(p(0, 0), p(1, 0), f), lerp(p(0, 1), p(1, 1), f), g); };
  return { inside, land: (X, Z) => floor ? read(floor, 1, X, Z)[0] / 1e4 * k + y - sink * smooth(.3, 1, inside(X, Z)) : .3, colour: (X, Z) => tint ? read(tint, 3, X, Z) : [130, 120, 95],
    stand(group, d, look = {}) { const m = models(name); if (!m) return null; const o = m.still(name, outdoors(d.ctx, look.color ? { color: new d.T.Color(...look.color) } : {})); o.scale.setScalar(k); o.position.set(x, y, z); group.add(o); return o; } };
}
const scene = (name, more) => ({ name, unit: .05, tall: 1, fine: true, solids: new Solid(), blocks: [], trees: [], rocks: [], roads: [], reeds: false, shoreW: 0, flowers: 0, blade: .22, grass: () => 0, bare: () => 1, marks: { soft: .4, tint: '#a08a66' }, ...more });
const round = (x, z, a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x + cos(i / n * TAU) * a, z + sin(i / n * TAU) * b]);

// ---------- Stonehenge: one unit is about 6.3 metres ----------
export function stonehenge() {
  const s = site('stonehenge', { k: 12.05, y: .3, sink: .012 }), rnd = random(4), field = (x, z) => s.land(x, z) + (1 - s.inside(x, z)) * (fbm(x * .6, z * .6, 3) - .5) * .04;
  return scene('stonehenge', { unit: .158, ground: field, blade: .3, grass: (x, z) => .5 * (1 - s.inside(x, z)), bare: (x, z) => .3 + .5 * s.inside(x, z), flowers: .02, view: { theta: .5, phi: 1.24, radius: 10.5, target: [-.5, .8, 0] }, closeUp: { theta: .35, phi: 1.36, radius: 4.6, target: [-.9, .85, .2] },
    paint: (g, w, h) => painted(g, w, h, (x, z) => { const [r, c, b] = s.colour(x, z), n = .82 + noise(x * 16, z * 16) * .18 + (fbm(x * 2, z * 2, 4) - .5) * .4; return [r * n, c * n, b * n * .92, .95]; }),
    extras: (group, d) => { s.stand(group, d, { color: [.95, .97, .86] }); people(group, d, { ways: [round(-.9, .1, 4.3, 3.25)], n: 16, tall: .27, wide: .16, spots: [[3.1, 1.6, -1.9], [3.35, 1.5, -1.8], [-3.9, 2.6, 2.4], [1.6, 3.2, 3.4], [1.95, 3.25, 3.2]] }); const sheep = models('farm')?.moving?.('sheep', outdoors(d.ctx)); if (sheep) { const herd = Array.from({ length: 9 }, () => { const o = sheep.copy(), x = 3.4 + rnd() * 2.1, z = -3.4 + rnd() * 2.6; o.scale.setScalar(.15); o.position.set(x, d.height(x, z), z); o.rotation.y = rnd() * TAU; group.add(o); return o; }); void herd; let n = 0; d.tickers.push((dt, t) => { if (++n % 3 === 0) sheep.play(Object.keys(sheep.clips)[0], t * .8); }); }
      sight(d, -.9, 1.75, .1, 'Stonehenge', 'This is a photo scan of the real stones. The big ones came from about 15 miles away and weigh around 25 tons each. They went up about 4,500 years ago.', 2); sight(d, .1, 1.1, .9, 'The bluestones', 'The smaller stones were brought from Wales, about 150 miles away.', 1.2); sight(d, -2.2, 1.35, -.6, 'The solstice', 'At the summer solstice the sun rises in line with the way in. At the winter solstice it sets on the opposite side.', 1.4); } });
}

// ---------- Angkor Wat ----------
export function angkor() {
  const k = 7.7, s = site('angkor', { k, y: -.1, sink: .05 }), rnd = random(21), off = x => Math.abs(x) - 3.72, moat = x => smooth(.02, .16, off(x)) * smooth(1.18, 1.02, off(x));
  return scene('angkor', { unit: .042, ground: (x, z) => { const land = clamp(s.land(x, z), .24, 9), far = .3 + (fbm(x, z, 4) - .5) * .12; return lerp(lerp(land, far, smooth(-.05, .12, off(x))), -.14, moat(x)); }, reeds: true, shoreW: .04, blade: .24, grass: (x, z) => off(x) > -.02 || s.inside(x, z) < .5 ? .7 : 0, bare: () => .3, flowers: .06, view: { theta: .34, phi: 1.02, radius: 12.6, target: [0, 1, 0] }, closeUp: { theta: .3, phi: 1.2, radius: 5.2, target: [0, 1.3, .1] },
    trees: scatter(rnd, 9000, 260, (x, z) => off(x) > 1.22 ? [x, z, .32 + rnd() * .4, rnd() < .75 ? 1 : 5, rnd()] : null),
    paint: (g, w, h) => painted(g, w, h, (x, z) => { const [r, c, b] = s.colour(x, z), n = .8 + (fbm(x * 4, z * 4, 4) - .5) * .6, f = smooth(-.1, .05, off(x)); return [lerp(r * .8, 86, f) * n, lerp(c * .78, 104, f) * n, lerp(b * .7, 48, f) * n, .9]; }),
    extras: (group, d) => { s.stand(group, d, { color: [.86, .84, .78] }); people(group, d, { ways: [[[-2.9, 2.9], [2.9, 2.9]], [[.2, 3.6], [.2, 2.2]]], n: 26, tall: .072, wide: .16 }); sight(d, 0, 2.7, 0, 'Angkor Wat', 'This is a photo scan of the middle of the largest religious monument on Earth. It was built in the 1100s, and its five towers stand for the peaks of Mount Meru.', 2.4); sight(d, -4.3, .3, .5, 'The moat', 'The real moat is about 600 ft wide and more than 3 miles around. Here it is drawn much closer in.', 1.4); sight(d, 0, .95, 2.7, 'The galleries', 'Nearly half a mile of carved walls tell the old Hindu stories, among them the Churning of the Sea of Milk.', 1.6); } });
}

// ---------- the moai quarry on Easter Island ----------
const HEADS = [[-.6, .5, 2.5, .5, .05], [1.55, -.35, 2.05, .3, -.08], [-2.75, -.5, 2.2, .65, .1], [3.35, .75, 1.75, .1, .06], [-4.2, 1.15, 1.6, .8, -.05], [.45, -1.9, 1.7, .45, .12], [-1.5, -2.15, 1.45, .7, -.1], [2.7, -2.1, 1.4, .2, .04], [4.7, -.95, 1.35, .5, .1], [-3.6, -2.35, 1.25, .35, .08], [2.3, 2.2, 1.3, .55, -.12]];
export function moai() {
  const rnd = random(8), hill = (x, z) => { const up = smooth(3.2, -4, z), n = (fbm(x * .5 + 2, z * .5, 5) - .5); return Math.max(-.35, .42 + up * 1.75 + n * .55 + smooth(-2.5, -3.7, z + n * .8) * (1.9 + ridged(x * .6, z * .6, 4) * 1) * smooth(5.6, 3, Math.abs(x + .6)) - smooth(3.3, 5.6, x + z * .55) * 1.2); };
  return scene('moai', { unit: .33, ground: hill, blade: .34, grass: (x, z) => hill(x, z) > .22 ? 1 - smooth(-2.5, -3.2, z) * .8 : 0, bare: (x, z) => smooth(-2.3, -3.1, z) * .8 + (HEADS.some(h => Math.hypot(x - h[0], z - h[1]) < h[2] * .2) ? .6 : 0), flowers: .03, rocks: scatter(rnd, 500, 70, (x, z) => HEADS.every(h => Math.hypot(x - h[0], z - h[1]) > h[2] * .28) ? [x, z, .03 + rnd() ** 3 * .2, 0] : null), view: { theta: .3, phi: 1.24, radius: 11.4, target: [-.1, 1.4, -.2] }, closeUp: { theta: .75, phi: 1.4, radius: 4.6, target: [-.7, 1.7, .4] },
    paint: (g, w, h) => painted(g, w, h, (x, z) => { const n = fbm(x * 3, z * 3, 5), cliff = smooth(-2.4, -3.1, z), v = .75 + n * .5; return [...[118, 116, 58].map((c, i) => lerp(c, [128, 108, 84][i], clamp(cliff + smooth(.55, .7, n) * .6, 0, 1)) * v), .85]; }),
    extras: (group, d) => { const m = models('moai'), T = d.T; if (m) { const list = HEADS.slice(0, d.ctx.quality.pick(6, 9, 11)), skin = outdoors(d.ctx, { color: new T.Color(1.12, 1.02, .88) }), o = new T.Object3D(); for (const [g, mat] of m.shapes('moai')) { const q = new T.InstancedMesh(g, skin(mat), list.length); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; list.forEach(([x, z, h, turn, lean], i) => { o.position.set(x, d.height(x, z) - h * .13, z); o.rotation.set(lean, turn + 1.3, lean * .7, 'YXZ'); o.scale.setScalar(h); o.updateMatrix(); q.setMatrixAt(i, o.matrix); }); group.add(q); } }
      people(group, d, { ways: [[[-5.2, 2.6], [-2.4, 2.1], [.4, 2.3], [1.4, 1.1], [3, 2.6]]], n: 6, tall: .5, wide: .1, spots: [[-1.7, 1.7, 2.6], [-1.35, 1.8, 2.9], [2.4, .9, 3.6]] }); sight(d, -.6, 3.1, .5, 'Moai', 'This is a photo scan of a real statue in the quarry at Rano Raraku. These are not only heads: their bodies go down under the soil, up to 20 ft deep.', 1.8); sight(d, -.4, 3.5, -3, 'The quarry', 'Nearly all of the island\'s 900 or so statues were cut from this volcano. Almost 400 never left it. The largest would have stood 69 ft tall.', 2.2); } });
}

export const MONUMENTS = { stonehenge: ['Stonehenge', stonehenge], petra: ['Petra', petra], ellora: ['Kailasa Temple, Ellora', ellora], angkor: ['Angkor Wat', angkor], moai: ['Easter Island', moai], christ: ['Christ the Redeemer', christ], colosseum: ['Colosseum', colosseum] };
export const MONUMENT_NEEDS = { stonehenge: ['stonehenge', 'crowd', 'farm'], petra: ['crowd'], ellora: ['crowd'], angkor: ['angkor', 'crowd'], moai: ['moai', 'crowd'], christ: ['crowd'], colosseum: ['crowd'] };
