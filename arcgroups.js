// The carving of the Arc de Triomphe: the four great groups, the battle reliefs and the long frieze of small figures.
// Sizes in metres. Each face of the arch has its own frame: side (to the right as you look at it), up, and out from the wall.
import { clamp, hex, noise, random } from './diorama.js';
import { Clay, Studio, cast } from './sculpt.js';

const { PI, sin } = Math, STONE = hex(0xd2c5a8), PALE = hex(0xdacfb5), KIND = -6;

/** who stands where. c: which figure, x: side, y: up from the plinth, z: out, h: how tall one body length is, t: turned (degrees, + to the right), l: lean (degrees) */
const GROUPS = {
  // The Departure of 1792: volunteers of all ages, and Liberty with spread wings crying them on
  departure: [
    ['chief', .1, 0, 1.75, 5.7, -25], ['youth', -1.55, 0, 1.55, 4.9, -38], ['elder', -3.05, 0, 1.1, 5.5, 20], ['archer', 2.35, 0, 1.6, 5.1, -48], ['guard', 3.35, .2, .75, 5.5, -30],
    ['horn', -2.3, 1.5, .55, 5.4, -40], ['spear', 1.45, 1.6, .5, 5.6, -35], ['spear2', -.75, 1.7, .4, 5.5, -30], ['horse', 2.9, 2.6, .35, 2.9, -55], ['liberty', 0, 4.6, 1.15, 5.7, -14, -8],
  ],
  // The Triumph of 1810: Victory crowns the emperor, History writes it down, a captured town kneels, Fame blows her trumpet above
  triumph: [
    ['emperor', 0, .35, 1.5, 6, 0], ['victory', 2.2, .3, 1.35, 5.7, -58], ['history', -2.35, .3, 1.25, 5.5, 35], ['kneeling', -.95, 0, 2, 4.9, 45], ['captive', 3.2, 0, .8, 5, 25], ['guard', -3.3, .5, .5, 5.4, 10], ['spear2', 1.15, 1.6, .35, 5.5, 0], ['fame', 0, 5.7, .95, 5.1, 58, 8],
  ],
  // The Resistance of 1814: a young man defends his own, his father holds his knees, his wife the child; a rider falls behind
  resistance: [
    ['fighter', 0, .3, 1.7, 6, 15], ['father', -1.5, 0, 1.8, 5, 55], ['mother', 2, 0, 1.5, 5.4, -30], ['child', 2.75, 0, 1.9, 2.9, -40], ['horse2', -.3, 1.9, .45, 3.3, 60], ['fallen', -2, 1.9, .75, 5.2, -50, 32], ['spear', 3.1, .6, .55, 5.4, -10], ['genius', .2, 5.3, 1, 5.3, 18, 6],
  ],
  // The Peace of 1815: a soldier sheathes his sword, a mother with her child, a farmer and his ox, and Minerva over them all
  peace: [
    ['sheathe', .1, .2, 1.65, 5.8, -8], ['nurse', -2.2, 0, 1.55, 5.2, 28], ['child', -1.35, 0, 2, 2.9, 40], ['farmer', 2.55, 0, 1.6, 5.1, -40], ['ox', 2.3, .1, .6, 3, -62], ['elder', -3.3, .3, .6, 5.3, 10], ['minerva', 0, 5.2, .95, 5.4, 0],
  ],
};
/** the clay models: which body and what it does. Arms: forward, out, elbow, across. Legs: forward, knee, foot, out */
const MODELS = {
  chief: [0, { helmet: true, cuirass: true, cloak: .6, blow: .5, spine: 4, look: 24, nod: -10, aR: [20, 148, 26, 0], aL: [30, 24, 58, 20], lR: [30, 22, 0, 4], lL: [-20, 14, 6, 4], sword: { left: true, to: [.55, .75, -.3] } }],
  youth: [2, { cloak: .5, hair: true, blow: .4, spine: 2, look: -28, nod: -12, aR: [34, 34, 60, 20], aL: [70, 26, 34, 10], lR: [36, 26, 0, 3], lL: [-24, 16, 8, 3], shield: { size: .17 } }],
  elder: [4, { gown: .95, cloak: .72, spine: 9, nod: 4, look: 10, aR: [48, 16, 74, 22], aL: [20, 14, 50, 12], lR: [12, 14, 0, 3], lL: [-10, 8, 4, 3], spear: { long: 1.05, to: [.12, 1, 0] } }],
  archer: [6, { cuirass: true, hair: true, spine: 34, nod: -28, twist: 12, aR: [46, 24, 70, 14], aL: [66, 14, 20, 4], lR: [58, 62, 0, 5], lL: [-26, 24, 12, 5], sword: { left: true, to: [.5, .8, .3] } }],
  guard: [8, { helmet: true, cuirass: true, gown: .45, spine: 2, look: -16, aR: [16, 26, 92, 6], aL: [28, 24, 66, 18], lR: [16, 14, 0, 3], lL: [-14, 8, 4, 3], spear: { long: 1.35, to: [.1, 1, .06] }, shield: { size: .165 } }],
  horn: [10, { hair: true, cloak: .5, spine: -6, nod: -14, aR: [84, 16, 62, 26], aL: [20, 26, 50, 8], lR: [22, 18, 0, 3], lL: [-16, 10, 5, 3], horn: true }],
  spear: [12, { helmet: true, cuirass: true, spine: 6, look: 12, aR: [60, 30, 74, 0], aL: [26, 16, 54, 12], lR: [28, 22, 0, 3], lL: [-20, 14, 6, 3], spear: { long: 1.5, to: [.32, 1, 0] } }],
  spear2: [14, { helmet: true, cloak: .5, spine: 2, look: -18, aR: [40, 36, 88, 0], aL: [20, 14, 40, 10], lR: [18, 16, 0, 3], lL: [-14, 8, 5, 3], spear: { long: 1.6, to: [.05, 1, .1] } }],
  liberty: [1, { helmet: true, gown: .98, blow: 2.2, spine: 14, nod: -14, look: 26, aR: [96, 22, 8, 0], aL: [10, 160, 14, 0], lR: [62, 44, 0, 8], lL: [-46, 20, 24, 8], wings: .72, raise: 50, sword: { to: [1, .12, .05] } }],
  emperor: [0, { gown: .55, cloak: .86, crown: true, spine: -1, nod: -2, aR: [26, 14, 82, 22], aL: [14, 20, 46, 0], lR: [10, 9, 0, 4], lL: [-6, 4, 2, 4], sword: { left: true, to: [.12, -1, -.12] } }],
  victory: [3, { gown: .98, hair: true, wings: .6, raise: 66, spine: 3, nod: -8, aR: [118, 18, 22, 4], aL: [18, 18, 62, 20], lR: [16, 14, 0, 2], lL: [-14, 9, 6, 2], wreath: {} }],
  history: [5, { gown: .98, hair: true, cloak: .5, spine: 7, nod: 12, aR: [52, 12, 78, 30], aL: [46, 18, 72, 12], lR: [12, 16, 0, 2], lL: [-8, 5, 3, 2], tablet: true }],
  kneeling: [7, { gown: .92, crown: true, spine: 16, nod: 6, aR: [46, 16, 54, 16], aL: [42, 12, 50, 14], lR: [74, 98, 0, 4], lL: [-4, 92, 0, 5] }],
  captive: [9, { hair: true, spine: 20, nod: 22, aR: [-34, 14, 46, 18], aL: [-34, 14, 46, 18], lR: [18, 34, 0, 4], lL: [-6, 22, 0, 4] }],
  fame: [11, { gown: .98, blow: 2.2, hair: true, spine: 10, nod: -8, wings: .66, raise: 50, aR: [92, 14, 34, 22], aL: [4, 138, 18, 0], lR: [40, 42, 0, 5], lL: [-38, 24, 20, 5], horn: true, flag: { left: true, long: .85, to: [-.1, 1, -.35], way: [-.8, 0, -.5] } }],
  fighter: [10, { hair: true, cloak: .5, blow: .8, spine: 8, nod: -6, look: -10, aR: [38, 34, 84, 6], aL: [58, 46, 30, 0], lR: [34, 30, 0, 6], lL: [-28, 18, 8, 6], sword: { to: [.7, .62, .2] }, shield: { size: .17 } }],
  father: [4, { gown: .7, spine: 18, nod: -26, aR: [78, 10, 30, 14], aL: [70, 14, 34, 14], lR: [70, 96, 0, 5], lL: [-6, 90, 0, 6] }],
  mother: [1, { gown: .98, hair: true, spine: 8, nod: 16, look: 8, aR: [44, 16, 84, 40], aL: [46, 16, 78, 34], lR: [14, 18, 0, 3], lL: [-8, 6, 2, 3] }],
  nurse: [3, { gown: .98, hair: true, cloak: .55, spine: 10, nod: 20, aR: [48, 14, 80, 38], aL: [42, 14, 84, 36], lR: [86, 88, 0, 7], lL: [78, 80, 0, 7] }],
  child: [6, { hair: true, spine: 4, nod: -16, aR: [96, 18, 30, 10], aL: [60, 14, 40, 10], lR: [16, 16, 0, 2], lL: [-10, 8, 4, 2] }],
  fallen: [12, { helmet: true, cuirass: true, spine: -16, nod: -22, aR: [30, 128, 40, 0], aL: [10, 96, 30, 0], lR: [64, 52, 0, 18], lL: [40, 60, 0, 18] }],
  genius: [5, { gown: .9, blow: 2.4, hair: true, spine: 12, nod: 4, wings: .68, raise: 52, aR: [70, 60, 16, 0], aL: [20, 142, 20, 0], lR: [50, 44, 0, 6], lL: [-40, 22, 22, 6], sword: { left: true, to: [.9, .45, -.5] } }],
  sheathe: [8, { helmet: true, cuirass: true, cloak: .7, spine: 5, nod: 18, look: -14, aR: [32, 20, 84, 42], aL: [16, 12, 52, 26], lR: [14, 12, 0, 4], lL: [-8, 5, 2, 4], sword: { to: [-.25, -1, -.35] } }],
  farmer: [10, { hair: true, spine: 26, nod: 6, aR: [56, 16, 34, 8], aL: [48, 14, 44, 8], lR: [40, 44, 0, 5], lL: [-14, 18, 6, 5] }],
  minerva: [7, { helmet: true, gown: 1, cuirass: true, cloak: .8, spine: -1, aR: [22, 58, 72, 0], aL: [30, 40, 44, 0], lR: [6, 6, 0, 2], lL: [-3, 2, 0, 2], spear: { long: .86, to: [.04, 1, .05] }, shield: { size: .19, to: [.8, .1, -.6] } }],
  // small figures for the battles and the long frieze
  march: [0, { gown: .5, spine: 3, aR: [30, 14, 84, 10], aL: [-22, 10, 20, 0], lR: [24, 10, 0, 1], lL: [-24, 16, 14, 1], spear: { long: 1, to: [-.24, 1, 0] }, pack: true }],
  march2: [8, { helmet: true, spine: 3, look: 20, aR: [-20, 10, 20, 0], aL: [26, 14, 88, 10], lR: [-22, 14, 14, 1], lL: [24, 10, 0, 1], spear: { left: true, long: 1, to: [-.2, 1, 0] }, pack: true }],
  drum: [6, { hair: true, spine: -4, aR: [40, 20, 60, 14], aL: [40, 20, 60, 14], lR: [22, 10, 0, 1], lL: [-20, 16, 12, 1] }],
  standard: [14, { helmet: true, cloak: .6, blow: .5, spine: 2, aR: [44, 16, 80, 6], aL: [30, 12, 70, 20], lR: [22, 12, 0, 1], lL: [-20, 12, 10, 1], flag: { long: .95, to: [-.1, 1, 0], way: [-1, 0, .1] } }],
  lady: [1, { gown: .98, hair: true, spine: 0, nod: -4, aR: [80, 16, 30, 10], aL: [24, 14, 40, 10], lR: [16, 10, 0, 1], lL: [-14, 10, 8, 1], wreath: {} }],
  officer: [4, { cloak: .75, cuirass: true, spine: -2, aR: [88, 14, 10, 0], aL: [10, 26, 70, 10], lR: [18, 9, 0, 1], lL: [-14, 8, 6, 1], sword: { to: [1, .3, 0] } }],
  charge: [12, { helmet: true, spine: 24, nod: -16, aR: [70, 14, 24, 6], aL: [40, 14, 54, 20], lR: [46, 34, 0, 1], lL: [-40, 18, 20, 1], spear: { long: 1.1, to: [1, .22, 0] } }],
  strike: [2, { cuirass: true, cloak: .5, blow: 1, spine: 6, nod: -4, aR: [30, 130, 50, 0], aL: [60, 20, 40, 0], lR: [40, 30, 0, 1], lL: [-34, 20, 16, 1], sword: { to: [.4, .8, .1] } }],
  dead: [9, { hair: true, pitch: 78, spine: 14, nod: 10, aR: [70, 20, 20, 0], aL: [30, 40, 30, 0], lR: [30, 40, 0, 4], lL: [6, 18, 0, 4] }],
  rider: [10, { helmet: true, cloak: .5, blow: 1.2, spine: 4, aR: [40, 120, 50, 0], aL: [40, 10, 40, 10], lR: [46, 58, 0, 16], lL: [46, 58, 0, 16], sword: { to: [.5, .8, .1] } }],
  walker: 'walk', horse: 'rear', horse2: 'rear', ox: 'stand', charger: 'rear',
};
const RAD = PI / 180, shadeOf = c => c.map(v => v * .86), ease = f => { f = clamp(f, 0, 1); return f * f * (3 - 2 * f); };
/** the rough stone, cloud and cloth a group grows out of: it carries everybody who does not stand on the plinth */
function mass(group, seed) {
  const c = new Clay(), rows = [], top = 10.4, up = 26, across = 22;
  for (let j = up; j >= 0; j--) { const u = j / up * top, row = []; for (let i = 0; i <= across; i++) { const s = (i / across - .5) * 7.8; let out = .5 * ease((3.9 - Math.abs(s)) * 1.2) * ease((7.6 - u - Math.abs(s) * .9) / 2.4); for (const [, x, y, z] of group) if (y > .15) out = Math.max(out, (z + .5) * ease((1.75 - Math.abs(s - x)) / .8) * ease((y + .5 - u) / .62) * (.55 + .45 * ease((u - y + 3) / 3))); out *= .74 + .55 * noise(s * 1.3 + seed * 7, u * 1.1 + seed * 3) + .16 * noise(s * 3.7, u * 3.1 + seed); row.push([out - .1, u, -s]); } rows.push(row); }
  c.sheet(rows); return c;
}

/** at(face, side, up, out) puts a spot of the arch in the glass, spin(face, side, up, out) turns a direction. panels: the reliefs. fine: near enough to need every figure */
export function carve(solids, T, bodies, { at, spin, deep, wide, corner, plinth, fine }) {
  const studio = new Studio(T, bodies), clays = new Map(), clay = n => { if (!clays.has(n)) clays.set(n, typeof MODELS[n] === 'string' ? studio.horse(MODELS[n]) : studio.figure(...MODELS[n])); return clays.get(n); };
  const put = (face, wall, n, side, up, out, h, turn = 0, { flat = 1, lean = 0, col = STONE, box } = {}) => cast(solids, clay(n), { at: [side, up, wall + out], h, turn: turn * RAD, flat, lean: lean * RAD, back: wall, box }, (s, u, o) => at(face, s, u, o), (s, u, o) => spin(face, s, u, o), col, KIND);
  for (const [name, face, side] of [['departure', 0, 1], ['triumph', 0, -1], ['resistance', 1, 1], ['peace', 1, -1]]) for (const [n, x, y, z, h, turn, lean = 0] of GROUPS[name]) put(face, deep, n, side * corner + x, plinth + y, z, h, turn, { lean });
  for (const [name, face, side] of [['departure', 0, 1], ['triumph', 0, -1], ['resistance', 1, 1], ['peace', 1, -1]]) cast(solids, mass(GROUPS[name], side + face * 2), { at: [side * corner, plinth, deep], h: 1, turn: 0, back: deep - .3 }, (s, u, o) => at(face, s, u, o), (s, u, o) => spin(face, s, u, o), shadeOf(STONE), KIND);
  // the reliefs: a crowd in two ranks, the far one higher and flatter
  const rnd = random(1806), pick = l => l[Math.floor(rnd() * l.length)], near = ['charge', 'strike', 'officer', 'charge', 'march', 'lady', 'father'], far = ['spear', 'march', 'guard', 'standard', 'march2', 'spear2'];
  const relief = (face, wall, mid, half, y0) => { const box = [mid - half - .02, mid + half + .02, 27.2]; for (let s = -half + .55; s < half - .4; s += fine ? .74 : 1.5) put(face, wall, pick(far), mid + s, y0 + .85, .06, 2.5 + rnd() * .2, s < 0 ? 78 : -78, { flat: .28, box }); const horses = half > 5 ? [-2.9, 2.6] : [rnd() < .5 ? -1.4 : 1.3]; for (const q of horses) { const t = q < 0 ? 84 : -84; put(face, wall, 'charger', mid + q, y0 + .1, .16, 1.75, t, { flat: .42, box }); put(face, wall, 'rider', mid + q + (q < 0 ? -.55 : .55), y0 + 1.25, .24, 2.1, t, { flat: .42, lean: q < 0 ? -12 : 12, box }); } for (let s = -half + .8, i = 0; s < half - .6; s += (fine ? 1.06 : 2.2) + rnd() * .2, i++) if (horses.every(q => Math.abs(q - s) > .7)) put(face, wall, pick(near), mid + s, y0 + .02, .24, 2.35, s < 0 ? 72 : -72, { flat: .46, box }); put(face, wall, 'dead', mid - half * .1, y0 + .02, .34, 2.2, 90, { flat: .5, box }); };
  for (const face of [0, 1]) for (const e of [-1, 1]) relief(face, deep, e * corner, 4.2, 23.25); for (const face of [2, 3]) relief(face, wide, 0, 6.2, 23.25);
  // the frieze: the army leaves on one long front and comes home on the other
  const line = fine ? ['march', 'march2', 'march', 'officer', 'march2', 'standard', 'march', 'lady', 'march2', 'drum', 'march', 'guard'] : ['march', 'standard', 'march2']; let k = 0;
  for (const face of [0, 1, 2, 3]) { const wall = face < 2 ? deep : wide, half = (face < 2 ? wide : deep) - .3, box = [-half - .2, half + .2, 33.55]; for (let s = -half + .4; s < half - .2; s += fine ? .86 : 2.4, k++) { const way = s < 0 ? 1 : -1; if (fine && k % 13 === 6) { put(face, wall, 'walker', s + .5, 31.24, .2, 1.42, 86 * way, { flat: .4, col: PALE, box }); s += .9; continue; } put(face, wall, line[k % line.length], s, 31.24 + (k % 3 === 1 ? .04 : 0), .16, 1.95 + .1 * sin(k * 2.3), (70 + 14 * sin(k * 1.7)) * way, { flat: .42, col: PALE, box }); } }
}
