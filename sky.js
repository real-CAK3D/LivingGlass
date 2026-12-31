// The real sky over the glass while Live is on: sun, moon, planets, stars and satellites where they truly are, and the aircraft flying nearby.
import { look } from './look.js';
import { Solid, clamp, hex } from './diorama.js';
import * as A from './astro.js';
import { Solids } from './hide.js';
import { get } from './mapdata.js';
import { loadAircraft, aircraftReady, looks, build } from './aircraft.js';

const DATA = 'https://cdn.jsdelivr.net/npm/d3-celestial@0.7.35/data/';
const json = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('no answer from ' + url.slice(0, 40)); return r.json(); };
const file = async n => JSON.parse(new TextDecoder().decode(await get(DATA + n)));
const DOME = [5.7, 6.15, 3.7], BASE = .75;                           // the sky is a dome just inside the glass
export const onDome = ([x, y, z], k = 1) => Object.assign([x * DOME[0] * k, BASE + y * DOME[1] * k, z * DOME[2] * k], { dome: true });
// The dome is closed, so seen from outside its near half would hang in front of the houses. Only the half behind the scene is shown, fading out at the rim,
// and its lights lie as deep as the far side of the glass box, so whatever stands in a corner outside the dome still covers them.
const FAR = `const vec3 dome_ = vec3(${DOME.map(v => v.toFixed(3))});
  float behind_(vec3 p) { vec3 n = normalize((p - vec3(0., ${BASE.toFixed(3)}, 0.)) / (dome_ * dome_)); return 1. - smoothstep(-.14, 0., dot(n, normalize(cameraPosition - p))); }
  float deep_(vec3 p) { vec3 d = p - cameraPosition, k = (sign(d) * vec3(5.99, 6.95, 3.99) - cameraPosition) / (d + (step(vec3(0.), d) - .5) * 1e-5); k.y = d.y > 0. ? k.y : 1e4; vec4 q = projectionMatrix * viewMatrix * vec4(cameraPosition + d * max(1., min(k.x, min(k.y, k.z))), 1.); return min(q.z / q.w, .9999); }
`;
/** is this spot of the sky on the half of the dome nearest the camera? */
const ahead = ([x, y, z], c) => { const a = x / DOME[0] ** 2, b = (y - BASE) / DOME[1] ** 2, e = z / DOME[2] ** 2; return a * (c.x - x) + b * (c.y - y) + e * (c.z - z) > 0; };
const TINT = { Mercury: .55, Venus: .35, Mars: 1.5, Jupiter: .6, Saturn: .85 };
const POINT = FAR + 'attribute vec2 a; uniform float high, night; varying vec2 vA; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z = deep_(position) * gl_Position.w; gl_PointSize = clamp(a.x * projectionMatrix[1][1] * high * .5 / -p.z, 2.5, 22.); vA = vec2(a.y * night * behind_(position), a.y); }';
const NAMES = { 'ISS (ZARYA)': 'Space Station', 'CSS (TIANHE)': 'Chinese space station', HST: 'Hubble telescope' };
const LINES = { AAL: 'American', DAL: 'Delta', UAL: 'United', SWA: 'Southwest', AAY: 'Allegiant', ASA: 'Alaska', JBU: 'JetBlue', FFT: 'Frontier', NKS: 'Spirit', SKW: 'SkyWest', ENY: 'Envoy', RPA: 'Republic', EDV: 'Endeavor', JIA: 'PSA', FDX: 'FedEx', UPS: 'UPS', GTI: 'Atlas Air', EJA: 'NetJets', ACA: 'Air Canada', WJA: 'WestJet', BAW: 'British Airways', RYR: 'Ryanair', EZY: 'easyJet', AFR: 'Air France', DLH: 'Lufthansa', KLM: 'KLM' };
const nice = n => NAMES[n] || (/^STARLINK/.test(n) ? n.replace('STARLINK', 'Starlink') : / R\/B/.test(n) ? `Rocket stage (${n.replace(/ R\/B.*/, '')})` : n.replace(/\s*\(.*\)/, ''));

export class Sky {
  /** hooks: at() the watcher's { lat, lon } or null when Live is off; time() ms being shown; cover() cloud 0-1 */
  constructor(ctx, hooks) {
    const T = ctx.THREE, sky = ctx.modules.sky; Object.assign(this, { ctx, T, sky, hooks, shown: null, on: false, sats: [], up: [], planets: [], figures: [], count: { above: 0, lit: 0 }, ease: 1, cursor: 0, group: new T.Group() });
    this.group.visible = false; ctx.scene.add(this.group); this.real = new T.BufferGeometry(); this.own = sky.stars.points.geometry;
    // the original's moon, with the true phase
    this.sunV = new T.Vector3(0, 0, 1); sky.orbs.moonMesh.onBeforeRender = () => { if (this.on) sky.orbs.moonMat.uniforms.uSunV.value.copy(this.sunV); };
    const stars = sky.stars, update = stars.update.bind(stars); stars.update = dt => { update(dt); if (this.indoors) stars.material.uniforms.uVis.value = 0; if (this.on) stars.material.uniforms.uVis.value *= 1 - clamp((hooks.cover() - .45) / .45, 0, 1); };
    // northern lights only when the measured space weather is strong enough to reach this far from the pole
    const aurora = sky.aurora; if (aurora) { const go = aurora.update.bind(aurora), meshes = Object.values(aurora).filter(o => o?.isObject3D); aurora.update = (...a) => { go(...a); if (this.indoors || this.on && !this.polar) for (const o of meshes) o.visible = false; }; }
    stars.material.uniforms.uDome = { value: 0 }; stars.material.vertexShader = 'uniform float uDome;\n' + FAR + stars.material.vertexShader.replace('gl_Position = projectionMatrix * mv;', 'gl_Position = projectionMatrix * mv; if (uDome > .5) { vA *= behind_(p); gl_Position.z = deep_(p) * gl_Position.w; }'); stars.material.needsUpdate = true;
    const lines = new T.LineBasicMaterial({ color: 0x7fa6e8, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    lines.onBeforeCompile = s => { s.vertexShader = FAR + 'varying float vBehind;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vBehind = behind_(position); gl_Position.z = deep_(position) * gl_Position.w;'); s.fragmentShader = 'varying float vBehind;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= vBehind;'); }; lines.customProgramCacheKey = () => 'sky-lines';
    this.lines = new T.LineSegments(new T.BufferGeometry(), lines); this.lines.frustumCulled = false; this.lines.renderOrder = 2.1; this.lines.userData.noReflect = true; this.group.add(this.lines); this.linesOn = true;
    const g = new T.BufferGeometry(); this.most = 700; g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.most * 3), 3)); g.setAttribute('a', new T.BufferAttribute(new Float32Array(this.most * 2), 2)); g.setDrawRange(0, 0);
    this.dots = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { high: { value: 800 }, night: { value: 0 } }, vertexShader: POINT, fragmentShader: 'varying vec2 vA; void main() { float r = length(gl_PointCoord - .5) * 2.; float c = smoothstep(.42, .1, r), h = pow(max(0., 1. - r), 3.); gl_FragColor = vec4(vec3(1., .97, .9) * (c * 2.4 + h * .7) * vA.x, 1.); }' }));
    this.dots.frustumCulled = false; this.dots.renderOrder = 2.3; this.dots.userData.noReflect = true; this.group.add(this.dots); this.size = new T.Vector2();
    this.dome = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending, fog: false })); this.dome.visible = false; this.dome.frustumCulled = false; this.dome.renderOrder = 2.05; this.dome.userData.noReflect = true; this.group.add(this.dome);
  }
  /** How bright the night sky is here, from NASA's satellite picture of city lights: all the light within 100 km, near lights counting most. */
  async lights() {
    const at = this.hooks.at(), key = at && at.lat.toFixed(2) + at.lon.toFixed(2); if (!at || key === this.lightsFor) return; this.lightsFor = key;
    try {
      const S = 65536, rad = Math.PI / 180, s = Math.sin(at.lat * rad), X = (at.lon + 180) / 360 * S, Y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * S, km = 40075 * Math.cos(at.lat * rad) / S, R = Math.min(420, Math.ceil(100 / km)), w = 2 * R + 1, c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d', { willReadFrequently: true }), jobs = [];
      for (let y = Math.floor((Y - R) / 256); y <= Math.floor((Y + R) / 256); y++) for (let x = Math.floor((X - R) / 256); x <= Math.floor((X + R) / 256); x++) if (y >= 0 && y < 256) jobs.push((async () => { const b = await createImageBitmap(new Blob([await get(`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/8/${y}/${(x + 256) % 256}.png`)])); g.drawImage(b, x * 256 - Math.floor(X) + R, y * 256 - Math.floor(Y) + R); })());
      await Promise.all(jobs); if (this.lightsFor !== key) return; const d = g.getImageData(0, 0, w, w).data, way = new Float32Array(24); let sum = 0, near = 0;
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const v = d[(j * w + i) * 4]; if (v < 29) continue; const dx = i - R, dy = j - R, r = Math.hypot(dx, dy) * km; if (r > 100) continue; const q = ((v - 28) / 227) ** 2.2 * km * km / Math.max(r, 1.2) ** 2.5 * (r > 30 ? Math.exp((30 - r) / 60) : 1); sum += q; if (r < 3) near += q; else way[Math.floor(((Math.atan2(dx, -dy) / 6.28319 + 1) % 1) * 24)] += q; }
      this.glow = sum; this.dark = 6.6 - 2.6 * Math.min(1, sum / 12) ** .75; this.haze(way, near); this.drawn = 0;
    } catch (e) { console.warn('[sky] city lights not loaded', e.message); this.glow = null; this.dark = 5.4; this.dome.visible = false; }
  }
  haze(way, near) {                                                   // the orange glow on the horizon, stronger toward bigger or closer towns
    const p = [], c = [], ix = [], N = 48, H = [-2, 3, 8, 15, 25, 40, 62]; for (let i = 0; i <= N; i++) { let s = 0, m = 0; for (let k = 0; k < 24; k++) { const d = Math.abs(((k + .5) / 24 - i / N + 1.5) % 1 - .5) * 24, f = Math.exp(-d * d / 3); s += way[k] * f; m += f; } const a = Math.min(1, near / 9 + s / m * 5) ** .7; H.forEach((h, j) => { p.push(...onDome(A.aim([h, i / N * 360]), .985)); const f = a * (j ? j === 1 ? .6 : Math.exp(-h / 17) : 0) * (j === H.length - 1 ? 0 : 1); c.push(f, f * .62, f * .34); if (i < N && j < H.length - 1) { const o = i * H.length + j; ix.push(o, o + H.length, o + 1, o + 1, o + H.length, o + H.length + 1); } }); }
    const g = this.dome.geometry; g.setAttribute('position', new this.T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new this.T.Float32BufferAttribute(c, 3)); g.setIndex(ix); this.dome.visible = true;
  }
  /** The faintest star you could see right now: city lights and a bright moon both hide stars. */
  get limit() { if (look.dark) return 6; const m = this.moonAt ? this.moon.lit ** 1.6 * clamp((this.moonAt[0] + 2) / 30, 0, 1) : 0; return (this.dark ?? 5.4) - m * 1.5 * clamp(((this.dark ?? 5.4) - 3.4) / 3, .2, 1); }
  async space() {
    const at = this.hooks.at(); if (!at || Date.now() - (this.spaceAt || 0) < 36e5) return; this.spaceAt = Date.now();
    try { const rows = await json('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'), last = rows.at(-1), kp = +(last.Kp ?? last[1]), pole = [80.7, -72.7], r = Math.PI / 180, mag = Math.abs(Math.asin(Math.sin(at.lat * r) * Math.sin(pole[0] * r) + Math.cos(at.lat * r) * Math.cos(pole[0] * r) * Math.cos((at.lon - pole[1]) * r)) / r); this.kp = kp; this.polar = mag > 62.5 - 2 * kp; } catch { this.polar = false; }
  }
  moved() { this.spaceAt = 0; this.polar = false; this.shown = null; this.drawn = 0; this.up = []; this.swept = 0; this.fresh = null; }
  async load() {                                                      // once, the first time Live is on
    if (this.loading) return this.loading;
    const stars = async () => { const [s, names, lines, figures] = await Promise.all([file('stars.6.json'), file('starnames.json').catch(() => ({})), file('constellations.lines.json').catch(() => null), file('constellations.json').catch(() => null)]);
      this.stars = s.features.filter(f => f.properties.mag <= 6).map(f => ({ at: f.geometry.coordinates, mag: f.properties.mag, tint: clamp((+f.properties.bv + .3) / 1.9, 0, 1), name: names[f.id]?.name || '' }));
      this.lineList = (lines?.features || []).flatMap(f => f.geometry.coordinates.flatMap(l => l.slice(1).map((p, i) => [l[i], p]))); this.figureList = (figures?.features || []).map(f => ({ name: f.properties.name, english: f.properties.en, big: f.properties.rank, at: f.geometry.coordinates })); this.drawn = 0; };
    const sats = async g => { const list = (await json('/api/satellites?group=' + g)).map(r => Object.assign(A.orbit(r), { kind: g })); return g === 'stations' ? list.filter(o => /^(ISS \(ZARYA\)|CSS \(TIANHE\))$/.test(o.name)) : list; };
    return this.loading = Promise.allSettled([stars(), Promise.all(['stations', 'visual', 'starlink'].map(g => sats(g).catch(e => (console.warn('[sky]', e.message), this.missing = true, []))))]).then(r => {
      if (r[0].status === 'rejected') console.warn('[sky] stars not loaded', r[0].reason?.message);
      const seen = new Set(); this.sats = (r[1].value || []).flat().filter(o => { const k = o.id; if (seen.has(k) || !(o.turns > 0)) return false; seen.add(k); return true; });
      for (const o of this.sats) { o.label = nice(o.name); o.shine = o.label === 'Space Station' ? 1.6 : o.kind === 'stations' ? 1.1 : o.kind === 'visual' ? .75 : .34; }
      this.trains(); this.swept = 0; if (r[0].status === 'rejected' || this.missing) setTimeout(() => { this.loading = null; this.missing = false; }, 6e5);
    });
  }
  trains() {                                                          // freshly launched Starlinks still flying in a row
    const by = new Map(); for (const o of this.sats) if (o.kind === 'starlink' && o.turns > 15.4) { const k = o.id.slice(0, 8); by.has(k) ? by.get(k).push(o) : by.set(k, [o]); }
    this.trainList = []; for (const list of by.values()) { if (list.length < 10) continue; const t = Math.max(...list.map(o => o.t0)), a = list.map(o => (o.m + o.peri + (o.n0 + o.dPeri) * (t - o.t0) / 6e4)); const x = a.reduce((s, v) => s + Math.cos(v), 0) / a.length, y = a.reduce((s, v) => s + Math.sin(v), 0) / a.length; if (Math.hypot(x, y) < .97) continue; const mid = Math.atan2(y, x); list.sort((p, q) => Math.abs(Math.sin(a[list.indexOf(p)] - mid)) - Math.abs(Math.sin(a[list.indexOf(q)] - mid))); for (const o of list) { o.train = true; o.shine = .7; } list[0].label = `Starlink train (${list.length})`; list[0].lead = true; this.trainList.push(list[0]); }
  }
  /** Called while the scene works out its light, so the sun and moon stand where they really are. */
  light(world, relight) {
    const at = this.hooks.at(); if (!at) { relight(); return; }
    const want = this.hooks.time(); if (this.shown === null || Math.abs(want - this.shown) > 12 * 36e5) this.shown = want; else this.shown += (want - this.shown) * this.ease;
    const ms = this.shown, s = A.look(A.sun(ms).at, ms, at), m = this.moon = A.moon(ms), l = this.moonAt = A.lowered(A.look(m.at, ms, at), m.wide), sd = A.aim(s), md = A.aim(l), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
    this.sunAt = s; world.sunDir.set(...sd); world.moonDir.set(...md); world.sunPosition.set(0, .5, 0).addScaledVector(world.sunDir, 11.5); world.moonPosition.set(0, .5, 0).addScaledVector(world.moonDir, 11.5);
    const y = sd[1]; world.sunElevation = y; world.day = smooth(-.12, .12, y); world.night = 1 - smooth(-.2, .02, y); world.golden = smooth(-.06, .06, y) * (1 - smooth(.12, .42, y));
    // which way the bright side of the moon faces, for someone looking up at it
    const up = this.v1 ||= new this.T.Vector3(), right = this.v2 ||= new this.T.Vector3(); up.set(0, 1, 0).addScaledVector(world.moonDir, -md[1]).normalize(); right.crossVectors(world.moonDir, up); this.sunV.set(world.sunDir.dot(right), world.sunDir.dot(up), -world.sunDir.dot(world.moonDir)).normalize();
    relight(); if (y <= -.03) world.lightIntensity *= .4 + .6 * m.lit * smooth(-.02, .2, md[1]);   // moonlight only when there is a moon
  }
  update(dt) {
    const at = this.hooks.at(); this.ease = 1 - Math.exp(-dt * 7);
    if (!at) { if (this.on) { this.on = false; this.shown = null; this.group.visible = false; this.sky.stars.points.geometry = this.own; this.sky.stars.material.uniforms.uDome.value = 0; } return; }
    if (!this.on) { this.on = true; this.group.visible = true; this.load(); } if (this.shown === null) return;
    this.space(); this.lights(); const ms = this.shown, night = this.night = this.sky.stars.material.uniforms.uVis.value, moving = Math.abs(ms - (this.lastMs ?? ms)) > 5000 * Math.max(dt, .016); this.lastMs = ms;
    if (this.stars && (!this.drawn || Math.abs(ms - this.drawn) > 15000)) this.draw(ms, at);
    this.dome.material.opacity = this.ctx.world.night * (.055 + .05 * this.hooks.cover()); this.lines.material.opacity = night * [0, .13, .42][look.lines]; this.lines.visible = look.lines > 0 && night > .02;
    const watch = A.watcher(ms, at), n = this.sats.length;
    if (n) {                                                          // sweep the whole list a slice at a time, then follow the ones above the horizon every frame
      if (Math.abs(ms - (this.swept ?? 0)) > 45000 && !this.fresh) { this.fresh = []; this.cursor = 0; this.sweepAt = ms; }
      if (this.fresh && moving) { this.fresh = null; if (Math.abs(ms - this.swept) > 24e4) { this.up = []; this.swept = 0; } }
      if (this.fresh) { const end = Math.min(n, this.cursor + 900); for (; this.cursor < end; this.cursor++) { const o = this.sats[this.cursor], s = watch(A.fly(o, ms)); if (s.alt > -3) this.fresh.push(o); } if (this.cursor >= n) { this.up = this.fresh; this.fresh = null; this.swept = this.sweepAt; } }
    }
    const p = this.dots.geometry.attributes.position, a = this.dots.geometry.attributes.a; let k = 0, above = 0, lit = 0;
    for (const o of this.up) {
      const s = watch(A.fly(o, ms)); o.alt = s.alt; o.far = s.far; o.dir = s.dir; o.lit = s.sunlit; o.seen = false; if (s.alt < 0) continue; if (o.kind === 'starlink' && s.alt > 10) { above++; if (s.sunlit) lit++; }
      if (!look.sats || !s.sunlit || s.alt < 4 || k >= this.most) continue; o.seen = true; o.pos = onDome(s.dir, .97); p.setXYZ(k, ...o.pos); const near = clamp(700 / s.far, .3, 1.3) * clamp((s.alt - 3) / 10, .2, 1); a.setXY(k, .05 + o.shine * .05, Math.min(1.6, o.shine * near * 1.5)); k++;
    }
    this.count = { above, lit }; p.needsUpdate = a.needsUpdate = true; this.dots.geometry.setDrawRange(0, k); this.dots.material.uniforms.night.value = night; this.dots.material.uniforms.high.value = this.ctx.renderer.getDrawingBufferSize(this.size).y;
  }
  draw(ms, at) {                                                      // stars, planets and constellation lines for this moment
    this.drawn = ms; const lim = this.limit; this.faint = lim; const T = this.T, list = this.stars, pl = this.planets = A.planets(ms).map(q => { const s = A.look(q.at, ms, at); return { ...q, alt: s[0], az: s[1], dir: A.aim(s), pos: onDome(A.aim(s)) }; }), n = list.length + pl.length, pos = new Float32Array(n * 3), star = new Float32Array(n * 3);
    const put = (i, dir, alt, mag, tint) => { const fade = clamp((lim - mag) / .9 + .15, 0, 1); if (alt < 0 || !fade) { pos.set([0, -900, 0], i * 3); return; } pos.set(onDome(dir), i * 3); star.set([(i * .61803) % 1, clamp(((6 - mag) / 5.4) ** .8, .2, 1.9) * clamp(alt / 9, .25, 1) * (.35 + .65 * fade), tint], i * 3); };
    list.forEach((s, i) => { const q = A.look(A.toDate(s.at, ms), ms, at); s.alt = q[0]; s.dir = A.aim(q); s.pos = onDome(s.dir); put(i, s.dir, s.alt, s.mag, s.tint); }); this.visible = list.reduce((n, s) => n + (s.alt > 5 && s.mag < lim), 0); pl.forEach((q, i) => put(list.length + i, q.dir, q.alt, q.mag, TINT[q.name]));
    const g = this.real; if (g.attributes.position?.count === n) { g.attributes.position.array.set(pos); g.attributes.aStar.array.set(star); g.attributes.position.needsUpdate = g.attributes.aStar.needsUpdate = true; } else { g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aStar', new T.BufferAttribute(star, 3)); }
    this.sky.stars.points.geometry = g; this.sky.stars.material.uniforms.uDome.value = 1;
    const v = [], P = c => { const q = A.look(A.toDate(c, ms), ms, at); return q[0] < 1 ? null : onDome(A.aim(q)); }; for (const [a, b] of this.lineList) { const p = P(a), q = p && P(b); if (q) v.push(...p, ...q); } this.lines.geometry.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    this.figures = this.figureList.map(f => { const q = A.look(A.toDate(f.at, ms), ms, at); return { ...f, alt: q[0], az: q[1], pos: onDome(A.aim(q)) }; }).filter(f => f.alt > 12);
  }
  /** Bright passes in the coming hours that you could really see: high enough, sunlit, against a dark sky. */
  async passes(from, hours = 24) {
    const at = this.hooks.at(); if (!at) return []; await this.load(); const want = [...this.sats.filter(o => o.kind === 'stations' || o.label === 'Hubble telescope'), ...(this.trainList || []).slice(0, 6), ...this.sats.filter(o => o.kind === 'visual')], out = [], dark = [];
    for (let t = from; t < from + hours * 36e5; t += 30000) if (A.look(A.sun(t).at, t, at)[0] < -5) dark.push([t, A.watcher(t, at)]);
    let clock = performance.now();
    for (const o of want) {
      let now = null; for (const [t, w] of dark) { const s = w(A.fly(o, t)), ok = s.alt > 10 && s.sunlit; if (ok && now && t - now.end < 40000) { now.end = t; if (s.alt > now.high) Object.assign(now, { high: s.alt, best: t, bearing: A.bearing(s.dir) }); } else if (ok) { now = { o, name: o.label, start: t, end: t, best: t, high: s.alt, bearing: A.bearing(s.dir), rise: A.bearing(s.dir) }; out.push(now); } }
      if (performance.now() - clock > 10) { await new Promise(r => setTimeout(r, 0)); clock = performance.now(); }
    }
    const major = p => p.o.kind === 'stations' || p.o.lead || p.name === 'Hubble telescope', good = out.filter(p => p.end > from && p.high > (major(p) ? 15 : 55));
    return [...good.filter(major), ...good.filter(p => !major(p)).sort((a, b) => b.high - a.high).slice(0, 4)].sort((a, b) => a.start - b.start);
  }
}

// ---------- aircraft ----------
const KM = .228, REACH = 24;                                         // glass units per km: the sky in the glass is about 50 km across
const spot = (e, n) => [e * KM, -n * KM], high = (m, top = 0) => { const low = Math.max(1.35, top + .35); return low + Math.max(.4, 6.1 - low) * clamp(m / 12800, 0, 1) ** .7; };   // always over the highest thing in the glass
export class Planes {
  /** hooks: at() or null when planes should not show (Live off, or a later hour is on show) */
  constructor(ctx, hooks) {
    const T = ctx.THREE; Object.assign(this, { ctx, T, hooks, list: new Map(), on: true, clock: 0, routes: new Map(), group: new T.Group(), note: '', busy: false }); ctx.scene.add(this.group); Solid.T ||= T;
    this.skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .1, side: T.DoubleSide, emissive: 0x9fb4cc, emissiveIntensity: .05 }); this.shapes = { jet: this.jet(1), heavy: this.jet(1.3), prop: this.prop(), heli: this.heli() };
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(600 * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(600 * 3), 3));
    this.lamps = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { high: { value: 800 } }, vertexShader: 'attribute vec3 color; varying vec3 vC; uniform float high; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = clamp(.075 * projectionMatrix[1][1] * high * .5 / -p.z, 3., 26.); vC = color * mix(.2, 1., smoothstep(.3, 5.5, -p.z)); }', fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * (smoothstep(.4, .05, r) * 2.5 + pow(max(0., 1. - r), 3.)), 1.); }' })); this.lamps.frustumCulled = false; this.lamps.userData.noReflect = true; this.lamps.renderOrder = 6; this.group.add(this.lamps); this.size = new T.Vector2();
    this.trail = new T.PlaneGeometry(1, 1); this.trail.translate(-.5, 0, 0); this.trail.rotateX(-Math.PI / 2); this.trailSkin = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uNight: ctx.uniforms.uNight }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uNight; varying vec2 u; void main() { float y = abs(u.y - .5) * 2., two = exp(-pow((y - .45) * 5., 2.)) + .35 * smoothstep(1., .2, y) * (1. - u.x); gl_FragColor = vec4(vec3(.95, .97, 1.) * (1. - uNight * .75), two * pow(u.x, 1.6) * .5 * (1. - uNight * .6)); }' });
  }
  jet(k) { const s = new Solid(), w = [.86, .88, .9], g = [.55, .58, .62], b = [.1, .2, .42], tri = (a, c, d, col) => s.tri(a, c, d, col), P = (x, y, z) => [x * .34 * k, y * .34 * k, z * .34 * k]; const ring = (x, r, y = 0) => [...Array(8)].map((_, i) => { const t = i / 8 * 6.283; return P(x, y + Math.cos(t) * r, Math.sin(t) * r); }), seg = [[.5, .004, -.012], [.46, .03, -.004], [.38, .05, 0], [-.22, .05, 0], [-.42, .024, .018], [-.5, .006, .028]].map(q => ring(...q));
    for (let n = 1; n < seg.length; n++) for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; s.quad(seg[n - 1][i], seg[n - 1][j], seg[n][j], seg[n][i], w); }
    for (const z of [-1, 1]) { s.quad(P(.12, -.02, .04 * z), P(-.03, -.02, .04 * z), P(-.2, .015, .48 * z), P(-.14, .015, .48 * z), g); s.quad(P(-.38, .02, .02 * z), P(-.47, .02, .02 * z), P(-.52, .025, .18 * z), P(-.47, .025, .18 * z), g); for (let i = 0; i < 6; i++) { const t = i / 6 * 6.283, u = (i + 1) / 6 * 6.283, q = (x, t) => P(x, -.055 + Math.cos(t) * .026, .17 * z + Math.sin(t) * .026); s.quad(q(.11, t), q(.11, u), q(-.01, u), q(-.01, t), w); } }
    s.quad(P(-.34, .04, 0), P(-.46, .03, 0), P(-.53, .2, 0), P(-.47, .2, 0), b); return { geo: s.geometry(), tip: .48 * .34 * k, at: -.17 * .34 * k, tail: -.5 * .34 * k, long: .34 * k }; }
  prop() { const s = new Solid(), w = [.88, .87, .83], r = [.55, .12, .1]; s.box(0, -.012, 0, .15, .03, .024, w); s.box(.02, .016, 0, .06, .016, .022, [.1, .13, .16]); s.box(.025, .03, 0, .036, .005, .24, w); s.box(-.08, 0, 0, .026, .004, .08, w); s.box(-.085, 0, 0, .025, .045, .004, r); s.box(.078, -.032, 0, .003, .068, .006, [.25, .25, .25]); return { geo: s.geometry(), tip: .12, at: .02, tail: -.09, long: .17 }; }
  heli() { const s = new Solid(), w = [.2, .3, .42]; s.box(.02, -.018, 0, .08, .042, .04, w); s.box(-.065, .002, 0, .1, .012, .01, w); s.box(-.115, -.005, 0, .012, .035, .004, w); for (const z of [-.02, .02]) s.box(.02, -.034, z, .08, .004, .004, [.3, .3, .3]); const o = new Solid(); for (const t of [0, 1.571]) o.box(0, 0, 0, .19, .002, .009, [.12, .12, .12], t); return { geo: s.geometry(), rotor: o.geometry(), tip: .02, at: .02, tail: -.12, long: .16 }; }
  async poll(at) {
    this.busy = true; loadAircraft(this.T).then(() => { if (aircraftReady()) for (const p of this.list.values()) this.dress(p); });
    try {
      const got = await json(`/api/planes?lat=${at.lat.toFixed(1)}&lon=${at.lon.toFixed(1)}`), skew = Date.now() / 1000 - got.now, seen = new Set(); if (!this.hooks.at()) return;
      for (const q of got.planes) {
        if (q.alt_baro === 'ground' || !(q.gs > 25) || q.category?.[0] === 'C') continue; const metres = (+q.alt_geom || +q.alt_baro || 0) * .3048, track = (q.track || 0) * Math.PI / 180, v = q.gs * .000514444, now = Date.now() / 1000, late = clamp(now - q.at - skew, 0, 60);
        const e = (((q.lon - at.lon + 540) % 360) - 180) * 111.32 * Math.cos(at.lat * Math.PI / 180) + Math.sin(track) * v * late, n = (q.lat - at.lat) * 110.95 + Math.cos(track) * v * late; seen.add(q.hex); let p = this.list.get(q.hex);
        if (!p) { if (Math.hypot(e / 25, n / 16) > 1.25) continue; p = this.add(q); this.list.set(q.hex, p); p.e = e; p.n = n; p.m = metres; p.turn = track; }
        Object.assign(p, { de: e - p.e, dn: n - p.n, dm: metres - p.m, track, v, climb: (q.baro_rate || 0) * .00508, info: q, last: now }); if (Math.hypot(p.de, p.dn) > 3) { p.e = e; p.n = n; p.de = p.dn = 0; }
      }
      for (const [k, p] of this.list) if (!seen.has(k) && Date.now() / 1000 - p.last > 25) this.drop(k); this.note = ''; this.routeNext();
    } catch (e) { this.note = 'The flight tracker is not answering right now.'; } finally { this.busy = false; }
  }
  /** swaps the simple shape for the detailed one */
  dress(p, q = p.info) {
    if (p.craft || !aircraftReady()) return; const l = looks(q), c = p.craft = build(l); for (const m of [...p.o.children]) p.o.remove(m); p.rotor = null; p.o.add(c.group); p.shape = c; p.kind = l.model === 'heli' ? 'heli' : l.model === 'prop' ? 'prop' : 'jet';
    if (p.kind === 'jet') this.wake(p); else p.trail = null; p.o.traverse(m => { m.frustumCulled = false; }); p.name = this.title(p, q);
  }
  wake(p) { p.trail = new this.T.Mesh(this.trail, this.trailSkin); p.trail.position.x = p.shape.tail; p.trail.renderOrder = 5; p.trail.userData.noReflect = true; p.trail.visible = false; p.o.add(p.trail); }
  add(q) {
    const T = this.T, kind = q.category === 'A7' ? 'heli' : /^A[45]$/.test(q.category) ? 'heavy' : q.category === 'A1' || /^(C1|C2|P28|PA|BE3|SR2|DA4|M20)/.test(q.t || '') ? 'prop' : 'jet', shape = this.shapes[kind], o = new T.Group(), body = new T.Mesh(shape.geo, this.skin); body.castShadow = false; o.add(body); o.scale.setScalar(.001);
    const p = { o, kind, shape, plane: true, pos: o.position, call: (q.flight || '').trim(), born: performance.now(), r: Math.random() * 9 }; if (shape.rotor) { p.rotor = new T.Mesh(shape.rotor, this.skin); p.rotor.position.set(.02, .03, 0); o.add(p.rotor); }
    if (kind === 'jet' || kind === 'heavy') this.wake(p); this.dress(p, q); o.traverse(m => { m.frustumCulled = false; }); this.group.add(o); p.name = this.title(p, q); return p;
  }
  title(p, q = p.info) { const r = p.route; if (r) return `${r.airline ? `${r.airline} ${p.call.replace(/^[A-Z]+0*/, '')}` : p.call} to ${r.to.city}`; const l = LINES[p.call.slice(0, 3)]; if (/^[A-Z]{3}\d/.test(p.call)) return l ? `${l} ${p.call.slice(3).replace(/^0+/, '')}` : p.call; return p.kind === 'heli' ? 'Helicopter' : q?.desc ? q.desc.toLowerCase().replace(/(^|[\s-])\w/g, c => c.toUpperCase()).slice(0, 26) : p.kind === 'prop' ? 'Small plane' : 'Aircraft'; }
  drop(k) { const p = this.list.get(k); if (p) { this.group.remove(p.o); p.gone = true; this.list.delete(k); } }
  clear() { for (const k of [...this.list.keys()]) this.drop(k); this.clock = 0; }
  /** Where a flight is going, from its flight number. Dropped when the plane is nowhere near that route. */
  async route(p) {
    if (p.route !== undefined || !/^[A-Z]{3}\d/.test(p.call)) return p.route || null;
    if (!this.routes.has(p.call)) this.routes.set(p.call, json('https://api.adsbdb.com/v0/callsign/' + encodeURIComponent(p.call)).then(r => r.response?.flightroute || null).catch(() => null));
    const f = await this.routes.get(p.call), q = p.info; let r = null;
    if (f?.origin && f.destination && q) { const km = (a, b) => { const x = (a.longitude - b.longitude) * 111 * Math.cos((a.latitude + b.latitude) * Math.PI / 360), y = (a.latitude - b.latitude) * 111; return Math.hypot(x, y); }, here = { latitude: q.lat, longitude: q.lon }, whole = km(f.origin, f.destination), a = km(f.origin, here), b = km(here, f.destination), brg = Math.atan2((f.destination.longitude - q.lon) * Math.cos(q.lat * Math.PI / 180), f.destination.latitude - q.lat), off = Math.abs(((brg - p.track + 9.4248) % 6.2832) - 3.1416);
      if (a + b < whole * 1.25 + 120 && (b < 120 || a < 120 || off < 1.2)) r = { airline: f.airline?.name?.replace(/ (Air ?lines|Airways|Air Lines).*$/i, '') || '', from: { city: f.origin.municipality, code: f.origin.iata_code, name: f.origin.name }, to: { city: f.destination.municipality, code: f.destination.iata_code, name: f.destination.name, lat: f.destination.latitude, lon: f.destination.longitude }, whole }; }
    p.route = r; p.name = this.title(p); return r;
  }
  async routeNext() { const near = [...this.list.values()].filter(p => p.route === undefined && /^[A-Z]{3}\d/.test(p.call)).sort((a, b) => Math.hypot(a.e, a.n) - Math.hypot(b.e, b.n)).slice(0, 5); for (const p of near) await this.route(p); }
  /** how big an aircraft is drawn here. Over a real place it has its true length against the houses, but it is never too small to see nor too big for the glass. Its shape is made for an airliner of .34 */
  fit(p) { const u = this.hooks.unit?.() || 0, metres = p.craft?.metres || { heavy: 60, prop: 8.5, heli: 12 }[p.kind] || 37.6, small = p.kind === 'prop' || p.kind === 'heli', now = p.shape.long; return p.fit = !u ? 1 : clamp(metres * u, small ? .12 : metres > 50 ? .22 : .19, metres > 50 ? .62 : u > .02 ? .34 : .48) / now; }
  far(p) { return Math.hypot(p.e, p.n); }
  /** The aircraft itself: its maker, owner and a photo. */
  async airframe(p) { const k = p.info.hex; if (!/^[0-9a-f]{6}$/i.test(k)) return null; const kept = this.frames ||= new Map(); if (!kept.has(k)) kept.set(k, json('https://api.adsbdb.com/v0/aircraft/' + k).then(r => r.response?.aircraft || null).catch(() => null)); return p.frame = await kept.get(k); }
  update(dt) {
    const at = this.on ? this.hooks.at() : null; this.group.visible = !!at; if (!at) { if (this.list.size) this.clear(); return; }
    this.clock -= dt; if (this.clock <= 0 && !this.busy && !document.hidden) { this.clock = 10; this.poll(at); }
    const P = this.lamps.geometry.attributes.position, c = this.lamps.geometry.attributes.color, night = .25 + .75 * this.ctx.uniforms.uNight.value, t = performance.now() / 1000, now = Date.now() / 1000; let k = 0;
    for (const [id, p] of this.list) {
      if (now - p.last > 60) { this.drop(id); continue; }
      const f = 1 - Math.exp(-dt * .9), a = p.de * f, b = p.dn * f, h = p.dm * f; p.de -= a; p.dn -= b; p.dm -= h; p.e += Math.sin(p.track) * p.v * dt + a; p.n += Math.cos(p.track) * p.v * dt + b; p.m = Math.max(60, p.m + p.climb * dt + h);
      const d = ((p.track - p.turn + 9.4248) % 6.2832) - 3.1416, step = d * (1 - Math.exp(-dt * 1.2)); p.turn += step; p.bank = (p.bank || 0) + (clamp(step / Math.max(dt, .001) * 2.2, -.5, .5) - (p.bank || 0)) * Math.min(1, dt * 2);
      const [x, z] = spot(p.e, p.n), edge = Math.min(5.75 - Math.abs(x), 3.75 - Math.abs(z)), size = clamp(edge / .3, .001, 1) * clamp((performance.now() - p.born) / 900, .001, 1) * this.fit(p); p.o.visible = edge > 0; p.o.position.set(x, high(p.m, this.hooks.summit?.()), z); p.o.rotation.set(p.bank, Math.PI / 2 - p.turn, clamp(p.climb / 60, -.2, .2), 'YZX'); p.o.scale.setScalar(size); p.inside = edge > .12; const lit = clamp(size / p.fit, 0, 1); if (!p.o.visible) continue;
      if (p.craft) p.craft.step(dt, p.o.position.distanceTo(this.ctx.camera.position) < p.shape.long * 9); if (p.rotor) p.rotor.rotation.y += dt * 24;
      if (p.trail) { const l = p.m > 8000 ? clamp(2.2 * (p.m - 8000) / 1500, 0, 2.2) : 0; p.trail.visible = l > .1 && look.trails; const back = Math.min(l, clamp(Math.min((x + 5.85 * Math.sign(Math.sin(p.turn) || 1)) / (Math.sin(p.turn) || 1e-6), (-z + 3.85 * Math.sign(Math.cos(p.turn) || 1)) / (Math.cos(p.turn) || 1e-6)), .05, 9)); p.trail.scale.set(back, 1, .05); }
      if (k < 590) { const s = Math.sin(p.turn), q = Math.cos(p.turn), put = (along, side, r, g, b_) => { P.setXYZ(k, x + s * along + q * side, p.o.position.y + .004, z - q * along + s * side); c.setXYZ(k++, r * night * lit, g * night * lit, b_ * night * lit); }, blink = (t * .9 + p.r) % 1 < .07 ? 3 : 0, red = (t * .7 + p.r) % 1 < .14 ? 2.2 : 0; put(p.shape.at * p.fit, -p.shape.tip * p.fit, .9, .05, .03); put(p.shape.at * p.fit, p.shape.tip * p.fit, .05, .8, .2); put(p.shape.tail * p.fit, 0, blink, blink, blink); put(0, 0, red, red * .08, red * .04); if (p.m < 3000 && p.kind !== 'heli') put(p.shape.long * .4 * p.fit, 0, 1.6, 1.5, 1.25); }
    }
    this.lamps.geometry.setDrawRange(0, k); P.needsUpdate = c.needsUpdate = true; this.lamps.material.uniforms.high.value = this.ctx.renderer.getDrawingBufferSize(this.size).y;
  }
}

// ---------- name tags for things that move ----------
const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
export class Tags {
  constructor(ctx, layer) { Object.assign(this, { ctx, layer, shown: new Map(), clock: 0, v: new ctx.THREE.Vector3(), picked: null, pen: document.createElement('canvas').getContext('2d') }); this.solid = new Solids(ctx); this.pen.font = '600 12px "Segoe UI",Roboto,Arial,sans-serif'; }
  spot(q) { if (q.dome && ahead(q, this.ctx.camera.position)) return null; const v = this.v.set(...(Array.isArray(q) ? q : [q.x, q.y, q.z])).project(this.ctx.camera); return v.z > 1 || v.z < -1 ? null : [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }
  /** does a house, a hill or a tree stand in front of it, or of any part of its name just above it? w: how wide the name is, in pixels */
  behind({ pos: q, thing }, w = 0) {
    const v = this.v.set(...(Array.isArray(q) ? q : [q.x, q.y, q.z])), cam = this.ctx.camera; if (this.solid.between(v, !thing)) return true; const { x, y, z } = v.project(cam), n = Math.max(1, Math.ceil(w / 60));
    for (let i = 0; i <= n; i++) if (this.solid.between(v.set(x + (i / n - .5) * w * 2 / innerWidth, y + 44 / innerHeight, z).unproject(cam), !thing)) return true; return false;
  }
  /** list: { key, name, pos, color, rank, bare } */
  update(dt, list) {
    this.clock -= dt; this.solid.update(dt); const now = new Map(list.map(q => [q.key, q])), small = innerWidth < 700;
    if (this.clock <= 0) {
      this.clock = .35; const keep = new Set(), busy = [...document.querySelectorAll('#lv-bar,#live section:not([hidden])')].map(box), places = [...document.querySelectorAll('#lv-names .is-in span')].map(box);
      for (const q of list.sort((a, b) => b.rank + (this.shown.has(b.key) ? .3 : 0) + (b.key === this.picked ? 99 : 0) - a.rank - (this.shown.has(a.key) ? .3 : 0) - (a.key === this.picked ? 99 : 0))) { if (keep.size >= (small ? 9 : 20)) break; const s = this.spot(q.pos), w = this.pen.measureText(q.name).width + 26; if (!s || s[0] - w / 2 < 4 || s[0] + w / 2 > innerWidth - 4 || s[1] < 34 || s[1] > innerHeight - 20) continue; const r = [s[0] - w / 2 - 4, s[1] - 34, s[0] + w / 2 + 4, s[1] - 6]; const over = b => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]; if (busy.some(over) || q.bare && places.some(over) || this.behind(q, w)) continue; busy.push(r); keep.add(q.key); }
      for (const [k, e] of this.shown) if (!keep.has(k)) { this.shown.delete(k); e.classList.remove('is-in'); setTimeout(() => e.remove(), 220); }
      for (const k of keep) if (!this.shown.has(k)) { const e = document.createElement('div'), q = now.get(k); e.className = 'lv-name is-sky' + (q.bare ? ' is-bare' : ''); e.style.setProperty('--c', q.color); e.append(document.createElement('span')); this.layer.append(e); this.shown.set(k, e); requestAnimationFrame(() => e.classList.add('is-in')); }
    }
    for (const [k, e] of this.shown) { const q = now.get(k), s = q && this.spot(q.pos); if (!s) { e.style.opacity = 0; continue; } const n = e.firstChild; if (n.textContent !== q.name) { n.textContent = q.name; e.w = 0; } e.w ||= n.offsetWidth; e.style.opacity = ''; e.style.transform = `translate(${(s[0] - e.w / 2).toFixed(1)}px,${(s[1] - 32).toFixed(1)}px)`; e.classList.toggle('is-picked', k === this.picked); }
  }
  under(x, y, list) { for (const q of list) { const e = this.shown.get(q.key), s = e && this.spot(q.pos); if (s && Math.abs(x - s[0]) < e.w / 2 + 4 && y > s[1] - 38 && y < s[1] + 4) return q; } return null; }
}
