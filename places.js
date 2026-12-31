// The hand-made scenes, and the painting tools area.js shares. Each scene returns a description for diorama.js.
import { frogTank } from './frogs.js';
import { city, farm, canyon } from './classics.js';
import { times } from './times.js';
import { tokyo } from './tokyo.js';
import { homeFor } from './homes.js';
import { fleet } from './boats.js';
import { island } from './island.js';
import { pond } from './pond.js';
import { garden } from './garden.js';
import { room } from './room.js';
import { jay } from './jay.js';
import { lake } from './lake.js';
import { list } from './plants.js';
import { terrarium } from './terrarium.js';
import { desert } from './desert.js';
import { aquarium } from './aquarium.js';
import { W, D, Solid, clamp, lerp, smooth, random, fbm, noise, hex, pick, clip, area, rect, distance, sampleGrid } from './diorama.js';

export const GRASS = '#0ac80a', WOOD = '#009600', PAVED = '#8d897f';
export const WALLS = [0xd9d2c3, 0xb8a78c, 0x9fb0b8, 0xe6e2d8, 0xa65f47, 0xc7b58f, 0x8b9a86, 0xcfc4b4].map(hex), ROOFS = [0x4a4440, 0x5d4a40, 0x3d434a, 0x6e4a3c, 0x55585a].map(hex);
export const BLOCKS = [0xa39a8c, 0x8a5a45, 0xb9b4a8, 0x7f868c, 0xc4b69a, 0x6f7a84].map(hex), FLAT = [0x8b8984, 0x6d6c69, 0xa19d95].map(hex);
const TOWN = [0xb08a68, 0x9c5a42, 0xc9b896, 0xa9a49a, 0x8a4a38, 0xd6cdb8, 0x8f8a80, 0xb7a68a, 0x7d8a92, 0xa87a5a].map(hex);
export const px = (w, x) => (x / W + .5) * w, pz = (h, z) => (z / D + .5) * h;
export const path = (g, w, h, pts, close) => { pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(w, x), pz(h, z))); if (close) g.closePath(); };
export const fill = (g, w, h, rings, c) => { g.fillStyle = c; g.beginPath(); rings.forEach(r => path(g, w, h, r, true)); g.fill('evenodd'); };
export function strokeRoads(g, w, h, roads) {
  g.lineCap = g.lineJoin = 'round';
  const line = (r, width, c, dash = []) => { g.strokeStyle = c; g.lineWidth = Math.max(width * w / W, .8); g.setLineDash(dash); g.beginPath(); path(g, w, h, r.pts); g.stroke(); g.setLineDash([]); };
  for (const r of roads) if (r.walk) line(r, r.w * 1.45, '#aaa69c');
  for (const r of roads) if (r.curb) line(r, r.w * 1.07, '#a5a198');
  for (const r of roads) line(r, r.w, r.color || '#4b4c4e');
  for (const r of roads) if (r.stripe && r.w * w / W > 7) for (const pts of r.marks || [r.pts]) line({ pts }, r.w * .035, r.line || '#d9b24a', [r.w * w / W * .7, r.w * w / W * .5]);
}
export function house(s, o, y, h, m, rnd, homes, like = {}) { const real = homes && homeFor(o, y - .012, m, rnd, { loose: true, ...like }); if (real) return homes.push(real); const rise = Math.min(o.d * .36, h * .55); s.gable(o, y - .03, y + h - rise, rise, pick(WALLS, rnd()), pick(ROOFS, rnd()), m * 1.25, 1 + rnd() * 90, rnd() < .7 ? (rnd() < .5 ? 1 : -1) : 0); }
export const box = (x, z, w, d, turn) => { const c = Math.cos(turn), s = Math.sin(turn); return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [x + (a * c - b * s) / 2, z + (a * s + b * c) / 2]); };
export function sampler(paint, w = 960, h = 640) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); paint(g, w, h); const d = g.getImageData(0, 0, w, h).data; return (x, z) => { const i = (clamp(Math.floor(pz(h, z)), 0, h - 1) * w + clamp(Math.floor(px(w, x)), 0, w - 1)) * 4; return [d[i], d[i + 1], d[i + 2]]; }; }
export const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

export const kindOf = (r, pine = .2) => r < pine ? 0 : r < pine + .13 ? 2 : r < pine + .2 ? 3 : r < pine + .3 ? 4 : 1;   // the original's species: pine, oak, birch, cherry, bush
/** Natural ground with a lake bed cut into it wherever wet(x,z) is true, and banks easing down to the shore. */
export function carve(land, wet, deep = .32, bank = .5) {
  const off = distance(wet), into = distance((x, z) => !wet(x, z));
  return (x, z) => { const a = off(x, z), b = into(x, z); return b > a ? .1 - Math.min(deep, .02 + b * .7) : lerp(.115, Math.max(land(x, z), .125), smooth(0, bank, a)); };
}

// ---------- hand-made scenes ----------
/** a jetty of loose boards on two beams, with a pair of posts every five metres that stand on the sea floor */
function jetty(s, x, z0, long, ground, wood) {
  const top = .165, step = .0085, n = Math.round(long / step), shade = (k, i) => wood.map(v => v * (k + .16 * ((i * 37 % 11) / 11)));
  for (let i = 0; i < n; i++) s.box(x + ((i * 29 % 7) - 3) * .0004, top - .003, z0 + (i + .5) * step, .108, .003, step * .84, shade(.92, i));
  for (const e of [-.036, .036]) s.box(x + e, top - .0095, z0 + long / 2, .007, .0065, long, shade(.6, 3));
  for (let i = 0; i <= 10; i++) { const z = z0 + .012 + i * (long - .024) / 10; for (const e of [-.05, .05]) { const y = Math.min(ground(x + e, z), top) - .06; s.tube(x + e, y, z, .0065, .006, top + (i % 2 ? .001 : .02) - y, shade(.7, i), 7); } s.box(x, top - .0165, z, .112, .007, .006, shade(.62, i)); }
}
function bay() {
  const homes = [];
  const U = .02, rnd = random(9), HEAD = [3.7, -.9], solids = new Solid(), trees = [], blocks = [];
  const coast = x => .55 + Math.sin(x * .8 + 1) * .5 + Math.sin(x * 1.9) * .18 + smooth(1, 4.6, x) * -2.1;
  const ground = (x, z) => { const inland = coast(x) - z, rock = smooth(1.35, .75, Math.hypot(x - HEAD[0], (z - HEAD[1]) * 1.1) + noise(x * 3, z * 3) * .25), pad = smooth(.38, .24, Math.hypot(x - HEAD[0] + .42, z - HEAD[1] + .12)); return lerp(Math.max(-.62, .1 + (inland < 0 ? inland * .42 : smooth(0, .5, inland) * .14) + Math.max(0, inland - .4) * .22 + smooth(1, 4, inland) * fbm(x * .7 + 5, z * .7, 4) * .9, rock > 0 ? lerp(-.6, .95 + noise(x * 6, z * 6) * .1, rock) : -9), .985, pad); };   // the keeper's house has level ground
  const sea = (x, z) => ground(x, z) < .1, lane = [...Array(40)].map((_, i) => { const x = -6 + i / 39 * 8.6; return [x, coast(x) - 1.05]; }), roads = [{ pts: lane, w: .15, cars: 1, lamps: 1, walk: 1 }];
  for (let i = 0; i < 2; i++) for (let x = -5.6; x < 2.2; x += .42 + rnd() * .16) { const z = coast(x) - (i ? 1.5 : .62) + (rnd() - .5) * .06, t = Math.atan2(coast(x + .1) - coast(x - .1), .2), w = .27 + rnd() * .08, d = .19 + rnd() * .04, y = ground(x, z); if (rnd() < .1) continue; house(solids, { x, z, w, d, turn: t }, y, .24 + rnd() * .08, U, rnd, homes); blocks.push({ ring: box(x, z, w, d, t), h: .25 }); }
  const [lx, lz] = HEAD, ly = ground(lx, lz) - .02, white = hex(0xf0ece2), red = hex(0xb5342a);
  for (let i = 0; i < 9; i++) solids.tube(lx, ly + i * .1222, lz, .155 - i * .0068, .1482 - i * .0068, .1222, white.map(v => v * (.9 + (i % 3) * .035)), 28); for (const [k, a] of [[.2, .5], [.45, 1.6], [.7, .3], [.62, 3.4], [.3, 4.4]]) solids.box(lx + Math.sin(a) * (.151 - k * .05), ly + k * 1.1, lz + Math.cos(a) * (.151 - k * .05), .026, .042, .012, hex(0x24282c), -a); solids.tube(lx, ly - .02, lz, .18, .17, .06, hex(0x8d877b), 28); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; solids.tube(lx + Math.cos(a) * .148, ly + 1.12, lz + Math.sin(a) * .148, .0025, .0025, .05, hex(0x1c1e20), 4); }
  solids.tube(lx, ly + 1.1, lz, .152, .152, .022, hex(0x1c1e20), 28); solids.tube(lx, ly + 1.13, lz, .07, .07, .12, hex(0xffe0a0), 12, -2); solids.tube(lx, ly + 1.25, lz, .09, .012, .07, hex(0x1c1e20), 20); solids.tube(lx, ly + 1.31, lz, .012, .012, .03, hex(0x1c1e20), 8); blocks.push({ ring: box(lx, lz, .25, .25, 0), h: 1.3 });
  house(solids, { x: lx - .42, z: lz - .12, w: .3, d: .19, turn: .3 }, ground(lx - .42, lz - .12) + .006, .24, U, rnd, homes);
  const wood = hex(0x7a6248); for (let i = 0; i < 3; i++) { const x = -3.6 + i * 1.5, z0 = coast(x) - .15; jetty(solids, x, z0 - .1, 1.1, ground, wood); }
  for (let i = 0; i < 5000 && trees.length < 260; i++) { const x = (rnd() - .5) * 11.6, z = -3.85 + rnd() * 5, q = coast(x) - z; if (q > 1.85 && noise(x * 1.5, z * 1.5) > .35 && Math.hypot(x - lx, z - lz) > 1.2) { const t = [x, z, .26 + rnd() * .26, kindOf(rnd(), .6), rnd()], keep = .125 + (t[3] === 4 ? t[2] * .95 : .03); if (!lane.some(p => Math.hypot(p[0] - x, p[1] - z) < keep)) trees.push(t); } }   // no trunk and no bush on the pavement
  const rocks = [], clear = (x, z, r) => !lane.some(p => Math.hypot(p[0] - x, p[1] - z) < .15 + r * 1.35) && !blocks.some(b => b.ring.some((p, i) => { const q = b.ring[(i + 1) % b.ring.length], X = q[0] - p[0], Z = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * X + (z - p[1]) * Z) / (X * X + Z * Z || 1))); return Math.hypot(x - p[0] - X * t, z - p[1] - Z * t) < r * 1.35 + .02; }));   // no boulder on the road, the pavement or a house
  for (let i = 0; i < 1600 && rocks.length < 90; i++) { const a = rnd() * 6.283, q = .75 + rnd() * .75, x = lx + Math.cos(a) * q, z = lz + Math.sin(a) * q, y = ground(x, z); const r = .04 + rnd() * .1; if (y > -.12 && y < .55 && Math.abs(x) < 5.8 && clear(x, z, r)) rocks.push([x, z, r, .4]); }
  for (let i = 0; i < 26; i++) { const x = -5.7 + rnd() * 7.4; rocks.push([x, coast(x) + rnd() * .15, .025 + rnd() * .05, .3]); }
  return { name: 'bay', view: { theta: .22, phi: 1.17, radius: 12, target: [.3, .5, -.2] }, closeUp: { theta: .35, phi: 1.3, radius: 4.6, target: [3.4, .95, -.9] }, homes, unit: U, tall: 1.2, plow: true, ground, solids, blocks, trees, rocks, roads, blade: .5, flowers: .5, reeds: false, shoreW: .45, bare: (x, z) => smooth(1.2, .75, Math.hypot(x - lx, z - lz)) * .8,
    paint: (g, w, h) => strokeRoads(g, w, h, roads),
    extras: (group, d, add) => {
      const TH = d.T; fleet(group, d, coast, sea);
      const beam = new TH.Group(), mat = new TH.ShaderMaterial({ transparent: true, depthWrite: false, blending: TH.AdditiveBlending, side: TH.DoubleSide, uniforms: d.ctx.uniforms, vertexShader: 'varying float f; void main(){ f = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uNight; varying float f; void main(){ float a = pow(1. - clamp(f / 5., 0., 1.), 2.) * uNight * .11; gl_FragColor = vec4(vec3(1., .86, .6) * a, a); }' });
      for (const turn of [0, Math.PI]) { const c = new Solid(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = (i + 1) / 12 * 6.283, P = (x, r, q) => [x, Math.cos(q) * r, Math.sin(q) * r]; c.quad(P(.06, .03, a), P(.06, .03, b), P(5, .34, b), P(5, .34, a), [1, 1, 1]); } const m = new TH.Mesh(c.geometry(), mat); m.rotation.y = turn; m.frustumCulled = false; beam.add(m); }
      beam.position.set(lx, ly + 1.19, lz); beam.renderOrder = 5; group.add(beam); d.tickers.push(dt => { beam.rotation.y += dt * .55; });
    } };
}
export const SCENES = { times: ['Times Square', times], tokyo: ['Tokyo', tokyo], city: ['City', city], bay: ['Lighthouse bay', bay], island: ['Island', island], pond: ['Koi pond', pond], garden: ['Plant garden', () => garden(list())], room: ['Reading room', room], canyon: ['Red canyon', canyon], farm: ['Farm', farm], jay: ['Jay Peak', jay], lake: ['Maine lake', lake], freshwater: ['Freshwater tank', () => aquarium('freshwater')], saltwater: ['Saltwater tank', () => aquarium('saltwater')], terrarium: ['Chameleon terrarium', terrarium], frogs: ['Frog tank', frogTank], spiders: ['Spider tank', () => ({ ...desert(), name: 'spiders', strata: false })], scorpions: ['Scorpion tank', () => ({ ...desert(), name: 'scorpions', strata: false })], snakes: ['Snake tank', () => ({ ...desert(), name: 'snakes' })], desert: ['Bearded dragon desert', desert] };
