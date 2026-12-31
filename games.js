// The programme of the arena: one event at a time. Everybody comes in through a gate, does what he came for, and goes out through a gate, and the sand is empty before the next event.
//   const show = games(group, d, { team, light });   and then show.tick(dt) every frame.
// Each event is a small script (a generator): it gives back the number of seconds to wait, or a test that must come true before it goes on.
// For the stands, d.games = { name, heat, at: [x, z] }: what is on, how exciting it is (0 to 1), and where to look.
import { clamp } from './diorama.js';
import { sight, plume } from './world.js';
import { Fighter, flesh, haveFighters } from './fighters.js';
import { Lion, haveLions } from './lions.js';
import { Chariot, FLOOR } from './horses.js';
import { lerp, TAU } from './joints.js';

const { sin, cos, PI, min, max, abs, hypot, atan2, exp, random: dice } = Math;
const A = 3.9, B = 2.35, ZC = .62, F = .34, M = .2;                       // half the length and width of the sand, its middle, its height; one metre
const WALK = 1.35 * M, JOG = 2.6 * M;
const HERALD = [.2, 2.75, -2.7];                                          // he calls from the top of the stands, so that his words do not hide the sand
const BOX = [0, ZC - B - .3];                                             // where the emperor sits

const gate = u => { const x = cos(u) * A, z = ZC + sin(u) * B, l = hypot(cos(u) / A, sin(u) / B), nx = cos(u) / A / l, nz = sin(u) / B / l; return { out: [x + nx * .42, z + nz * .42], mouth: [x, z], inn: [x - nx * .34, z - nz * .34], nx, nz, h: atan2(-nx, -nz) }; };
const GATES = { west: { ...gate(PI), wide: true }, east: { ...gate(0), wide: true }, left: gate(-PI / 2 - .62), right: gate(-PI / 2 + .62) };
const rho = (x, z) => hypot(x / A, (z - ZC) / B), turnOf = a => atan2(sin(a), cos(a));
/** a spot on the sand no nearer to the wall than r allows */
const inside = (x, z, r = .86) => { const q = rho(x, z); return q > r ? [x * r / q, ZC + (z - ZC) * r / q] : [x, z]; };

// ---- who takes part
const RED = [.33, .05, .035], BLUE = [.05, .10, .20], GOLD = [.42, .27, .07], GREEN = [.05, .16, .09], SEA = [.05, .13, .19], RUST = [.30, .15, .065], OLIVE = [.17, .17, .07], WHITE = [.62, .57, .46];
const CAST = {
  murmillo: { kind: 'murmillo', tone: 0, cloth: RED, tall: .352, name: 'Murmillo', fact: 'He fights behind a shield 1.05 m high. His helmet has a crest like the fin of a fish.' },
  secutor: { kind: 'secutor', tone: 1, cloth: BLUE, tall: .348, name: 'Secutor', fact: 'The pursuer. His helmet is smooth so that a net slides off, but he sees and breathes badly in it.' },
  thraex: { kind: 'thraex', tone: 2, cloth: GOLD, tall: .338, name: 'Thraex', fact: 'His curved sword reaches round the edge of a shield.' },
  hoplo: { kind: 'hoplo', tone: 0, cloth: GREEN, tall: .345, name: 'Hoplomachus', fact: 'Dressed like an old Greek soldier, with a long spear and a small round shield.' },
  net: { kind: 'net', tone: 1, hair: 0, cloth: SEA, tall: .350, name: 'Retiarius', fact: 'He has a net and a trident and hardly any armor, so he has to be quick.' },
  judge: { kind: 'judge', tone: 4, hair: 1, cloth: WHITE, tall: .344, name: 'Referee', fact: 'The summa rudis was often a retired gladiator. His staff stopped the fight.' },
  hunterA: { kind: 'hunter', tone: 2, hair: 2, cloth: RUST, tall: .345, name: 'Beast fighter', fact: 'The bar on his spear keeps the animal away from him.' },
  hunterB: { kind: 'hunter', tone: 0, hair: 1, cloth: OLIVE, tall: .352, name: 'Beast fighter', fact: 'Venatores trained for the hunts and never fought other gladiators.' },
  hunterC: { kind: 'hunter', tone: 3, hair: 2, cloth: SEA, tall: .347, name: 'Beast fighter', fact: 'Many of the best hunters came from North Africa, like the lions.' },
  giant: { kind: 'giant', tone: 0, hair: 1, cloth: RED, tall: .54, name: 'The giant', fact: 'Emperors did collect very tall men for the games. At 2.7 m this one has been improved by rumor.' },
  driver0: { kind: 'driver', tone: 0, cloth: RED, tall: .328, name: 'Driver of the Reds', fact: 'Drivers were small and light. Some became richer than senators.' },
  driver1: { kind: 'driver', tone: 1, cloth: WHITE, tall: .326, name: 'Driver of the Whites', fact: 'The leather straps protect his ribs if the car turns over.' },
  driver2: { kind: 'driver', tone: 2, cloth: GREEN, tall: .33, name: 'Driver of the Greens', fact: 'The Greens and the Blues later had the loudest fans of all.' },
};
const CARRY = { net: 'shoulder', giant: 'lug', hunter: 'port', hoplo: 'bear', judge: 'staff', driver: 'stand' };   // how each kind holds his things on the way
// what each kind can do: [wind up, strike], the answer to a blow, and how far away he keeps
const STYLE = {
  murmillo: { blows: [['draw', 'thrust'], ['raise', 'cut']], saves: ['block', 'block', 'duck'], reach: .30 },
  secutor: { blows: [['draw', 'thrust'], ['draw', 'thrust'], ['raise', 'cut']], saves: ['block', 'duck'], reach: .30 },
  thraex: { blows: [['raise', 'cut'], ['draw', 'cut']], saves: ['block', 'lean'], reach: .29 },
  hoplo: { blows: [['draw', 'jab'], ['spear', 'jab']], saves: ['block', 'lean'], reach: .40 },
  net: { blows: [['whirl', 'cast'], ['net', 'stab'], ['net', 'stab']], saves: ['lean', 'duck'], reach: .39 },
};
const any = l => l[dice() * l.length | 0];

/** the race track: straights and half circles. s runs along the inside line from in front of the emperor, to the left; d is how far outside that line. All curves stay parallel */
const S = 1.37, R0 = 1.14, LAP = 4 * S + TAU * R0, LANE = .37;
function track(s, d, out) {
  s = ((s % LAP) + LAP) % LAP; const r = R0 + d, arc = PI * R0; let x, z, h, bend = 0;
  if (s < S) { x = -s; z = -r; h = -PI / 2; } else if (s < S + arc) { const a = (s - S) / R0; x = -S - sin(a) * r; z = -cos(a) * r; h = -PI / 2 + a; bend = 1; } else if (s < 3 * S + arc) { x = -S + (s - S - arc); z = r; h = PI / 2; } else if (s < 3 * S + 2 * arc) { const a = (s - 3 * S - arc) / R0; x = S + sin(a) * r; z = cos(a) * r; h = PI / 2 + a; bend = 1; } else { x = S - (s - 3 * S - 2 * arc); z = -r; h = -PI / 2; }
  out[0] = x; out[1] = ZC + z; out[2] = h; out[3] = bend ? 1 + d / R0 : 1; return out;
}
/** a smooth way from one point and direction to another, as points with the length so far */
function way(p, hp, q, hq, pull = 1.4) { const n = 60, l = [], a = [p[0] + sin(hp) * pull, p[1] + cos(hp) * pull], b = [q[0] - sin(hq) * pull, q[1] - cos(hq) * pull]; let far = 0; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, c = [0, 1].map(k => u * u * u * p[k] + 3 * u * u * t * a[k] + 3 * u * t * t * b[k] + t * t * t * q[k]); if (i) far += hypot(c[0] - l[i - 1][0], c[1] - l[i - 1][1]); l.push([c[0], c[1], far]); } l.long = far; return l; }
/** a road made of two, one after the other */
const joined = (a, b) => { const l = [...a, ...b.slice(1).map(([x, z, far]) => [x, z, a.long + far])]; l.long = a.long + b.long; return l; }, straight = (p, q) => { const h = atan2(q[0] - p[0], q[1] - p[1]); return way(p, h, q, h, hypot(q[0] - p[0], q[1] - p[1]) / 3); };
const CLEAR = 3.16;                                                       // when the horses are here, coming in, the tail of the car is past the wall: until then they go straight
function along(l, s, out) { let i = 1; while (i < l.length - 1 && l[i][2] < s) i++; const a = l[i - 1], b = l[i], f = (s - a[2]) / (b[2] - a[2] || 1); out[0] = lerp(a[0], b[0], f); out[1] = lerp(a[1], b[1], f); out[2] = atan2(b[0] - a[0], b[1] - a[1]); return out; }

export function games(group, d, { team = null, light = null } = {}) {
  const T = d.T, q = d.ctx.quality, state = d.games = { name: '', heat: .1, at: [0, ZC] }, men = {}, lions = {}, cars = [], pairs = [], later = [], on = new Set(), all = []; if (!haveFighters()) return null;
  const skin = flesh(T, light), dress = m => light ? light(m) : m; let base = .1, bump = 0, script = null, waits = 0, now = -1, round = 0, wanted = null, building = 0, held = null, said = null, skipped = false, clearing = false;

  // ---- making people, one at a time, so that the picture never stops for long
  const label = (o, high, big) => { o.here = [0, 0]; o.high = high; o.q = { live: false, car: true, big, pos: new T.Vector3(), name: o.name, fact: o.fact }; (d.cars ||= []).push(o.q); all.push(o); return o; };
  const make = id => {
    if (CAST[id]) { const c = CAST[id], f = men[id] = new Fighter(T, group, skin, c); f.leave(); f.wide = c.kind === 'giant' ? .15 : .078; f.home = CARRY[c.kind] || 'march'; label(f, c.tall * .7, c.kind === 'giant' ? .8 : .45); }
    else if (/lion/.test(id)) { const he = id === 'lion', l = lions[id] = new Lion(T, group, { kind: id, unit: M, light: q.pick(1, 0, 0) === 1, dress: light || undefined, name: he ? 'Lion' : 'Lioness', fact: he ? 'He is 1.2 m high at the shoulder. Lions were shipped from North Africa for the hunts.' : 'She does most of the hunting in the wild, and jumps further than he does.' }); l.leave(); l.wide = .085; l.beast = true; label(l, .16, .6); }
    else { const i = +id.slice(3), c = cars[i] = new Chariot(d, group, team, { colour: [0x8f2a20, 0xd9d2c0, 0x2c6440][i], coat: i, dress }); c.i = i; c.at4 = [0, 0, 0, 1]; c.hands = [[0, 0, 0], [0, 0, 0]]; c.name = ['The Reds', 'The Whites', 'The Greens'][i]; const dust = c.dust = new T.Group(); group.add(dust); plume(dust, d, { at: [0, 0, 0], n: 70, up: .15, wide: .34, size: .16, speed: .8, color: [.78, .62, .42], alpha: .2, drift: .1, ring: .1, on: () => c.on && c.v > .3 && (d.ctx.world.rainfall || 0) < .15 ? min(1, c.v) : 0 }); c.fact = 'Teams were named by color. Chariot races were normally held in a circus, a much longer track, not in an arena.'; label(c, .2, .9); }
  };
  const have = id => men[id] || lions[id] || (/^car/.test(id) && cars[+id.slice(3)]);
  const cast = ids => { wanted = ids; return () => ids.every(have); };

  // ---- small helps for the scripts
  const roar = v => { bump = max(bump, v); }, soon = (t, fn) => later.push([t, fn]), say = (text, who = 'Herald') => { const t = d.ctx.talk; if (!t) return; if (said) t.end(said); said = t.say(() => HERALD, text, { who, tone: '#c99a3f', ms: 6500 }); };
  const enter = (f, side, { lag = 0, to = null, speed = WALK, pose, off = 0 } = {}) => { const g = GATES[side]; on.add(f); f.coming = true; f.going = false; soon(lag, () => { if (!f.coming) return; const x = g.out[0] - g.nz * off, z = g.out[1] + g.nx * off; f.enter(x, z, g.h, pose || (f.tall > .5 ? 'stoop' : f.home)); f.coming = false; if (f.tall > .5) soon(3.0, () => { if (f.base === 'stoop') f.base = f.home; }); f.walk([[g.inn[0] - g.nz * off, g.inn[1] + g.nx * off, .3], ...(to || [])], speed); }); return f; };
  const leave = (f, side, speed = WALK, way_ = []) => { if (f.coming) { f.coming = false; on.delete(f); return; } const g = GATES[side], big = f.tall > .5 && !f.beast; f.look = null; f.going = true; if (!f.beast) f.base = f.home; else Object.assign(f.want, { crouch: 0, roar: 0, rear: 0, lie: 0 }); f.walk(hypot(f.x - g.mouth[0], f.z - g.mouth[1]) < .32 ? [g.out] : [...way_, [g.inn[0], g.inn[1], .3], g.out], speed); if (big) f.duck = true; };
  const still = (...l) => () => l.every(f => !f.coming && f.there), empty = () => on.size === 0, idle = (...l) => () => l.every(f => !f.busy);
  /** goes to a moving mark while he faces somebody */
  const mark = (f, x, z, speed) => { const s = f.slot ||= [0, 0]; s[0] = x; s[1] = z; const far = hypot(x - f.x, z - f.z); f.speed = speed; if (far > .035) { if (!f.path) f.path = [s]; } else f.path = null; };
  const push = (f, v, t, from) => { f.shove = t; f.shoveX = f.x - from.x; f.shoveZ = f.z - from.z; const l = hypot(f.shoveX, f.shoveZ) || 1; f.shoveX *= v / l; f.shoveZ *= v / l; };
  const pair = (a, b, x, z) => { const p = { a, b, x, z, w: atan2(a.z - b.z, a.x - b.x), dir: 1, r: 0, off: false }; a.base = a.k.guard; b.base = b.k.guard; a.look = b.here; b.look = a.here; pairs.push(p); return p; };
  /** one blow. end: 'save' (stopped or dodged), 'stagger' or 'fall' */
  const blow = (a, b, end = 'save') => {
    const s = STYLE[a.kind], [wind, hit] = any(s.blows), g = a.base; a.act([wind, 9, .34], [hit, 17, .30], [g, 7, .25]); soon(.30, () => push(a, -.42, .20, b)); soon(.74, () => push(a, .26, .26, b));
    if (end === 'save') { const save = any(STYLE[b.kind].saves); b.act([b.base, 8, .22], [save, 14, .48]); if (save !== 'block') soon(.28, () => push(b, .30, .22, a)); roar(.45); }
    else if (end === 'stagger') { b.act([b.base, 8, .30], ['reel', 12, .5]); soon(.34, () => push(b, .42, .30, a)); roar(.62); } else { fall(b, a, .32, 60); roar(1); }
  };
  /** goes down on his back; gets up by himself after `long` seconds */
  const fall = (f, from, lag = 0, long = 2.6) => { f.act([f.base, 8, .05 + lag], ['reel', 13, .24], ['drop', 10, .42], ['down', 9, long], ['sit', 4.5, .9], ['kneel', 4.5, .8]); soon(lag + .06, () => { if (from) push(f, .55, .55, from); }); soon(lag + .62, () => { puff(f.x, f.z); }); };
  const rise = f => { f.act(['sit', 4.5, .95], ['kneel', 4.5, .8]); };
  const watch = (...l) => { held = l; };
  /** everybody turns to the emperor, then to the people, and greets */
  function* honour(l, pose = 'salute') { for (const f of l) { f.look = BOX; f.base = f.home; } yield 1.1; for (const f of l) f.act([pose, 6, 1.7]); roar(.6); yield 2.0; for (const f of l) f.look = [f.x * .8, 4]; yield 1.2; for (const f of l) f.act([pose, 6, 1.6]); roar(.8); yield 1.9; for (const f of l) f.look = null; }

  // ---- the events
  const DUELS = [['net', 'secutor', 'Net man against pursuer', 'The favorite match for two hundred years.'], ['murmillo', 'thraex', 'Big shield against curved sword', 'The most popular match of all.'], ['hoplo', 'murmillo', 'Spear against sword', 'Greek against Roman.']];
  const EVENTS = [
    { name: 'The opening parade', short: 'Parade', *play() {
      const L = ['murmillo', 'hoplo', 'hunterA', 'net'], R = ['secutor', 'thraex', 'hunterB', 'hunterC'], lead = 'judge'; base = .3; yield cast([lead, ...L, ...R, 'giant']); const l = L.map(id => men[id]), r = R.map(id => men[id]), g = men.giant, j = men[lead], z = -.42; say('The games begin. Everybody greets the emperor.');
      watch(...l, ...r, g, j); l.forEach((f, i) => enter(f, 'west', { lag: 1.3 + i * 1.25, to: [[-2.6, 1.55], [-1.5, 1.95], [-.55 - i * .1, 1.6], [-.34 * (i + 1), z + .5], [-.34 * (i + 1), z]] })); r.forEach((f, i) => enter(f, 'east', { lag: 1.3 + i * 1.25, to: [[2.6, 1.55], [1.5, 1.95], [.55 + i * .1, 1.6], [.34 * (i + 1), z + .5], [.34 * (i + 1), z]] }));
      enter(j, 'left', { lag: 8, to: [[-1.3, -.75], [.17, -.86]] }); enter(g, 'east', { lag: 9, speed: WALK * 1.15, to: [[1.75, .6], [.6, .75], [0, .12]] }); yield 4; roar(.6); yield still(...l, ...r, g, j); for (const f of [...l, ...r, g, j]) f.look = BOX; yield 1; yield* honour([...l, ...r, g, j], 'hail'); yield .5;
      leave(j, 'left'); l.forEach((f, i) => soon((3 - i) * 1.0, () => leave(f, 'left'))); r.forEach((f, i) => soon((3 - i) * 1.0, () => leave(f, 'right'))); soon(1.5, () => leave(g, 'east', WALK * 1.15));
    } },
    { name: 'The duel', short: 'Duel', title: () => DUELS[round % 3][2], *play() {
      const [ia, ib, name, about] = DUELS[round % 3]; base = .28; yield cast([ia, ib, 'judge']); const a = men[ia], b = men[ib], j = men.judge; say(`${name}. ${about}`); watch(a, b, j); enter(j, 'left', { to: [[-.6, -.2], [0, .2]] }); enter(a, 'west', { lag: .8, to: [[-1.6, .7], [-.4, .72]] }); enter(b, 'east', { lag: .8, to: [[1.6, .7], [.4, .72]] }); yield still(a, b, j); yield* honour([a, b]);
      j.look = [0, .7]; a.look = b.here; b.look = a.here; a.base = a.k.guard; b.base = b.k.guard; yield .7; j.act(['part', 7, .8]); yield .9; const p = pair(a, b, 0, .74); watch(a, b); p.judge = j; let who = dice() < .5, last = null;
      for (let i = 0, n = 6 + (dice() * 3 | 0); i < n; i++) { yield .9 + dice() * 1.0; if (dice() < .3) p.dir *= -1; who = dice() < .65 ? !who : who; const [x, y] = who ? [a, b] : [b, a]; blow(x, y, dice() < .18 ? 'stagger' : 'save'); base = min(.5, base + .025); if (dice() < .35) { yield .95; blow(y, x); } yield .9; last = x; }
      const [w, l] = last === a ? [a, b] : [b, a]; yield .4; p.off = true; blow(w, l, 'fall'); yield 1.5; j.act(['part', 8, 1.6]); w.base = w.home; push(w, .3, .5, l); yield 1.4; roar(1); w.look = [w.x, 4]; w.act(['win', 6, 2.6]); say(`${w.name} wins, and ${l.name} is spared.`); yield 2.9; pairs.length = 0; rise(l); yield idle(l); l.base = l.home; w.look = l.here; roar(.7); yield 1; yield* honour([w, l]); leave(w, 'left'); leave(l, 'right'); soon(1.2, () => leave(j, 'left'));
    } },
    { name: 'The lion hunt', short: 'Lion hunt', ok: haveLions, *play() {
      base = .4; yield cast(['hunterA', 'hunterB', 'hunterC', 'lion', 'lioness']); const H = [men.hunterA, men.hunterB, men.hunterC], he = lions.lion, she = lions.lioness, C = [-.1, .72], post = i => [C[0] + sin(i * TAU / 3 + .3) * .24, C[1] + cos(i * TAU / 3 + .3) * .24]; say('The lion hunt. Three men with spears, two lions from Africa.'); watch(...H);
      H.forEach((f, i) => enter(f, 'west', { lag: i * .95, speed: JOG, to: [post([2, 1, 0][i])] })); yield still(...H); H.forEach((f, i) => { const p = post([2, 1, 0][i]); f.post = p; f.base = 'boar'; f.look = [p[0] * 3 - C[0] * 2, p[1] * 3 - C[1] * 2]; }); yield .8;
      enter(he, 'left', { speed: 1.3 * M }); enter(she, 'right', { lag: 1.6, speed: 1.5 * M }); roar(.8); watch(...H, he, she); yield 2.5; const done = [0, 0], work = [prowl(he, H, C, 2, 1), prowl(she, H, C, 3, 1)].map(g => ({ g, t: 0 }));
      for (let t = 0; t < 70 && done.some(v => !v); t += .1) { yield .1; work.forEach((w, i) => { if (done[i] || (w.t -= .1) > 0) return; const r = w.g.next(); if (r.done) done[i] = 1; else w.t = r.value; }); for (const f of H) { if (f.busy) continue; const c = hypot(he.x - f.x, he.z - f.z) < hypot(she.x - f.x, she.z - f.z) ? he : she; f.look = c.here; mark(f, f.post[0], f.post[1], WALK); } }
      yield idle(...H); he.look = she.look = null; H.forEach(f => f.act(['plant', 7, 1.6])); say('The lions have had enough. Nobody is hurt.'); roar(.9); leave(he, 'left', 2.6 * M); leave(she, 'right', 2.8 * M); yield () => !on.has(he) && !on.has(she); H.forEach((f, i) => { f.path = null; f.look = [f.x * 2, 4]; }); yield .8; H.forEach(f => f.act(['win', 6, 2.4])); roar(1); yield 2.8; H.forEach((f, i) => soon(i * .9, () => leave(f, 'west', JOG)));
    } },
    { name: 'The chariot race', short: 'Chariot race', ok: () => !!team, *play() {
      base = .4; yield cast(['car0', 'car1', 'car2', 'driver0', 'driver1', 'driver2']); say('The chariot race. Three teams, three laps.'); line.visible = true; const order = [0, 1, 2].sort(() => dice() - .5); watch(...cars);
      cars.forEach((c, i) => { const slot = order.indexOf(i); c.lane = slot * LANE; c.s = -.05; c.free = false; c.laps = 0; c.goal = 0; track(c.s, c.lane, c.at4); const g = GATES.east; c.road = joined(straight([g.mouth[0] + 1.0, ZC], [CLEAR, ZC]), way([CLEAR, ZC], g.h, [c.at4[0] + .42, c.at4[1]], c.at4[2], 1.15)); c.road = joined(c.road, straight([c.at4[0] + .42, c.at4[1]], c.at4)); c.hurry = false; c.gone = -slot * 2; c.along = 0; c.where = 0; c.slip = 0; c.turned = g.h; c.place(c.road[0][0], c.road[0][1], g.h); c.rider = men['driver' + i]; c.rider.enter(c.x, c.z, c.h, 'drive'); c.rider.riding = true; c.show(true); c.veil(true); on.add(c); on.add(c.rider); c.mode = 'come'; }); yield () => cars.every(c => c.mode === 'wait'); yield 1.6; roar(.7); for (const c of cars) c.rider.act(['urge', 9, .8]); yield .7;
      cars.forEach(c => { c.mode = 'race'; c.form = 1 + dice() * .05; c.mood = dice() * 9; }); base = .55; yield 3; watch(cars[0]); yield () => { const f = cars.reduce((a, c) => c.s > a.s ? c : a); held[0] = f; if (f.s > LAP * 2.2) base = .75; return f.s >= LAP * 3; }; const win = held[0]; roar(1); base = .5; say(`${win.name} win!`); cars.forEach(c => { c.mode = 'ease'; }); yield 1.2; win.rider.act(['win', 6, 3]);
      yield () => cars.every(c => c.mode === 'out' || c.mode === 'gone' || (c.v < .9 && (c.mode = 'home'))); yield () => cars.every(c => c.mode === 'gone');
    } },
    { name: 'The giant', short: 'The giant', *play() {
      base = .35; yield cast(['giant', 'hoplo', 'secutor', 'net']); const g = men.giant, L = [men.secutor, men.hoplo, men.net]; say('The giant. Three against one, and it may not be enough.'); watch(g, ...L); L.forEach((f, i) => enter(f, 'west', { lag: i * 1.0, to: [[-1.7, .75 + (i - 1) * .1], [-.75, .62 + (i - 1) * .34]] })); enter(g, 'east', { lag: 3, speed: WALK * 1.15, to: [[1.7, .6], [.55, .66]] }); yield still(...L, g); roar(.7); g.look = [g.x, 4]; yield 1; g.act(['win', 5, 1.6]); roar(.8); yield 2; g.base = 'loom'; L.forEach(f => { f.base = f.k.guard; f.look = g.here; }); g.look = L[0].here; yield .8;
      const ring = { g, L, a: PI, dir: 1, r: .56 }; brawl = ring; const n = 7 + (dice() * 3 | 0); let hits = 0;
      for (let i = 0; i < n; i++) {
        yield .7 + dice() * .8; const up = L.filter(f => !f.busy); if (!up.length) continue; const f = any(up); g.look = f.here;
        if (dice() < .38) { const s = any(STYLE[f.kind].blows); f.act([s[0], 9, .34], [s[1], 16, .3]); soon(.26, () => push(f, -.6, .28, g)); soon(.8, () => push(f, .5, .3, g)); g.act(['loom', 8, .3], ['reel', 9, .45]); soon(.36, () => push(g, .2, .3, f)); roar(.6); yield 1; }
        else { yield .5; const over = dice() < .5, hit = hits < 4 && dice() < .55; g.act(...(over ? [['heave', 6, .62], ['smash', 14, .5]] : [['wide', 6, .6], ['swipe', 12, .5]])); soon(.5, () => push(g, -.35, .3, f)); if (over) soon(.78, () => puff(g.x + sin(g.h) * .3, g.z + cos(g.h) * .3)); if (hit) { hits++; fall(f, g, .62, 1.8); soon(.7, () => push(f, .95, .6, g)); soon(.75, () => roar(.95)); } else { f.act([f.base, 9, .4], [over ? 'lean' : 'duck', 13, .6]); soon(.45, () => push(f, .55, .35, g)); roar(.55); } yield 1.5; }
      }
      yield idle(...L); base = .6; const net = men.net; g.look = net.here; net.act(['whirl', 8, .7], ['cast', 15, .7]); soon(.5, () => push(net, -.5, .35, g)); yield .85; g.act(['reel', 8, .7], ['stoop', 6, .8], ['bow', 5, 4.2]); roar(.9); for (const f of L) if (f !== net) f.act([f.base, 8, .3], [f.kind === 'hoplo' ? 'jab' : 'thrust', 14, .5]); yield 2.0; puff(g.x, g.z); roar(1); say('The giant gives up. The three have won.'); L.forEach(f => { f.base = f.home; f.look = [f.x, 4]; }); yield .6; L.forEach(f => f.act(['win', 6, 2.4])); yield 2.8; brawl = null; yield idle(g); g.base = g.home; yield 1; yield* honour([g, ...L]); L.forEach((f, i) => soon(i * .9, () => leave(f, 'west'))); soon(3, () => leave(g, 'east', WALK * 1.15));
    } },
  ];
  let brawl = null;

  /** what a lion does: walks round, creeps nearer, roars or jumps past a spear, and tries again */
  function* prowl(l, H, C, jumps, dir) {
    while (l.coming || l.path) yield .2; let a = atan2(l.x - C[0], l.z - C[1]);
    for (let n = 0; n < jumps; n++) {
      l.look = null; l.want.crouch = .25; const arc = [], long = 1.5 + dice() * 1.1; for (let k = 1; k <= 7; k++) { const b = a + dir * long * k / 7; arc.push(inside(C[0] + sin(b) * 1.12, C[1] + cos(b) * .98, .82)); } a += dir * long; l.walk(arc, 1.35 * M); while (l.path) yield .2;
      const f = H.filter(v => !v.busy).sort((u, v) => hypot(u.x - l.x, u.z - l.z) - hypot(v.x - l.x, v.z - l.z))[0]; if (!f) { yield .5; continue; } l.look = f.here; yield .5;
      if (l.kind === 'lioness' && (n === 1 || dice() < .3)) { l.want.crouch = 0; l.want.roar = 1; roar(.7); yield 1.7; l.want.roar = 0; yield .4; }
      l.want.crouch = 1; const far = hypot(f.x - l.x, f.z - l.z), k = max(0, 1 - .64 / far); if (k > .05) { l.walk([[lerp(l.x, f.x, k), lerp(l.z, f.z, k)]], .6 * M); while (l.path) yield .2; } yield .7; if (f.busy) { l.want.crouch = .2; yield .5; n--; if ((l.tries = (l.tries || 0) + 1) > 6) return; continue; }
      const dx = f.x - l.x, dz = f.z - l.z, e = hypot(dx, dz) || 1, land = s => inside(f.x + dx / e * .56 - dz / e * s * .36, f.z + dz / e * .56 + dx / e * s * .36, .84), room = s => { const [x, z] = land(s); let m = 9; for (const o of [...H, ...Object.values(lions)]) if (o !== f && o !== l && o.on) for (let t = .3; t <= 1; t += .1) m = min(m, hypot(lerp(l.x, x, t) - o.x, lerp(l.z, z, t) - o.z)); return m; }, side = room(1) > room(-1) ? 1 : -1, px = -dz / e * side, pz = dx / e * side, [X, Z] = land(side), down = l.kind === 'lion' && n === jumps - 1;
      f.act(['boar', 9, .12], ['plant', 14, .7]); l.want.crouch = 0; l.spring(X, Z, .62, .15); soon(.10, () => push(f, .5, .34, { x: f.x + px, z: f.z + pz })); roar(.95); if (down) soon(.35, () => fall(f, l, 0, 1.7)); yield .7; puff(X, Z); a = atan2(l.x - C[0], l.z - C[1]); l.look = f.here; yield .45; if (dice() < .6 && !down) { l.swipe(); roar(.7); yield .7; } if (down) { for (const o of H) if (o !== f && !o.busy) { o.look = l.here; o.act(['boar', 8, .2], ['jab', 13, .4], ['boar', 8, .3], ['jab', 13, .4]); } l.want.crouch = .7; yield 1.2; l.want.crouch = .2; } l.look = null;
    } l.look = null; l.want.crouch = 0;
  }

  // ---- the chariots: along a road, round the track, and home again
  const P = [0, 0, 0, 1], ahead = (a, b) => a.s - b.s, S1 = [0, 0, 0, 1], S2 = [0, 0, 0, 1];
  /** the gate a car can leave by from where it is on the track: west from the far straight, east from the near one */
  const exit = s => { const t = ((s % LAP) + LAP) % LAP, half = LAP / 2; return t > LAP - S || t < .6 ? 'west' : t > half - S && t < half + .6 ? 'east' : null; };
  /** from where the horses are (P) in a curve to the middle of the gate, and straight out through it */
  const homeward = side => { const e = side === 'west' ? -1 : 1, h = e * PI / 2, far = GATES[side].mouth[0]; return joined(way([P[0], P[1]], P[2], [e * CLEAR, ZC], h, min(1.4, abs(e * CLEAR - P[0]) * .45)), straight([e * CLEAR, ZC], [far + e * 1.05, ZC])); };
  /** would a car on this road meet another one, if everybody goes on as he does now? */
  const free = (c, road) => {
    const gone = (o, t) => { const v = o.hurry ? 1.12 : .66; return v * t - (v - o.along) / 1.8 * (1 - exp(-t * 1.8)); }, spot = (o, t, back, out, fast) => { if (o.mode === 'out' || o.mode === 'come') { const w = o.where + (o.mode === 'out' ? gone(o, t) : max(o.along, .5) * t) - back; if (w > o.road.long) return false; along(o.road, max(0, w), out); } else track(o.s + (fast ? min(o.along * t + .4 * t * t, 1.15 * t) : o.along * t) - back, o.lane, out); return true; };
    for (const o of cars) { if (o === c || !o.on || o.veiled || o.mode === 'gone') continue; for (let t = 0; t < 8; t += .15) { const w = gone(c, t); if (w > road.long) break; for (const a of [-.1, .3, .62]) { if (w - a < 0 && a > 0) track(c.s + w - a, c.lane, S1); else along(road, max(0, w - a), S1); for (const b of [-.1, .3, .62]) for (const fast of c.hurry && !o.held && o.mode === 'home' ? [false, true] : [false]) if (spot(o, t, b, S2, fast) && hypot(S1[0] - S2[0], S1[1] - S2[1]) < .355) return false; } } }
    return true;
  };
  /** does another car stand or cross just in front of a car that is on its way out? Of two on their way out the one who left later gives way */
  const blocked = c => { for (let a = .3; a <= .3 + c.along * .55; a += .12) { along(c.road, c.where + a, S1); for (const o of cars) if (o !== c && o.on && !o.veiled && o.mode !== 'gone' && !(o.mode === 'out' && o.left > c.left)) for (const [x, z] of [[o.x, o.z], [o.hx, o.hz], [o.hx + sin(o.hh) * .2, o.hz + cos(o.hh) * .2]]) if (hypot(S1[0] - x, S1[1] - z) < .31) return true; } return false; };
  let leaving = 0;
  const race = dt => {
    for (const c of cars) {
      if (!c.on) continue; let v = c.along;
      if (c.mode === 'come') { if ((c.gone += dt) > 0 || c.where > 0) { if (!c.where) c.veil(false); const left = c.road.long - (c.where ||= 1e-4); v += (min(.62, .04 + left * .9) - v) * (1 - exp(-dt * 2)); c.where += v * dt; if (left < .012) { c.mode = 'wait'; c.where = 0; v = 0; } else along(c.road, c.where, P); } else { c.where = 0; along(c.road, 0, P); } if (c.mode !== 'come') track(c.s, c.lane, P); if (!c.where && c.mode === 'come') { c.place(P[0], P[1], P[2]); continue; } if (c.hurry && c.mode === 'come' && P[0] < CLEAR) { const road = homeward('west'); if (free(c, road)) { c.mode = 'out'; c.left = ++leaving; c.where = 0; c.road = road; } } }
      else if (c.mode === 'wait') { track(c.s, c.lane, P); v = 0; }
      else if (c.mode === 'race' || c.mode === 'ease' || c.mode === 'home') {
        // who is in the way: keep to the inside, go round a slower one, never into the space of another
        let lane = 0, top = c.mode === 'race' ? 1.22 * c.form * (1 + .07 * sin(clock * .37 + c.mood) + .04 * sin(clock * .9 + c.mood * 2)) : c.hurry ? c.held ? 0 : 1.15 : .8;
        if (c.mode === 'race') top *= 1 + .05 * clamp((max(...cars.map(o => o.s)) - c.s) / 2, 0, 1); for (const o of cars) { if (o === c || !o.on || o.mode === 'gone' || o.mode === 'out') continue; const gap = ahead(o, c), beside = abs(o.lane - c.lane) > LANE * .9; if (abs(gap) < 1.12 && o.lane < c.lane + (o.i < c.i ? .001 : -.001)) lane = max(lane, o.lane + LANE); if (gap > 0 && gap < 1.9 && !beside) { if (o.lane + LANE < LANE * 2.05 && gap > 1.0) lane = max(lane, o.lane + LANE); top = min(top, o.along + (gap - 1.02) * .8); } }
        lane = min(lane, LANE * 2); if (cars.some(o => o !== c && o.on && abs(ahead(o, c)) < 1.0 && abs(o.lane - lane) < LANE * .93 && abs(o.lane - lane) < abs(o.lane - c.lane))) lane = c.lane; const drift = clamp((lane - c.lane) * 1.6, -.14, .14) * min(1, v); c.slip = (c.slip || 0) + (drift - (c.slip || 0)) * (1 - exp(-dt * 3)); c.lane = max(0, c.lane + c.slip * dt);
        v += clamp(max(0, top) - v, (c.held ? -1 : -.45) * dt, (c.hurry ? .8 : .55) * dt); track(c.s, c.lane, P); c.s += v * dt / P[3]; track(c.s, c.lane, P); P[2] += atan2(c.slip * (v > .05 ? 1 : 0), max(v, .3)) * -1;
        if (c.mode === 'home') { const side = exit(c.s); if (side) { const road = homeward(side); if (free(c, road)) { c.mode = 'out'; c.left = ++leaving; c.where = 0; c.road = road; } } c.held = !!side && c.mode === 'home'; }
      } else if (c.mode === 'out') { if (blocked(c)) v = max(0, v - 1.6 * dt); else v += ((c.hurry ? 1.12 : .66) - v) * (1 - exp(-dt * 1.8)); c.where += v * dt; if (c.where >= c.road.long) { c.mode = 'gone'; c.show(false); c.rider.leave(); on.delete(c); on.delete(c.rider); c.along = 0; continue; } along(c.road, c.where, P); }
      if (c.turned === undefined || c.mode === 'come' && !c.where) c.turned = P[2]; c.turned += turnOf(P[2] - c.turned) * (1 - exp(-dt * 9)); c.along = v; c.drive(P[0], P[1], c.turned, dt); const f = c.rider, o = c.spot ||= [0, 0, 0]; c.at(-.022, 0, 0, o); f.x = o[0]; f.z = o[2]; f.h = c.h; f.y = FLOOR; f.base = c.mode === 'race' && sin(clock * .8 + c.i * 2) > .55 ? 'urge' : 'drive'; f.tick(dt, F); f.spot(1, c.hands[0]); c.hands[1][0] = c.hands[0][0]; c.hands[1][1] = c.hands[0][1]; c.hands[1][2] = c.hands[0][2]; c.draw(dt, F, c.hands); c.dust.position.set(c.x, F + .03, c.z);
    }
  };
  const line = (() => { const g = new T.PlaneGeometry(.035, LANE * 3 + .1, 1, 40).rotateX(-PI / 2), m = light ? light(new T.MeshStandardMaterial({ color: 0xece6d8, roughness: 1, transparent: true, opacity: .75, polygonOffset: true, polygonOffsetFactor: -2 })) : new T.MeshStandardMaterial({ color: 0xece6d8 }), o = new T.Mesh(g, m), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (.94 + .1 * sin(i * 2.7))); o.position.set(-.33, F + .004, ZC - R0 - LANE); o.receiveShadow = true; o.visible = false; group.add(o); return o; })();

  // ---- dust where somebody lands
  const cloud = new T.Group(); let dusty = 0; group.add(cloud); plume(cloud, d, { at: [0, 0, 0], n: 50, up: .10, wide: .3, size: .13, speed: 1.1, color: [.78, .62, .42], alpha: .22, drift: .05, ring: .08, on: () => dusty > 0 ? 1 : 0 }); const puff = (x, z) => { cloud.position.set(x, F + .02, z); dusty = .5; };

  // ---- the board by the front wall: what is on and what comes next. A tap goes on to the next event
  const board = { x: 1.62, z: 2.98 }, face = document.createElement('canvas'), ink = face.getContext('2d'), tex = new T.CanvasTexture(face); face.width = 512; face.height = 384; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; window.__wgTap = 0; window.__wgSole = .4; d.trash?.push(tex, { dispose: () => { delete window.__wgTap; delete window.__wgSole; } });   // no ring on the glass when somebody is tapped
  { const wood = m => light ? light(m) : m, g = new T.Group(), brown = wood(new T.MeshStandardMaterial({ color: 0x4a2c17, roughness: .85 })), plank = new T.Mesh(new T.BoxGeometry(.40, .30, .012), brown), paper = new T.Mesh(new T.PlaneGeometry(.372, .272), wood(new T.MeshStandardMaterial({ map: tex, roughness: .9 }))); plank.position.y = .33; paper.position.set(0, .33, .0066); for (const e of [-1, 1]) { const leg = new T.Mesh(new T.BoxGeometry(.016, .50, .016), brown); leg.position.set(e * .17, .25, -.012); leg.castShadow = true; g.add(leg); } plank.castShadow = true; g.add(plank, paper); g.position.set(board.x, F, board.z); g.rotation.set(-.42, .06, 0, 'YXZ'); group.add(g); board.g = g; }
  const title = i => EVENTS[i].title?.() || EVENTS[i].name, after = i => { for (let k = 1; k <= EVENTS.length; k++) { const j = (i + k) % EVENTS.length; if (!EVENTS[j].ok || EVENTS[j].ok()) return j; } return 0; };
  const paint = () => { const W = 512, n = clearing ? after(max(0, now)) : max(0, now); ink.fillStyle = '#e8dcc0'; ink.fillRect(0, 0, W, 384); ink.strokeStyle = '#8e2a1e'; ink.lineWidth = 10; ink.strokeRect(14, 14, W - 28, 356); ink.fillStyle = '#8e2a1e'; ink.textAlign = 'center'; ink.font = '700 40px Georgia, serif'; ink.fillText(clearing ? 'CLEARING THE SAND' : 'TODAY', W / 2, 74, W - 70); EVENTS.forEach((e, i) => { const y = 124 + i * 52, here = i === n; if (here) { ink.fillStyle = '#8e2a1e'; ink.fillRect(40, y - 36, W - 80, 48); } ink.fillStyle = here ? '#fff4dc' : '#3b2415'; ink.font = `${here ? 700 : 400} 34px Georgia, serif`; ink.fillText(e.short, W / 2, y); }); tex.needsUpdate = true; };
  sight(d, board.x, F + .4, board.z, 'Program', '', .5); Object.assign(d.cars.at(-1), { still: true, say: () => [clearing ? 'Now: the sand is being cleared.' : `Now: ${now < 0 ? 'getting ready' : title(now)}.`, `Next: ${EVENTS[after(max(0, now))].name.toLowerCase()}.`, clearing ? 'It starts as soon as everybody is out.' : 'Tap the board to go on to it.'], tap: () => next() });

  // ---- one after the other
  const begin = i => { now = i; skipped = clearing = false; const e = EVENTS[i]; state.name = title(i); script = e.play(); waits = 0; paint(); held = null; line.visible = false; };
  /** the event stops: everybody who is on the sand goes out by the nearest gate, those who lie there get up first */
  const clear = () => {
    script = null; wanted = null; brawl = null; pairs.length = 0; later.length = 0; base = .2; for (const f of [...on]) { if (cars.includes(f) || f.riding) continue; if (f.coming) { f.coming = false; if (!f.on) { on.delete(f); continue; } } const big = f.tall > .5 && !f.beast, g = Object.keys(GATES).filter(n => !big || GATES[n].wide).sort((a, b) => hypot(GATES[a].inn[0] - f.x, GATES[a].inn[1] - f.z) - hypot(GATES[b].inn[0] - f.x, GATES[b].inn[1] - f.z))[0]; if (f.beast) { leave(f, g, 3 * M); continue; } if (f.lying) { rise(f); soon(1.9, () => leave(f, g, JOG)); } else { f.queue = []; f.left = 0; leave(f, g, JOG); } }
    for (const c of cars) if (c.on) { c.hurry = true; if (c.mode === 'come' && !c.where) { c.mode = 'gone'; c.show(false); c.rider.leave(); on.delete(c); on.delete(c.rider); } else if (c.mode === 'come') continue; else if (c.mode !== 'out') c.mode = 'home'; }
  };
  /** a tap on the board. During an event it ends it; in the pause between two events it only makes the pause shorter; while the sand is being cleared it changes nothing */
  const next = () => { if (skipped || now < 0) return; if (!script && empty() && !later.length) { pause = min(pause, .3); return; } skipped = clearing = true; clear(); paint(); say(`The sand is being cleared. Next: ${EVENTS[after(now)].name.toLowerCase()}.`); };
  let clock = 0, pause = 1.5;
  const director = dt => {
    for (let i = later.length - 1; i >= 0; i--) if ((later[i][0] -= dt) <= 0) { const [, fn] = later.splice(i, 1)[0]; fn(); }
    if (wanted && ++building % 4 === 0) { const id = wanted.find(w => !have(w)); if (id) make(id); else wanted = null; }
    if (script) { if (typeof waits === 'function' ? !waits() : (waits -= dt) > 0) return; const r = script.next(); if (r.done) { script = null; base = .2; } else waits = r.value; return; }
    for (const c of cars) if (c.on && c.mode === 'wait') c.mode = 'home';
    if (!empty() || later.length) return; line.visible = false; if (now >= 0 && pause === 0) { pause = skipped ? .8 : 5; held = null; if (now === EVENTS.length - 1) round++; const n = EVENTS[after(now)]; state.name = ''; if (!skipped) say(`Next: ${n.name.toLowerCase()}.`); wanted = null; skipped = false; for (const c of cars) c.hurry = false; }
    if ((pause -= dt) > 0) return; pause = 0; begin(now < 0 ? 0 : after(now));
  };
  const tick = dt => {
    dt = min(dt, .05); clock += dt; dusty -= dt; director(dt);
    for (const p of pairs) { const { a, b } = p, want = max(STYLE[a.kind].reach, STYLE[b.kind].reach) + .03 + .04 * sin(clock * 1.3); p.r ||= hypot(a.x - b.x, a.z - b.z); p.r += (want - p.r) * min(1, dt * 1.5); if (!p.off) { p.t = (p.t || 0) + dt * p.dir * .32; p.w = PI + .95 * sin(p.t); p.x += (.25 * sin(clock * .13) - p.x) * dt * .2; const cw = cos(p.w) * p.r / 2, sw = sin(p.w) * p.r / 2; mark(a, p.x + cw, p.z + sw, WALK * 1.3); mark(b, p.x - cw, p.z - sw, WALK * 1.3); const j = p.judge, w = p.w + PI / 2; if (j) { mark(j, p.x + cos(w) * .5, p.z + sin(w) * .5, WALK * 1.2); j.look = [p.x, p.z]; } } else { a.path = b.path = null; } }
    if (brawl) { const { g, L } = brawl; brawl.a += dt * .16 * brawl.dir; if (dice() < dt * .12) brawl.dir *= -1; L.forEach((f, i) => { if (f.lying) return; const a = brawl.a + (1 - i) * 1.55; mark(f, clamp(g.x, -1.2, 1.2) + cos(a) * brawl.r, g.z + sin(a) * brawl.r * .95, WALK * 1.35); }); mark(g, .25 * sin(clock * .1), .66 + .1 * sin(clock * .17), WALK * .7); }
    // nobody walks through another
    let n = 0, X = 0, Z = 0; const crowd = tick.list ||= []; crowd.length = 0; for (const f of on) if (f.on && !f.riding && !cars.includes(f)) crowd.push(f); for (let i = 0; i < crowd.length; i++) for (let k = i + 1; k < crowd.length; k++) { const a = crowd[i], b = crowd[k]; if (a.leap || b.leap) continue; for (const s of a.beast ? ENDS : ONE) for (const t of b.beast ? ENDS : ONE) { const dx = a.x + sin(a.h) * s - b.x - sin(b.h) * t, dz = a.z + cos(a.h) * s - b.z - cos(b.h) * t, l = hypot(dx, dz) || 1e-3, over = a.wide + b.wide - l; if (over > 0) { const v = over * 5 / l, w = v * .4, X1 = dx * v - dz * w, Z1 = dz * v + dx * w; a.pushX += X1; a.pushZ += Z1; b.pushX -= X1; b.pushZ -= Z1; } } }
    for (const f of crowd) {
      f.others = crowd;
      if (f.shove > 0) { f.shove -= dt; f.pushX += f.shoveX; f.pushZ += f.shoveZ; } if (!f.going && !f.path) { const r = rho(f.x, f.z); if (r > .93 && r < 1.02) { f.pushX -= f.x * .1; f.pushZ -= (f.z - ZC) * .1; } }
      f.tick(dt, F); f.here[0] = f.x; f.here[1] = f.z; if (f.duck && rho(f.x, f.z) > .74) { f.base = 'stoop'; f.duck = false; } if (f.going && (f.there || rho(f.x, f.z) > 1.13)) { f.leave(); f.going = false; on.delete(f); }
    }
    race(dt); for (const o of all) { const live = o.on && !(o.riding); o.q.live = live; if (live) { o.q.pos.set(o.x, F + o.high, o.z); if (rho(o.x, o.z) > 1.03) o.q.live = false; } }
    for (const f of held || on) if (f.on) { X += f.x; Z += f.z; n++; } if (n) { state.at[0] += (X / n - state.at[0]) * min(1, dt * 3); state.at[1] += (Z / n - state.at[1]) * min(1, dt * 3); } bump = max(0, bump - dt * .22); state.heat += (clamp(max(base, bump), 0, 1) - state.heat) * min(1, dt * 3.5);
  };
  paint(); return { tick, next, state, men, lions, cars, on, events: EVENTS, begin: i => { clear(); for (const f of [...on]) { if (cars.includes(f)) { f.show(false); f.mode = 'gone'; } else f.leave(); on.delete(f); } later.length = 0; pause = 0; skipped = false; begin(i); }, get now() { return now; } };
}
const ENDS = [-.12, .01, .14], ONE = [0];
