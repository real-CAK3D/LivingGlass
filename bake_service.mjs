// Working vehicles for streets everywhere, and light copies of every car for when they are far away.
// Reads models/city.* and models/cars.*, writes models/service.*. All of them use the picture city_cars.webp. Run: node bake_service.mjs
import { readFileSync, writeFileSync } from 'fs';

const here = n => new URL('./models/' + n, import.meta.url);
const FULL = ['garbage_truck', 'citybus', 'postvan'];                  // drawn close by in scenes that do not load models/city.*
const LIGHT = { sedan: 700, suv: 700, minivan: 700, hatchback: 700, wagon: 700, pickup: 700, taxi: 700, police_sedan: 800, ambulance: 900, citybus: 800, fire_truck: 1100, garbage_truck: 1100, postvan: 700 };   // triangles to keep

function read(file, name) {
  const { still } = JSON.parse(readFileSync(here(file + '.json'), 'utf8')), raw = readFileSync(here(file + '.bin')), bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), q = still[name].parts[0];
  const wide = ([at, n, top]) => Float64Array.from(new Int16Array(bin, at, n), v => v / 32767 * top);
  return { size: still[name].size, P: wide(q.position), U: wide(q.uv), N: new Int8Array(bin, ...q.normal), I: new Uint32Array(bin, ...q.index) };
}

/** Fewer triangles, by moving points onto a neighbour where that changes the shape least. Borders between body, glass and lights count as edges to keep. */
function lighter(m, most) {
  const n = m.P.length / 3, spot = new Map(), at = new Int32Array(n), pos = [];
  for (let i = 0; i < n; i++) { const p = [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]], key = p.map(v => Math.round(v * 4000)).join(); let s = spot.get(key); if (s === undefined) { spot.set(key, s = pos.length); pos.push(p); } at[i] = s; }
  // a triangle keeps three points in space (v) and three corners with their picture and light (c)
  let tris = []; for (let i = 0; i < m.I.length; i += 3) { const c = [m.I[i], m.I[i + 1], m.I[i + 2]], v = c.map(q => at[q]); if (v[0] !== v[1] && v[1] !== v[2] && v[0] !== v[2]) tris.push({ v, c, on: true, kind: m.N[c[0] * 4 + 3] }); }
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const Q = pos.map(() => new Float64Array(10)), plane = (q, a, b, c, d, w) => { const e = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]; for (let i = 0; i < 10; i++) q[i] += e[i] * w; };
  const cost = (q, [x, y, z]) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const near = pos.map(() => new Set()), sides = new Map();
  for (const t of tris) {
    const [a, b, c] = t.v.map(i => pos[i]), g = cross(minus(b, a), minus(c, a)), l = Math.hypot(...g); if (l < 1e-12) { t.on = false; continue; } const u = g.map(v => v / l);
    for (const i of t.v) { plane(Q[i], ...u, -dot(u, a), l * (t.kind === 3 ? 3 : 1)); near[i].add(t); }
    for (let k = 0; k < 3; k++) { const e = [t.v[k], t.v[(k + 1) % 3]].sort((p, q) => p - q).join(); (sides.get(e) || sides.set(e, []).get(e)).push([t, u]); }
  }
  for (const [e, l] of sides) if (l.length === 1 || l.some(q => q[0].kind !== l[0][0].kind)) { const [i, j] = e.split(',').map(Number), d = minus(pos[j], pos[i]), len = Math.hypot(...d); for (const [, u] of l) { const g = cross(d, u), k = Math.hypot(...g) || 1, w = g.map(v => v / k); for (const q of [i, j]) plane(Q[q], ...w, -dot(w, pos[i]), len * len * 2); } }
  const heap = [], stamp = new Int32Array(pos.length), less = (a, b) => a[0] < b[0], push = v => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } }, pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && less(heap[k + 1], heap[k])) k++; if (!less(heap[k], heap[i])) break; [heap[i], heap[k]] = [heap[k], heap[i]]; i = k; } } return top; };
  const offer = (a, b) => { for (const [u, v] of [[a, b], [b, a]]) push([cost(Q[u], pos[v]) + cost(Q[v], pos[v]) + 1e-9 * Math.hypot(...minus(pos[u], pos[v])), u, v, stamp[u], stamp[v]]); };
  for (const e of sides.keys()) offer(...e.split(',').map(Number));
  let left = tris.filter(t => t.on).length;
  while (left > most && heap.length) {
    const [, u, v, su, sv] = pop(); if (stamp[u] !== su || stamp[v] !== sv) continue; const mine = [...near[u]].filter(t => t.on), gone = mine.filter(t => t.v.includes(v)), stay = mine.filter(t => !t.v.includes(v)); if (!gone.length) continue;
    // no triangle may flip over
    if (stay.some(t => { const p = t.v.map(i => pos[i]), q = t.v.map(i => pos[i === u ? v : i]), a = cross(minus(p[1], p[0]), minus(p[2], p[0])), b = cross(minus(q[1], q[0]), minus(q[2], q[0])); return dot(a, b) < .2 * Math.hypot(...a) * Math.hypot(...b); })) continue;
    // each corner takes the picture of the corner at v that lies closest to it on the sheet and looks the same way
    const marks = [...near[v]].filter(t => t.on).map(t => t.c[t.v.indexOf(v)]); for (const t of stay) { const k = t.v.indexOf(u), c = t.c[k]; let best = c, far = 1e9; for (const o of marks) { if (m.N[o * 4 + 3] !== m.N[c * 4 + 3]) continue; const d = Math.hypot(m.U[o * 2] - m.U[c * 2], m.U[o * 2 + 1] - m.U[c * 2 + 1]) + .05 * (1 - (m.N[o * 4] * m.N[c * 4] + m.N[o * 4 + 1] * m.N[c * 4 + 1] + m.N[o * 4 + 2] * m.N[c * 4 + 2]) / 16129); if (d < far) { far = d; best = o; } } t.c[k] = far < .12 ? best : c; t.v[k] = v; near[v].add(t); }
    for (const t of gone) { t.on = false; left--; } for (let i = 0; i < 10; i++) Q[v][i] += Q[u][i]; stamp[u] = -1; stamp[v]++; near[u].clear();
    const round = new Set(); for (const t of near[v]) if (t.on) t.v.forEach(i => i !== v && round.add(i)); else near[v].delete(t); for (const i of round) offer(v, i);
  }
  const P = [], N = [], U = [], I = [], seen = new Map(); for (const t of tris) if (t.on) for (let k = 0; k < 3; k++) { const key = t.v[k] + '|' + t.c[k]; let i = seen.get(key); if (i === undefined) { seen.set(key, i = P.length / 3); P.push(...pos[t.v[k]]); for (let q = 0; q < 4; q++) N.push(m.N[t.c[k] * 4 + q]); U.push(m.U[t.c[k] * 2], m.U[t.c[k] * 2 + 1]); } I.push(i); }
  return { size: m.size, P, N, U, I };
}

const parts = []; let length = 0; const add = a => { const at = length, b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); parts.push(b); length += b.length; if (length % 4) { parts.push(Buffer.alloc(4 - length % 4)); length += 4 - length % 4; } return [at, a.length]; };
const pack = l => { const top = l.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-9); return [...add(Int16Array.from(l, v => Math.round(v / top * 32767))), top]; }, still = {};
const store = (name, m) => { still[name] = { size: m.size, parts: [{ mat: 0, position: pack(m.P), normal: add(Int8Array.from(m.N)), uv: pack(m.U), index: add(Uint32Array.from(m.I)) }] }; console.log(name, m.I.length / 3, 'triangles'); };
for (const n of FULL) store(n, read('city', n)); for (const n in LIGHT) store(n + '_far', lighter(read('city', n), LIGHT[n]));
writeFileSync(here('service.bin'), Buffer.concat(parts)); writeFileSync(here('service.json'), JSON.stringify({ still })); console.log('service.bin', length);
