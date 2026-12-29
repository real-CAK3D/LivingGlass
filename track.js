// Where you are, for the figure on the map. The phone's GPS is smoothed here and stays here: nothing in this file sends a position anywhere.
const KEY = 'weatherglass.me.v1', EARTH = 111320, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const apart = (a, b) => Math.hypot((a.lat - b.lat) * EARTH, (a.lon - b.lon) * EARTH * Math.cos(a.lat * Math.PI / 180));   // metres
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export class Track {
  constructor() { this.set = { on: true, who: 10, car: 'sedan', paint: '#2f6fb3', dog: true, coat: '#c9a56b', places: [], parked: null, ...read() }; this.at = null; this.mode = 'still'; this.speed = 0; this.acc = 0; this.since = 0; this.slow = 0; this.fast = 0; this.trail = []; this.error = ''; this.own = null; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.set)); } catch {} }
  /** the owner's own settings, if the PC server has some; anything chosen on this device wins */
  async mine() { if (this.asked) return; this.asked = true; try { const r = await fetch('/api/me', { signal: AbortSignal.timeout(6000) }), o = r.ok ? await r.json() : null; if (!o || !o.places) return; const had = read(); this.own = o; for (const k of ['who', 'car', 'paint']) if (o[k] !== undefined && had[k] === undefined) this.set[k] = o[k]; if (o.dog && had.coat === undefined) this.set.coat = o.dog.coat; } catch {} }
  get places() { return [...this.set.places, ...(this.own?.places || []).filter(p => !this.set.places.some(q => q.kind === p.kind))].map(p => ({ ...p, lat: p.at[0], lon: p.at[1] })); }
  start() { if (this.id !== undefined || !navigator.geolocation || !isSecureContext) return; this.id = navigator.geolocation.watchPosition(p => this.feed({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, speed: p.coords.speed, heading: p.coords.heading, t: p.timestamp / 1000 }), e => { this.error = e.code === 1 ? 'Location is blocked for this page.' : 'Waiting for a location.'; }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 }); }
  stop() { if (this.id !== undefined) navigator.geolocation.clearWatch(this.id); this.id = undefined; }
  /** one reading. The less exact it is, the less it moves the figure. */
  feed({ lat, lon, acc = 20, speed = null, heading = null, t = Date.now() / 1000 }) {
    this.error = ''; acc = Math.max(3, acc); if (this.at && acc > 250 && this.acc < 100) return; const far = this.at && apart(this.at, { lat, lon }), dt = this.at ? clamp(t - this.t, .2, 120) : 0;
    if (!this.at || far > 1500) { this.at = { lat, lon }; this.var = acc * acc; this.trail = []; this.fresh = (this.fresh || 0) + 1; }
    else { this.var += (dt * Math.max(this.mode === 'drive' ? 8 : 1.2, speed || 0)) ** 2; const k = this.var / (this.var + acc * acc); this.var *= 1 - k; this.at = { lat: this.at.lat + (lat - this.at.lat) * k, lon: this.at.lon + (lon - this.at.lon) * k }; }
    this.t = t; this.acc = acc; this.trail.push({ ...this.at, t, acc }); while (this.trail.length > 2 && t - this.trail[0].t > 12) this.trail.shift();
    const a = this.trail[0], gone = apart(a, this.at), took = t - a.t, seen = took > 1.5 && gone > Math.min(12, acc * .45) ? gone / took : 0; let v = speed === null || Number.isNaN(speed) ? seen : speed < .4 ? 0 : speed; this.speed += (v - this.speed) * (dt ? 1 - Math.exp(-dt / 2) : 1);
    if (heading !== null && !Number.isNaN(heading) && v > 1) this.heading = heading; else if (seen > .6) this.heading = Math.atan2((this.at.lon - a.lon) * Math.cos(lat * Math.PI / 180), this.at.lat - a.lat) * 180 / Math.PI;
    this.fast = v > 6.5 ? this.fast + dt : v < 4 ? 0 : this.fast; this.slow = v < 1.6 ? this.slow + dt : 0; const was = this.mode;
    // a car at a red light is still a car: only half a minute without speed, or walking, ends the drive
    if (was === 'drive') { if (this.slow > 35 || (this.slow > 8 && v > .7)) this.mode = v > .7 ? 'walk' : 'still'; } else this.mode = this.fast >= 2 ? 'drive' : this.speed > 2.4 ? 'run' : this.speed > .55 ? 'walk' : 'still';
    if (was !== this.mode) { this.since = t; if (was === 'drive') { this.set.parked = { lat: this.at.lat, lon: this.at.lon }; this.save(); } }
  }
  mark(kind, more = {}) { if (!this.at) return; this.set.places = [...this.set.places.filter(p => p.kind !== kind), { kind, at: [this.at.lat, this.at.lon], ...more }]; this.save(); }
}
