// The hand-made scenes, and the painting tools area.js shares. Each scene returns a description for diorama.js.
import { frogTank } from './frogs.js';
import { herd } from './herd.js';
import { models } from './wild.js';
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
  for (const r of roads) if (r.stripe && r.w * w / W > 7) line(r, r.w * .035, '#d9b24a', [r.w * w / W * .7, r.w * w / W * .5]);
}
function house(s, o, y, h, m, rnd, homes, like = {}) { const real = homes && homeFor(o, y - .012, m, rnd, { loose: true, ...like }); if (real) return homes.push(real); const rise = Math.min(o.d * .36, h * .55); s.gable(o, y - .03, y + h - rise, rise, pick(WALLS, rnd()), pick(ROOFS, rnd()), m * 1.25, 1 + rnd() * 90, rnd() < .7 ? (rnd() < .5 ? 1 : -1) : 0); }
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
function city() {
  const U = .0125, rnd = random(5), roads = [], solids = new Solid(), blocks = [], trees = [], oval = (x, z) => Math.hypot((x + 2.4) / .52, (z - 1.6) / (.34 * (1 + .25 * Math.sin(Math.atan2((z - 1.6) / .34, (x + 2.4) / .52) * 3)))) < 1, ground = carve(() => .16, oval, .14, .12);
  for (let x = -5.5; x < 6; x++) roads.push({ pts: [[x, -4], [x, 4]], w: x === .5 ? .26 : .17, cars: 1, lamps: 1, walk: 1, stripe: 1 });
  for (let z = -3.5; z < 4; z++) roads.push({ pts: [[-6, z], [6, z]], w: .17, cars: 1, lamps: 1, walk: 1, stripe: 1 });
  const park = (x, z) => x > -3.5 && x < -1.5 && z > .5 && z < 2.5;
  for (let i = -6; i <= 6; i++) for (let j = -4; j <= 4; j++) {
    if (park(i, j)) continue;
    // each block is one big building, two slabs, a row, or four corners
    const mid = Math.exp(-((i - 1.4) ** 2 / 5 + (j + .9) ** 2 / 3)), how = rnd(), lots = how < .24 + mid * .2 ? [[0, 0, .62, .6]] : how < .45 ? [[-.18, 0, .3, .66], [.18, 0, .28, .6]] : how < .62 ? [[0, -.19, .68, .27], [-.2, .19, .26, .28], [.15, .19, .36, .26]] : [[-.19, -.19, .32, .31], [.19, -.19, .3, .33], [-.19, .19, .33, .3], [.19, .19, .31, .32]];
    for (const [a, b, w, d] of lots) {
      const x = i + a, z = j + b, R = (q, y0, y1, c, k) => { const ring = clip(box(x, z, w * q, d * q, 0), -5.93, -3.93, 5.93, 3.93); if (ring.length > 2) solids.prism(ring, y0, y1, c, pick(FLAT, rnd()), U, k); return ring; };
      const h = .14 + rnd() ** 2 * .5 + mid * (rnd() ** 1.5 * 2.5 + .2), c = pick(TOWN, rnd()), k = 101 + rnd() * 90, y = .15, big = h > .8, base = big ? .22 + rnd() * .16 : h, ring = R(1, y, y + base, c, k); if (ring.length < 3) continue;
      if (big) { const q = .62 + rnd() * .16, up = h * (.62 + rnd() * .3); blocks.push({ ring, h: base }); const top = R(q, y + base, y + up, c, k); R(q * .72, y + up, y + h, c, k); blocks.push({ ring: top, h: up }); if (h > 1.5 && rnd() < .5) { solids.tube(x, y + h, z, .012, .003, .35, hex(0x9aa0a6), 5); solids.box(x, y + h + .35, z, .02, .02, .02, hex(0xff3020), 0, -2); } } else blocks.push({ ring, h });
      const at = y + (big ? base : h), e = Math.min(w, d); if (Math.abs(x) < 5.7 && Math.abs(z) < 3.7) {   // what sits on roofs: a parapet's worth of vents, a stair head, sometimes a water tank
        for (let n = 0; n < 3; n++) solids.box(x + (rnd() - .5) * w * .7, at, z + (rnd() < .5 ? -.42 : .42) * d, .03 + rnd() * .03, .018 + rnd() * .02, .03, hex(0x9a9c9c));
        if (!big) { solids.box(x + w * .2, at, z - d * .15, e * .24, .045, e * .2, c); if (rnd() < .22) { const tx = x - w * .22, tz = z + d * .12; solids.tube(tx, at, tz, .012, .012, .04, hex(0x3a3a3a), 4); solids.tube(tx, at + .04, tz, .03, .03, .055, hex(0x7a5638), 9); solids.tube(tx, at + .095, tz, .033, .002, .025, hex(0x4a3a30), 9); } }
      }
    }
  }
  const kinds = () => pick([1, 1, 1, 2, 3], rnd());
  for (let i = 0; i < 900 && trees.length < 60; i++) { const x = -3.32 + rnd() * 1.64, z = .68 + rnd() * 1.64; if (Math.hypot((x + 2.4) / .66, (z - 1.6) / .46) > 1) trees.push([x, z, .16 + rnd() * .16, kinds(), rnd()]); }
  for (const r of roads) for (let t = -5.7; t < 5.8; t += .33) { const v = r.pts[0][0] === r.pts[1][0], x = v ? r.pts[0][0] + .135 : t, z = v ? t : r.pts[0][1] + .135; if (Math.abs(z) < 3.8 && Math.abs(x) < 5.8 && rnd() < .4 && !(Math.abs((x + 6.5) % 1) < .17 && Math.abs((z + 4.5) % 1) < .17)) trees.push([x, z, .1 + rnd() * .05, 1, rnd()]); }
  return { name: 'city', view: { theta: .5, phi: 1.12, radius: 13, target: [.5, .85, -.1] }, closeUp: { theta: .5, phi: 1.27, radius: 5, target: [1.2, 1, .2] }, unit: U, tall: 1.3, plow: true, ground, solids, blocks, trees, roads: roads.map(r => ({ ...r })), blade: .28, flowers: .3, reeds: false, shoreW: .12,
    paint: (g, w, h) => { g.fillStyle = '#9a968d'; g.fillRect(0, 0, w, h); strokeRoads(g, w, h, roads); g.clearRect(px(w, -3.36), pz(h, .64), 1.72 * w / W, 1.72 * h / D); g.strokeStyle = '#b9ab8c'; g.lineWidth = .05 * w / W; g.beginPath(); path(g, w, h, [[-3.36, .64], [-2.9, 1.1], [-1.9, 1.05], [-1.64, .64]]); path(g, w, h, [[-3.36, 2.36], [-2.9, 2.15], [-1.64, 2.36]]); g.stroke(); } };
}
function bay() {
  const homes = [];
  const U = .02, rnd = random(9), HEAD = [3.7, -.9], solids = new Solid(), trees = [], blocks = [];
  const coast = x => .55 + Math.sin(x * .8 + 1) * .5 + Math.sin(x * 1.9) * .18 + smooth(1, 4.6, x) * -2.1;
  const ground = (x, z) => { const inland = coast(x) - z, rock = smooth(1.35, .75, Math.hypot(x - HEAD[0], (z - HEAD[1]) * 1.1) + noise(x * 3, z * 3) * .25); return Math.max(-.62, .1 + (inland < 0 ? inland * .42 : smooth(0, .5, inland) * .14) + Math.max(0, inland - .4) * .22 + smooth(1, 4, inland) * fbm(x * .7 + 5, z * .7, 4) * .9, rock > 0 ? lerp(-.6, .95 + noise(x * 6, z * 6) * .1, rock) : -9); };
  const sea = (x, z) => ground(x, z) < .1, lane = [...Array(40)].map((_, i) => { const x = -6 + i / 39 * 8.6; return [x, coast(x) - 1.05]; }), roads = [{ pts: lane, w: .15, cars: 1, lamps: 1, walk: 1 }];
  for (let i = 0; i < 2; i++) for (let x = -5.6; x < 2.2; x += .42 + rnd() * .16) { const z = coast(x) - (i ? 1.5 : .62) + (rnd() - .5) * .06, t = Math.atan2(coast(x + .1) - coast(x - .1), .2), w = .27 + rnd() * .08, d = .19 + rnd() * .04, y = ground(x, z); if (rnd() < .1) continue; house(solids, { x, z, w, d, turn: t }, y, .24 + rnd() * .08, U, rnd, homes); blocks.push({ ring: box(x, z, w, d, t), h: .25 }); }
  const [lx, lz] = HEAD, ly = ground(lx, lz) - .02, white = hex(0xf0ece2), red = hex(0xb5342a);
  for (let i = 0; i < 9; i++) solids.tube(lx, ly + i * .1222, lz, .155 - i * .0068, .1482 - i * .0068, .1222, white.map(v => v * (.9 + (i % 3) * .035)), 28); for (const [k, a] of [[.2, .5], [.45, 1.6], [.7, .3], [.62, 3.4], [.3, 4.4]]) solids.box(lx + Math.sin(a) * (.151 - k * .05), ly + k * 1.1, lz + Math.cos(a) * (.151 - k * .05), .026, .042, .012, hex(0x24282c), -a); solids.tube(lx, ly - .02, lz, .18, .17, .06, hex(0x8d877b), 28); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; solids.tube(lx + Math.cos(a) * .148, ly + 1.12, lz + Math.sin(a) * .148, .0025, .0025, .05, hex(0x1c1e20), 4); }
  solids.tube(lx, ly + 1.1, lz, .152, .152, .022, hex(0x1c1e20), 28); solids.tube(lx, ly + 1.13, lz, .07, .07, .12, hex(0xffe0a0), 12, -2); solids.tube(lx, ly + 1.25, lz, .09, .012, .07, hex(0x1c1e20), 20); solids.tube(lx, ly + 1.31, lz, .012, .012, .03, hex(0x1c1e20), 8); blocks.push({ ring: box(lx, lz, .25, .25, 0), h: 1.3 });
  house(solids, { x: lx - .42, z: lz - .12, w: .3, d: .19, turn: .3 }, ground(lx - .42, lz - .12) - .03, .24, U, rnd, homes);
  const wood = hex(0x7a6248); for (let i = 0; i < 3; i++) { const x = -3.6 + i * 1.5, z0 = coast(x) - .15; solids.box(x, .16, z0 + .45, .11, .025, 1.1, wood); for (let k = 0; k < 5; k++) for (const e of [-.05, .05]) solids.tube(x + e, -.45, z0 + k * .23, .012, .012, .62, wood, 5); }
  for (let i = 0; i < 5000 && trees.length < 260; i++) { const x = (rnd() - .5) * 11.6, z = -3.85 + rnd() * 5, q = coast(x) - z; if (q > 1.85 && noise(x * 1.5, z * 1.5) > .35 && Math.hypot(x - lx, z - lz) > 1.2) trees.push([x, z, .26 + rnd() * .26, kindOf(rnd(), .6), rnd()]); }
  const rocks = []; for (let i = 0; i < 900 && rocks.length < 90; i++) { const a = rnd() * 6.283, q = .75 + rnd() * .75, x = lx + Math.cos(a) * q, z = lz + Math.sin(a) * q, y = ground(x, z); if (y > -.12 && y < .55 && Math.abs(x) < 5.8) rocks.push([x, z, .04 + rnd() * .1, .4]); }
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
function canyon() {
  const rnd = random(21), river = x => .5 + Math.sin(x * .75) * .85 + Math.sin(x * 1.7 + 1) * .25;
  const ground = (x, z) => { const far = Math.abs(z - river(x)), q = far + (fbm(x * 1.4, z * 1.4, 4) - .5) * 1.1 * smooth(.25, .8, far); let y = .135 - smooth(.34, .1, far) * .24 + smooth(.26, .5, q) * .06; for (const [a, h] of [[.75, .38], [1.25, .45], [1.95, .5], [2.75, .42]]) y += smooth(a, a + .13, q) * h; const b = Math.hypot((x + 2.6) * 1.2, z - 2.5) + noise(x * 4, z * 4) * .15; if (b < .72) y = Math.max(y, .2 + smooth(.72, .5, b) * .9 + smooth(.42, .3, b) * .5); return y + noise(x * 9, z * 9) * .025; };
  const wet = (x, z) => ground(x, z) < .11, cactus = new Solid(), g1 = hex(0x4f7040);
  cactus.tube(0, 0, 0, .09, .07, 1, g1, 7); for (const s of [-1, 1]) { cactus.box(s * .16, .42 + s * .08, 0, .2, .09, .09, g1); cactus.tube(s * .25, .42 + s * .08, 0, .055, .045, .38, g1, 6); }
  const at = [], trees = [], rocks = []; for (let i = 0; i < 6000 && at.length < 130; i++) { const x = (rnd() - .5) * 11.6, z = (rnd() - .5) * 7.6, y = ground(x, z), s = Math.abs(ground(x + .06, z) - y) + Math.abs(ground(x, z + .06) - y); if (s < .025 && !wet(x, z)) { if (Math.abs(z - river(x)) < .6 && y < .3) { if (trees.length < 60) trees.push([x, z, .16 + rnd() * .16, rnd() < .6 ? 1 : 4, rnd()]); } else at.push([x, y - .01, z, .1 + rnd() * .13, rnd() * 6]); } }
  for (let i = 0; i < 170; i++) { const x = (rnd() - .5) * 11.4, z = (rnd() - .5) * 7.4; rocks.push([x, z, .025 + rnd() ** 3 * .16, 0]); }
  const green = (x, z) => smooth(.75, .25, Math.abs(z - river(x)) + noise(x * 3, z * 3) * .25) * smooth(.4, .28, ground(x, z));
  return { name: 'canyon', view: { theta: .3, phi: 1.08, radius: 12.4, target: [0, .8, 0] }, closeUp: { theta: .5, phi: 1.28, radius: 5, target: [-1.6, .7, .9] }, rim: [.72, .38, .25], unit: .02, strata: true, ground, rocks, trees, props: [{ solid: cactus, at }], blade: .6, flowers: .3, shoreW: .25, grass: (x, z) => Math.max(green(x, z), noise(x * 7, z * 7) > .8 ? .25 : 0), bare: (x, z) => 1 - green(x, z) };
}
function farm() {
  const homes = [];
  const U = .02, rnd = random(31), solids = new Solid(), trees = [], blocks = [], crops = [], hill = (x, z) => .2 + fbm(x * .28 + 3, z * .28 + 7, 3) * 1.15 * (1 - .75 * smooth(2.1, .7, Math.hypot(x - .6, z - .2))) + smooth(1, -4, z) * .25;
  const lane = [...Array(30)].map((_, i) => { const t = i / 29; return [lerp(-6, 6, t), 1.55 + Math.sin(t * 5) * .4]; }), drive = [[.7, 1.75], [.65, 1.1], [.9, .45]], roads = [{ pts: lane, w: .17, cars: 1, stripe: 0 }, { pts: drive, w: .1, color: '#a08d6c' }];
  const fields = [[[-5.9, -3.9], [-2.9, -3.9], [-2.7, -1], [-5.9, -.7], '#c2a14a', 0], [[-2.7, -3.9], [.3, -3.9], [.1, -1.5], [-2.5, -1.1], '#3d8f2c', 1], [[.6, -3.9], [5.9, -3.9], [5.9, -1.5], [.4, -1.6], '#8a6440', 0], [[-5.9, -.4], [-2.4, -.7], [-1.9, 1.3], [-5.9, 1.1], '#5da136', 1], [[2.9, -1.1], [5.9, -1.2], [5.9, 1.3], [3, 1.4], '#d0b060', 0], [[-5.9, 2.3], [-1.6, 2.4], [-1.6, 3.9], [-5.9, 3.9], '#6f9440', 1], [[2.6, 2.2], [5.9, 2.1], [5.9, 3.9], [2.4, 3.9], '#4a9a30', 0]];
  const oval = (x, z) => Math.hypot((x - .6) / .85, (z - 3) / (.5 * (1 + .2 * Math.sin(2 * Math.atan2((z - 3) / .5, (x - .6) / .85) + 1)))) < 1, ground = carve(hill, oval, .22, 1.1);
  const y = (x, z) => ground(x, z) - .02, red = hex(0x8f2a20), roof = hex(0x4d4f52), tin = hex(0xb9c0c4), white = hex(0xe8e4d8);
  const real = models('farm'); if (!real) solids.gable({ x: 1.5, z: -.1, w: .85, d: .5, turn: .15 }, y(1.5, -.1), y(1.5, -.1) + .36, .27, red, roof, 0, 0); if (!real) solids.box(1.44, y(1.5, -.1), .16, .2, .26, .03, white, .15);
  for (const x of [2.15, 2.4]) { solids.tube(x, y(x, -.3), -.3, .11, .11, .62, tin, 14); solids.tube(x, y(x, -.3) + .62, -.3, .115, .01, .09, roof, 14); }
  house(solids, { x: .15, z: .35, w: .42, d: .28, turn: -.2 }, y(.15, .35) + .03, .4, U, rnd, homes, { h: 8, toward: { x: .4, z: 2 }, wall: hex(0xece8dc), roof: hex(0x4a4c50) }); if (!homes.length) solids.box(.15, y(.15, .35), .56, .3, .05, .12, white, -.2);
  blocks.push({ ring: box(1.5, -.1, .85, .5, .15), h: .5 }, { ring: box(.15, .35, .42, .28, -.2), h: .35 });
  for (let i = 0; i < 26; i++) { const x = 3.1 + rnd() * 2.6, z = -.95 + rnd() * 2.1; solids.box(x, y(x, z) + .01, z, .1, .08, .08, hex(0xcfae58), rnd() * 3); }
  const post = new Solid(); post.tube(0, 0, 0, .1, .08, 1, white, 4); const posts = []; for (const f of fields) for (let e = 0; e < 4; e++) { const a = f[e], b = f[(e + 1) % 4], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .22); for (let i = 0; i < n; i++) { const x = lerp(a[0], b[0], i / n), z = lerp(a[1], b[1], i / n); posts.push([x, y(x, z), z, .1, 0]); } }
  // wheat, corn, ploughed earth and hay: rows of the original's grass blades
  fields.forEach((f, n) => { const kind = ['wheat', 'corn', 'earth', 'corn', 'hay', 'hay', 'wheat'][n], ring = f.slice(0, 4); if (kind === 'earth' || kind === 'hay') return; const gap = kind === 'corn' ? .085 : .055, step = kind === 'corn' ? .035 : .03;
    for (let a = -7; a < 7; a += gap) for (let b = -7; b < 7; b += step) { const x = f[5] ? b : a + (b + 5) * .03, z = f[5] ? a + (b + 7) * .0286 : b, p = [x + (rnd() - .5) * .012, z + (rnd() - .5) * .012]; if (Math.abs(p[0]) < 5.9 && Math.abs(p[1]) < 3.88 && inside(p, ring)) crops.push([...p, kind === 'corn' ? .13 : .085, kind === 'corn' ? .05 : .95]); } });
  for (let i = 0; i < 4000 && trees.length < 78; i++) { const x = (rnd() - .5) * 11.6, z = (rnd() - .5) * 7.6, edge = Math.min(...fields.flatMap(f => [0, 1, 2, 3].map(e => { const a = f[e], b = f[(e + 1) % 4], t = clamp(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2), 0, 1); return Math.hypot(x - lerp(a[0], b[0], t), z - lerp(a[1], b[1], t)); }))), road = Math.min(...lane.map(p => Math.hypot(p[0] - x, p[1] - z))); if (fields.some(f => inside([x, z], f.slice(0, 4))) || road < .32 || Math.hypot(x - 1.2, z) < 1.25 || Math.hypot((x - .6) / 1.1, (z - 3) / .7) < 1.05) continue; if (edge < .12 || rnd() < .2) trees.push([x, z, .24 + rnd() * .22, kindOf(rnd(), .1), rnd()]); }
  return { name: 'farm', view: { theta: .25, phi: 1.13, radius: 11.6, target: [.4, .45, .2] }, closeUp: { theta: .3, phi: 1.3, radius: 4.2, target: [.9, .5, .3] }, homes, unit: U, tall: 1, ground, solids, blocks, trees, crops, heroes: [[-.35, .75, .85, 1, .3], [.75, -.75, .7, 1, .8], [2.75, .2, .6, 2, .5], [-.3, -.25, .5, 3, .1], ...trees.splice(0, 8)], roads, props: [{ solid: post, at: posts }], grass: (x, z) => smooth(.36, .62, Math.hypot(x - .15, z - .42)), blade: .6, flowers: .7, shoreW: .35,
    paint: (g, w, h) => { for (const [n, f] of fields.entries()) { const r = f.slice(0, 4); g.save(); fill(g, w, h, [r], n === 4 ? 'rgba(176,150,84,.7)' : n === 1 || n === 3 ? '#5a4630' : f[4]); g.beginPath(); path(g, w, h, r, true); g.clip(); g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = w / W * .022; for (let q = -7; q < 7; q += .075) { g.beginPath(); path(g, w, h, f[5] ? [[-7, q], [7, q + .4]] : [[q, -5], [q + .3, 5]]); g.stroke(); } g.restore(); } strokeRoads(g, w, h, roads); },
    extras: (group, d, add) => { herd(group, d, { barn: [1.5, -.1, 1.72, 1.02], tractor: [1.25, .62, 2.1], cows: [[3.5, -.5], [3.9, .1], [4.4, -.7], [4.9, .3], [3.6, .8], [5.3, -.4], [4.5, .9]], sheep: [[-5.2, 2.8], [-4.8, 3.2], [-4.3, 2.7], [-3.7, 3.3], [-3.2, 2.8], [-2.7, 3.4], [-4.1, 3.6], [-2.2, 2.8]], elk: [[-1.1, 2.7], [-.8, 3.3], [-1.25, 3.5]], dog: [.32, .82, .5] }); const x = 2.45, z = .75, b = y(x, z), t = new Solid(); for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const n = [x + p * .09, b, z + q * .09], u = [x + p * .02, b + .85, z + q * .02]; t.tri(n, [n[0] + .018, b, n[2]], u, tin); t.tri([n[0] + .018, b, n[2]], n, u, tin); } t.box(x, b + .83, z, .06, .05, .12, tin); add(new d.T.Mesh(t.geometry(), d.solid));
      const s = new Solid(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, c = a + .3; s.tri([0, 0, 0], [Math.cos(a) * .2, Math.sin(a) * .2, 0], [Math.cos(c) * .2, Math.sin(c) * .2, .03], tin); s.tri([0, 0, 0], [Math.cos(c) * .2, Math.sin(c) * .2, .03], [Math.cos(a) * .2, Math.sin(a) * .2, 0], tin); } const m = add(new d.T.Mesh(s.geometry(), d.solid)); m.position.set(x, b + .86, z + .08); d.tickers.push(dt => { m.rotation.z -= dt * (.4 + d.ctx.world.windEnergy * 5); }); } };
}
export const SCENES = { times: ['Times Square', times], tokyo: ['Tokyo', tokyo], city: ['City', city], bay: ['Lighthouse bay', bay], island: ['Island', island], pond: ['Koi pond', pond], garden: ['Plant garden', () => garden(list())], room: ['Reading room', room], canyon: ['Red canyon', canyon], farm: ['Farm', farm], jay: ['Jay Peak', jay], lake: ['Maine lake', lake], freshwater: ['Freshwater tank', () => aquarium('freshwater')], saltwater: ['Saltwater tank', () => aquarium('saltwater')], terrarium: ['Chameleon terrarium', terrarium], frogs: ['Frog tank', frogTank], spiders: ['Spider tank', () => ({ ...desert(), name: 'spiders', strata: false })], scorpions: ['Scorpion tank', () => ({ ...desert(), name: 'scorpions', strata: false })], snakes: ['Snake tank', () => ({ ...desert(), name: 'snakes' })], desert: ['Bearded dragon desert', desert] };
