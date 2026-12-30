// The farm's animals, barn and tractor. They stand, graze, look round and (the elk) wander, using the movements that came with the models.
import { models, outdoors } from './wild.js';
import { GAITS } from './prints.js';
import { part } from './look.js';
const LARGE = .052;                                                       // units per metre for the animals: a little larger than life, so they can be seen
/** barn: [x, z, turn, length]; tractor: [x, z, turn, length]; size: units per metre for the animals; cows, sheep, elk: [[x, z], ...]; dog: [x, z, turn] */
export function herd(group, d, { barn, tractor, cows, sheep, elk, dog, size: M = LARGE }) {
  const f = models('farm'); if (!f) return; const skin = outdoors(d.ctx), warm = outdoors(d.ctx, { userData: { warm: true } }), y = (x, z) => d.height(x, z), put = (o, x, z, turn, s) => { o.position.set(x, y(x, z), z); o.rotation.y = turn; o.scale.setScalar(s); group.add(o); return o; };
  if (barn) put(f.still('barn', skin), barn[0], barn[1], barn[2], barn[3]).position.y -= .02; if (tractor) put(f.still('tractor', skin), tractor[0], tractor[1], tractor[2], tractor[3] || .2);
  [group, d] = part(group, d, 'animals');
  const bodies = [], kind = (name, spots, clips, bodiesOf) => { for (let b = 0; b < Math.min(bodiesOf, spots.length); b++) { const a = f.moving(name, warm), s = a.metres * M; bodies.push({ a, clips, t: b * 2.3 + Math.random() * 4, clip: clips[b % clips.length], rate: .8 + Math.random() * .3 }); spots.forEach(([x, z, turn], i) => { if (i % bodiesOf === b) put(a.copy(), x, z, turn ?? (i * 2.4 + b) % 6.28, s * (.92 + (i * 37 % 10) / 60)); }); } };
  if (cows) kind('cow', cows, ['graze', 'stand'], 2); if (sheep) kind('sheep', sheep, ['all'], 2); if (dog) kind('dog', [dog], ['all'], 1);
  const walkers = (elk || []).map(([x, z], i) => { const a = f.moving('elk', warm), o = put(a.copy(), x, z, i * 2, a.metres * M * (1 - i * .08)); return { a, o, x, z, home: [x, z], h: i * 2, t: i * 3, clip: i ? 'graze' : 'stand', wait: 4 + i * 5 }; });
  let beat = 0; d.tickers.push(dt => { beat++; bodies.forEach((b, i) => { b.t += dt * b.rate; if ((beat + i) % 2 === 0) b.a.play(b.clip, b.t); });
    walkers.forEach((w, i) => { w.t += dt; w.wait -= dt; if (w.clip === 'walk') { const dx = w.goal[0] - w.x, dz = w.goal[1] - w.z, want = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(want - w.h), Math.cos(want - w.h)); w.h += turn * Math.min(1, dt * 1.6); const s = .062 * dt; w.x += Math.sin(w.h) * s; w.z += Math.cos(w.h) * s; w.o.position.set(w.x, y(w.x, w.z), w.z); w.o.rotation.y = w.h; d.prints?.walk('elk' + i, w.x, w.z, Math.PI / 2 - w.h, GAITS.deer, M); if (Math.hypot(dx, dz) < .05 || w.wait < 0) { w.clip = Math.random() < .7 ? 'graze' : 'stand'; w.t = 0; w.wait = 8 + Math.random() * 14; } } else if (w.wait < 0) { w.clip = 'walk'; w.t = 0; w.wait = 16; const a = Math.random() * 6.28, r = .15 + Math.random() * .4; w.goal = [w.home[0] + Math.cos(a) * r, w.home[1] + Math.sin(a) * r]; } if (w.clip === 'walk' || (beat + i) % 2 === 0) w.a.play(w.clip, w.t); }); });
}
