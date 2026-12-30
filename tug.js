// A harbour tug built by hand, one unit long, bow towards +x, floating with the water line at y = 0.
import { Stone, stoneSkin } from './ashlar.js';
import { hex, random, clamp, lerp } from './diorama.js';
const cos = Math.cos, sin = Math.sin, TAU = Math.PI * 2;
const HULL = hex(0x1b2126), BOOT = hex(0x7a2a22), WHITE = hex(0xe6e3d8), DECK = hex(0x5c3a30), RUBBER = hex(0x141516), STEEL = hex(0x7d858a), BUFF = hex(0xc98a3a), GLASS = hex(0x0d1a22), ORANGE = hex(0xd9531e), YELLOW = hex(0xd8a92c);
/** half the width at x, and the height of the rail there */
const beam = x => .152 * Math.pow(clamp(1 - Math.pow(Math.abs(x - .02) / (x > .02 ? .482 : .522), x > .02 ? 2.6 : 5), 0, 1), x > .02 ? .62 : .5), rail = x => .082 + Math.max(0, x + .1) ** 2 * .2 + Math.max(0, -x - .3) ** 2 * .12;
export function tug(d) {
  const T = d.T, rnd = random(5), s = new Stone(rnd), g = new T.Group(), w = new Stone(rnd), N = 46;
  // the plating: grids of points with normals taken from the surface itself
  const grid = (f, nu, nv, col, out) => { const base = s.size, P = (u, v) => f(clamp(u, 0, 1), clamp(v, 0, 1)); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = P(u, v), a = P(u + .004, v), b = P(u - .004, v), c = P(u, v + .01), e = P(u, v - .01), U = a.map((q, k) => q - b[k]), V = c.map((q, k) => q - e[k]); let n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]; const l = Math.hypot(...n) || 1, m = out(p); n = n.map(q => q / l); if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map(q => -q); s.point(p, n, typeof col === 'function' ? col(p, v) : col); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = base + j * (nu + 1) + i; s.i.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } };
  const X = u => lerp(-.4995, .4995, .5 - .5 * cos(u * Math.PI));
  for (const e of [-1, 1]) {
    grid((u, v) => { const x = X(u), y = lerp(-.05, rail(x), v), full = Math.pow(clamp((y + .06) / .075, 0, 1), .45), rake = Math.max(0, x) * (1 - v) * .07; return [x - rake, y, e * beam(x) * full * lerp(.93, 1, v)]; }, N * 2, 14, (p, v) => p[1] < .007 ? BOOT : p[1] < .011 ? WHITE : v > .93 ? BUFF : HULL, p => [p[0] * .4, -.1, e]);
    grid((u, v) => { const x = X(u); return [x * .985, lerp(rail(x) - .034, rail(x), v), e * Math.max(0, beam(x) - .007)]; }, N * 2, 1, WHITE.map(c => c * .82), p => [-p[0], 0, -e]);   // inside of the bulwark
    s.limb(Array.from({ length: N + 1 }, (_, i) => { const x = X(i / N); return [x, rail(x) + .001, e * Math.max(0, beam(x) - .003)]; }), .0052, BUFF, { sides: 6 });
    s.limb(Array.from({ length: N + 1 }, (_, i) => { const x = X(i / N); return [x * 1.002, rail(x) - .027, e * (beam(x) + .002)]; }), .0075, RUBBER, { sides: 6 });   // rubbing strake
    // old tyres hung along the side
    for (let i = 0; i < 9; i++) { const x = -.4 + i * .088, z = e * (beam(x) + .009), y = rail(x) - .052, a = Math.atan2(beam(x + .01) - beam(x - .01), .02) * -e; s.limb(Array.from({ length: 13 }, (_, k) => { const q = k / 12 * TAU; return [x + cos(q) * .0155 * cos(a), y + sin(q) * .0155, z - cos(q) * .0155 * sin(a)]; }), .0062, RUBBER, { sides: 7 }); w.limb([[x, y + .014, z - e * .002], [x, rail(x) + .002, z - e * .011]], .0008, STEEL, { sides: 4 }); }
  }
  grid((u, v) => { const x = X(u), b = Math.max(0, beam(x) - .006); return [x * .985, rail(x) - .033, lerp(-b, b, v)]; }, N, 6, DECK, () => [0, 1, 0]);
  // the great bow fender, ribbed
  for (let k = 0; k < 3; k++) s.limb(Array.from({ length: 23 }, (_, i) => { const a = (i / 22 - .5) * 2, x = .497 - Math.abs(a) ** 2.2 * .16; return [x + .006, rail(x) - .008 - k * .021, Math.sign(a) * (beam(Math.min(x, .4985)) + .006)]; }), .0125, RUBBER.map((c, i) => c * (1 + k * .15)), { sides: 8 });
  // deck house, boat deck, wheelhouse
  const dk = x => rail(x) - .034, room = (x, y, l, h, b, c, slope = 0) => s.block(x, y, 0, l, h, b, c, { slope });
  room(.045, dk(0) - .004, .37, .078, .178, WHITE); room(.05, dk(0) + .073, .4, .007, .2, STEEL); const up = dk(0) + .08; room(.1, up, .19, .036, .14, WHITE); room(.115, up + .036, .165, .013, .134, WHITE); room(.115, up + .049, .16, .034, .128, GLASS.map(c => c * .6), .004); room(.11, up + .084, .19, .008, .156, BUFF); room(.11, up + .092, .15, .004, .12, WHITE);
  for (const e of [-1, 1]) {
    for (let i = 0; i < 6; i++) { const x = -.105 + i * .055; ring(s, w, x, dk(0) + .046, e * .0895, e); }
    s.block(-.125, dk(0) - .002, e * .0893, .026, .06, .003, hex(0x6b4a34)); s.block(.205, dk(0) - .002, e * .0893, .026, .06, .003, hex(0x6b4a34));
    // window posts, and panes that light up at night
    for (let i = 0; i <= 5; i++) s.block(.04 + i * .03, up + .049, e * .0625, .0045, .036, .006, WHITE); for (let i = 0; i < 5; i++) w.block(.055 + i * .03, up + .052, e * .0632, .0225, .027, .0012, GLASS, { slope: 0 });
    for (let i = 0; i < 2; i++) w.block(.02 + i * .16 + .02, up + .008, e * .0705, .02, .015, .0012, GLASS);
    // rails with three wires, a ladder, life rings, a raft in its cradle
    const pts = Array.from({ length: 15 }, (_, i) => [-.145 + i * .0275, up, e * .097]); for (const p of pts) s.limb([p, [p[0], p[1] + .03, p[2]]], .001, WHITE, { sides: 4 }); for (const h of [.01, .02, .03]) s.limb([[-.145, up + h, e * .097], [.24, up + h, e * .097]], .0009, WHITE, { sides: 4 });
    s.limb(Array.from({ length: 15 }, (_, k) => { const q = k / 14 * TAU; return [-.02 + cos(q) * .0105, up + .018 + sin(q) * .0105, e * .1]; }), .003, ORANGE, { sides: 6 }); s.limb([[-.128, up + .013, e * .072], [-.12, up + .013, e * .072], [-.085, up + .013, e * .072], [-.077, up + .013, e * .072]], [.004, .0105, .0105, .004], WHITE, { sides: 12 }); s.block(-.103, up, e * .072, .03, .005, .016, STEEL);
    // funnels with the owner's band
    s.limb([[-.062, up - .002, e * .04], [-.066, up + .05, e * .04], [-.07, up + .098, e * .04], [-.0702, up + .0985, e * .04]], [.0175, .0165, .0155, .001], BUFF, { sides: 16, paint: f => f > .6 ? RUBBER : BUFF }); s.limb([[-.0655, up + .044, e * .04], [-.0672, up + .064, e * .04]], .0171, WHITE, { sides: 16 }); s.limb([[-.07, up + .09, e * .04], [-.0735, up + .112, e * .04]], .005, RUBBER, { sides: 8 });
    // bitts and cleats
    for (const x of [-.4, -.23, .3, .37]) { const z = e * (beam(x) - .03); for (const q of [-.009, .009]) s.drum(x + q, dk(x), z, .0045, .02, RUBBER, 8, .0055); s.limb([[x - .017, dk(x) + .013, z], [x + .017, dk(x) + .013, z]], .0022, RUBBER, { sides: 5 }); }
    s.drum(.2, up + .096, e * .055, .0048, .008, STEEL, 8); s.ball([.206, up + .107, e * .055], [.0075, .0058, .0058], STEEL, { w: 10, h: 7 });   // search lights
  }
  for (let i = 0; i < 4; i++) { w.block(.1955, up + .052, -.0425 + i * .0283, .0012, .027, .0235, GLASS); w.block(.0345, up + .052, -.0425 + i * .0283, .0012, .027, .0235, GLASS); } for (let i = 0; i <= 4; i++) for (const x of [.193, .037]) s.block(x, up + .049, -.057 + i * .0285, .006, .036, .0045, WHITE);
  // mast with yard, radar and flags' lines
  s.limb([[.075, up + .095, 0], [.07, up + .19, 0], [.068, up + .235, 0]], [.0045, .0032, .0016], BUFF, { sides: 8 }); s.limb([[.071, up + .175, -.035], [.071, up + .175, .035]], .0016, BUFF, { sides: 6 }); for (const e of [-1, 1]) s.limb([[.071, up + .175, e * .034], [.03, up + .095, e * .055]], .0005, STEEL, { sides: 3 }); s.block(.088, up + .135, 0, .022, .004, .022, BUFF); s.block(.092, up + .14, 0, .007, .006, .05, WHITE); for (let i = 0; i < 6; i++) s.limb([[.09, up + .1 + i * .006, -.008], [.09, up + .1 + i * .006, .008]], .0008, STEEL, { sides: 3 });
  // working deck: winch with its wire rope, towing hook, ropes coiled, hatches, a crane
  { const x = -.215, y = dk(x); s.block(x, y, 0, .07, .009, .085, STEEL); for (const e of [-1, 1]) s.limb([[x, y + .027, e * .032], [x, y + .027, e * .036]], .025, YELLOW, { sides: 18 }); for (const e of [-1, 1]) s.limb([[x, y + .027, e * .0361], [x, y + .027, e * .0362]], [.025, .001], YELLOW, { sides: 18 }); for (let i = 0; i < 12; i++) s.limb(Array.from({ length: 15 }, (_, k) => { const q = k / 14 * TAU; return [x + cos(q) * .0175, y + .027 + sin(q) * .0175, -.029 + i * .0053]; }), .0027, hex(0x8d8468), { sides: 4 }); s.limb([[x - .017, y + .034, 0], [-.31, dk(-.31) + .025, 0], [-.49, rail(-.49) + .004, .004]], .0022, hex(0x8d8468), { sides: 5 }); }
  { const x = -.325, y = dk(x); for (const e of [-1, 1]) s.limb([[x, y, e * .045], [x, y + .04, e * .045], [x, y + .05, e * .035], [x, y + .05, 0]], .0052, YELLOW, { sides: 8 }); for (const [a, b] of [[-.4, .06], [-.385, -.065], [.33, 0]]) for (let i = 0; i < 4; i++) s.limb(Array.from({ length: 17 }, (_, k) => { const q = k / 16 * TAU, r = .019 - i * .0028; return [a + cos(q) * r, dk(a) + .003 + i * .0035, b + sin(q) * r]; }), .0024, hex(i % 2 ? 0xb79a63 : 0xa58750), { sides: 5 }); s.block(-.42, dk(-.42), 0, .045, .006, .045, STEEL); s.block(.285, dk(.285), 0, .035, .02, .05, STEEL); s.limb([[.285, dk(.285) + .028, -.034], [.285, dk(.285) + .028, .034]], .009, YELLOW, { sides: 12 }); }
  { const y = up; s.drum(-.13, y, .02, .006, .03, YELLOW, 10); s.limb([[-.13, y + .03, .02], [-.17, y + .068, .03], [-.225, y + .055, .043]], [.005, .004, .0025], YELLOW, { sides: 7 }); s.limb([[-.225, y + .055, .043], [-.225, y + .015, .043]], .0007, STEEL, { sides: 3 }); }
  const paint = stoneSkin(T, { scale: 34, bump: .1, blotch: .3, rough: .55 }), lit = new T.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: .3, emissive: 0xffc27a, emissiveIntensity: 0 }), a = new T.Mesh(s.geometry(T), paint), b = new T.Mesh(w.geometry(T), lit); a.castShadow = a.receiveShadow = true; paint.side = T.DoubleSide; paint.shadowSide = T.BackSide; g.add(a, b); d.tickers.push(() => { lit.emissiveIntensity = d.ctx.uniforms.uNight.value * 1.4; }); return g;
}
/** a brass-rimmed porthole */
function ring(s, w, x, y, z, e) { s.limb(Array.from({ length: 13 }, (_, k) => { const q = k / 12 * TAU; return [x + cos(q) * .0085, y + sin(q) * .0085, z]; }), .0016, hex(0xb08a45), { sides: 5 }); w.flat(Array.from({ length: 12 }, (_, k) => { const q = k / 12 * TAU; return [x + cos(q) * .008, y + sin(q) * .008, z + e * .0006]; }), GLASS, [0, 0, e]); }
