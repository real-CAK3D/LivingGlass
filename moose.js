// Moose for the Maine lake: a bull, a cow and her calf, moved by their own real skeletons on the graphics card. bake_beasts.mjs --only=moose made models/moose.*; who modelled the animal is in README.md and on the page.
import { loadRig, pack } from './savanna.js';
const SKIN = { moose: { 0: { map: 'beast_moose0.jpg', rough: .62, both: true }, 1: { map: 'beast_moose1.jpg', tint: 0x96968c, rough: .88 } } }, sin = Math.sin, cos = Math.cos;
let ready = null, waiting = null;
export const loadMoose = T => waiting ||= loadRig(T, 'moose', SKIN).then(r => { ready = r; }).catch(e => { waiting = null; console.warn('No moose today:', e); });
export const mooseReady = () => !!ready;
/** herd: [{ x, y, z, h: which way it looks (0 is along +z), clip: stand, walk or graze, speed: metres a second, size, antlers }]. m: glass units per metre. Returns draw(dt) */
export function moose(group, d, herd, m) {
  const T = d.T, M = new T.Matrix4(), near = d.ctx.quality.pick(1.9, 4, 7), eye = d.ctx.camera?.position, packs = [true, false].map(a => { const n = herd.filter(q => !!q.antlers === a).length; return n ? pack(d, group, 'moose', n, ready, { skins: SKIN, only: a ? null : [1] }) : null; }), C = ready.rig.moose.clips;
  const frame = (clip, ph, mix) => { const c = C[clip], x = (ph % 1 + 1) % 1 * c.steps, i = Math.floor(x) % c.steps; return [c.row + i, c.row + (i + 1) % c.steps, x - Math.floor(x), mix]; };
  herd.forEach((q, i) => Object.assign(q, { was: q.clip, now: q.clip, ph: i * .37, oldPh: 0, blend: 0 }));
  return dt => { for (const p of packs) p?.begin();
    for (const q of herd) { const k = m * q.size, s = sin(q.h) * k, c = cos(q.h) * k, rate = n => n === 'walk' ? (q.speed || 1) / (C.walk.speed * q.size) : 1;
      if (q.clip !== q.now) { q.was = q.now; q.oldPh = q.ph; q.now = q.clip; q.ph = q.clip === 'walk' ? 0 : Math.random(); q.blend = 1; }
      q.ph += dt * rate(q.now) / C[q.now].seconds; q.oldPh += dt * rate(q.was) / C[q.was].seconds; q.blend = Math.max(0, q.blend - dt * .8); const f = q.blend * q.blend * (3 - 2 * q.blend);
      M.set(s, 0, -c, q.x, 0, k, 0, q.y, c, 0, s, q.z, 0, 0, 0, 1); packs[q.antlers ? 0 : 1].put(M, frame(q.now, q.ph, f), frame(q.was, q.oldPh, 0), eye && near > Math.hypot(eye.x - q.x, eye.y - q.y, eye.z - q.z)); }
    for (const p of packs) p?.done(); };
}
