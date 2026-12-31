// An Icelandic turf farm: wooden gable fronts in a row, thick walls of stone and cut sod between them, and living grass on the roofs.
import { Stone, stoneSkin } from './ashlar.js';
import { random, hex, lerp, fbm, noise } from './diorama.js';
const WHITE = hex(0xe4e0d4), RED = hex(0x8a2f24), DARK = hex(0x2a2320), TAR = hex(0x3b2c22), GLASS = hex(0x1b2830), SOD = [0x4a3c28, 0x57482f, 0x3f3524, 0x4d5530].map(hex), STONE = [0x5b5852, 0x6a665f, 0x4a4844].map(hex), GRASS = [0x55702c, 0x6b8436, 0x47602a, 0x7d8a45].map(hex);
const SIZE = .84;                                                    // a door of 1.75 m under a ridge of 4.5 m
/** one farm, in the glass's own units, standing on y = 0 and facing +z; fronts: how many gables */
function farm(T, seed, fronts) {
  const rnd = random(seed), wood = new Stone(rnd), earth = new Stone(rnd), panes = new Stone(rnd), pick = l => l[rnd() * l.length | 0], W = .118, D = .2, gap = .034, wall = .058, all = fronts * W + (fronts + 1) * gap;
  const turf = (x, z, w, d, h) => { let y = -.05, row = 0; while (y < h) { const t = row < 5 ? .017 : .0115, stone = row < 5; for (let u = -(row % 2) * .012; u < d; ) { const l = stone ? .018 + rnd() * .016 : .024 + rnd() * .012, a = Math.max(u, 0), b = Math.min(u + l, d); u += l; if (b - a < .004) continue; const v = z - d / 2 + (a + b) / 2, c = pick(stone ? STONE : SOD).map(q => q * (.8 + rnd() * .4)); earth.block(x + (rnd() - .5) * .003, y, v, w * (1 - Math.max(0, y) * 1.6), t * 1.02, (b - a) * .97, c, { rough: .0016, slope: .001 }); } y += t; row++; } };
  for (let i = 0; i <= fronts; i++) turf(-all / 2 + gap / 2 + i * (W + gap), -.008, gap, D * (.96), wall + .02);
  { let y = -.05, row = 0; while (y < wall + .03) { const t = row < 5 ? .017 : .0115; for (let u = -(row % 2) * .015; u < all; ) { const l = .026 + rnd() * .014, a = Math.max(u, 0), b = Math.min(u + l, all); u += l; if (b - a < .004) continue; earth.block(-all / 2 + (a + b) / 2, y, -D / 2 - .008, (b - a) * .97, t * 1.02, .03, pick(row < 5 ? STONE : SOD).map(q => q * (.8 + rnd() * .4)), { rough: .0016 }); } y += t; row++; } }
  for (let i = 0; i < fronts; i++) {
    const cx = -all / 2 + gap + W / 2 + i * (W + gap), top = wall + .078 + (i % 2) * .008, zf = D / 2 - .002, half = W / 2, col = i % 2 ? TAR : WHITE, trim = i % 2 ? WHITE : RED;
    for (let k = 0, n = 13; k < n; k++) { const u = -half + (k + .5) / n * W, h = lerp(top, wall, Math.abs(u) / half); wood.block(cx + u, -.03, zf, W / n * .93, h + .03, .006, col.map(v => v * (.86 + rnd() * .2)), {}); } wood.block(cx, -.03, zf - .004, W, wall + .03, .004, DARK);
    for (const e of [-1, 1]) for (let k = 0; k < 7; k++) { const f = (k + .5) / 7, h = (top - wall) / 7; wood.block(cx + e * half * (1 - f), wall + (top - wall) * f - h * .3, zf + .003, W / 14 * 1.1, h * 1.5, .012, trim, { tilt: -e * (top - wall) / half * .5 }); }
    if (i % 2 === 0) { wood.block(cx, -.02, zf + .0035, .034, .072, .004, trim); wood.block(cx, -.02, zf + .005, .027, .067, .004, TAR.map(v => v * 1.5)); wood.ball([cx + .009, .018, zf + .008], [.0014, .0014, .0014], hex(0xb09050), { w: 6, h: 5 }); wood.block(cx, -.05, zf + .018, .044, .034, .026, STONE[1], { rough: .002 }); }
    else for (const e of [-1, 1]) { const x = cx + e * .026; wood.block(x, .014, zf + .0035, .025, .034, .004, trim); panes.block(x, .0165, zf + .0055, .02, .029, .002, GLASS); wood.block(x, .0165, zf + .0068, .0015, .029, .001, trim); wood.block(x, .03, zf + .0068, .02, .0015, .001, trim); }
    { const y = lerp(wall, top, .32); wood.block(cx, y, zf + .0035, .022, .026, .004, trim); panes.block(cx, y + .0025, zf + .0055, .017, .021, .002, GLASS); wood.block(cx, y + .0025, zf + .0068, .0013, .021, .001, trim); }
    // the roof: a lumpy blanket of sod, with grass standing on it
    const at = (e, u, v) => { const x = e * (half + gap * .42) * u, y = lerp(top + .013, wall + .012, u) + Math.sin(u * Math.PI) * .006 + (fbm((cx + x) * 30 + seed, v * 34, 3) - .5) * .012; return [cx + x, y, lerp(-D / 2 - .012, D / 2 - .012, v)]; };
    for (const e of [-1, 1]) { const N = 9, M = 16; for (let a = 0; a < N; a++) for (let b = 0; b < M; b++) { const q = [at(e, a / N, b / M), at(e, (a + 1) / N, b / M), at(e, (a + 1) / N, (b + 1) / M), at(e, a / N, (b + 1) / M)]; earth.face(...q, [cx, -1, 0], pick(GRASS).map(v => v * (.45 + noise(a * .9 + i, b * .8) * .4))); }
      for (let k = 0; k < N; k++) { const p = at(e, k / N, 1), q = at(e, (k + 1) / N, 1), z = p[2] + .001; earth.face([p[0], p[1] - .017, z], [q[0], q[1] - .017, z], [q[0], q[1], z], [p[0], p[1], z], [p[0], p[1], -1], SOD[k % 3]); }
      for (let k = 0; k < 520; k++) { const u = rnd(), v = rnd(), [x, y, z] = at(e, u, v), h = .007 + rnd() ** 2 * .014, w = .0011 + rnd() * .0009, lean = (rnd() - .5) * .009, a = rnd() * 3.14, c = pick(GRASS).map(q => q * (.75 + rnd() * .6)), dx = Math.cos(a) * w, dz = Math.sin(a) * w; earth.flat([[x - dx, y - .002, z - dz], [x + dx, y - .002, z + dz], [x + lean, y + h, z + lean * .6]], c, [e * .3, .95, .1]); } }
  }
  return { wood: wood.geometry(T), earth: earth.geometry(T), panes: panes.geometry(T) };
}
/** list: [x, z, turn, gables]; low(x, z) the ground */
export function turfHouses(d, group, ground, list) {
  const T = d.T, wood = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), earth = stoneSkin(T, { scale: 60, bump: .45, blotch: .35, rough: 1 }), lit = new T.MeshStandardMaterial({ vertexColors: true, roughness: .15, emissive: 0xffb866, emissiveIntensity: 0 }); earth.side = T.DoubleSide; earth.shadowSide = T.BackSide;
  list.forEach(([x, z, t, n], i) => { const g = new T.Group(), f = farm(T, 11 + i * 7, n), c = Math.cos(t), s = Math.sin(t); let low = 9; for (const u of [-.2, 0, .2]) for (const v of [-.1, .1]) low = Math.min(low, ground(x + u * c - v * s, z + u * s + v * c)); for (const [k, m] of [['wood', wood], ['earth', earth], ['panes', lit]]) { const o = new T.Mesh(f[k], m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); } g.position.set(x, low + .032 * SIZE / 1.05, z); g.rotation.y = -t; g.scale.setScalar(SIZE); group.add(g); });
  d.tickers.push(() => { lit.emissiveIntensity = d.ctx.uniforms.uNight.value * 1.6; });
}
