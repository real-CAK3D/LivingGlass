// Your day around town: the path your device took while the app was open, played back in about a minute. It is written down only if you switch it on, it stays on this device, and only today and yesterday are kept.
import { apart } from './track.js';
const KEY = 'weatherglass.day.v1', clamp = (v, a, b) => Math.min(b, Math.max(a, v)), key = t => { const d = new Date(t * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, CODE = { still: 0, walk: 1, run: 2, drive: 3 }, MODES = Object.keys(CODE);
/** called with every reading; a spot is kept each 12 m, or each 5 minutes while you stay */
export function note(track, t = Date.now() / 1000) {
  if (!track.set.diary || !track.at || track.acc > 120) return; const all = read(), day = key(t), list = all[day] ||= [], last = list.at(-1); if (last && apart({ lat: last[1], lon: last[2] }, track.at) < (track.mode === 'drive' ? 30 : 12) && t - last[0] < 300) return;
  list.push([Math.round(t), +track.at.lat.toFixed(5), +track.at.lon.toFixed(5), CODE[track.mode] || 0]); if (list.length > 4000) list.splice(1, 1); for (const k of Object.keys(all).sort().slice(0, -2)) delete all[k]; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* full: this spot is skipped */ }
}
export const days = () => Object.entries(read()).filter(([, l]) => l.length > 3).sort().reverse();
export const forget = () => { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } };
/** the middle of a day's path and how far it reaches, in metres */
export function reach(list) { const la = list.map(p => p[1]), lo = list.map(p => p[2]), a = { lat: Math.min(...la), lon: Math.min(...lo) }, b = { lat: Math.max(...la), lon: Math.max(...lo) }; return { lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2, wide: apart(a, { lat: a.lat, lon: b.lon }), tall: apart(a, { lat: b.lat, lon: a.lon }) }; }
/** a stand-in for the GPS that walks through the day: driving goes about eight times as fast as life, and a stop lasts three seconds */
export class Replay {
  constructor(list, track) {
    this.list = list; this.t = 0; this.done = false; const legs = this.legs = []; for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i], l = apart({ lat: a[1], lon: a[2] }, { lat: b[1], lon: b[2] }), mode = MODES[b[3]] || 'walk'; legs.push({ a, b, l, mode: l < 8 ? 'still' : mode === 'still' ? 'walk' : mode, d: l < 8 ? (legs.at(-1)?.mode === 'still' ? .15 : 3) : l / (mode === 'drive' ? 110 : 11) }); }
    const all = legs.reduce((s, l) => s + l.d, 0), k = Math.min(1, 110 / (all || 1)); for (const l of legs) l.d *= k; this.long = all * k; const f = this.fake = Object.create(track); Object.assign(f, { set: { ...track.set, on: true, parked: null }, acc: 5, slow: 0, fast: 0, error: '' }); this.step(0);
  }
  step(dt) {
    this.t += dt; let t = this.t, i = 0; while (i < this.legs.length - 1 && t > this.legs[i].d) t -= this.legs[i++].d; const q = this.legs[i], k = clamp(t / q.d, 0, 1), f = this.fake, was = f.mode; f.at = { lat: q.a[1] + (q.b[1] - q.a[1]) * k, lon: q.a[2] + (q.b[2] - q.a[2]) * k }; f.mode = q.mode; f.speed = q.l / q.d; f.slow = q.mode === 'still' ? 9 : 0; if (q.l > 8) f.heading = Math.atan2((q.b[2] - q.a[2]) * Math.cos(q.a[1] * Math.PI / 180), q.b[1] - q.a[1]) * 180 / Math.PI; if (was === 'drive' && f.mode !== 'drive') f.set.parked = { ...f.at };
    this.now = q.a[0] + (q.b[0] - q.a[0]) * k; this.leg = i; this.done = this.t >= this.long + 2; return this;
  }
  /** the way so far, as a glowing band over the ground: blue for driving, green on foot */
  trail(d, desc, group) {
    const T = d.T, P = [], C = [], end = [], w = { block: .02, area: .022, town: .026 }[desc.size] || .02, tint = { drive: [.1, .5, 1.6], other: [.2, 1.3, .5] }; let was = null; const put = (lat, lon) => desc.toGlass(lat, lon);
    for (const q of this.legs) { const [ax, az] = put(q.a[1], q.a[2]), [bx, bz] = put(q.b[1], q.b[2]), l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / .06)), nx = -(bz - az) / (l || 1) * w, nz = (bx - ax) / (l || 1) * w, c = tint[q.mode === 'drive' ? 'drive' : 'other']; was = null; for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (Math.abs(x) > 5.85 || Math.abs(z) > 3.85) { was = null; continue; } const e = [-1, 1].map(k => [x + nx * k, d.height(x + nx * k, z + nz * k) + .018, z + nz * k]); if (was && l > 1e-4) for (const p of [was[0], was[1], e[0], e[0], was[1], e[1]]) { P.push(...p); C.push(...c); } was = e; } end.push(P.length / 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .6, side: T.DoubleSide, depthWrite: false, depthTest: false, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 6; m.name = 'my-day'; group.add(m); return () => { const i = this.leg, a = i ? end[i - 1] : 0, q = this.legs[i]; let t = this.t; for (let k = 0; k < i; k++) t -= this.legs[k].d; g.setDrawRange(0, Math.floor((a + (end[i] - a) * clamp(t / q.d, 0, 1)) / 6) * 6); };
  }
}
