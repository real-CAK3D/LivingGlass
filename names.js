// Names in My area: businesses, landmarks and streets. Finds what stands where, hangs signs on the shopfronts,
// floats labels over the scene, and says what a tapped building is.
import { W, D, clamp, hex, rect, area } from './diorama.js';
import { inside } from './places.js';

const parse = (t, d) => { try { return JSON.parse(t) ?? d; } catch { return d; } };
const plain = s => s.normalize('NFKD').toLowerCase().replace(/&/g, 'and').replace(/\b(the|llc|inc|co|corp|ltd|pc|pllc)\b/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const GROUPS = [                                                      // what a place is, its label colour, how much it stands out
  ['park', /(?<!amusement_)park(?!ing)|(?<!and_)garden(?!_)|playground|trail|golf|cemetery|zoo|beach|nature|lake|stadium|arena|sports_complex/, '#7fd08a', .75],
  ['care', /hospital|clinic|health|medical|dent|doctor|pharm|surgery|veterin|therap|medicine|chiro|eye_care|vision/, '#ff9b9b', .15],
  ['learn', /school|college|university|campus|library|museum|gallery|historic|monument|landmark|attraction|theat|cinema|music_venue|arts/, '#ffd27a', .6],
  ['civic', /worship|church|mosque|temple|synagogue|town_hall|government|police|fire_station|post_office|courthouse|community/, '#d9c7ff', .5],
  ['food', /food|restaurant|eatery|cafe|coffee|bar\b|pub\b|brew|bakery|pizza|juice|ice_cream|dessert|fast_food/, '#ffb066', .55],
  ['stay', /lodging|hotel|motel|inn\b|hostel|resort/, '#c3a6ff', .5],
  ['shop', /shop|store|market|grocery|supermarket|mall|retail|fuel|gas_station|car_wash|auto|vehicle|dealer|florist|boutique|laundry|salon|barber|gym|fitness|bank|credit_union/, '#8cc8ff', .45],
  ['work', /./, '#cfd3d6', 0],
].map(([id, test, color, weight]) => ({ id, test, color, weight }));
export const COLOR = Object.fromEntries(GROUPS.map(g => [g.id, g.color]));
const JUNK = /^(atm|parking|bus|bicycle|collection|ev_charg|toilet|bench|waste|drinking|parking_garage|gate|entrance|swimming_pool|pitch|motorcycle|railway|recycling)/;
const OSM = /park|school|hospital|college|university|museum|stadium|worship|library|town_hall|police|fire_station|golf|cemetery|castle|attraction|zoo|theatre|cinema|lodging|grocery|fuel|restaurant|fast_food|cafe|bar|beer|shop|bank|post|pharmacy|clothing|bakery|gallery|monument|garden|playground|sports|veterinary|car|hairdresser|laundry|ice_cream|alcohol/;
const WORDS = s => s.replace(/_/g, ' ').replace(/\bb2b\b/g, 'business').replace(/^./, c => c.toUpperCase());

/** Quick answers to "which building is here?" */
export class Index {
  constructor(blocks) {
    this.cells = new Map(); this.step = .25;
    for (const b of blocks) { const xs = b.ring.map(p => p[0]), zs = b.ring.map(p => p[1]); b.box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; for (let i = Math.floor(b.box[0] / .25); i <= Math.floor(b.box[2] / .25); i++) for (let j = Math.floor(b.box[1] / .25); j <= Math.floor(b.box[3] / .25); j++) { const k = i * 1000 + j; this.cells.has(k) ? this.cells.get(k).push(b) : this.cells.set(k, [b]); } }
  }
  at(x, z) { let best = null; for (const b of this.cells.get(Math.floor(x / .25) * 1000 + Math.floor(z / .25)) || []) if (x >= b.box[0] && x <= b.box[2] && z >= b.box[1] && z <= b.box[3] && (!best || b.top > best.top) && inside([x, z], b.ring)) best = b; return best; }
  near(x, z, r) {                                                     // the closest building within r
    const here = this.at(x, z); if (here) return here; let best = null, seen = new Set();
    for (let i = Math.floor((x - r) / .25); i <= Math.floor((x + r) / .25); i++) for (let j = Math.floor((z - r) / .25); j <= Math.floor((z + r) / .25); j++) for (const b of this.cells.get(i * 1000 + j) || []) { if (seen.has(b)) continue; seen.add(b); b.ring.forEach((p, n) => { const q = b.ring[(n + 1) % b.ring.length], d = off(x, z, p, q).d; if (d < r && (!best || d < best.d)) best = { b, d }; }); }
    return best?.b || null;
  }
  hidden(p, cam) {                                                    // does a building stand between this spot and the camera?
    const dx = cam.x - p[0], dy = cam.y - p[1], dz = cam.z - p[2], l = Math.hypot(dx, dy, dz) || 1;
    for (let t = .03; t < l; t += .03) { const y = p[1] + dy / l * t; if (y > 2.2) return false; const b = this.at(p[0] + dx / l * t, p[2] + dz / l * t); if (b && y < b.top) return true; } return false;
  }
  hit(o, d) {                                                         // the first building a line of sight meets
    for (let t = 0; t < 60; t += .012) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < -.1) return null; if (Math.abs(x) > 6 || Math.abs(z) > 4 || y > 6) continue; const b = this.at(x, z); if (b && y < b.top) return b; }
    return null;
  }
}
function off(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1), X = a[0] + dx * t, Z = a[1] + dz * t; return { d: Math.hypot(X - x, Z - z), t, x: X, z: Z }; }

/** each(fn) feeds map features in glass units. Returns places sorted by how much they stand out. m = glass units per metre. */
export function findPlaces({ shops, osm, blocks, index, ground, m }) {
  const all = [], within = (x, z) => Math.abs(x) < 5.9 && Math.abs(z) < 3.9;
  const add = p => { const g = GROUPS.find(q => q.test.test(p.tags)); all.push({ ...p, group: g.id, rank: g.weight + p.extra, key: plain(p.name) }); };
  shops((f, [x, z]) => {
    const q = f.props, name = q['@name']?.trim(), kind = q.basic_category || ''; if (!name || !within(x, z) || /closed/.test(q.operating_status || '') || JUNK.test(kind) || /collection point|\batm\b|redbox|coinstar/i.test(name) || (+q.confidence || 0) < .55) return;
    const a = parse(q.addresses, [])[0], web = parse(q.websites, []).find(u => /^https?:\/\/[^\s]+$/i.test(u)), phone = parse(q.phones, [])[0], tags = `${kind} ${(parse(q.taxonomy, {}).hierarchy || []).join(' ')}`;
    add({ name, x, z, tags, kind: kind ? WORDS(kind) : '', phone, web, address: a?.freeform, extra: +q.confidence * .4 + (q.brand ? .3 : 0) + (web ? .1 : 0) });
  });
  const listed = all.length > 0, known = new Map(); for (const p of all) known.has(p.key) ? known.get(p.key).push(p) : known.set(p.key, [p]);
  osm((f, [x, z]) => {
    const q = f.props, name = (q['name:en'] || q.name || '').trim(), tags = `${q.class || ''} ${q.subclass || ''}`; if (!name || !within(x, z)) return;
    const same = known.get(plain(name))?.find(p => Math.hypot(p.x - x, p.z - z) < 150 * m); if (same) { if (!same.both) { same.both = true; same.rank += .5; } return; }   // on both maps: surely there
    if (JUNK.test(q.class || '') || !OSM.test(tags)) return; add({ name, x, z, tags, kind: WORDS(q.subclass || q.class), extra: listed ? .45 : .5 });
  });
  for (const b of blocks) if (b.name) { const [x, z] = [(b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2]; if (!known.get(plain(b.name))?.some(p => Math.hypot(p.x - x, p.z - z) < 150 * m) && within(x, z)) add({ name: b.name, x, z, tags: b.kind || 'work', kind: 'Building', extra: .5 }); }
  all.sort((a, b) => b.rank - a.rank);
  const kept = new Map(), out = [];
  for (const p of all) {                                              // the same place is often listed twice
    const twins = kept.get(p.key) || []; if (!p.key || twins.some(q => Math.hypot(p.x - q.x, p.z - q.z) < 90 * m)) continue; twins.push(p); kept.set(p.key, twins);
    if (p.group !== 'park') p.block = index.near(p.x, p.z, 14 * m); if (p.block) (p.block.places ||= []).push(p);
    // People who work from home are listed too. They are shown when you tap the building, not as a floating name over a house.
    p.quiet = p.block?.house && /work|care/.test(p.group) && !p.both; if (p.name.length > 34) p.rank -= .3;
    p.y = (p.block ? p.block.top : ground(p.x, p.z)) + Math.max(1.5 * m, .03); out.push(p);
  }
  return out;
}

/** Streets by name, each with a few spots where its label may stand. */
export function findStreets(lines, ground, m) {
  const by = new Map(), CLASS = { motorway: 1.5, trunk: 1.3, primary: 1.2, secondary: 1, tertiary: .85, minor: .6 };
  for (const { name, c, pts } of lines) {
    if (!name || !CLASS[c]) continue; const s = by.get(name) || { name, street: true, rank: CLASS[c], spots: [] }; by.set(name, s); let left = .4;
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (left < l) { const x = a[0] + (b[0] - a[0]) * left / l, z = a[1] + (b[1] - a[1]) * left / l; if (Math.abs(x) < 5.8 && Math.abs(z) < 3.8 && !s.spots.some(q => Math.hypot(q[0] - x, q[2] - z) < .7)) s.spots.push([x, ground(x, z) + Math.max(1.2 * m, .02), z]); left += .8; } left -= l; }
  }
  return [...by.values()].filter(s => s.spots.length);
}

// ---------- signs on the shopfronts ----------
const BOARD = { food: ['#7a2015', '#fff3dc'], shop: ['#173a5e', '#f4f8ff'], stay: ['#3a2a55', '#fbf2ff'], care: ['#f1f3f2', '#9c2430'], learn: ['#3b2f1c', '#ffe9b8'], civic: ['#ece8dc', '#33302a'], park: ['#23452b', '#f0f6e4'], work: ['#25282b', '#e9eaea'] };
export function hangSigns({ places, nearest, solids, ground, m, big, W2 = 2048 }) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), R = 64, out = [], used = new Map(); c.width = W2; c.height = 2048; let X = 0, Y = 0;
  for (const p of places) {
    const b = p.block; if (!b || p.quiet || p.board === false || b.house && !/food|shop|stay|learn|civic/.test(p.group) || out.length > 260) continue;
    if (!b.fronts) {                                                  // the walls, best street-facing one first
      const turn = area(b.ring) > 0 ? 1 : -1; b.fronts = b.ring.map((a, i) => { const q = b.ring[(i + 1) % b.ring.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 3 * m) return null; const n = [(q[1] - a[1]) / l * turn, -(q[0] - a[0]) / l * turn], x = (a[0] + q[0]) / 2, z = (a[1] + q[1]) / 2, r = nearest(x, z); if (!r) return null; const d = Math.max(r.d, 1e-6); return { a, q, l, n, busy: [], cost: d - ((r.x - x) * n[0] + (r.z - z) * n[1]) / d * 14 * m - Math.min(l, 25 * m) * .25 }; }).filter(Boolean).sort((a, b) => a.cost - b.cost).slice(0, 2);
    }
    const text = p.name.length > 30 ? p.name.slice(0, 29).trimEnd() + '…' : p.name; g.font = '600 38px "Segoe UI",Roboto,Arial,sans-serif'; const wide = Math.ceil(Math.min(g.measureText(text).width + 44, 900));
    for (const f of b.fronts) {
      let h = (big ? 1.15 : 1.7) * m, w = h * wide / R; const room = f.l * .94; if (w > room) { h *= room / w; w = room; } if (h < .5 * m) continue;
      const along = off(p.x, p.z, f.a, f.q).t * f.l; let at = null; for (let k = 0; k < 24 && at === null; k++) { const s = clamp(along + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * f.l / 24, w / 2 + f.l * .02, f.l - w / 2 - f.l * .02); if (f.busy.every(([u, v]) => s + w / 2 < u || s - w / 2 > v)) at = s; } if (at === null) continue;
      const x = f.a[0] + (f.q[0] - f.a[0]) * at / f.l, z = f.a[1] + (f.q[1] - f.a[1]) * at / f.l, floor = ground(x, z), y = floor + Math.min(2.9 * m * (big ? 1 : 1.15), (b.eave ?? b.top) - floor - h * 1.1); if (Math.abs(x) > 5.85 || Math.abs(z) > 3.85 || y < floor + .8 * m) continue;
      if (X + wide > W2) { X = 0; Y += R; } if (Y + R > 2048) return finish(c, out, Y);
      const [back, ink] = BOARD[p.group]; g.fillStyle = back; g.fillRect(X, Y, wide, R); g.strokeStyle = ink; g.globalAlpha = .45; g.lineWidth = 2; g.strokeRect(X + 5, Y + 5, wide - 10, R - 10); g.globalAlpha = 1; g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, X + wide / 2, Y + R / 2 + 1, wide - 30);
      f.busy.push([at - w / 2 - .3 * m, at + w / 2 + .3 * m]); const [nx, nz] = f.n; solids.box(x + nx * .1 * m, y, z + nz * .1 * m, w, h, .2 * m, hex(0x2a2c2e), Math.atan2(nx, -nz));
      out.push({ x: x + nx * .23 * m, y: y + h / 2, z: z + nz * .23 * m, w: w * .985, h: h * .94, r: [nz, -nx], n: f.n, uv: [X + 1, Y + 1, X + wide - 1, Y + R - 1] }); X += wide + 4; break;
    }
  }
  return finish(c, out, Y);
}
const finish = (canvas, list) => list.length ? { canvas, list } : null;
export function showSigns(signs, group, d) {
  const { T, ctx } = d, p = [], n = [], u = [], { width: cw, height: ch } = signs.canvas;
  for (const s of signs.list) { const [rx, rz] = s.r, P = (a, b) => [s.x + rx * a * s.w / 2, s.y + b * s.h / 2, s.z + rz * a * s.w / 2], [x0, y0, x1, y1] = s.uv, q = [[P(-1, -1), x0, y1], [P(1, -1), x1, y1], [P(1, 1), x1, y0], [P(-1, 1), x0, y0]]; for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...q[i][0]); n.push(s.n[0], 0, s.n[1]); u.push(q[i][1] / cw, 1 - q[i][2] / ch); } }
  const g = new T.BufferGeometry(), F = (k, a, z) => g.setAttribute(k, new T.Float32BufferAttribute(a, z)); F('position', p, 3); F('normal', n, 3); F('uv', u, 2);
  const map = new T.CanvasTexture(signs.canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; d.trash.push(map);
  const mat = new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0, roughness: .6, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), o = new T.Mesh(g, mat); o.receiveShadow = true; o.frustumCulled = false; group.add(o);
  d.tickers.push(() => { mat.emissiveIntensity = ctx.uniforms.uNight.value * 1.1; });
}

// ---------- holiday lights along the eaves ----------
export const holidays = (d = new Date()) => d.getMonth() === 11 || d.getMonth() === 0 && d.getDate() <= 6;
const SETS = [[0xff2a1a, 0x1fd04a, 0x2a62ff, 0xffb01a, 0xff3fae], [0xffc873], [0xffc873], [0xff2a1a, 0x20d050], [0x4a86ff, 0xeaf2ff]].map(s => s.map(hex));
export function hangLights(eaves, group, d, m, most) {
  const { T } = d, at = [], col = [], gap = (m > .03 ? .9 : 1.7) * m;
  for (const e of eaves) {
    if (e.r > .5 || at.length > most) continue; const set = SETS[Math.floor(e.r * 9973) % SETS.length], c = Math.cos(e.turn), s = Math.sin(e.turn), A = e.w / 2 * 1.01 + .1 * m, B = e.d / 2 * 1.01 + .12 * m, drop = e.rise * .1, P = (a, b, y) => [e.x + a * c - b * s, y, e.z + a * s + b * c]; let k = 0;
    const run = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(2, Math.round(l / gap)); for (let i = 0; i < n; i++) { const f = i / n; at.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f]); col.push(set[k++ % set.length]); } };
    if (e.lines) { for (const l of e.lines) run(...l); continue; }
    for (const q of [1, -1]) { run(P(-A, B * q, e.y - drop), P(A, B * q, e.y - drop)); for (const x of [1, -1]) run(P(A * x, B * q, e.y - drop), P(A * x, 0, e.y + e.rise)); }
  }
  if (!at.length) return null;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at.flat(), 3)); g.setAttribute('color', new T.Float32BufferAttribute(col.flat(), 3));
  // Glowing dots, never smaller than a pixel or two, so they still sparkle from across the glass.
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { size: { value: (m > .03 ? .55 : .9) * m }, high: { value: 800 }, night: { value: 0 } },
    vertexShader: 'attribute vec3 color; varying vec3 vC; varying float vF; uniform float size, high; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z -= .0002 * gl_Position.w; float s = size * projectionMatrix[1][1] * high * .5 / -p.z; gl_PointSize = clamp(s, 2.2, 40.); vF = clamp(s / 2.2, .3, 1.) * mix(.2, 1., smoothstep(.3, 5.5, -p.z)); vC = color; }',
    fragmentShader: 'varying vec3 vC; varying float vF; uniform float night; void main() { float r = length(gl_PointCoord - .5) * 2.; float core = smoothstep(.5, .15, r), halo = pow(max(0., 1. - r), 2.); gl_FragColor = vec4((vC * (halo * 1.6 + core * 4.) + core * .5) * vF * night, 1.); }' });
  const o = new T.Points(g, mat), size = new T.Vector2(); o.name = 'holiday'; o.frustumCulled = false; group.add(o);
  d.tickers.push(() => { mat.uniforms.night.value = d.ctx.uniforms.uNight.value; mat.uniforms.high.value = d.ctx.renderer.getDrawingBufferSize(size).y; }); return o;
}

// ---------- floating labels ----------
export class Labels {
  constructor(ctx, layer) { Object.assign(this, { ctx, layer, items: [], shown: new Map(), picked: null, on: true, clock: 0, last: '', v: new ctx.THREE.Vector3(), pen: document.createElement('canvas').getContext('2d') }); this.pen.font = '600 12px "Segoe UI",Roboto,Arial,sans-serif'; }
  set(items, index) { this.index = index; for (const e of this.shown.values()) e.remove(); this.shown.clear(); this.items = items.filter(p => !p.quiet); this.picked = null; this.last = ''; this.clock = 0; for (const p of this.items) { p.label = p.name.length > 28 ? p.name.slice(0, 27).trimEnd() + '…' : p.name; p.wide = this.pen.measureText(p.label).width + (p.street ? 16 : 28); } }
  retag() { for (const [p, e] of this.shown) e.classList.toggle('is-news', !!p.news); this.stale = true; this.clock = 0; }
  spot(x, y, z) { const v = this.v.set(x, y, z).project(this.ctx.camera); return v.z > 1 || v.z < -1 ? null : [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; }
  update(dt) {
    const show = this.on && this.items.length; this.layer.hidden = !show; if (!show) return;
    const cam = this.ctx.camera; cam.updateMatrixWorld(); const now = cam.matrixWorld.elements.map(v => v.toFixed(4)).join() + innerWidth + 'x' + innerHeight + (this.picked?.name || ''); this.clock -= dt;
    const moved = now !== this.last; if (moved) { this.last = now; this.stale = true; }
    if (this.stale && this.clock <= 0) { this.choose(); this.clock = .2; this.stale = moved; }
    if (moved) for (const [p, e] of this.shown) this.place(p, e);
  }
  place(p, e) { const s = this.spot(p.x, p.y, p.z); if (!s) { e.style.opacity = 0; return; } e.style.opacity = ''; e.style.transform = `translate(${(s[0] - p.wide / 2).toFixed(1)}px,${(s[1] - 32).toFixed(1)}px)`; }
  choose() {
    const w = innerWidth, h = innerHeight, cam = this.ctx.camera.position, reach = this.ctx.cameraRig.radius * (this.ctx.cameraRig.fit || 1), small = w < 700, far = clamp((reach - 5) / 20, 0, 1), most = Math.round((small ? 13 : 30) * (1 - far * .55)), list = [];
    const busy = [...document.querySelectorAll('#lv-bar,#live section:not([hidden])')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
    for (const p of this.items) {
      let at = p; if (p.street) { let best = null; for (const q of p.spots) { const s = this.spot(...q); if (!s || s[0] < 40 || s[0] > w - 40 || s[1] < 60 || s[1] > h - 60) continue; const d = Math.hypot(s[0] - w / 2, s[1] - h / 2) - (this.shown.has(p) && q[0] === p.x && q[2] === p.z ? 160 : 0); if ((!best || d < best.d) && !this.index?.hidden(q, cam)) best = { d, q }; } if (!best) continue; [p.x, p.y, p.z] = best.q; at = p; }
      const s = this.spot(at.x, at.y, at.z); if (!s || s[0] - p.wide / 2 < 4 || s[0] + p.wide / 2 > w - 4 || s[1] < 34 || s[1] > h - 10) continue;
      const d = Math.hypot(at.x - cam.x, at.y - cam.y, at.z - cam.z); list.push([p, s, p === this.picked ? 99 : p.rank - d / Math.max(reach, 1.5) * .55 - Math.hypot(s[0] / w - .5, s[1] / h - .5) * .5 + (this.shown.has(p) ? .3 : 0)]);
    }
    list.sort((a, b) => b[2] - a[2]); const keep = new Set(); let streets = 0;
    for (const [p, s] of list) {
      if (keep.size >= most) break; if (p.street && p !== this.picked && streets >= most * .4) continue;
      const r = [s[0] - p.wide / 2 - 5, s[1] - 36, s[0] + p.wide / 2 + 5, s[1] - 4]; if (busy.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue; busy.push(r); keep.add(p); if (p.street) streets++;
    }
    for (const [p, e] of this.shown) if (!keep.has(p)) { this.shown.delete(p); e.classList.remove('is-in'); setTimeout(() => e.remove(), 220); }
    for (const p of keep) { let e = this.shown.get(p); if (!e) { e = document.createElement('div'); e.className = (p.street ? 'lv-name is-street' : 'lv-name') + (p.news ? ' is-news' : ''); e.style.setProperty('--c', COLOR[p.group] || '#fff'); e.append(Object.assign(document.createElement('span'), { textContent: p.label })); this.layer.append(e); this.shown.set(p, e); this.place(p, e); requestAnimationFrame(() => e.classList.add('is-in')); } else this.place(p, e); e.classList.toggle('is-picked', p === this.picked); }
  }
  under(x, y) { for (const p of this.on ? this.shown.keys() : []) { const s = this.spot(p.x, p.y, p.z); if (s && Math.abs(x - s[0]) < p.wide / 2 + 4 && y > s[1] - 38 && y < s[1] + 2) return p; } return null; }
}
