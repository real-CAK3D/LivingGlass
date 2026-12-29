// Family and friends on the map. Everyone decides for themselves: a phone sends its place only while its own switch is on and the app is open. The places go to the PC that runs this copy of the app and nowhere else;
// it keeps them in memory for ten minutes and never writes them down. The public website has no such PC, so the switch is not offered there.
import { Me } from './me.js';
const hues = [0xff8a3d, 0x43d17a, 0xd86bff, 0xffd23d, 0xff5a7a, 0x3de0d8];
export class Family {
  constructor(track) { Object.assign(this, { track, able: null, list: [], shown: new Map(), last: 0 }); }
  async start() { try { const r = await fetch('/api/family', { signal: AbortSignal.timeout(6000) }), q = r.ok && /json/.test(r.headers.get('content-type') || '') ? await r.json() : null; this.able = !!q?.people; if (this.able) this.list = q.people; } catch { this.able = false; } return this.able; }
  get sharing() { return !!this.track.set.share?.on; }
  async post(body) { const r = await fetch('/api/family', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error('not taken'); return r.json(); }
  async share(on, name) { const s = this.track.set.share ||= {}; s.id ||= [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); s.on = on; if (name !== undefined) s.name = String(name).trim().slice(0, 24); this.track.save(); if (!on) await this.post({ id: s.id, off: true }).catch(() => {}); else await this.tell(); }
  async tell() { const { track: { at, mode, heading, speed, acc, set } } = this, s = set.share; if (!s?.on || !at || document.hidden) return; await this.post({ id: s.id, name: s.name || 'Someone', who: set.who, car: set.car, paint: set.paint, lat: at.lat, lon: at.lon, mode, heading: heading ?? null, speed, acc }).then(q => { this.list = q.people; }).catch(() => {}); }
  /** every few seconds: say where you are if you share, and see who else does */
  async tick() { if (this.able === false || document.hidden || performance.now() - this.last < 9000) return; this.last = performance.now(); if (this.able === null && !await this.start()) return; if (this.sharing && this.track.at) await this.tell(); else await this.start(); }
  clear() { this.shown.clear(); }
  /** puts everybody in the glass, or takes them out again */
  draw(d, desc, hooks) {
    const mine = this.track.set.share?.id, seen = new Set(); for (const q of this.list) { if (q.mine && this.sharing || q.key === mine) continue; seen.add(q.key); let e = this.shown.get(q.key);
      if (!e) { const t = { set: { on: true, who: q.who, car: q.car, paint: q.paint, dog: false, pin: true, places: [] }, places: [], own: null, trail: [], slow: 0, error: '' }, m = new Me(d, desc, t, { ...hooks, edge: () => {} }), c = hues[seen.size % hues.length]; m.group.name = 'family'; for (const o of [m.halo, m.ring, m.pulse, m.pin.children[0], m.pin.children[1]]) o.material.color.set(c); m.friend = q.name; this.shown.set(q.key, e = { t, m }); }
      Object.assign(e.t, { at: { lat: q.lat, lon: q.lon }, mode: q.mode, heading: q.heading ?? undefined, speed: q.speed, acc: q.acc, slow: q.mode === 'still' ? 9 : 0 }); e.m.friend = q.name; e.m.seen = q.ago; }
    for (const [k, e] of this.shown) if (!seen.has(k)) { e.t.at = null; e.m.group.visible = false; }
  }
  get people() { return [...this.shown.values()].map(e => e.m).filter(m => m.live && m.group.visible); }
}
