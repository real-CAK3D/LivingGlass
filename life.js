// Cause and effect. Something happens in the glass (lightning, an eruption, a sandstorm, a whale that leaps) and whoever is near notices: people stop and look, run, or go indoors, animals bolt.
// Scenes report with happen(); people and animals ask at(x, z) what they should make of it.
import { clamp } from './diorama.js';
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export class Life {
  constructor(ctx) {
    Object.assign(this, { ctx, list: [], shelter: 0, halt: 0, storm: 0, pace: 1, time: 0, heard: [] });
    ctx.events.on('lightning', e => { const p = e.end || e.start; if (p) { this.happen('scare', { x: p.x, z: p.z, r: 2.6, lasts: 5 }); this.happen('look', { x: p.x, z: p.z, r: 9, lasts: 3 }); this.tell('lightning', e); } });
  }
  /** what: 'look' (stop and turn to it), 'scare' (get away from it). r: how far off it is noticed */
  happen(what, { x = 0, z = 0, r = 3, lasts = 6 } = {}) { this.list.push({ id: ++this.n || (this.n = 1), what, x, z, r, ends: this.time + lasts, began: this.time }); if (this.list.length > 24) this.list.shift(); }
  /** the strongest call on someone at this spot, or null */
  at(x, z, what) { let best = null, m = 0; for (const e of this.list) { if (e.what !== what) continue; const k = 1 - Math.hypot(e.x - x, e.z - z) / e.r; if (k > m) { m = k; best = e; } } return best; }
  on(f) { this.heard.push(f); } tell(what, more) { for (const f of this.heard) f(what, more); }
  /** seconds until the next surprise of a kind that comes every so often */
  soon(least, most) { return (least + Math.random() * (most - least)) / this.pace; }
  hush() { this.list = []; this.storm = 0; this.halt = 0; }
  tick(dt) { this.time += dt; this.list = this.list.filter(e => e.ends > this.time); const w = this.ctx.world, rain = smooth(.15, .7, w.rainfall || 0); this.shelter += (Math.max(rain * .7, this.storm) - this.shelter) * Math.min(1, dt * .8); this.halt += (smooth(.35, .7, this.storm) - this.halt) * Math.min(1, dt); if (!this.wet && rain > .3) { this.wet = true; this.tell('rain'); } else if (this.wet && rain < .05) { this.wet = false; this.tell('dry'); } }
}
