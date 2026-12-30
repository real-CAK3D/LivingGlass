// The real tide, waves and water temperature of the places by the sea, from Open-Meteo's free marine service. High water is the level each scene was built at; from there it falls.
import { sea } from './motion.js';
import { clamp } from './diorama.js';
/** where the open water by each scene is, and how many metres its tide is drawn against: [lat, lon, glass units per metre] */
const COAST = { bay: [43.82, -69.5, .05], cape: [43.6, -70.18, .05], island: [-16.5, -151.8, .06], hawaii: [19.3, -155.2, .04], venice: [45.42, 12.45, .09], antarctica: [-66.6, 140, .05], moai: [-27.15, -109.45, .05], christ: [-23, -43.2, .05] };
export const coastal = k => !!COAST[k];
const H = 3600;
export class Tides {
  constructor() { this.known = new Map(); this.key = null; }
  async load(key) {
    const c = COAST[key], old = this.known.get(key); if (!c || old && Date.now() - old.got < 3 * H * 1000 || this.busy === key) return; this.busy = key;
    try { const r = await fetch(`https://marine-api.open-meteo.com/v1/marine?latitude=${c[0]}&longitude=${c[1]}&hourly=sea_level_height_msl,wave_height,wave_period,sea_surface_temperature&timeformat=unixtime&past_days=1&forecast_days=4`, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw 0; const h = (await r.json()).hourly; if (h.sea_level_height_msl.filter(v => v !== null).length > 24) this.known.set(key, { got: Date.now(), t: h.time, level: h.sea_level_height_msl, wave: h.wave_height, period: h.wave_period, warm: h.sea_surface_temperature }); }
    catch { this.known.set(key, old || { got: Date.now() - 2.8 * H * 1000 }); } finally { this.busy = null; }
  }
  /** what the sea does at that second: level in metres, the range of the days around it, where it is heading */
  at(key, t) {
    const d = this.known.get(key); if (!d?.t) return null; const i = clamp((t - d.t[0]) / H, 0, d.t.length - 1.001), k = Math.floor(i), f = i - k, read = a => { const p = a[k], q = a[k + 1]; return p === null || p === undefined ? null : q === null || q === undefined ? p : p + (q - p) * f; };
    const L = d.level, s = j => L[clamp(j, 0, L.length - 1)] ?? 0, a = s(k - 1), b = s(k), c = s(k + 1), e = s(k + 2), level = b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - e + f * (3 * (b - c) + e - a))), all = L.filter(v => v !== null), rising = c > b; let next = null;
    for (let j = k + 1; j < L.length - 1; j++) if (L[j + 1] !== null && (rising ? s(j) >= s(j + 1) : s(j) <= s(j + 1)) ) { const g = s(j - 1), h = s(j), m = s(j + 1), w = g - 2 * h + m; next = { t: d.t[j] + (w ? clamp((g - m) / (2 * w), -.5, .5) : 0) * H, high: rising }; if (next.t > t) break; }
    return { level, high: Math.max(...all), low: Math.min(...all), rising, next, wave: read(d.wave), period: read(d.period), warm: read(d.warm) };
  }
  /** moves the water; force: 0 low, 1 high, null as it really is */
  update(dt, key, t, force) {
    let to = 0; this.now = null; if (coastal(key)) { this.load(key); const q = this.now = t === null ? null : this.at(key, t), scale = COAST[key][2], span = q ? q.high - q.low : key === 'venice' ? .8 : 2; if (force !== null) to = -(1 - force) * Math.min(.2, span * scale); else if (q) to = -Math.min(.2, (q.high - q.level) * scale); }
    if (key !== this.key) { this.key = key; sea.tide = to; } else sea.tide += (to - sea.tide) * (1 - Math.exp(-dt * .8));
  }
  words({ clock, unit }) { const q = this.now; if (!q) return ''; const F = unit === 'F', m = v => F ? `${(v * 3.281).toFixed(1)} ft` : `${v.toFixed(1)} m`; return `Tide ${q.rising ? 'coming in' : 'going out'}${q.next ? `, ${q.next.high ? 'high' : 'low'} about ${clock(q.next.t)}` : ''}${q.wave !== null ? `. Waves ${m(q.wave)}` : ''}${q.warm !== null ? `, water ${Math.round(F ? q.warm * 1.8 + 32 : q.warm)}°` : ''}.`; }
}
