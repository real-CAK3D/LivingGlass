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
  loon(loud = 1) {
    const pan = R() * 1.6 - .8; if (R() < .55) { const f = 620 + R() * 90; this.tone([[0, f, 0], [.25, f, .7], [.6, f * 1.02, .8], [.75, f * 1.5, 1], [1.7, f * 1.52, 1], [1.95, f * 1.12, .6], [2.5, f * 1.08, 0]], { gain: .1 * loud, pan }); }
    else for (let k = 0; k < 2; k++) this.tone([[0, 1050, 0], [.08, 1180, 1], [.8, 1150, .9], [1.05, 1000, 0]], { gain: .08 * loud, wobble: 190, rate: 9.5, wait: k * 1.25, pan }); this.tone([[0, 640, 0], [.6, 660, .25], [2, 650, 0]], { gain: .05 * loud, wait: 2.9, pan: -pan });   // the hills answer
  }
  wrench(loud) { const n = 2 + Math.floor(R() * 4), pan = R() - .5; for (let i = 0; i < n; i++) { const w = i * (.75 + R() * .3), l = .28 + R() * .3; this.puff(l, 2300, .2 * loud, { chop: 27 + R() * 5, q: 1.2, wait: w, pan, fade: false }); this.tone([[0, 160, 0], [.04, 210, 1], [l, 190, .9], [l + .1, 90, 0]], { type: 'square', gain: .025 * loud, low: 1200, wait: w, pan }); } }
  update(dt) {
    const p = this.h.place(); if (!p || !this.ac) return; const { name, near } = p, area = name === 'area', jay = name === 'jay', lake = name === 'lake';
    if (name === 'frogs') this.every('frog', p.night ? 1.2 : 5, p.night ? 5 : 16, dt, () => this.frog(p.frog));
    if ((area || lake || name === 'farm') && p.night && p.warm > 12 && p.rain < .1) this.every('cricket', .5, 1.5, dt, () => { const f = 4100 + R() * 500, pan = R() * 2 - 1; for (let i = 0; i < 3; i++) this.tone([[0, f, 0], [.012, f, 1], [.035, f, 0]], { gain: .012, wait: i * .05, pan }); });
    const s = area ? near('shop') : 0; if (s > .03 && p.busy) { this.every('wrench', 3, 9, dt, () => this.wrench(s)); this.every('airline', 7, 18, dt, () => this.puff(.5 + R() * .5, 5200, .07 * s, { q: .5 })); this.every('clank', 4, 12, dt, () => { const f = 1700 + R() * 1200; for (const k of [1, 2.76, 5.4]) this.tone([[0, f * k, 1], [.02, f * k, .6], [.4, f * k, 0]], { gain: .02 * s / k }); }); }
    this.bed('compressor', p.busy ? s * .05 : 0, this.hum(58, 420)); this.bed('truck', area ? near('truck') * .16 : 0, this.hum(39, 300));
    this.bed('lift', jay ? near('lift') * .035 : 0, this.hum(96, 500, 'triangle')); this.bed('guns', jay ? near('guns') * .1 : 0, this.air(3400)); this.bed('cat', jay ? near('cat') * .13 : 0, this.hum(47, 380)); if (jay && !p.night) this.every('carve', .8, 3, dt, () => this.puff(.35 + R() * .4, 1900, .05 * near('lift'), { q: .5, pan: R() * 1.6 - .8 }));
    if (lake) { if (p.ice) this.every('boom', 14, 40, dt, () => { const f = 70 + R() * 50; this.tone([[0, f * 5, 0], [.03, f * 4, 1], [.35, f * 1.6, .7], [1.6, f, 0]], { gain: .1, pan: R() * 2 - 1 }); }); else this.every('loon', p.night ? 9 : 16, p.night ? 26 : 50, dt, () => this.loon()); } this.bed('laps', lake && !p.ice ? .012 + .008 * Math.sin(performance.now() / 1300) : 0, this.air(500, .7));
    if (p.barking) this.every('bark', .1, 1.4, dt, () => this.bark(clamp(near('dog'), .15, 1)));
  }
}
