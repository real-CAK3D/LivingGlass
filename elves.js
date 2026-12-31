// The toy makers of the North Pole town. One body, drawn once for the whole crowd: the arms, legs and head move in the shader, and every elf has their own coat, hat, skin, hair and beard.
// Also here: the parcels and toys they make, again one drawing for all of them.
import { random, hex } from './diorama.js';
import { Stone } from './ashlar.js';
import { lamplit } from './panes.js';

const { sin, cos, PI } = Math, TAU = PI * 2, WHITE = [.88, .87, .84], DARK = [.05, .035, .03], GOLD = [.85, .55, .16], ONE = [1, 1, 1];
/** what an elf does with arms and legs */
export const POSE = { easy: 0, wave: 1, work: 2, carry: 3, skate: 4, cheer: 5, shovel: 6, sit: 7, warm: 8 };
const COATS = [0xb3282a, 0x1f7a4a, 0x2a62a8, 0xd98a1f, 0x7b3f97, 0x138086, 0xc2476e, 0x5f8f2e].map(hex), CAPS = [0x1f7a4a, 0xb3282a, 0xd9a62a, 0x2a62a8, 0xb3282a, 0xe0b23a, 0x2f8a6a, 0xa8332f].map(hex);
const SKIN = [0xf0c4a0, 0xe0a67c, 0xc68553, 0x9a5f38, 0x6e4227, 0xf5d2b4].map(hex), HAIR = [0x5a3218, 0xc77a2a, 0x2a1a12, 0xd9b268, 0xe6e2da, 0x8a3a1a].map(hex);
// which tint a spot takes, and what has to be true for it to show
const FIXED = 0, COAT = 1, CAP = 2, FACE = 3, LOCKS = 4, ALWAYS = 0, BEARD = 1, BRAIDS = 2, APRON = 3, SKATES = 9;

/** an elf one unit tall to the top of the head (the hat goes on to 1.24), looking towards +z. part = [which limb, tint, when shown, 0]; limbs: 1 and 2 legs, 3 and 4 arms, 5 head */
function elfBody(T, plain = false) {   // plain: the same elf with fewer corners, for when the camera is not near
  const less = (v, low) => plain ? Math.max(low, Math.round(v * .58)) : v;
  const s = new Stone(random(5)), P = (limb, tint = FIXED, show = ALWAYS) => () => [limb, tint, show, 0];
  const ball = (at, r, col, limb, tint, show, w = 8, h = 6, paint) => s.ball(at, r, col, { part: P(limb, tint, show)(), w: less(w, 4), h: less(h, 3), paint });
  const tube = (pts, r, col, limb, tint, show, sides = 7, paint) => s.limb(pts, r, col, { part: P(limb, tint, show), sides: less(sides, 3), paint });
  const ring = (y, rx, rz, thick, col, limb, tint = FIXED, show = ALWAYS, z = 0, m = 14, x = 0) => { const n = less(m, 6), p = []; for (let i = 0; i <= n; i++) p.push([x + cos(i / n * TAU) * rx, y, sin(i / n * TAU) * rz + z]); tube(p, thick, col, limb, tint, show, 4); };
  for (const e of [-1, 1]) {
    const leg = e < 0 ? 1 : 2, arm = e < 0 ? 3 : 4, x = e * .066;
    for (let i = 0; i < 5; i++) tube([[x, .31 - i * .044, 0], [x, .31 - (i + 1) * .044, 0]], [.05 - i * .002, .048 - i * .002], i % 2 ? WHITE : ONE, leg, i % 2 ? FIXED : CAP);   // striped stockings
    tube([[x, .115, -.004], [x, .07, 0], [x, .035, .004], [x, .004, .004]], [.047, .05, .052, .05], [.16, .085, .045], leg, FIXED); ring(.112, .05, .05, .012, WHITE, leg, FIXED, ALWAYS, 0, 10, x);
    tube([[x, .002, -.062], [x, -.024, -.066], [x, -.024, .11], [x, -.004, .15]], [.006, .0075, .0075, .005], [.5, .55, .62], leg, FIXED, SKATES, 4); for (const z of [-.03, .07]) tube([[x, .012, z], [x, -.022, z]], [.009, .006], [.42, .46, .52], leg, FIXED, SKATES, 4);   // a blade under each boot, only for the skaters
    tube([[x, .03, -.03], [x, .032, .05], [x, .036, .1], [x, .062, .135], [x, .092, .128]], [.036, .042, .036, .018, .008], [.16, .085, .045], leg, FIXED); ball([x, .1, .124], [.014, .014, .014], GOLD, leg, FIXED, ALWAYS, 6, 5);   // boots with a curled toe and a bell
    tube([[e * .095, .595, 0], [e * .138, .56, .004], [e * .165, .47, .014], [e * .17, .385, .034]], [.05, .052, .044, .04], ONE, arm, COAT); tube([[e * .17, .392, .03], [e * .17, .36, .038]], [.05, .05], WHITE, arm, FIXED, ALWAYS, 9); ball([e * .17, .325, .044], [.036, .044, .034], ONE, arm, CAP); ball([e * .142, .335, .062], [.014, .026, .014], ONE, arm, CAP, ALWAYS, 6, 5);
    // ears, eyes, brows and cheeks
    tube([[e * .115, .775, -.005], [e * .155, .79, -.012], [e * .195, .83, -.025], [e * .218, .875, -.035]], [.03, .034, .021, .003], ONE, 5, FACE, ALWAYS, 6); ball([e * .165, .803, -.002], [.018, .022, .012], [1, .72, .66], 5, FACE, ALWAYS, 6, 5);
    ball([e * .05, .8, .116], [.028, .034, .015], [.93, .92, .9], 5, FIXED, ALWAYS, 8, 5); ball([e * .047, .798, .1275], [.016, .021, .0075], [.05, .1, .09], 5, FIXED, ALWAYS, 7, 5); ball([e * .041, .807, .135], [.005, .006, .003], [1, 1, 1], 5, FIXED, ALWAYS, 5, 4);
    tube([[e * .026, .842, .125], [e * .05, .851, .122], [e * .077, .843, .108]], [.006, .0085, .004], ONE, 5, LOCKS, ALWAYS, 5); ball([e * .078, .752, .098], [.026, .02, .014], [1.05, .62, .56], 5, FACE, ALWAYS, 7, 5);
    tube([[e * .125, .77, -.02], [e * .138, .7, .012], [e * .128, .62, .06], [e * .12, .53, .088], [e * .118, .5, .09]], [.036, .034, .032, .026, .012], ONE, 5, LOCKS, BRAIDS, 7); ring(.545, .028, .028, .008, WHITE, 5, FIXED, BRAIDS, .086, 6, e * .12);
  }
  // the coat: hem and collar of fur, a belt, buttons
  tube([[0, .275, 0], [0, .3, 0], [0, .4, 0], [0, .47, 0], [0, .56, 0], [0, .615, 0], [0, .65, 0]], [.158, .156, .134, .126, .122, .1, .055], ONE, 0, COAT, ALWAYS, 14);
  ring(.28, .157, .157, .022, WHITE, 0); ring(.635, .072, .072, .03, WHITE, 0, FIXED, ALWAYS, 0, 10); tube([[0, .412, 0], [0, .446, 0]], [.137, .1335], DARK, 0, FIXED, ALWAYS, 14);
  for (const y of [.35, .5, .555]) ball([0, y, y < .4 ? .148 : .124], [.0105, .0105, .008], GOLD, 0, FIXED, ALWAYS, 6, 5);
  for (const [a, b, w, h] of [[-.024, .43, .007, .04], [.024, .43, .007, .04], [0, .447, .05, .007], [0, .412, .05, .007]]) tube([[a - w / 2, b, .137], [a + w / 2, b, .137]], h / 2, GOLD, 0, FIXED, ALWAYS, 4);
  { const n = 8, rows = [[.56, .1, .126], [.47, .125, .131], [.4, .15, .141], [.31, .16, .1605]]; rows.forEach(([y, wide, r]) => { for (let i = 0; i <= n; i++) { const a = (i / n - .5) * wide * 11, k = r + .006; s.point([sin(a) * k, y, cos(a) * k], [sin(a), .1, cos(a)], i % n ? [.62, .42, .24] : [.42, .27, .14], [0, FIXED, APRON, 0]); } }); const o = s.size - rows.length * (n + 1); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const k = o + j * (n + 1) + i; s.i.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } }
  // the head
  ball([0, .775, 0], [.13, .138, .124], ONE, 5, FACE, ALWAYS, 14, 9); ball([0, .795, -.024], [.139, .14, .124], ONE, 5, LOCKS, ALWAYS, 10, 7); ball([0, .772, .132], [.021, .019, .021], [1.04, .74, .66], 5, FACE, ALWAYS, 8, 6);
  { const p = []; for (let i = 0; i <= 8; i++) { const f = i / 4 - 1; p.push([f * .045, .708 + f * f * .02, .1155 - f * f * .012]); } tube(p, .0062, [.42, .1, .09], 5, FIXED, ALWAYS, 5); }
  { const n = 9; for (let i = 0; i < n; i++) { const f = i / (n - 1) * 2 - 1, long = .15 * (1 - .45 * f * f); tube([[f * .115, .745 - (1 - f * f) * .045, .098 - f * f * .06], [f * .11, .7 - (1 - f * f) * .02 - long * .3, .122 - f * f * .05], [f * .07, .68 - long, .112 - f * f * .03]], [.024, .028, .005], i % 2 ? [.9, .9, .9] : ONE, 5, LOCKS, BEARD, 5); } for (const e of [-1, 1]) tube([[0, .738, .13], [e * .035, .73, .132], [e * .07, .722, .118]], [.012, .015, .003], ONE, 5, LOCKS, BEARD, 6); }
  // a hat that bends over, with a fur brim and a bobble
  const hat = [[0, .862, -.012], [0, .92, -.02], [.004, 1.0, -.036], [.018, 1.085, -.06], [.046, 1.15, -.09], [.085, 1.176, -.118], [.12, 1.16, -.134]]; tube(hat, [.146, .134, .108, .078, .05, .028, .014], ONE, 5, CAP, ALWAYS, 11); ring(.868, .14, .136, .026, WHITE, 5, FIXED, ALWAYS, -.012, 14); ball([.132, 1.14, -.137], [.032, .032, .032], WHITE, 5, FIXED, ALWAYS, 8, 6);
  return s.geometry(T);
}

const MOVE = `attribute vec4 part, beat, coatC, capC; attribute vec3 skinC, hairC;
vec3 spin(vec3 p, vec3 o, float a, bool dir) { if (!dir) p -= o; float c = cos(a), s = sin(a); p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c); return dir ? p : p + o; }
vec3 tilt(vec3 p, vec3 o, float a, bool dir) { if (!dir) p -= o; float c = cos(a), s = sin(a); p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c); return dir ? p : p + o; }
vec3 yaw(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
// beat: the clock of the steps, how fast (0 to 1), the pose, a slow clock
vec3 posed(vec3 p, vec3 rest, bool dir, float k) {
  float L = part.x, t = beat.w, go = beat.y, side = rest.x < 0. ? -1. : 1., st = beat.x + (side < 0. ? 3.14159 : 0.);
  if (L > .5 && L < 2.5) { vec3 hip = vec3(side * .066, .3, 0.); float a = -sin(st) * .62 * go; float knee = max(0., -cos(st)) * .8 * go; if (k > 3.5 && k < 4.5) { float u = smoothstep(-.1, .9, sin(st)); a = mix(-.46, .62, u); knee = mix(.78, .22, u); } if (k > 6.5 && k < 7.5) { a = -1.45; knee = 1.3; } if (rest.y < .17) p = spin(p, vec3(side * .066, .17, 0.), knee, dir); p = spin(p, hip, a, dir); }
  else if (L > 2.5 && L < 4.5) { vec3 sh = vec3(side * .11, .58, 0.); float a = sin(st) * .6 * go + .04 * sin(t * 1.3), out_ = side * .1, el = -.25 - .3 * go;
    if (k > .5 && k < 1.5 && side > 0.) { a = 0.; out_ = 2.45 + .32 * sin(t * 7.); el = 0.; }
    else if (k > 1.5 && k < 2.5) { a = -.75 + (side > 0. ? .38 * pow(.5 + .5 * sin(t * 6.), 3.) * -1.6 : .1 * sin(t * 3.)); el = -.75; out_ = -side * .22; }
    else if (k > 2.5 && k < 3.5) { a = -.95; el = -.6; out_ = -side * .1; }
    else if (k > 3.5 && k < 4.5) { a = .35 * sin(st); out_ = side * (.95 + .15 * sin(t * 1.7)); el = 0.; }
    else if (k > 4.5 && k < 5.5) { a = 0.; out_ = side * (2.5 + .25 * sin(t * 6. + side)); el = 0.; }
    else if (k > 5.5 && k < 6.5) { a = -.7 + .35 * sin(t * 2.6); el = side > 0. ? -.9 : -.35; out_ = -side * .25; }
    else if (k > 7.5) { a = -1.0 + .05 * sin(t * 3. + side); el = -.3; out_ = -side * .15; }
    if (rest.y < .475) p = spin(p, vec3(side * .163, .475, .012), el * smoothstep(.475, .44, rest.y), dir); p = spin(p, sh, a, dir); p = tilt(p, sh, out_, dir); }
  if (L > 4.5) { vec3 neck = vec3(0., .65, 0.); float n = (k > 1.5 && k < 2.5) || (k > 5.5 && k < 6.5) ? .26 : .05 * sin(t * .9), y = .5 * sin(t * .43 + coatC.w * 9.) * smoothstep(-.2, .5, sin(t * .31 + coatC.w * 5.)) * (1. - go * .6); p = dir ? yaw(p, y) : yaw(p, y); p = spin(p, neck, n, dir); }
  float lean = .07 * go + (k > 3.5 && k < 4.5 ? .34 : 0.) + (k > 5.5 && k < 6.5 ? .22 + .12 * sin(t * 2.6) : 0.); if (L < .5 || L > 2.5) p = spin(p, vec3(0., .3, 0.), lean, dir);
  if (!dir) { p.y += abs(sin(beat.x)) * .022 * go * (k > 3.5 && k < 4.5 ? 0. : 1.); if (k > 4.5 && k < 5.5) p.y += .09 * abs(sin(t * 5.)); if (k > 6.5 && k < 7.5) p.y -= .16; if (k > 3.5 && k < 4.5) p.y += .006; if (part.z > 8.5) { if (k < 3.5 || k > 4.5) p = vec3(0., .5, 0.); } else if (part.z > .5 && abs(part.z - 1. - floor(capC.w + .5)) > .5) p = vec3(0., .5, 0.); }
  return p; }
// from one pose into the next: beat.z holds the new pose, ten times the old one, and how far it is, in fiftieths
vec3 pose(vec3 p, vec3 rest, bool dir) { float z = beat.z + .01, w = floor(z / 100.) / 50.; z = mod(z, 100.); float to = floor(mod(z, 10.)); vec3 b = posed(p, rest, dir, to); return w > .985 ? b : mix(posed(p, rest, dir, floor(z / 10.)), b, w); }
`;
const TINT = `#include <color_vertex>
 vColor.rgb = color; { float w = part.y; if (w > .5) vColor.rgb *= w < 1.5 ? coatC.rgb : w < 2.5 ? capC.rgb : w < 3.5 ? skinC : hairC; }`;

/** the crowd. Every elf: { x, y, z, turn, go (0 or 1), pose, tall, beat }; look: 0 beard, 1 braids, 2 apron, 3 plain */
export class Elves {
  constructor(group, d, list, light) {
    const { T } = d, n = list.length, rnd = random(77), near = elfBody(T), g = elfBody(T, true), A = (name, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * k), k); g.setAttribute(name, a); near.setAttribute(name, a); return a; };
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: T.DoubleSide }), lift = s => { s.vertexShader = MOVE + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = pose(normal, position, true);').replace('#include <begin_vertex>', 'vec3 transformed = pose(position, position, false);').replace('#include <color_vertex>', TINT); };
    m.onBeforeCompile = lift; m.customProgramCacheKey = () => 'elves2'; lamplit(d, m, light); const deep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); deep.onBeforeCompile = s => { s.vertexShader = MOVE + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = pose(position, position, false);'); }; deep.customProgramCacheKey = () => 'elves2deep';
    const o = new T.InstancedMesh(g, m, n); o.customDepthMaterial = deep; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(35048); o.name = 'elves'; group.add(o);
    const coat = A('coatC', 4), cap = A('capC', 4), skin = A('skinC', 3), hair = A('hairC', 3); this.beat = A('beat', 4); this.beat.setUsage(35048); o.addEventListener('dispose', () => { g.dispose(); near.dispose(); }); Object.assign(this, { list, o, time: 0, far: g, near, eye: d.ctx?.camera });
    list.forEach((q, i) => { const c = q.coat ?? (i * 5 + (rnd() * 2 | 0)) % COATS.length, look = q.look ?? [0, 1, 3, 1, 0, 3, 2][i % 7]; let old = look === 0 && rnd() < .6; coat.setXYZW(i, ...COATS[c], rnd()); cap.setXYZW(i, ...CAPS[c], look); skin.setXYZ(i, ...SKIN[(i * 7 + (rnd() * 3 | 0)) % SKIN.length]); hair.setXYZ(i, ...HAIR[old ? 4 : (i * 3 + (rnd() * 2 | 0)) % 4]); q.beat = rnd() * TAU; q.slow = rnd() * 40; q.tall ??= .166 * (.9 + rnd() * .18); q.pose ??= 0; q.go ??= 0; q.pace = 0; });
  }
  /** after everybody has been moved */
  tick(dt) {
    const M = this.o.instanceMatrix.array, B = this.beat.array, L = this.list, e = this.eye?.position; let close = 99; this.time += dt;
    for (let i = 0; i < L.length; i++) { const q = L[i]; if (e) close = Math.min(close, (q.x - e.x) ** 2 + (q.y - e.y) ** 2 + (q.z - e.z) ** 2); const k = q.tall, c = cos(q.turn) * k, s = sin(q.turn) * k, j = i * 16; q.pace += ((q.go ? 1 : 0) - q.pace) * Math.min(1, dt * 7); q.beat += dt * (q.pose === POSE.skate ? 3.2 : 9.5) * (q.quick || 1) * q.pace; q.slow += dt; M[j] = c; M[j + 1] = 0; M[j + 2] = -s; M[j + 3] = 0; M[j + 4] = 0; M[j + 5] = k; M[j + 6] = 0; M[j + 7] = 0; M[j + 8] = s; M[j + 9] = 0; M[j + 10] = c; M[j + 11] = 0; M[j + 12] = q.x; M[j + 13] = q.y; M[j + 14] = q.z; M[j + 15] = 1; B[i * 4] = q.beat; B[i * 4 + 1] = q.pace; if (q.pose !== q.posed) { q.was = q.posed ?? q.pose; q.posed = q.pose; q.turned = 0; } q.turned = Math.min(1, (q.turned ?? 1) + dt * 3.6); B[i * 4 + 2] = q.pose + q.was * 10 + Math.round(q.turned * q.turned * (3 - 2 * q.turned) * 50) * 100; B[i * 4 + 3] = q.slow; }
    this.o.geometry = close < (this.o.geometry === this.near ? 4 : 3.2) ? this.near : this.far; this.o.instanceMatrix.needsUpdate = this.beat.needsUpdate = true;
  }
}

/** kinds of things that are made here. Each stands on y = 0 and is about one unit wide */
export const TOY = { parcel: 0, tall: 1, flat: 2, bear: 3, ball: 4, train: 5, drum: 6, robot: 7 };
function toyBody(T, from, to) {
  const s = new Stone(random(9)), want = k => k >= from && k <= to, set = k => { const from = s.size; return () => { for (let i = from; i < s.size; i++) s.q[i * 4] = k; }; }, tinted = (f) => { const from = s.size; f(); for (let i = from; i < s.size; i++) s.q[i * 4 + 1] = 1; }, RIB = [.95, .84, .5], bow = (y, r = .15) => { for (const e of [-1, 1]) { const p = []; for (let i = 0; i <= 7; i++) { const a = i / 7 * TAU; p.push([e * (r - cos(a) * r), y + sin(a) * r * .55 + .03, sin(a) * .05]); } s.limb(p, .035, RIB, { sides: 5 }); } s.ball([0, y + .03, 0], [.06, .05, .06], RIB, { w: 7, h: 5 }); };
  for (const [k, w, h, dp] of [[0, 1, .72, .9], [1, .68, 1.05, .68], [2, 1.1, .34, .8]]) { if (!want(k)) continue; const end = set(k); tinted(() => s.block(0, 0, 0, w, h, dp, ONE, { under: true })); s.block(0, 0, 0, w * 1.015, h * 1.012, dp * .16, RIB).block(0, 0, 0, w * .16, h * 1.012, dp * 1.015, RIB); bow(h); end(); }
  if (want(3)) { const end = set(3), fur = [.55, .32, .15], pale = [.8, .6, .38]; s.ball([0, .34, 0], [.29, .3, .25], fur, { w: 12, h: 8 }).ball([0, .32, .1], [.19, .2, .18], pale, { w: 10, h: 7 }).ball([0, .8, 0], [.25, .23, .22], fur, { w: 12, h: 8 }).ball([0, .74, .17], [.12, .1, .1], pale, { w: 8, h: 6 }).ball([0, .78, .265], [.04, .03, .025], DARK, { w: 6, h: 5 }); for (const e of [-1, 1]) s.ball([e * .19, .98, 0], [.095, .095, .06], fur, { w: 8, h: 6 }).ball([e * .19, .98, .035], [.055, .055, .04], pale, { w: 7, h: 5 }).ball([e * .09, .85, .2], [.026, .03, .02], DARK, { w: 6, h: 5 }).ball([e * .3, .42, .12], [.1, .17, .1], fur, { w: 8, h: 6 }).ball([e * .2, .12, .22], [.12, .12, .19], fur, { w: 8, h: 6 }).ball([e * .2, .12, .395], [.08, .08, .03], pale, { w: 7, h: 5 }); tinted(() => s.limb([[-.2, .585, .0], [-.12, .57, .17], [.12, .57, .17], [.2, .585, 0], [.12, .59, -.17], [-.12, .59, -.17], [-.2, .585, 0]], .05, ONE, { sides: 6 })); end(); }
  if (want(4)) { const end = set(4); s.ball([0, .42, 0], [.42, .42, .42], ONE, { w: 18, h: 12, paint: (v, u) => Math.floor(u * 6) % 2 ? [.95, .93, .86] : [.98, .98, .98] }); const from = s.size - 19 * 13; for (let i = from; i < s.size; i++) if (Math.floor((i - from) % 19 / 18 * 6) % 2 === 0) s.q[i * 4 + 1] = 1; end(); }
  if (want(5)) { const end = set(5); s.block(0, .16, 0, 1.1, .08, .36, DARK, { under: true }); tinted(() => { s.limb([[-.05, .42, 0], [.42, .42, 0]], .17, ONE, { sides: 14 }); s.block(-.3, .24, 0, .36, .5, .4, ONE); }); s.block(-.3, .74, 0, .46, .06, .48, [.95, .75, .2]); s.limb([[.42, .42, 0], [.45, .42, 0], [.46, .42, 0]], [.18, .16, .01], [.95, .75, .2], { sides: 14 }).limb([[.28, .55, 0], [.28, .75, 0], [.28, .8, 0]], [.05, .06, .085], [.95, .75, .2], { sides: 9 }); for (const x of [-.36, -.05, .3]) for (const e of [-1, 1]) s.limb([[x, .15, e * .17], [x, .15, e * .24], [x, .15, e * .245]], [.15, .15, .02], x === -.05 ? [.95, .75, .2] : [.75, .12, .1], { sides: 12 }); end(); }
  if (want(6)) { const end = set(6); tinted(() => s.limb([[0, .02, 0], [0, .58, 0]], .4, ONE, { sides: 18 })); for (const y of [.03, .57]) s.limb([[0, y - .03, 0], [0, y + .04, 0]], .425, [.95, .75, .2], { sides: 18 }); s.limb([[0, .58, 0], [0, .612, 0], [0, .613, 0]], [.4, .4, .001], [.95, .92, .82], { sides: 18 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, b = (i + .5) / 9 * TAU, c = (i + 1) / 9 * TAU; s.limb([[cos(a) * .41, .07, sin(a) * .41], [cos(b) * .41, .53, sin(b) * .41], [cos(c) * .41, .07, sin(c) * .41]], .012, WHITE, { sides: 4 }); } for (const e of [-1, 1]) s.limb([[-.3, .65, e * .12], [.3, .68, e * .02]], .02, [.6, .38, .18], { sides: 5 }).ball([.31, .685, e * .02], [.045, .045, .045], [.7, .45, .22], { w: 7, h: 5 }); end(); }
  if (want(7)) { const end = set(7), grey = [.6, .64, .68]; tinted(() => { s.block(0, .28, 0, .5, .42, .32, ONE).block(0, .75, 0, .4, .3, .3, ONE); }); s.block(0, .4, .165, .28, .18, .02, WHITE); for (const e of [-1, 1]) { s.block(e * .13, 0, .02, .16, .28, .22, grey).block(e * .33, .34, .04, .11, .32, .14, grey); s.ball([e * .09, .92, .15], [.05, .05, .03], [.98, .86, .4], { w: 8, h: 6 }); s.ball([e * .07, .48, .185], [.03, .03, .015], e < 0 ? [.8, .15, .1] : [.2, .6, .3], { w: 6, h: 5 }); } s.limb([[0, 1.05, 0], [0, 1.16, 0]], .015, grey, { sides: 5 }).ball([0, 1.19, 0], [.045, .045, .045], [.85, .2, .15], { w: 8, h: 6 }); end(); }
  return s.geometry(T);
}
const WRAP = [0xc4302b, 0x2566ad, 0x2b8a4b, 0xe0a321, 0x8a3fa0, 0xe6e0d2, 0x1c8c94, 0xd35d86].map(hex);
export class Toys {
  /** list: [kind, tint number, size] for each thing */
  constructor(group, d, list, light) { this.list = list; this.sets = [[0, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7]].filter(([a, b]) => list.some(([k]) => k >= a && k <= b)).map(([a, b]) => new Batch(group, d, list, a, b, light)); this.at = list.map(([k]) => this.sets.find(s => k >= s.from && k <= s.to)).map(s => [s, s.n++]); }
  put(i, x, y, z, turn, scale = 1) { const [set, n] = this.at[i], M = set.o.instanceMatrix.array, j = n * 16, k = this.list[i][2] * scale, c = cos(turn) * k, s = sin(turn) * k; M[j] = c; M[j + 1] = 0; M[j + 2] = -s; M[j + 3] = 0; M[j + 4] = 0; M[j + 5] = k; M[j + 6] = 0; M[j + 7] = 0; M[j + 8] = s; M[j + 9] = 0; M[j + 10] = c; M[j + 11] = 0; M[j + 12] = x; M[j + 13] = y; M[j + 14] = z; M[j + 15] = 1; }
  sent() { for (const s of this.sets) s.o.instanceMatrix.needsUpdate = true; }
}
class Batch {
  constructor(group, d, all, from, to, light) {
    this.from = from; this.to = to; const { T } = d, list = all.filter(q => q[0] >= from && q[0] <= to), g = toyBody(T, from, to), kind = new T.InstancedBufferAttribute(new Float32Array(list.length * 4), 4); this.n = 0; list.forEach(([k, c], i) => kind.setXYZW(i, k, ...WRAP[c % WRAP.length])); g.setAttribute('sort', kind);
    const only = '#include <begin_vertex>\n if (abs(part.x - sort.x) > .5) transformed = vec3(0.);', head = 'attribute vec4 part, sort;\n', m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: T.DoubleSide }); m.onBeforeCompile = s => { s.vertexShader = head + s.vertexShader.replace('#include <begin_vertex>', only).replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = color * mix(vec3(1.), sort.yzw, part.y);'); }; m.customProgramCacheKey = () => 'toys1'; lamplit(d, m, light);
    const deep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); deep.onBeforeCompile = s => { s.vertexShader = head + s.vertexShader.replace('#include <begin_vertex>', only); }; deep.customProgramCacheKey = () => 'toys1deep'; const o = new T.InstancedMesh(g, m, list.length); o.customDepthMaterial = deep; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.name = 'toys'; group.add(o); this.o = o;
  }
}
