// What each place sounds like: surf, city hum, bells, birds, bubbles. Made in the browser, always quiet, and only while the sounds are switched on.
// Rain, wind and thunder come from the original engine, frogs, crickets, the shop and the mountain from sounds.js.
const R = Math.random, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const warmDay = p => !p.night && p.warm > 6 && p.rain < .15;
// beds go on and on: [name, loudness(p), source, options]. once: [name, seconds between, act(s, p), when(p)]
const surf = (k = 1) => ({ beds: [['swell', p => .05 * k * clamp(.35 + (p.wave ?? .8) * .4, .35, 1.4), 'air', { f: 520, q: .35, slow: .11, deep: .75 }], ['foam', p => .014 * k * clamp((p.wave ?? .8) * .8, .3, 1.5), 'air', { f: 2600, q: .4, slow: .11, deep: .95, late: 1.6 }]] });
const birds = (k = 1, lo = 3, hi = 11) => ['birds', [lo, hi], s => s.songbird(k), warmDay];
const gulls = ['gulls', [16, 50], s => s.gull(), p => !p.night && p.rain < .3];
const city = (k = 1) => ({ beds: [['streets', p => (p.night ? .02 : .034) * k, 'air', { f: 190, q: .5, slow: .05, deep: .3 }], ['tyres', p => (p.night ? .004 : .009) * k * (1 + p.rain), 'air', { f: 1100, q: .4, slow: .08, deep: .6 }]], once: [['horn', [22, 70], s => s.horn(k)], ['brakes', [30, 90], s => s.puff(.7, 2800, .008 * k, { q: 5, pan: R() * 1.6 - .8 })]] });
const wind = (k = 1, f = 420) => ({ beds: [['gale', p => .045 * k * clamp(.4 + p.wind / 40, .4, 1.6), 'air', { f, q: .8, slow: .07, deep: .7, wander: 160 }]] });
const mix = (...l) => ({ beds: l.flatMap(q => q.beds || []), once: l.flatMap(q => q.once || []) });
const PLACE = {
  bay: mix(surf(.8), { once: [gulls, ['buoy', [14, 34], s => s.bell(620, .012, 2.2)], ['fog', [38, 60], s => s.tone([[0, 116, 0], [.3, 118, 1], [2.6, 117, .9], [3.2, 112, 0]], { type: 'triangle', gain: .045, low: 420 }), p => p.mist]] }),
  cape: mix(surf(1.1), { once: [gulls] }), island: mix(surf(.7), { once: [birds(.6, 6, 18)] }), hawaii: mix(surf(.6), { beds: [['lava', () => .03, 'air', { f: 95, q: .7, slow: .16, deep: .6 }]], once: [birds(.6, 6, 20)] }), moai: mix(surf(.6), wind(.5)), christ: mix(city(.35), { once: [birds(.8)] }),
  venice: { beds: [['laps', () => .022, 'air', { f: 640, q: .8, slow: .45, deep: .9 }]], once: [['bells', [50, 120], s => s.peal(3)], ['pigeons', [9, 26], s => s.pigeon(), warmDay], gulls] },
  antarctica: mix(surf(.45), wind(.9)), everest: wind(1.3, 380), giza: wind(.55, 340), petra: wind(.45, 300), gobekli: wind(.6), stonehenge: mix(wind(.5), { once: [birds(.7, 6, 18)] }), yellowstone: mix(wind(.55, 420), { once: [birds(.6, 6, 18)] }), sequoia: mix(wind(.45, 520), { once: [birds(.9, 4, 13)] }), wizstation: mix(city(.35), { once: [birds(.35, 14, 40)] }), wizalley: mix(wind(.3, 380), { once: [birds(.5, 9, 26)] }), northpole: wind(.55, 420), flat: city(.3), bar: city(.35), arena: mix(city(.35), wind(.2, 380)), grandcanyon: mix(wind(.6, 300), { once: [birds(.35, 12, 34)] }), canyon: mix(wind(.5, 300), { once: [birds(.4, 10, 30)] }), iceland: mix(wind(.6), { beds: [['steam', () => .012, 'air', { f: 3200, q: .3, slow: .2, deep: .4 }]] }),
  times: city(1), city: city(.8), paris: mix(city(.6), { once: [['bells', [70, 160], s => s.peal(4)], ['pigeons', [12, 30], s => s.pigeon(), warmDay]] }), colosseum: mix(city(.4), { once: [['pigeons', [12, 30], s => s.pigeon(), warmDay]] }), tokyo: mix(city(.8), { once: [['crossing', [16, 34], s => s.crossing()]] }), truman: mix(city(.25), { once: [birds(.8)] }),
  park: mix(city(.3), { once: [birds(1)] }), lake: { once: [birds(.8, 5, 15)] }, farm: { once: [birds(.9)] }, valley: { once: [birds(.7, 5, 16)] }, garden: { beds: [['trickle', () => .012, 'air', { f: 1900, q: .8, slow: .7, deep: .4 }]] }, pond: { beds: [['trickle', () => .02, 'air', { f: 1700, q: .7, slow: .6, deep: .35 }]], once: [birds(.6, 7, 20)] },
  amazon: { beds: [['insects', p => p.night ? .012 : .007, 'air', { f: 5200, q: 7, slow: .5, deep: .5 }], ['drip', () => .01, 'air', { f: 900, q: .5, slow: .09, deep: .5 }]], once: [birds(1, 2, 7), ['drop', [1.5, 6], s => s.drop()]] }, serengeti: mix(wind(.4), { beds: [['insects', p => p.warm > 12 ? .006 : 0, 'air', { f: 4700, q: 8, slow: .4, deep: .5 }]], once: [birds(.7, 5, 16)] }),
  machu: mix(wind(.5), { once: [birds(.6, 6, 18)] }), chichen: { beds: [['insects', p => p.warm > 12 ? .008 : 0, 'air', { f: 5000, q: 8, slow: .4, deep: .5 }]], once: [birds(.9)] }, angkor: { beds: [['insects', p => p.warm > 12 ? .008 : 0, 'air', { f: 5000, q: 8, slow: .4, deep: .5 }]], once: [birds(.9)] }, ellora: { once: [birds(.8, 5, 14)] }, waldo: mix(city(.15), { once: [birds(.7)] }), area: { once: [birds(.8, 5, 18)] },
  titanic: { beds: [['deep', () => .05, 'hum', { f: 34, low: 150 }], ['press', () => .02, 'air', { f: 130, q: .8, slow: .05, deep: .5 }]], once: [['creak', [18, 55], s => s.creak()]] },
  freshwater: { beds: [['pump', () => .012, 'hum', { f: 60, low: 200 }]], once: [['bubble', [.25, 1.4], s => s.bubble()]] }, saltwater: { beds: [['pump', () => .012, 'hum', { f: 60, low: 200 }]], once: [['bubble', [.3, 1.8], s => s.bubble()]] }, hermit: surf(.35),
  hive: { beds: [['bees', p => p.night ? .007 : .017, 'hum', { f: 228, low: 900, slow: .7, deep: .35 }]] }, room: { once: [['clock', [1, 1], s => s.puff(.018, 2600, .012, { q: 3 })]] }, hamsters: { once: [['wood', [2, 9], s => { for (let i = 0; i < 5 + R() * 9; i++) s.puff(.02, 2400 + R() * 2200, .007, { wait: i * .07, q: 1.5 }); }]] },
};
export const ambientNames = Object.keys(PLACE);
/** more voices for Sounds */
export const VOICES = {
  /** a few short, soft whistled notes from a random spot; a new phrase every time */
  songbird(k = 1) { const f = 2300 + R() * 1700, pan = R() * 1.8 - .9, n = 2 + Math.floor(R() * 4), step = .11 + R() * .12, up = R() < .5 ? 1.12 : .88, far = .35 + R() * .65; for (let i = 0; i < n; i++) { const g = f * (i % 2 ? up : 1) * (1 + (R() - .5) * .04); this.tone([[0, g * .97, 0], [.018, g, 1], [step * .5, g * (up > 1 ? 1.05 : .95), .7], [step * .8, g * up, 0]], { gain: .0085 * k * far, wait: i * step, pan }); } },
  gull() { const pan = R() * 1.8 - .9, f = 1050 + R() * 180, n = 2 + Math.floor(R() * 3); for (let i = 0; i < n; i++) this.tone([[0, f * .8, 0], [.05, f * 1.12, .8], [.16, f, .7], [.34, f * .72, 0]], { type: 'triangle', gain: .011, low: 2100, wait: i * .42, pan }); },
  pigeon() { const f = 330 + R() * 40, pan = R() * 1.6 - .8; for (const [w, l] of [[0, .16], [.24, .42], [.76, .2]]) this.tone([[0, f * .92, 0], [l * .3, f * 1.06, 1], [l, f * .94, 0]], { gain: .015, wobble: 9, rate: 22, wait: w, pan }); },
  bell(f, gain, long = 4, wait = 0, pan = 0) { for (const [k, l, d] of [[.5, .5, 1], [1, 1, .9], [1.19, .45, .7], [1.5, .3, .6], [2, .5, .45], [2.74, .16, .3]]) this.tone([[0, f * k, 0], [.006, f * k, l], [long * d * .3, f * k, l * .35], [long * d, f * k, 0]], { gain, wait, pan }); },
  peal(n) { const f = 290 + R() * 60, pan = R() - .5; for (let i = 0; i < n; i++) this.bell(f * [1, .84, 1.12][i % 3], .008, 4.2, i * 1.5, pan); },
  horn(k) { const f = 330 + R() * 90, pan = R() * 1.8 - .9, l = .16 + R() * .3; for (const q of [1, 1.26]) this.tone([[0, f * q, 0], [.02, f * q, 1], [l, f * q, .9], [l + .06, f * q, 0]], { type: 'square', gain: .005 * k, low: 900, pan }); },
  crossing() { for (let i = 0; i < 6; i++) this.tone([[0, 1250, 0], [.02, 1250, 1], [.1, 1050, 0]], { gain: .006, wait: i * .5, pan: i % 2 ? .4 : -.4 }); },
  drop() { const f = 700 + R() * 900; this.tone([[0, f, 1], [.03, f * 1.7, .5], [.07, f * 1.9, 0]], { gain: .009, pan: R() * 1.8 - .9 }); },
  bubble() { const f = 300 + R() * 520; for (let i = 0; i < 1 + R() * 3; i++) this.tone([[0, f, 0], [.012, f * 1.1, 1], [.07, f * 1.9, 0]], { gain: .011, wait: i * .07, pan: R() - .5 }); },
  creak() { const f = 62 + R() * 30; this.tone([[0, f, 0], [.4, f * 1.25, 1], [1.2, f * 1.1, .6], [2.2, f * .8, 0]], { type: 'sawtooth', gain: .022, low: 260, wobble: 5, rate: 13, pan: R() * 1.4 - .7 }); },
};
export class Ambient {
  constructor(sounds) { this.s = sounds; Object.assign(sounds, Object.fromEntries(Object.entries(VOICES).map(([k, f]) => [k, f.bind(sounds)]))); this.beds = new Map(); this.key = null; this.wait = {}; }
  start(ac, kind, o) {
    const g = ac.createGain(), out = ac.createGain(), stop = []; g.gain.value = 0; out.gain.value = 1; g.connect(out).connect(this.s.out(ac)); const osc = (f, type = 'sine') => { const q = ac.createOscillator(); q.type = type; q.frequency.value = f; q.start(); stop.push(q); return q; };
    if (kind === 'hum') { const low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = o.low; low.connect(g); for (const k of [1, 1.011, .5]) { const v = ac.createGain(); v.gain.value = .33; osc(o.f * k, 'sawtooth').connect(v).connect(low); } }
    else { const n = ac.createBufferSource(), b = ac.createBiquadFilter(); n.buffer = this.s.hiss(ac); n.loop = true; b.type = 'bandpass'; b.frequency.value = o.f; b.Q.value = o.q; n.connect(b).connect(g); n.start(0, R()); stop.push(n); if (o.wander) { const v = ac.createGain(); v.gain.value = o.wander; osc(.043).connect(v).connect(b.frequency); } }
    if (o.slow) { out.gain.value = 1 - o.deep / 2; for (const [f, part] of [[o.slow, .68], [o.slow * .37, .32]]) { const v = ac.createGain(), d = ac.createDelay(4); v.gain.value = o.deep / 2 * part; d.delayTime.value = o.late || 0; osc(f).connect(d).connect(v).connect(out.gain); } }   // swells and dies down, never quite in step
    return { g, out, stop, level: 0 };
  }
  drop(b, ac) { b.g.gain.setTargetAtTime(0, ac.currentTime, .35); for (const q of b.stop) q.stop(ac.currentTime + 2); setTimeout(() => b.out.disconnect(), 2300); }
  /** p: what Sounds is told about the place, plus wave, wind, mist and close (0 far .. 1 near) */
  update(dt, p) {
    const s = this.s, ac = s.ac, set = PLACE[p?.name]; if (!p || p.name !== this.key || !s.on) { const a = s.ctx.audio?.ac; if (a) for (const b of this.beds.values()) this.drop(b, a); this.beds.clear(); this.key = s.on ? p?.name : null; this.wait = {}; } if (!ac || !set || !s.on) return;
    const near = .4 + .6 * (p.close ?? 1); for (const [name, loud, kind, o] of set.beds || []) { const l = loud(p) * near; let b = this.beds.get(name); if (!b) { if (l < .0005) continue; this.beds.set(name, b = this.start(ac, kind, o)); } b.g.gain.setTargetAtTime(l, ac.currentTime, .6); b.level = l; }
    for (const [name, [lo, hi], act, when] of set.once || []) { const w = this.wait; w[name] = (w[name] ?? lo * .5 + R() * (hi - lo)) - dt; if (w[name] < 0) { w[name] = lo + R() * (hi - lo); if (!when || when(p)) act(s, p); } }
  }
}
