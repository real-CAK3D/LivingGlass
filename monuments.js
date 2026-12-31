// Wonders that stand round a photo scan of the real thing. Each scan brings the height and colour of its own ground (made by bake_wonders_pics.py), and the land here carries on from its edges.
import { Solid, clamp, lerp, smooth, random, fbm, noise, hex } from './diorama.js';
import { models, outdoors } from './wild.js';
import { people, sight, scatter, plume } from './world.js';
import { roam } from './beasts.js';
import { ridged } from './erosion.js';
import { mine } from './look.js';
import { moai } from './rapanui.js';
import { angkor } from './angkor.js';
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
  // grass wherever the scan is green, not on the stones; and the scan's torn edge is cut straight along the glass
  const turf = (x, z) => { const c = s.colour(x, z), hi = Math.max(...c), low = Math.min(...c); return smooth(.3, .5, (hi - low) / Math.max(hi, 1)); };
  const dim = m => { if (m.userData.dim) return; const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.userData = { ...m.userData, dim: true }; m.onBeforeCompile = s => { was(s); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.3, .59, .11)) * vec3(.98, .92, .5), .6 * uNight * smoothstep(0., .02, diffuseColor.g - diffuseColor.r));\n#include <roughnessmap_fragment>'); }; m.customProgramCacheKey = () => key + 'dim'; };   // by moonlight grass is grey-green
  const trim = o => o?.traverse(q => { const p = q.geometry?.attributes.position; if (!p) return; dim(q.material); const k = o.scale.x, X = 5.96 / k, Z = 3.96 / k; for (let i = 0; i < p.count; i++) { p.setX(i, clamp(p.getX(i), -X, X)); p.setZ(i, clamp(p.getZ(i), -Z, Z)); } p.needsUpdate = true; });
  return scene('stonehenge', { unit: .158, ground: field, blade: .3, grass: (x, z) => .5 * (1 - s.inside(x, z)), turfAt: turf, turfLift: .012, bare: (x, z) => .3 + .5 * s.inside(x, z), flowers: .02, view: { theta: .5, phi: 1.24, radius: 10.5, target: [-.5, .8, 0] }, closeUp: { theta: .35, phi: 1.36, radius: 4.6, target: [-.9, .85, .2] },
    paint: (g, w, h) => painted(g, w, h, (x, z) => { let [r, c, b] = s.colour(x, z); const n = .82 + noise(x * 16, z * 16) * .18 + (fbm(x * 2, z * 2, 4) - .5) * .3, up = 1.45; return [r * n * up, c * n * up, b * n * up, .95]; }),
    extras: (group, d) => { trim(s.stand(group, d, { color: [.95, .97, .86] })); people(group, d, { ways: [round(-.9, .1, 4.3, 3.25)], n: 16, tall: .27, wide: .16, spots: [[3.1, 1.6, -1.9], [3.35, 1.5, -1.8], [-3.9, 2.6, 2.4], [1.6, 3.2, 3.4], [1.95, 3.25, 3.2]] }); const sheep = models('farm')?.moving?.('sheep', outdoors(d.ctx)); if (sheep) { const herd = Array.from({ length: 9 }, () => { const o = sheep.copy(), x = 3.4 + rnd() * 2.1, z = -3.4 + rnd() * 2.6; o.scale.setScalar(.15); o.position.set(x, d.height(x, z), z); o.rotation.y = rnd() * TAU; group.add(o); return o; }); void herd; let n = 0; d.tickers.push((dt, t) => { if (++n % 3 === 0) sheep.play(Object.keys(sheep.clips)[0], t * .8); }); }
      sight(d, -.9, 1.75, .1, 'Stonehenge', 'This is a photo scan of the real stones. The big ones came from about 15 miles away and weigh around 25 tons each. They went up about 4,500 years ago.', 2); sight(d, .1, 1.1, .9, 'The bluestones', 'The smaller stones were brought from Wales, about 150 miles away.', 1.2); sight(d, -2.2, 1.35, -.6, 'The solstice', 'At the summer solstice the sun rises in line with the way in. At the winter solstice it sets on the opposite side.', 1.4); } });
}

export const MONUMENTS = { stonehenge: ['Stonehenge', stonehenge], petra: ['Petra', petra], ellora: ['Kailasa Temple, Ellora', ellora], angkor: ['Angkor Wat', angkor], moai: ['Easter Island', moai], christ: ['Christ the Redeemer', christ], colosseum: ['Colosseum', colosseum] };
export const MONUMENT_NEEDS = { stonehenge: ['stonehenge', 'crowd', 'farm'], petra: ['crowd'], ellora: ['crowd'], angkor: ['crowd'], moai: ['crowd'], christ: ['crowd'], colosseum: ['crowd'] };
