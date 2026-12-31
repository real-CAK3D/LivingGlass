// A Roman arena on a day of games: chariots on the outer track, gladiators, beast fighters with lions and one very large man in the middle.
// The near side is cut away. The kinds of fighter, their weapons and who met whom are as the Romans had them. Nobody bleeds here: whoever goes down gets up again.
import { Solid, clamp, lerp, smooth, random, noise, fbm, hex } from './diorama.js';
import { painted, sight, plume } from './world.js';
import { Stone, stoneSkin, lay } from './ashlar.js';
import { loadRig } from './savanna.js';
import { loadFighters } from './fighters.js';
import { loadLions } from './lions.js';
import { games } from './games.js';
import { prepare } from './horses.js';
import { stands, torchlit } from './stands.js';
const sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2, A = 3.9, B = 2.35, ZC = .62, F = .34, WALL = .34, ROWS = 13, DEEP = 1.85, RISE = 2.0, SEG = 132, TALL = .34;
const TRAV = [.6, .52, .4], MARBLE = [.72, .68, .6], RED = hex(0x8e2a1e), BRONZE = [.62, .4, .16], IRON = [.3, .3, .31], WOOD = [.2, .11, .055], SKINS = [[.5, .27, .16], [.36, .18, .1], [.2, .1, .06], [.58, .34, .22]], LEATHER = [.17, .08, .04], LINEN = [.7, .64, .52];
const shade = (c, k) => c.map(v => v * k), rho = (x, z) => Math.hypot(x / A, (z - ZC) / B), rowsAt = u => Math.round(ROWS * (1 - smooth(-.02, .4, sin(u)))), at = (u, f) => [cos(u) * (A + f * DEEP), ZC + sin(u) * (B + f * DEEP * 1.02)], high = f => F + WALL + f * RISE;
let team = null, waiting = null;
/** the horses' skeleton and movements, the fighters and the lions */
export const loadTeam = T => waiting ||= Promise.all([loadRig(T, 'beasts', { zebra: { map: 'beast_zebra0.jpg', x: { map: 'beast_zebra0.jpg' } } }).then(r => { prepare(T, r); team = r; }).catch(e => { console.warn('No horses today:', e); }), loadFighters(), loadLions(T)]);
export function arena() {
  return { name: 'arena', sand: true, unit: .2, tall: 1, fine: true, ownTraffic: true, marks: false, ground: () => F, solids: new Solid(), blocks: [], trees: [[-5.5, 3.5, 1.1, 7, .2], [5.55, 3.5, 1.2, 7, .7], [-4.75, 3.72, .8, 7, .5]], rocks: [], roads: [], lampsAt: [], reeds: false, shoreW: 0, blade: .2, flowers: 0, grass: () => 0, bare: () => 1, view: { theta: .1, phi: 1.0, radius: 12.4, target: [0, .85, .1] }, closeUp: { theta: -.2, phi: 1.2, radius: 4.6, target: [0, .6, .7] },
    paint: (g, w, h) => painted(g, w, h, (x, z) => { const r = rho(x, z), n = fbm(x * 5, z * 5, 4), fine = noise(x * 60, z * 60); if (r < 1.01) { const a = Math.atan2((z - ZC) / B, x / A), rut = .5 + .5 * sin(r * 150 + noise(a * 5, r * 4) * 4), track = smooth(.64, .7, r), k = .84 + n * .26 + fine * .06 - track * rut * .1 - .1 * smooth(.95, 1, r); return [214 * k, 178 * k, 124 * k, 1]; } const i = Math.floor(x / .16), j = Math.floor(z / .16 + (i % 2) * .5), jx = Math.abs((x / .16 % 1 + 1) % 1 - .5), jz = Math.abs(((z / .16 + (i % 2) * .5) % 1 + 1) % 1 - .5), k = (.72 + noise(i * 3.1, j * 2.7) * .3 + (n - .5) * .3) * (Math.max(jx, jz) > .45 ? .68 : 1); return [150 * k, 138 * k, 120 * k, 1]; }), extras: build };
}
function build(group, d) {
  const T = d.T, rnd = random(80), lit = { gap: 1.9, power: .55, box: [-6.2, 6.2, -4.2, 4.2] }, cheer = { value: .15 };
  // ---- everything round the sand: seats and spectators, the box, the awning, the arches, the street and the torches (stands.js). They watch d.games = { name, heat, at }
  stands(group, d, { excitement: () => cheer.value });
  // ---- what happens on the sand: one event after the other, in games.js
  const show = games(group, d, { team, light: m => torchlit(d, m, { ...lit, power: .55 }) }); group.userData.arena = { games: show };
  d.tickers.push(dt => { dt = Math.min(dt, .05); const rain = clamp((d.ctx.world.rainfall || 0) * 2, 0, 1); show?.tick(dt); cheer.value += (Math.max(.12, d.games?.heat || 0) * (1 - rain * .5) - cheer.value) * Math.min(1, dt * 4); });
}
