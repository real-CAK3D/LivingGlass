// Several animals of one kind in one tank. The Care panel and the tank see the whole pack as a single pet.
// Every animal gets its own view of the tank: the same place, but at the animal's own scale, with the others in it.
// That way an animal that was written for one size can be made smaller, and two never go for the same cricket.
import { clamp } from './diorama.js';

const by = (v, k) => v.map(n => n * k);

/** the tank as one animal sees it. zoom: how large the animal is drawn; room: how much space it keeps around itself, in its own units (0 = none) */
function view(home, pack, i, n, zoom, room) {
  const { T } = home, z = zoom, group = new T.Group(), seen = new WeakMap(); group.scale.setScalar(z); home.group.add(group); const v = Object.create(home), put = (k, get) => Object.defineProperty(v, k, { get, configurable: true }), own = (k, value) => Object.defineProperty(v, k, { value, writable: true, configurable: true });
  own('group', group); own('edge', 1 / z); own('index', i); own('count', n); own('vv', null);
  const morsel = f => { if (z === 1) return f; let p = seen.get(f); if (!p) { const o = { position: { set: (x, y, q) => f.o.position.set(x * z, y * z, q * z) } }; p = new Proxy(f, { get: (t, k) => k === 'p' ? by(t.p, 1 / z) : k === 'o' ? o : k === 'raw' ? t : t[k], set: (t, k, q) => { t[k] = k === 'p' ? by(q, z) : q; return true; } }); seen.set(f, p); } return p; };
  put('food', () => home.food.filter(f => (!f.by || f.by === v.me) && (!v.wants || v.wants(f))).map(morsel));
  const others = () => pack.all.filter(a => a !== v.me && a.x !== undefined);
  if (home.land) { const L = home.land, blocks = L.blocks; let scaled = null, had = -1; own('land', { edge: 1 / z, at: (x, y) => L.at(x * z, y * z) / z, soft: (x, y) => L.soft(x * z, y * z) / z, get blocks() { if (z === 1) return blocks; if (had !== blocks.length) { had = blocks.length; scaled = blocks.map(b => by(b, 1 / z)); } return scaled; },
    push(p, r) { let q = L.push([p[0] * z, p[1] * z], r * z).map(c => c / z); if (room && r >= .4) for (const o of others()) { const dx = q[0] - o.x, dz = q[1] - o.z, d = Math.hypot(dx, dz), m = room * 2; if (d < m && d > .001) q = [q[0] + dx / d * (m - d) * .3, q[1] + dz / d * (m - d) * .3]; } return q; } }); if (home.bowlY !== undefined) put('bowlY', () => home.bowlY / z); }
  own('floor', (x, y) => home.floor(x * z, y * z) / z); own('stuck', (x, y) => home.stuck(x * z, y * z)); own('heatAt', p => home.heatAt(by(p, z)));
  if (home.lines) { own('lines', home.lines.map(l => ({ L: l.L / z, at: w => by(l.at(w * z), 1 / z), dir: w => l.dir(w * z) }))); own('width', (w, k = 0) => home.width(w * z, k) / z); }
  if (z !== 1) { const ctx = Object.create(home.ctx), F = new Proxy({}, { get: (_, k) => { const f = home.ctx.finger, q = f?.[k]; return k === 'at' || k === 'spot' ? q && by(q, 1 / z) : k === 'line' ? q && [by(q[0], 1 / z), q[1]] : q; } }); Object.defineProperty(ctx, 'finger', { get: () => home.ctx.finger && F }); own('ctx', ctx); }
  own('others', others); return v;
}

export class Pack {
  /** make(view, i) builds one animal */
  constructor(home, n, { zoom = 1, room = 0, hull = null, make }) {
    Object.assign(this, { home, hull, pet: true, live: true, person: false, zoom, all: [], views: [], spot3: new home.T.Vector3() });
    for (let i = 0; i < n; i++) { const v = view(home, this, i, n, zoom, room); this.views.push(v); const a = v.me = make(v, i); this.all.push(a); }
    this.things = this.all.map(a => { const pos = new home.T.Vector3(); return { pet: true, person: false, big: 2.2 * zoom, get live() { return !a.gone; }, get pos() { return pos.copy(a.pos).multiplyScalar(zoom); }, get name() { return a.name; }, get words() { return a.words; }, get warm() { return a.warm; }, get fact() { return a.fact; } }; });
  }
  get lead() { return this.all[0]; }
  get name() { return this.lead.name; } get k() { return this.lead.k; } get warm() { return this.lead.warm; } get fact() { return this.lead.fact; }
  get mood() { return this.all.every(a => a.mood === 'sleep') ? 'sleep' : this.lead.mood === 'sleep' ? 'look' : this.lead.mood; }
  get pos() { return this.spot3.copy(this.lead.pos).multiplyScalar(this.zoom); }
  get x() { return (this.lead.x || 0) * this.zoom; } get z() { return (this.lead.z || 0) * this.zoom; }
  /** the head nearest to a spot on the floor */
  head(x, z) { let best = [99, 99], far = 1e9; for (const a of this.all) { const p = a.trail?.[0]; if (!p) continue; const d = Math.hypot(p[0] - x, p[1] - z); if (d < far) { far = d; best = p; } } return best; }
  startle() { for (const a of this.all) a.startle?.(); }
  /** bodies are solid: whoever overlaps is moved apart at once, each by half, and picks somewhere else to go */
  apart() {
    const all = this.all.filter(a => a.x !== undefined && !a.gone && a.body2 !== false), hull = this.hull; if (!hull || all.length < 2) return; let push = 0;
    for (let n = 0; n < 4; n++) { let any = false; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j]; let bx = 0, bz = 0, deep = 0; for (const [da, ra] of hull) for (const [db, rb] of hull) { const dx = a.x + Math.cos(a.h) * da - b.x - Math.cos(b.h) * db, dz = a.z + Math.sin(a.h) * da - b.z - Math.sin(b.h) * db, d = Math.hypot(dx, dz), m = ra + rb - d; if (m > deep) { deep = m; bx = d > 1e-4 ? dx / d : 1; bz = d > 1e-4 ? dz / d : 0; } } if (deep < .002) continue; any = true; push = Math.max(push, deep);
        const move = (q, v, s) => { const [x, z] = v.land.push([q.x + bx * s, q.z + bz * s], .5), was = [q.x, q.z]; q.x = x; q.z = z; return Math.hypot(x - was[0], z - was[1]); }, half = deep / 2, va = this.views[this.all.indexOf(a)], vb = this.views[this.all.indexOf(b)]; const got = move(a, va, half); move(b, vb, -(deep - Math.min(got, half)));
        for (const [q, o] of [[a, b], [b, a]]) if (q.goal && Math.cos(Math.atan2(o.z - q.z, o.x - q.x) - q.h) > .3) { q.goal = null; q.wait = Math.min(q.wait, .6); } } if (!any) break; }
    this.pushed = push;
  }
  update(dt) { this.all.forEach(a => { a.update(dt); const now = a.prey ? a.prey.raw || a.prey : null; if (a.mark !== now) { if (a.mark?.by === a) a.mark.by = null; if (now) now.by = a; a.mark = now; } }); this.apart(); }
  leave() { this.live = false; this.all.forEach((a, i) => { a.leave?.(); a.gone = true; if (a.mark?.by === a) a.mark.by = null; const g = this.views[i].group; g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); this.home.group.remove(g); }); }
  /** one animal speaks for itself; for more, what each is up to */
  get words() {
    if (this.all.length === 1) return this.lead.words; const said = new Map(); for (const a of this.all) said.set(a.words, (said.get(a.words) || 0) + 1); if (said.size === 1) return this.lead.words; return [...said].sort((a, b) => b[1] - a[1]).map(([w, n]) => n > 1 ? `${w} (${n})` : w).join(' · ');
  }
}

/** how many live here: kept for each kind on its own */
export const herd = Base => class extends Base {
  get limit() { return 3; }
  get usual() { return 1; }
  get many() { return clamp(Math.round(this.set.many?.[this.set.who || 'one'] ?? (this.set.who === 'veiled' ? this.set.many?.one : null) ?? this.usual), 1, this.limit); }
  get things() { return this.pet?.things; }
  settle(n) { this.set.many = { ...this.set.many, [this.set.who || 'one']: clamp(n, 1, this.limit) }; for (const f of this.food) f.by = null; this.pet.leave(); this.pet = this.makePet(); this.keep(); }
};
