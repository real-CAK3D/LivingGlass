// The people on the sand of the Roman arena: one strong sculpted body (bake_fighters.py), dressed by outfits.js, whose joints are worked out from where the hands and feet have to be:
// a foot on the sand stays where it stands, a hand keeps hold of its sword. Measured in body heights (1 = as tall as the man), looking along +z, the left hand at +x.
import { clamp } from './diorama.js';
import { stored } from './stored.js';
import { Outfit, KINDS, TONES, LOCKS } from './outfits.js';
import { around, free, shieldOf, WEAPON } from './contact.js';
import { v3, add, sub, dot, cross, unit, off, go, axes, copy, rx, ry, rz, between, frame, IDENT, JOINT, END, reach, Puppet, Feet, TAU, RAD, wrap, smooth, lerp } from './joints.js';
const { sin, cos, max, min, abs, sqrt, hypot, atan2, exp, SQRT1_2: C45 } = Math;

let asked = null, man = null;
export const haveFighters = () => !!man;
export const loadFighters = () => asked ||= (async () => {
  const get = async (name, kind) => { const r = await fetch(stored(name)); if (!r.ok) throw Error(name + ' ' + r.status); return r[kind](); }, [info, bin] = await Promise.all([get('fighters.json', 'json'), get('fighters.bin', 'arrayBuffer')]);
  const b = info.man, wide = (Kind, [at, n]) => new Kind(bin, at, n), P = wide(Int16Array, b.position), n = P.length / 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), N = wide(Int8Array, b.normal), C = wide(Uint8Array, b.color), weight = Float32Array.from(wide(Uint8Array, b.weight));
  for (let i = 0; i < n * 3; i++) { pos[i] = P[i] / 32767 * b.position[2]; nor[i] = N[i] / 127; col[i] = (C[i] / 255) ** 2; }
  for (let i = 0; i < n * 4; i += 4) { const s = weight[i] + weight[i + 1] + weight[i + 2] + weight[i + 3]; for (let k = 0; k < 4; k++) weight[i + k] /= s; }          // they must add up to one
  man = { bones: b.bones, id: Object.fromEntries(b.bones.map((k, i) => [k, i])), at: b.at, n, pos, nor, col, joint: wide(Uint8Array, b.joint), weight, index: wide(Uint16Array, b.index) };
})().catch(e => { asked = null; console.warn('No fighters today:', e); });

/** paint for skin and faces, and how each stuff takes the light. vR: the place on the resting body, vS: which stuff */
export function flesh(T, light) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: T.DoubleSide }), PAINT = `{ vec3 q = vR; float ax = abs(q.x), n = sin(q.x * 190. + sin(q.y * 130.) * 2.) * sin(q.y * 170. + sin(q.z * 150.) * 2.);
    if (vS < .5) { diffuseColor.rgb *= 1. + .05 * n; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .35 + vec3(.21, .15, .09), .55 * smoothstep(.16, .0, q.y));
      if (q.y > .87 && q.z > .02) { float eye = length(vec2(ax - .0165, (q.y - .9335) * 2.05)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .69, .64), smoothstep(.0068, .0056, eye)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.06, .03, .015), smoothstep(.0032, .0025, length(vec2(ax - .0165, q.y - .9335)))); diffuseColor.rgb *= 1. - .75 * smoothstep(.0014, .0006, abs(q.y - .9368 + (ax - .0165) * (ax - .0165) * 26.)) * smoothstep(.0085, .0065, abs(ax - .0168));
        diffuseColor.rgb *= 1. - .72 * smoothstep(.0028, .0014, abs(q.y - .9472 + (ax - .016) * .07)) * smoothstep(.0045, .0065, ax) * smoothstep(.0285, .0245, ax); float lip = smoothstep(.0052, .0036, abs(q.y - .8978)) * smoothstep(.0135, .0105, ax) * step(.036, q.z); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.92, .55, .5), lip); diffuseColor.rgb *= 1. - .6 * smoothstep(.0011, .0004, abs(q.y - .898)) * smoothstep(.0135, .0115, ax) * step(.036, q.z); } }
    else if (vS < 1.5) diffuseColor.rgb *= .94 + .1 * sin(q.x * 900.) * sin(q.y * 900.); else if (vS < 2.5) diffuseColor.rgb *= .92 + .16 * n;
    else if (vS > 4.5) { vec2 a = abs(vM); float w = fwidth(vM.x) * .38 + fwidth(vM.y) * .3 + 1e-5, on = 0.; vec3 trim = vS < 5.5 ? vec3(.72, .55, .2) : vS < 6.5 ? vec3(.75, .72, .62) : vec3(.42, .06, .03);
      #define LINE(d) on = max(on, 1. - smoothstep(-w, w, d))
      if (vS < 6.5) { a *= vec2(.38, .6); float r = length(a); LINE(abs(a.y - .1 - a.x * .9) - .016 * (1.4 - a.x * 5.)); LINE(abs(a.y - .155 - a.x * .55) - .01); LINE(max(a.x - .008 - .012 * abs(fract(a.y * 9.) - .5), .08 - a.y)); LINE(abs(r - .078) - .0065); LINE(max(.177 - a.x, .287 - a.y) < 0. ? -1. : min(.177 - a.x, .287 - a.y)); diffuseColor.rgb *= .93 + .07 * smoothstep(-.3, .3, sin(vM.x * 82.)); }
      else { a *= .32; vec2 p = vM * .32; float r = length(p); LINE(abs(r - .108) - .007); LINE(abs(r - .066) - .004); LINE(max(abs(sin(atan(p.y, p.x) * 4.)) - .28, abs(r - .087) - .014)); LINE(min(.149 - a.x, .149 - a.y)); }
      diffuseColor.rgb = mix(diffuseColor.rgb, trim, on); } }`;
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute float stuff; attribute vec2 sign_; varying vec2 vM; varying float vS; varying vec3 vR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = stuff; vM = sign_; vR = position;');
    s.fragmentShader = 'varying vec2 vM; varying float vS; varying vec3 vR;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + PAINT).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vS < .5 ? .56 : vS < 1.5 ? .93 : vS < 2.5 ? .36 : vS < 3.5 ? .66 : .86;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vS > 1.5 && vS < 2.5 ? .55 : 0.;');
  }; m.customProgramCacheKey = () => 'arena-flesh'; return light ? light(m) : m;
}

// ---------- poses ----------
// p: the hips, sideways, up and forward; pp, pw, pr: their pitch, turn and roll; s*: the same for the back; h*: the head
// R: the right hand, seen from the middle of the chest; Rd: where its weapon points; L, Ld: the left hand and where its shield looks; re, le: elbows out
// feet: right x, z, left x, z; sry, sly: how far the feet turn out; lie: where the ankles are when he is on the ground; own: the hands move with the body instead of with the world
const NAMES = ['px', 'py', 'pz', 'pp', 'pw', 'pr', 'sp', 'sw', 'sr', 'hp', 'hw', 'rx', 'ry', 'rz', 'rdx', 'rdy', 'rdz', 'lx', 'ly', 'lz', 'ldx', 'ldy', 'ldz', 're', 'le', 'free', 'frx', 'fry', 'frz', 'flx', 'fly', 'flz', 'srx', 'srz', 'slx', 'slz', 'sry', 'sly', 'own', 'toe'], ID = Object.fromEntries(NAMES.map((n, i) => [n, i])), SIZE = NAMES.length;
const pose = (base, o) => { const p = base ? Float64Array.from(base) : new Float64Array(SIZE), set = (at, v) => v.forEach((x, i) => { p[at + i] = x; }); for (const [k, v] of Object.entries(o)) if (k === 'R') set(11, v); else if (k === 'Rd') set(14, v); else if (k === 'L') set(17, v); else if (k === 'Ld') set(20, v); else if (k === 'feet') set(32, v); else if (k === 'lie') { p[25] = 1; set(26, v); } else p[ID[k]] = v; return p; };
const stand = pose(null, { py: .532, sp: 2, R: [-.165, -.235, .035], Rd: [.05, -.45, 1], L: [.165, -.235, .035], Ld: [0, -.2, 1], feet: [-.062, -.01, .062, .01], sry: -9, sly: 9 });
const guard = pose(stand, { py: .492, pw: -24, sp: 9, sw: 4, hp: 6, R: [-.175, -.115, .075], Rd: [.16, .22, 1], L: [.075, -.075, .245], Ld: [0, .04, 1], feet: [-.075, -.115, .055, .125], sry: -48, sly: 4, re: .3 });
const down = pose(stand, { py: .078, pz: -.20, pp: -86, sp: 6, hp: -66, own: 1, R: [-.27, -.06, -.02], Rd: [-.6, .3, .4], L: [.33, -.10, .02], Ld: [.25, -.1, 1], lie: [-.075, .05, .235, .09, .06, .10], toe: -58, feet: [-.07, .2, .08, .1] });
export const MOVES = {
  stand, guard, down,
  low: pose(guard, { py: .468, sp: 14, R: [-.19, -.08, .06], Rd: [.22, .5, 1], L: [.07, .02, .25] }),
  spear: pose(guard, { py: .498, R: [-.155, .065, .00], Rd: [.10, -.06, 1], re: .7, L: [.085, -.01, .24] }),
  net: pose(guard, { py: .48, pw: 14, R: [-.15, -.09, .06], Rd: [.10, .20, 1], L: [.19, -.02, .15], Ld: [-.3, .15, 1], feet: [-.055, .125, .08, -.11], sry: -4, sly: 46 }),
  boar: pose(guard, { py: .482, pw: -34, R: [-.10, -.13, -.055], Rd: [.16, .10, 1], sp: 10, feet: [-.075, -.13, .055, .135] }),
  staff: pose(stand, { R: [-.18, -.075, .115], Rd: [.02, 1, .12], L: [.155, -.23, .02] }),
  loom: pose(guard, { py: .50, pw: 6, sp: 10, R: [-.20, -.05, .10], Rd: [-.15, .75, .55], L: [.22, -.06, .16], Ld: [-.2, .2, 1], feet: [-.095, -.05, .095, .07], sry: -25, sly: 22, le: .5 }),
  drive: pose(stand, { py: .50, pz: -.03, sp: 13, pp: 4, R: [-.075, -.075, .235], Rd: [-.25, .75, .35], L: [.055, -.085, .235], Ld: [-.2, .5, .6], feet: [-.055, -.045, .055, .055] }),
  urge: pose(stand, { py: .47, pz: -.02, sp: 24, pp: 8, R: [-.13, .17, .20], Rd: [.0, .55, .9], L: [.05, -.07, .27], Ld: [-.2, .5, .6], feet: [-.055, -.055, .055, .065] }),
  march: pose(stand, { R: [-.165, -.20, .06], Rd: [.04, -.1, 1], L: [.15, -.12, .12], Ld: [.55, 0, 1] }),
  shoulder: pose(stand, { R: [-.135, -.02, .10], Rd: [-.02, .45, -.89], re: .2, L: [.15, -.20, .05] }),
  port: pose(stand, { R: [-.135, -.16, .07], Rd: [.05, .58, .81], L: [.15, -.12, .12] }),               // a long spear on the way: its point up and ahead, below the arch of a gate
  lug: pose(stand, { R: [-.20, -.23, .07], Rd: [-.06, -.45, .9], L: [.18, -.225, .04] }),
  bear: pose(stand, { R: [-.165, -.20, .09], Rd: [.02, .55, .83], L: [.15, -.12, .12], Ld: [.55, 0, 1] }),
  stoop: pose(stand, { py: .43, pz: -.05, pp: 24, sp: 44, hp: -8, R: [-.18, -.24, .13], Rd: [.0, -.12, 1], L: [.16, -.24, .14], feet: [-.075, -.04, .075, .05] }),
  thrust: pose(guard, { py: .46, pz: .085, pp: 6, pw: 14, sp: 14, sw: 20, hp: 2, R: [-.03, .06, .365], Rd: [.02, .0, 1], L: [.13, -.02, .17], Ld: [.35, 0, 1], feet: [-.075, -.16, .05, .235], re: .1 }),
  draw: pose(guard, { py: .485, pz: -.02, pw: -34, sw: -14, R: [-.20, -.06, -.07], Rd: [.12, .06, 1], L: [.06, .0, .25] }),
  raise: pose(guard, { py: .50, pz: -.01, pw: -34, sw: -16, sp: 2, R: [-.17, .235, -.05], Rd: [-.1, 1, -.35], re: .9 }),
  cut: pose(guard, { py: .465, pz: .07, pw: 16, sw: 26, sp: 16, sr: 4, R: [.045, -.01, .325], Rd: [.75, -.15, .8], L: [.14, -.03, .15], Ld: [.4, 0, 1], feet: [-.075, -.14, .05, .20] }),
  block: pose(guard, { py: .472, pz: -.02, sp: 14, hp: 10, L: [.02, .085, .255], Ld: [-.05, .12, 1], R: [-.17, -.12, .02] }),
  duck: pose(guard, { py: .40, pz: -.03, pp: 14, sp: 32, hp: -14, L: [.03, .10, .23], Ld: [0, .5, 1], R: [-.18, -.10, .0] }),
  lean: pose(guard, { py: .48, pz: -.085, pp: -10, sp: -4, hp: 8, R: [-.20, -.02, .04], Rd: [-.1, .6, .8], L: [.10, .03, .20] }),
  jab: pose(guard, { py: .465, pz: .075, pw: 2, sp: 14, sw: 24, R: [-.06, .085, .33], Rd: [.02, -.05, 1], re: .5, feet: [-.075, -.15, .05, .22] }),
  stab: pose(guard, { py: .46, pz: .09, pw: -10, sp: 18, sw: 12, R: [-.045, -.04, .17], Rd: [.05, .06, 1], feet: [-.075, -.16, .055, .24] }),
  plant: pose(guard, { py: .415, pw: -36, sp: 18, R: [-.11, -.17, -.05], Rd: [.13, .30, 1], feet: [-.08, -.17, .055, .16] }),
  whirl: pose(guard, { py: .49, pw: 20, sw: 18, R: [-.17, -.09, .02], Rd: [.1, .25, 1], L: [.15, .30, -.04], Ld: [.1, .3, -1], le: 1, feet: [-.055, .125, .08, -.11], sry: -4, sly: 46 }),
  cast: pose(guard, { py: .465, pz: .06, pw: -14, sw: -18, sp: 14, R: [-.19, -.08, -.01], Rd: [.1, .25, 1], L: [.04, .13, .345], Ld: [0, 1, .1], feet: [-.055, .19, .08, -.13], sry: -4, sly: 46 }),
  smash: pose(guard, { py: .44, pz: .07, pp: 12, sp: 34, pw: 8, sw: 14, hp: -6, R: [-.02, -.15, .29], Rd: [.05, -.52, 1], L: [.20, -.12, .02], Ld: [0, -.2, 1], feet: [-.09, -.09, .09, .18], sry: -25, sly: 14 }),
  heave: pose(guard, { py: .51, pz: -.02, pp: -4, sp: -8, pw: -6, sw: -14, R: [-.13, .27, -.06], Rd: [-.15, .7, -.8], re: .8, L: [.20, .05, .20], Ld: [-.2, .4, 1], feet: [-.09, -.10, .09, .10], sry: -25, sly: 14 }),
  swipe: pose(guard, { py: .47, pz: .03, sp: 18, pw: 34, sw: 38, R: [.12, -.10, .27], Rd: [1, -.12, .35], L: [.22, .0, -.02], Ld: [0, .2, 1], feet: [-.10, -.02, .10, .06], sry: -20, sly: 30 }),
  wide: pose(guard, { py: .495, sp: 6, pw: -34, sw: -34, R: [-.29, -.05, -.02], Rd: [-1, .1, -.2], L: [.20, .0, .16], Ld: [-.2, .2, 1], feet: [-.10, -.02, .10, .06], sry: -20, sly: 30 }),
  reel: pose(stand, { py: .485, pz: -.06, pp: -10, sp: -10, sr: 8, hp: -8, R: [-.27, .02, .05], Rd: [-.4, .8, .4], L: [.26, .05, .08], Ld: [.6, .3, 1], feet: [-.09, -.05, .09, .10] }),
  drop: pose(stand, { py: .24, pz: -.13, pp: -34, sp: 8, hp: -6, R: [-.24, -.16, -.10], Rd: [-.5, .3, .7], L: [.24, -.02, .16], Ld: [.3, .3, 1], feet: [-.09, .12, .09, .17] }),
  sit: pose(down, { py: .088, pz: -.16, pp: -26, sp: 34, hp: 4, own: 0, R: [-.20, -.27, -.06], Rd: [-.3, .1, 1], L: [.33, -.10, .14], Ld: [1, .15, .45], lie: [-.075, .05, .17, .09, .05, .27], toe: -20 }),
  kneel: pose(stand, { py: .30, pz: -.02, pp: 6, sp: 14, hp: 4, R: [-.17, -.19, .12], Rd: [.0, -.1, 1], L: [.15, -.06, .25], Ld: [.2, 0, 1], feet: [-.07, -.27, .07, .15] }),
  bow: pose(stand, { py: .30, pz: -.02, pp: 8, sp: 26, hp: 26, R: [-.14, -.20, .16], Rd: [.0, -.3, 1], L: [.14, -.18, .16], feet: [-.09, -.27, .09, .15] }),
  salute: pose(stand, { py: .535, hp: -14, sp: -3, R: [-.135, .355, .13], Rd: [.0, 1, .12], L: [.14, -.10, .12], Ld: [.35, 0, 1] }),
  win: pose(stand, { py: .53, hp: -18, sp: -7, R: [-.17, .37, .02], Rd: [.1, 1, .0], L: [.25, .22, .05], Ld: [.6, .3, .8], le: .6, feet: [-.085, -.03, .085, .03] }),
  part: pose(stand, { py: .51, pz: .02, sp: 6, sw: 16, R: [-.05, .08, .34], Rd: [.25, .05, 1], L: [.22, -.04, .14], Ld: [0, .4, 1], feet: [-.065, -.06, .065, .10] }),
  hail: pose(stand, { hp: -10, R: [-.14, .36, .08], Rd: [.02, 1, .1], L: [.155, -.22, .03] }),
};

const UPS = [0, .22, .45, .75, 1.1, -.22], SIDES = [0, .28, -.28, .6, -.6], TRY = new Float64Array(3);
const LEG1 = .2381, LEG2 = .2376, ARM1 = .1781, ARM2 = .1481, GRIP = .0525, BALL = .072, SOLE = .05, FLAT = /^(down|sit|drop)$/, SCR = frame();
/** the sculpted arms stand out by 45 degrees; this takes a frame for a hanging arm to one for the sculpted arm (e: 1 left, -1 right) */
const hung = (o, m, e) => { for (let i = 0; i < 3; i++) { const x = m[i], y = m[3 + i]; o[i] = C45 * x - e * C45 * y; o[3 + i] = e * C45 * x + C45 * y; o[6 + i] = m[6 + i]; } return o; };

export class Fighter {
  /** kind: one of KINDS; tone, hair: numbers; cloth: a colour; tall: how tall he is in the scene */
  constructor(T, group, material, { kind, tone = 0, hair = 0, cloth = [.5, .1, .08], tall = .34, name = '', fact = '' }) {
    const k = KINDS[kind], o = new Outfit(man); o.body(TONES[tone], k.swell || ((x, y) => tone % 2 && y > .6 ? .0015 : 0)); k.dress(o, cloth, LOCKS[hair]); this.tris = o.i.length / 3;
    Object.assign(this, { kind, k, tall, name, fact, puppet: new Puppet(T, man.at, o.geometry(T), material), x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, spin: 0, on: false, base: 'stand', now: 'stand', queue: [], left: 0, rate: 7, cur: Float64Array.from(stand), aim: stand, feet: new Feet([0, .5]), clock: Math.random() * 9, sag: 0, look: null, path: null, speed: 0, eyes: [0, 0], pushX: 0, pushZ: 0, riding: false, busy: false, lying: false, homes: [[0, 0, 0], [0, 0, 0]], ank: [new Float64Array(3), new Float64Array(3)], tilt: [0, 0], hand: [frame(), frame()], gripR: new Float64Array(3), dirR: new Float64Array(3), gripL: new Float64Array(3), guide: { up: 0, side: 0, toUp: 0, toSide: 0, pull: 0, n: 0 }, others: null }); group.add(this.puppet.mesh);
  }
  /** steps onto the sand at x, z */
  enter(x, z, h, base = 'march') { Object.assign(this, { x, z, h, y: 0, on: true, base, vx: 0, vz: 0, spin: 0, queue: [], left: 0, path: null, look: null, sag: 0, busy: false, lying: false, riding: false }); this.cur.set(MOVES[base]); this.feet.new = true; return this; }
  leave() { this.on = false; this.path = null; this.puppet.mesh.visible = false; }
  /** a row of [pose, how fast he takes it, seconds]; after that the base pose again */
  act(...list) { this.queue = list; this.left = 0; this.busy = true; return this; }
  /** walks along points at a speed in scene units a second */
  walk(path, speed, base) { this.path = path.map(p => [...p]); this.speed = speed; if (base) this.base = base; return this; }
  get there() { return !this.path; }
  tick(dt, floor) {
    if (!this.on || dt <= 0) return; this.clock += dt; const T = this.tall, c = this.cur; let wx = 0, wz = 0, turn = this.h;
    if (this.path) { const [gx, gz, near = .55] = this.path[0], dx = gx - this.x, dz = gz - this.z, l = hypot(dx, dz), last = this.path.length === 1; if (l < (last ? T * .06 : T * near)) { this.path.shift(); if (!this.path.length) this.path = null; } else { const v = this.speed * (last ? min(1, .25 + l / (T * 1.2)) : 1); wx = dx / l * v; wz = dz / l * v; turn = atan2(dx, dz); } }
    if (!this.riding) { const near = 1 - exp(-dt * 6); this.vx += (wx + this.pushX - this.vx) * near; this.vz += (wz + this.pushZ - this.vz) * near; this.x += this.vx * dt; this.z += this.vz * dt; this.pushX = this.pushZ = 0; if (this.look) turn = atan2(this.look[0] - this.x, this.look[1] - this.z); if (!this.lying) { this.spin += (clamp(wrap(turn - this.h) * 7, -5, 5) - this.spin) * (1 - exp(-dt * 14)); this.h += this.spin * dt; } }
    if (this.busy && (this.left -= dt) <= 0) { const q = this.queue.shift(); if (q) { this.aim = MOVES[q[0]]; this.rate = q[1]; this.left = q[2]; this.now = q[0]; this.lying = FLAT.test(q[0]); } else { this.rate = 6; this.busy = this.lying = false; } } if (!this.busy) { this.aim = MOVES[this.base]; this.now = this.base; }
    const k = 1 - exp(-dt * this.rate), slow = 1 - exp(-dt * min(this.rate, 9)); for (let i = 0; i < SIZE; i++) c[i] += (this.aim[i] - c[i]) * (i < 11 || i > 24 ? slow : k); this.pose(dt, floor);
  }
  /** keeps what he holds in his right hand above the sand and out of everybody else. A thrust stops where it meets a shield or a body; a pole that would lie across somebody is lifted or turned aside.
      G: the grip, D: where the weapon points; both are put right in place */
  wield(dt, G, D, [front, back, thick]) {
    const w = this.guide, y0 = -this.y / this.tall, yaw = atan2(D[0], D[2]), rise = Math.asin(clamp(D[1], -1, 1));
    const point = (o, up, side) => { const lie = max(0, G[1] - y0 - thick), y = clamp(sin(clamp(rise + up, -1.5, 1.5)), max(-1, -lie / front), min(1, lie / back)), l = sqrt(max(0, 1 - y * y)); o[0] = sin(yaw + side) * l; o[1] = y; o[2] = cos(yaw + side) * l; return o; };
    G[1] = max(G[1], y0 + .045); const busy = this.others && !this.riding && around(this, this.others, front + .5); let short = 0, room = 0;
    /** how much of the weapon is in the way: short in front, room behind */
    const test = d => { short = front - free(G[0], G[1], G[2], d, front, thick); room = free(G[0], G[1], G[2], v3(-d[0], -d[1], -d[2]), back + .15, thick) - back; };
    if (!busy) w.toUp = w.toSide = 0;
    else if (++w.n % 2 === 0) {
      test(point(TRY, 0, 0)); if (short < .26 && short <= room + .002) w.toUp = w.toSide = 0;
      else { let best = 99, u = 0, a = 0; for (const up of UPS) for (const side of SIDES) { test(point(TRY, up, side)); const cost = max(0, short - .28) * 9 + max(0, short - room) * 9 + short * .4 + abs(up) * .4 + abs(side) * .5 + .3 * (abs(up - w.toUp) + abs(side - w.toSide)); if (cost < best) { best = cost; u = up; a = side; } } w.toUp = u; w.toSide = a; }
    }
    const k = 1 - exp(-dt * 13); w.up += (w.toUp - w.up) * k; w.side += (w.toSide - w.side) * k; point(D, w.up, w.side); let want = 0; if (busy) { test(D); want = short > .001 ? min(short + .004, .36) : room < 0 ? max(room, -.2) : 0; }
    w.pull = abs(want) > abs(w.pull) || want * w.pull < 0 ? want : w.pull + (want - w.pull) * (1 - exp(-dt * 12)); for (let i = 0; i < 3; i++) G[i] -= D[i] * w.pull; { const q = this.puppet.R[2], m = min(.11, max(0, w.pull) * .7); G[0] -= q[0] * m; G[2] -= q[2] * m; if (busy && m > .004) { test(D); if (short > .001) for (let i = 0; i < 3; i++) G[i] -= D[i] * short; } } if (G[1] < y0 + .045) { G[1] = y0 + .045; point(D, w.up, w.side); }
  }
  /** works out every joint from the pose, the feet and how fast he goes */
  pose(dt, floor) {
    const { tall: T, cur: c, puppet: p, feet, ank, tilt } = this, { R, P } = p, t = this.clock, sh = sin(this.h), ch = cos(this.h), v = this.riding ? 0 : hypot(this.vx, this.vz), mps = v / T * 1.75, run = smooth(1.9, 2.8, mps), pace = .78 + .19 * mps + .5 * run, duty = lerp(.62, .36, run), moving = smooth(.25, .8, mps), lie = c[25];
    const close = 1 - .55 * moving; for (let i = 0; i < 2; i++) { const o = 32 + i * 2, x = c[o] * lerp(1, .8, moving) * T, z = c[o + 1] * close * T, q = this.homes[i]; q[0] = this.x + ch * x + sh * z; q[1] = this.z - sh * x + ch * z; q[2] = this.h + c[36 + i] * RAD * close; } if (!this.riding) feet.step(dt, this.homes, this.vx, this.vz, pace, duty, .028 * T, (.035 + .05 * moving + .05 * run) * T);
    // the hips
    const swing = sin((feet.u + .31) * TAU), beat = cos(feet.u * 2 * TAU), breath = sin(t * 1.9), pl = R[0]; copy(pl, IDENT); ry(pl, c[4] + 7 * swing * moving); rx(pl, c[3] + (3 + 7 * run) * moving); rz(pl, c[5] + 2.5 * cos(feet.u * TAU) * moving); P[0][0] = c[0]; P[0][2] = c[2]; P[0][1] = c[1] - .008 * moving + (.008 * moving + .018 * run) * beat - this.sag;
    // where the ankles are, and how far the hips must sink so that both feet reach the ground
    let need = 0;
    for (let i = 0; i < 2; i++) {
      const f = feet.f[i], e = i ? 1 : -1, a = ank[i]; let ax, ay, az, yaw, pitch;
      if (this.riding) { ax = c[32 + i * 2]; az = c[33 + i * 2]; ay = 0; yaw = c[36 + i] * RAD; pitch = 0; } else { const dx = (f.x - this.x) / T, dz = (f.z - this.z) / T; ax = ch * dx - sh * dz; az = sh * dx + ch * dz; ay = f.up / T; yaw = f.yaw - this.h; pitch = f.air ? lerp(46, -16, smooth(0, .75, f.q)) * moving : lerp(0, 30, smooth(.62, 1, f.late)) * moving - 14 * moving * smooth(.12, 0, f.late) * (1 - run); }
      if (lie > .01) { const o = 26 + i * 3; ax = lerp(ax, c[o], lie); ay = lerp(ay, c[o + 1] - SOLE * .3, lie); az = lerp(az, c[o + 2], lie); yaw = lerp(yaw, e * .3, lie); pitch = lerp(pitch, c[39], lie); }
      const hip = p.hang(13 + i * 3, 0), put = d => { const s = sin(d * RAD), q = cos(d * RAD), back = d > 0 ? BALL : 0, z = back - back * q + SOLE * s; a[0] = ax + sin(yaw) * z; a[1] = ay + SOLE * q + back * s; a[2] = az + cos(yaw) * z; };
      put(pitch); for (let k = 0; k < 3 && lie < .5; k++) { const d = sub(a, hip), far = sqrt(dot(d, d)) - (LEG1 + LEG2) * .994; if (far <= 0) break; pitch = min(62, pitch + far * 900); put(pitch); } const d = sub(a, hip), L = (LEG1 + LEG2) * .994; if (!f.air || this.riding) need = max(need, -d[1] - sqrt(max(.02, L * L - d[0] * d[0] - d[2] * d[2]))); tilt[i] = pitch; f.turn = yaw;
    }
    this.sag = clamp(this.sag + max(0, need) * .6 - dt * .25, 0, .16); if (need > 0) P[0][1] -= need;
    // the back and the head
    copy(R[1], R[0]); ry(R[1], c[7] * .4 - 9 * swing * moving); rx(R[1], c[6] * .5 + breath * .5); rz(R[1], c[8] * .5); p.hang(1, 0); copy(R[2], R[1]); ry(R[2], c[7] * .6 - 5 * swing * moving); rx(R[2], c[6] * .5 - breath * .6); rz(R[2], c[8] * .5); p.hang(2, 1); const own = c[38];
    copy(R[4], IDENT); if (own > .01) between(R[4], IDENT, R[2], own); const free = this.busy ? 0 : 1 - moving; ry(R[4], c[10] + this.eyes[0] + 9 * sin(t * .43) * free); rx(R[4], c[9] + 60 * own + this.eyes[1]); between(R[3], R[2], R[4], .45); p.hang(3, 2); p.hang(4, 3);
    // the arms: a hand goes where the pose wants it, the elbow finds its own place
    const mid = P[2], turnW = own > .01 ? between(this.ownR ||= frame(), IDENT, R[2], own) : IDENT, bob = .012 * beat * moving;
    for (let s = 0; s < 2; s++) {
      const e = s ? 1 : -1, clav = 5 + s * 4, o = s ? 17 : 11, h = this.hand[s], arms = .055 * moving * (1 + run) * (s ? -swing : swing); let G, D;
      if (s && this.k.left === 'both') { G = add(this.gripR, this.dirR, .30); D = this.dirR; } else { G = add(mid, go(turnW, v3(c[o] + .003 * sin(t * 1.3 + s), c[o + 1] + bob + .003 * breath, c[o + 2] + arms))); D = unit(go(turnW, v3(c[o + 3], c[o + 4], c[o + 5]))); }
      if (!s && WEAPON[this.kind]) this.wield(dt, G, D, WEAPON[this.kind]); else { G[1] = max(G[1], .045); if (s && this.k.net) { G = add(G, go(R[2], v3(.035, 0, .01))); G[1] = max(G[1], .15); } }
      const board = s && shieldOf(this.kind); if (board) { const k = clamp((G[1] - .03) / board.h, .05, 1); if (k < 1) { const y = max(D[1], sqrt(1 - k * k)), l = hypot(D[0], D[2]) || 1, f = sqrt(1 - y * y) / l; D[0] *= f; D[1] = y; D[2] *= f; } }      // a low shield leans back until its edge rests on the sand
      const from = add(mid, go(R[2], sub(man.at[clav + 1], man.at[2]))), way = unit(sub(G, from)); copy(R[clav], R[2]); rz(R[clav], e * (22 * max(0, way[1]) - 3)); ry(R[clav], -e * 12 * max(0, way[2])); p.hang(clav, 2); const A = p.hang(clav + 1, clav), out = c[23 + s], pole = go(R[2], v3(e * (.35 + out * .9), -1 + out * .75, -.55 + out * .1)); let fore = unit(sub(G, A));
      for (let k = 0; k < 2; k++) {
        if (s && this.k.left === 'shield') { const up = unit(off(v3(0, 1, -.02), D)), sx = cross(up, D); axes(h, up, v3(-D[0], -D[1], -D[2]), v3(-sx[0], -sx[1], -sx[2])); } else { const y = unit(off(v3(-fore[0] - pole[0] * .18, -fore[1] - pole[1] * .18, -fore[2] - pole[2] * .18), D)); if (s && this.k.net) { const top = clamp((G[1] - .125) / this.k.net, 0, 1); if (y[1] > top) { const l = hypot(y[0], y[2]) || 1, f = sqrt(1 - top * top) / l; y[0] = l > .02 ? y[0] * f : -f; y[1] = top; y[2] *= f; const z = unit(off(D, y)); for (let i = 0; i < 3; i++) D[i] = z[i]; } } axes(h, cross(y, D), y, D); }
        reach(A, sub(G, go(h, v3(-.012 * e, -GRIP, .002))), ARM1, ARM2, pole); if (JOINT[1] < .05 && !this.riding) reach(A, sub(G, go(h, v3(-.012 * e, -GRIP, .002))), ARM1, ARM2, v3(pole[0], 1.2, pole[2])); fore = unit(sub(END, JOINT));
      }
      const U = unit(sub(JOINT, A)), X = unit(cross(U, pole)), y1 = v3(-U[0], -U[1], -U[2]), y2 = v3(-fore[0], -fore[1], -fore[2]); hung(R[clav + 1], axes(SCR, X, y1, cross(X, y1)), e);
      const x2 = unit(off(X, y2)), hx = unit(off(v3(h[0], h[1], h[2]), y2)), tw = atan2(dot(cross(x2, hx), y2), dot(x2, hx)) * .5, z2 = cross(x2, y2), xt = v3(x2[0] * cos(tw) - z2[0] * sin(tw), x2[1] * cos(tw) - z2[1] * sin(tw), x2[2] * cos(tw) - z2[2] * sin(tw)); hung(R[clav + 2], axes(SCR, xt, y2, cross(xt, y2)), e); p.put(clav + 2, JOINT); p.put(clav + 3, END); hung(R[clav + 3], h, e);
      const g = add(END, go(h, v3(-.012 * e, -GRIP, .002))), keep = s ? this.gripL : this.gripR; for (let k = 0; k < 3; k++) { keep[k] = g[k]; if (!s) this.dirR[k] = D[k]; }
    }
    // the legs
    for (let i = 0; i < 2; i++) { const l = 13 + i * 3, e = i ? 1 : -1, hip = p.hang(l, 0), a = feet.f[i].turn, pl2 = lie > .5 ? v3(e * .25, 1, .2) : unit(add(v3(sin(a) + e * .10, .05, cos(a)), go(R[0], v3(e * .1, 0, 1)), .6)); reach(hip, ank[i], LEG1, LEG2, pl2); if (JOINT[1] < .055 && !this.riding) reach(hip, ank[i], LEG1, LEG2, v3(pl2[0], 1.5, pl2[2])); const U = unit(sub(JOINT, hip)), V = unit(sub(END, JOINT)), n = unit(cross(v3(-U[0], -U[1], -U[2]), pl2)), y1 = v3(-U[0], -U[1], -U[2]), y2 = v3(-V[0], -V[1], -V[2]); axes(R[l], n, y1, cross(n, y1)); axes(R[l + 1], n, y2, cross(n, y2)); p.put(l + 1, JOINT); p.put(l + 2, END); copy(R[l + 2], IDENT); ry(R[l + 2], a / RAD); rx(R[l + 2], tilt[i]); }
    p.place(this.x, floor + this.y, this.z, this.h, T);
  }
  /** where the grip of a hand (0 right, 1 left) or a joint is in the scene */
  spot(what, out) { if (typeof what === 'number') { const g = what ? this.gripL : this.gripR, T = this.tall, c = cos(this.h), s = sin(this.h); out[0] = this.x + (g[0] * c + g[2] * s) * T; out[1] = this.lift + g[1] * T; out[2] = this.z + (g[2] * c - g[0] * s) * T; return out; } const e = this.puppet.skeleton.bones[man.id[what]].matrixWorld.elements; out[0] = e[12]; out[1] = e[13]; out[2] = e[14]; return out; }
  get lift() { return this.puppet.skeleton.bones[0].matrixWorld.elements[13] - this.puppet.P[0][1] * this.tall; }
}
