// Sounds the original app does not have: frogs, crickets, a loon, the dog, the tire shop, and the lifts, snow guns and groomers of the mountain. All of it is made here in the browser; no recordings.
// Rain, wind and thunder come from the original. Everything goes through its volume and mute button.
const R = Math.random, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** h: { place() -> { name, frog, night, warm, rain, near(kind) -> 0..1 how close the camera is, busy } } */
export class Sounds {
  constructor(ctx, h) { Object.assign(this, { ctx, h, on: true, next: {}, beds: {}, count: 0 }); }
  get ac() { const a = this.ctx.audio; return this.on && a?.running && !a.muted && a.engine ? a.ac : null; }
  out(ac) { if (!this.bus) { this.bus = ac.createGain(); this.bus.gain.value = .9; this.bus.connect(this.ctx.audio.engine.master); } return this.bus; }
  hiss(ac) { if (this.white) return this.white; const n = ac.sampleRate * 2, b = this.white = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = R() * 2 - 1; return b; }
  /** a tone that glides through [seconds, hertz, loudness] points */
  tone(points, { type = 'sine', gain = .1, wobble = 0, rate = 6, low = 0, pan = 0, wait = 0 } = {}) {
    const ac = this.ac; if (!ac) return; const t = ac.currentTime + .03 + wait, o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(), end = points.at(-1)[0]; o.type = type; o.frequency.setValueAtTime(points[0][1], t); g.gain.setValueAtTime(.0001, t);
    for (const [s, f, l] of points) { o.frequency.linearRampToValueAtTime(f, t + s + .001); g.gain.linearRampToValueAtTime(Math.max(l * gain, .0001), t + s + .001); } let last = o; if (low) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = low; o.connect(q); last = q; }
    if (wobble) { const v = ac.createOscillator(), w = ac.createGain(); v.frequency.value = rate; w.gain.value = wobble; v.connect(w).connect(o.frequency); v.start(t); v.stop(t + end + .1); } p.pan.value = pan; last.connect(g).connect(p).connect(this.out(ac)); o.start(t); o.stop(t + end + .1); this.count++;
  }
  /** a burst of filtered noise */
  puff(long, freq, gain, { q = 1, wait = 0, type = 'bandpass', chop = 0, pan = 0, fade = true } = {}) {
    const ac = this.ac; if (!ac) return; const t = ac.currentTime + .03 + wait, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(); s.buffer = this.hiss(ac); s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(gain, t); if (fade) g.gain.exponentialRampToValueAtTime(.0005, t + long); else g.gain.setValueAtTime(.0005, t + long); p.pan.value = pan; let end = g;
    if (chop) { const c = ac.createGain(), v = ac.createOscillator(), w = ac.createGain(); c.gain.value = .5; v.type = 'square'; v.frequency.value = chop; w.gain.value = .5; v.connect(w).connect(c.gain); g.connect(c); v.start(t); v.stop(t + long); end = c; } s.connect(f).connect(g); end.connect(p).connect(this.out(ac)); s.start(t, R()); s.stop(t + long + .05); this.count++;
  }
  /** a sound that goes on, turned up and down: hum is a low engine note, air is noise */
  bed(name, level, make) { const ac = this.ac; let b = this.beds[name]; if (!ac) return; if (!b) { if (level < .002) return; const g = ac.createGain(); g.gain.value = 0; g.connect(this.out(ac)); b = this.beds[name] = { g }; make(ac, g); } b.g.gain.setTargetAtTime(level, ac.currentTime, .4); b.level = level; }
  hum(f, low, type = 'sawtooth') { return (ac, g) => { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = low; q.connect(g); for (const k of [1, 1.013, .5]) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f * k; const v = ac.createGain(); v.gain.value = .33; o.connect(v).connect(q); o.start(); } }; }
  air(f, q = .6) { return (ac, g) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = this.hiss(ac); s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(g); s.start(); }; }
  every(name, lo, hi, dt, act) { const n = this.next; n[name] = (n[name] ?? lo + R() * (hi - lo) * .5) - dt; if (n[name] < 0) { n[name] = lo + R() * (hi - lo); act(); } }
  // ---------- voices ----------
  frog(kind) {
    const pan = R() * 1.4 - .7, v = .9 + R() * .2, chirps = (n, gap, f, long, o = {}) => { for (let i = 0; i < n; i++) this.tone([[0, f * v, 0], [long * .25, f * 1.08 * v, 1], [long, f * .96 * v, 0]], { wait: i * gap, pan, gain: .05, ...o }); };
    if (kind === 'gold') chirps(26 + Math.floor(R() * 14), .068, 1950, .045, { gain: .035 }); else if (kind === 'redeye') chirps(1 + Math.floor(R() * 2), .24, 900, .09, { type: 'triangle', gain: .09, wobble: 120, rate: 95 }); else if (kind === 'schlegel') chirps(4, .19, 1750, .08, { wobble: 90, rate: 40 }); else if (kind === 'japan') chirps(9, .2, 1250, .13, { type: 'sawtooth', gain: .03, low: 2600, wobble: 70, rate: 60 }); else chirps(3, .42, 330, .34, { type: 'sawtooth', gain: .05, low: 900, wobble: 60, rate: 32 });
  }
  bark(loud = 1) { const pan = R() - .5, n = 1 + Math.floor(R() * 3); for (let i = 0; i < n; i++) { const w = i * (.34 + R() * .1); this.tone([[0, 330, 0], [.025, 520, 1], [.09, 390, .8], [.17, 210, 0]], { type: 'sawtooth', gain: .16 * loud, low: 1500, wait: w, pan }); this.puff(.13, 900, .16 * loud, { wait: w, pan, q: .8 }); } }
  /** far across the water: the far copies of a call that come back off the hills, each softer and duller than the one before */
  hills(ac) { if (this.far) return this.far; const i = this.far = ac.createGain(), t = ac.createDelay(1), back = ac.createGain(), low = ac.createBiquadFilter(), wet = ac.createGain(); t.delayTime.value = .43; back.gain.value = .42; low.type = 'lowpass'; low.frequency.value = 950; wet.gain.value = .5; i.connect(this.out(ac)); i.connect(t); t.connect(low); low.connect(wet); wet.connect(this.out(ac)); low.connect(back); back.connect(t); return i; }
  /** a whistle that slides between [seconds, hertz, loudness] points without corners, with a little breath and a faint octave, as a bird's throat makes it */
  whistle(points, gain, { pan = 0, wait = 0, shake = 0, rate = 5 } = {}) {
    const ac = this.ac; if (!ac) return; const t = ac.currentTime + .05 + wait, long = points.at(-1)[0], n = Math.ceil(long * 90), F = new Float32Array(n), A = new Float32Array(n); let q = 0, wander = 0; for (let i = 0; i < n; i++) { const s = i / (n - 1) * long; while (q < points.length - 2 && points[q + 1][0] < s) q++; const [a, f, l] = points[q], [b, g, m] = points[q + 1], u = clamp((s - a) / (b - a), 0, 1), k = u * u * (3 - 2 * u), beat = shake ? Math.sin(s * rate * TAU) : 0; wander += (R() - .5) * 1.1 - wander * .06; F[i] = (f + (g - f) * k) * (1 + beat * shake) + wander; A[i] = (l + (m - l) * k) * gain * (1 + beat * shake * 2.2); }
    const p = ac.createStereoPanner(), low = ac.createBiquadFilter(); p.pan.value = pan; low.type = 'lowpass'; low.frequency.value = 1700; low.connect(p).connect(this.hills(ac)); for (const [k, v] of [[1, 1], [2, .07]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueCurveAtTime(F.map(f => f * k), t, long); g.gain.setValueAtTime(0, t); g.gain.setValueCurveAtTime(A.map(a => a * v), t, long); o.connect(g).connect(low); o.start(t); o.stop(t + long + .02); } this.count++;
  }
  /** the wail, two or three soft rising notes from far off; seldom, at night, the quivering laugh, kept low and short */
  loon(loud = 1, laugh = false) {
    const pan = R() * 1.4 - .7, f = 560 + R() * 60; if (laugh) return this.whistle([[0, f * 1.25, 0], [.12, f * 1.42, .8], [.75, f * 1.4, .7], [1.05, f * 1.2, 0]], .016 * loud, { pan, shake: .075, rate: 6.2 });
    this.whistle(R() < .5 ? [[0, f, 0], [.35, f, .7], [.8, f * 1.02, .8], [1.15, f * 1.34, 1], [2.1, f * 1.33, .85], [2.75, f * 1.3, 0]] : [[0, f, 0], [.3, f, .7], [.6, f * 1.01, .7], [.95, f * 1.33, 1], [1.7, f * 1.34, .9], [2.05, f * 1.06, .55], [2.8, f * 1.03, 0]], .026 * loud, { pan });
  }
  /** the glass itself being moved: water running to one side, or everything flying up at once */
  moved(kind, v) { const pan = R() * 1.2 - .6; if (kind === 'slosh') { this.puff(.9, 420, .1 * v, { q: .7, pan }); this.puff(.5, 1300, .035 * v, { q: .5, wait: .18, pan: -pan }); } else { this.puff(1.6, 700, .11 * v, { q: .4 }); this.puff(.25, 180, .14 * v, { q: .8 }); for (let i = 0; i < 5; i++) this.tone([[0, 2300 + R() * 2600, 1], [.3 + R() * .4, 2300 + R() * 2600, 0]], { gain: .006 * v, wait: R() * .8, pan: R() * 1.6 - .8 }); } }
  wrench(loud) { const n = 2 + Math.floor(R() * 4), pan = R() - .5; for (let i = 0; i < n; i++) { const w = i * (.75 + R() * .3), l = .28 + R() * .3; this.puff(l, 2300, .2 * loud, { chop: 27 + R() * 5, q: 1.2, wait: w, pan, fade: false }); this.tone([[0, 160, 0], [.04, 210, 1], [l, 190, .9], [l + .1, 90, 0]], { type: 'square', gain: .025 * loud, low: 1200, wait: w, pan }); } }
  update(dt) {
    const p = this.h.place(); if (!p || !this.ac) return; const { name, near } = p, area = name === 'area', jay = name === 'jay', lake = name === 'lake';
    if (name === 'frogs') this.every('frog', p.night ? 1.2 : 5, p.night ? 5 : 16, dt, () => this.frog(p.frog));
    if ((area || lake || name === 'farm') && p.night && p.warm > 12 && p.rain < .1) this.every('cricket', .5, 1.5, dt, () => { const f = 4100 + R() * 500, pan = R() * 2 - 1; for (let i = 0; i < 3; i++) this.tone([[0, f, 0], [.012, f, 1], [.035, f, 0]], { gain: .012, wait: i * .05, pan }); });
    const s = area ? near('shop') : 0; if (s > .03 && p.busy) { this.every('wrench', 3, 9, dt, () => this.wrench(s)); this.every('airline', 7, 18, dt, () => this.puff(.5 + R() * .5, 5200, .07 * s, { q: .5 })); this.every('clank', 4, 12, dt, () => { const f = 1700 + R() * 1200; for (const k of [1, 2.76, 5.4]) this.tone([[0, f * k, 1], [.02, f * k, .6], [.4, f * k, 0]], { gain: .02 * s / k }); }); }
    this.bed('compressor', p.busy ? s * .05 : 0, this.hum(58, 420)); this.bed('truck', area ? near('truck') * .16 : 0, this.hum(39, 300));
    this.bed('lift', jay ? near('lift') * .035 : 0, this.hum(96, 500, 'triangle')); this.bed('guns', jay ? near('guns') * .1 : 0, this.air(3400)); this.bed('cat', jay ? near('cat') * .13 : 0, this.hum(47, 380)); if (jay && !p.night) this.every('carve', .8, 3, dt, () => this.puff(.35 + R() * .4, 1900, .05 * near('lift'), { q: .5, pan: R() * 1.6 - .8 }));
    if (lake) { if (p.ice) this.every('boom', 60, 180, dt, () => { const f = 58 + R() * 26, pan = R() * 1.6 - .8; this.tone([[0, f * 1.9, 0], [.05, f * 1.6, 1], [.5, f * 1.15, .6], [2.2, f, 0]], { gain: .05, low: 260, pan }); }); else if (!p.winter) this.every('loon', p.night ? 45 : 90, p.night ? 120 : 240, dt, () => this.loon(1, p.night && R() < .25)); } this.bed('laps', lake && !p.ice ? .012 + .008 * Math.sin(performance.now() / 1300) : 0, this.air(500, .7));
    if (p.barking) this.every('bark', .1, 1.4, dt, () => this.bark(clamp(near('dog'), .15, 1)));
  }
}
