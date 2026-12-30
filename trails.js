// Jay Peak's trails as a network: what connects to what, the best way round for the runs you like, a legend, names on the mountain, a saved trip, and a ride down to look a route over.
// Trails and lifts are © OpenStreetMap contributors. Lengths, drops and slopes are measured on the terrain heights; times are estimates.
import { clamp, lerp } from './diorama.js';
import { mountain, Path, setLevels, trailMap, hideTrails, setTrailMap, wooded, RANK } from './jay.js';
export const LEVELS = [['g', 'Green circle', 'Easiest'], ['b', 'Blue square', 'More difficult'], ['k', 'Black diamond', 'Most difficult'], ['kk', 'Double black', 'Experts only']];
const SPEED = [4.5, 6, 5.5, 4], BASES = { Tramside: ['Aerial Tram', 'Flyer Express Quad', 'Metro Quad'], Stateside: ['Bonaventure Quad', 'Jet Triple Chair', 'Taxi Quad'], Village: ['Village Double Chair'] };
const WAYS = { easy: 'Easiest way down', long: 'Longest way down', steep: 'Steepest way down', quick: 'Quickest way down' };

/** the closest point of a path: [distance, how far along] */
function near([x, z], path) { let best = [9, 0]; const { p, s } = path; for (let i = 1; i < p.length; i++) { const a = p[i - 1], dx = p[i][0] - a[0], dz = p[i][1] - a[1], L = dx * dx + dz * dz || 1e-12, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L, 0, 1), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (d < best[0]) best = [d, s[i - 1] + t * (s[i] - s[i - 1])]; } return best; }
let net = null;
export function network() {
  if (net) return net; const M = mountain(), per = 1 / M.unit, high = (x, z) => M.metres(x, z), nodes = [], up = [], find = i => up[i] === i ? i : up[i] = find(up[i]), join = (a, b) => { up[find(a)] = find(b); }, node = (x, z) => { nodes.push([x, z]); up.push(up.length); return up.length - 1; };
  const runs = M.runs.filter(r => !r.a).map((r, i) => ({ r, i, name: r.n || 'Connector', rank: RANK[r.d] ?? 1, wood: wooded(r), path: new Path(r.p), marks: [] }));
  const mark = (w, s) => { let m = w.marks.find(q => Math.abs(q.s - s) < .012); if (!m) { const [x, z] = w.path.at(s); w.marks.push(m = { s, id: node(x, z) }); } return m.id; };
  for (const w of runs) { mark(w, 0); mark(w, w.path.len); }
  for (const w of runs) for (const s of [0, w.path.len]) { const p = w.path.at(s), id = mark(w, s); let any = false, best = [.13]; for (const v of runs) { if (v === w) continue; const [d, t] = near(p, v.path); if (d < .026) { join(id, mark(v, t)); any = true; } else if (d < best[0]) best = [d, v, t]; } if (!any && best[1]) join(id, mark(best[1], best[2])); }
  for (let a = 0; a < runs.length; a++) for (let b = a + 1; b < runs.length; b++) { const A = runs[a].path, B = runs[b].path; for (let i = 1; i < A.p.length; i++) for (let j = 1; j < B.p.length; j++) { const [p, q] = [A.p[i - 1], A.p[i]], [u, v] = [B.p[j - 1], B.p[j]], d = (q[0] - p[0]) * (v[1] - u[1]) - (q[1] - p[1]) * (v[0] - u[0]); if (Math.abs(d) < 1e-12) continue; const t = ((u[0] - p[0]) * (v[1] - u[1]) - (u[1] - p[1]) * (v[0] - u[0])) / d, k = ((u[0] - p[0]) * (q[1] - p[1]) - (u[1] - p[1]) * (q[0] - p[0])) / d; if (t >= 0 && t <= 1 && k >= 0 && k <= 1) join(mark(runs[a], lerp(A.s[i - 1], A.s[i], t)), mark(runs[b], lerp(B.s[j - 1], B.s[j], k))); } }
  /** length, drop and steepest 45 m of a piece of a path, in metres and degrees */
  const survey = (path, s0, s1) => { const n = Math.max(1, Math.round((s1 - s0) * per / 15)), h = [], step = (s1 - s0) * per / n; let len = 0, steep = 0; for (let i = 0; i <= n; i++) { const [x, z] = path.at(lerp(s0, s1, i / n)); h.push(high(x, z)); if (i) len += Math.hypot(step, h[i] - h[i - 1]); } const w = Math.min(n, 3); for (let i = w; i <= n; i++) steep = Math.max(steep, (h[i - w] - h[i]) / (w * step || 1)); return { len, drop: h[0] - h[n], steep: Math.atan(steep) * 57.3 }; };
  const edges = [], add = (from, to, e) => edges.push({ from, to, ...e }), lifts = M.lifts.map(l => { const path = new Path(l.p), a = l.p[0], b = l.p.at(-1); return { l, name: l.n, path, foot: node(...a), top: node(...b), a, b, tram: l.k === 'cable_car' }; });
  for (const w of runs) { const all = survey(w.path, 0, w.path.len); Object.assign(w, all); w.marks.sort((a, b) => a.s - b.s); for (let i = 1; i < w.marks.length; i++) { const [a, b] = [w.marks[i - 1], w.marks[i]], q = survey(w.path, a.s, b.s); add(a.id, b.id, { kind: 'run', w, s0: a.s, s1: b.s, ...q, time: q.len / (w.wood ? 3 : SPEED[w.rank]) }); } }
  const walk = (a, b, pa, pb, d) => add(a, b, { kind: 'walk', from2: pa, to2: pb, len: d * per, drop: 0, steep: 0, time: d * per / 1.2 });
  for (const L of lifts) {
    const len = L.path.len * per, rise = high(...L.b) - high(...L.a); L.len = Math.hypot(len, rise); L.rise = rise; add(L.foot, L.top, { kind: 'lift', lift: L, len: L.len, drop: 0, steep: 0, time: L.len / (L.tram ? 8 : /express/i.test(L.name) ? 5 : 2.4) + (L.tram ? 420 : 150) });
    for (const w of runs) { let [d, s] = near(L.b, w.path); if (s < .1) { s = 0; d = Math.hypot(w.path.p[0][0] - L.b[0], w.path.p[0][1] - L.b[1]); } if (d < .22 && high(...w.path.at(s)) < high(...L.b) + 8 && s < w.path.len - .02) { const p = w.path.at(s); let m = w.marks.find(q => Math.abs(q.s - s) < .012); m ? walk(L.top, m.id, L.b, p, d) : split(w, s, id => walk(L.top, id, L.b, p, d)); } [d, s] = near(L.a, w.path); if (d < .21 && high(...w.path.at(s)) > high(...L.a) - 7) { const p = w.path.at(s), m = w.marks.find(q => Math.abs(q.s - s) < .012); m ? walk(m.id, L.foot, p, L.a, d) : split(w, s, id => walk(id, L.foot, p, L.a, d)); } }
  }
  function split(w, s, done) { const i = edges.findIndex(e => e.w === w && e.s0 < s && e.s1 > s), e = edges[i], [x, z] = w.path.at(s), id = node(x, z); edges.splice(i, 1); w.marks.push({ s, id }); w.marks.sort((a, b) => a.s - b.s); for (const [a, b, s0, s1] of [[e.from, id, e.s0, s], [id, e.to, s, e.s1]]) { const q = survey(w.path, s0, s1); add(a, b, { kind: 'run', w, s0, s1, ...q, time: q.len / (w.wood ? 3 : SPEED[w.rank]) }); } done(id); }
  const bases = {}; for (const [k, list] of Object.entries(BASES)) { const mine = lifts.filter(l => list.includes(l.name)); if (!mine.length) continue; const id = bases[k] = node(...mine[0].a); for (const l of mine) { const d = Math.hypot(l.a[0] - mine[0].a[0], l.a[1] - mine[0].a[1]); walk(l.foot, id, l.a, l.a, 0); walk(id, l.foot, mine[0].a, l.a, d); } }
  const out = new Map(); for (const e of edges) { e.from = find(e.from); e.to = find(e.to); if (e.from === e.to && e.kind === 'run' && e.len < 30) continue; out.has(e.from) ? out.get(e.from).push(e) : out.set(e.from, [e]); }
  // trails that no lift leads to, or none leads back from, are not offered
  const all = [...out.values()].flat(), spread = (a, b) => { const on = new Set(Object.values(bases).map(find)); for (let grew = true; grew;) { grew = false; for (const e of all) if (on.has(e[a]) && !on.has(e[b])) { on.add(e[b]); grew = true; } } return on; }, there = spread('from', 'to'), home = spread('to', 'from'); for (const w of runs) w.open = there.has(find(w.marks[0].id)) && home.has(find(w.marks.at(-1).id));
  return net = { runs, lifts, bases: Object.fromEntries(Object.entries(bases).map(([k, i]) => [k, find(i)])), out, find, unit: M.unit, high };
}

const COST = { easy: e => e.kind === 'run' ? e.len * [1, 2.4, 8, 30][e.w.rank] * (e.w.wood ? 2.5 : 1) * (1 + (e.steep / 24) ** 2) : e.time * 6, quick: e => e.time, steep: e => e.kind === 'run' ? e.len * [9, 4, 1, .6][e.w.rank] * (30 / (e.steep + 8)) : e.time * 8 };
/** the cheapest way from one spot to another, or null */
function way(from, to, cost, may) {
  const N = network(), best = new Map([[from, 0]]), back = new Map(), open = [[0, from]], done = new Set();
  while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i; const [c, n] = open.splice(k, 1)[0]; if (done.has(n)) continue; done.add(n); if (n === to) { const list = []; for (let q = n; q !== from;) { const e = back.get(q); list.unshift(e); q = e.from; } return list; }
    for (const e of N.out.get(n) || []) { if (!may(e)) continue; const v = c + Math.max(.01, cost(e)); if (v < (best.get(e.to) ?? 1e15)) { best.set(e.to, v); back.set(e.to, e); open.push([v, e.to]); } } }
  return null;
}
/** the longest way down without using any stretch twice */
function longest(from, to, may) {
  const N = network(), memo = new Map(), on = new Set(), go = n => { if (n === to) return [0, null]; if (memo.has(n)) return memo.get(n); on.add(n); let best = null; for (const e of N.out.get(n) || []) { if (e.kind === 'lift' || !may(e) || on.has(e.to)) continue; const q = go(e.to); if (q && (!best || q[0] + e.len > best[0])) best = [q[0] + (e.kind === 'run' ? e.len : 0), e]; } on.delete(n); memo.set(n, best); return best; };
  if (!go(from)) return null; const list = []; for (let n = from, i = 0; n !== to && i < 400; i++) { const e = memo.get(n)?.[1]; if (!e) return null; list.push(e); n = e.to; } return list;
}
/** what a list of stretches adds up to, and its steps in words */
function sum(edges, title) {
  const steps = []; let len = 0, drop = 0, steep = 0, time = 0, rank = 0; for (const e of edges) { time += e.time; if (e.kind === 'walk') continue; const name = e.kind === 'lift' ? e.lift.name : e.w.name, last = steps.at(-1); if (e.kind === 'run') { len += e.len; drop += e.drop; steep = Math.max(steep, e.steep); rank = Math.max(rank, e.w.rank); }
    if (last && last.name === name && last.kind === e.kind) { last.len += e.len; last.drop += e.drop; last.steep = Math.max(last.steep, e.steep); last.rank = Math.max(last.rank, e.w?.rank ?? 0); } else steps.push({ kind: e.kind, name, len: e.len, drop: e.drop, steep: e.steep, rank: e.w?.rank ?? 0, wood: e.w?.wood, lift: e.lift }); }
  return { title, edges, steps: steps.filter(s => s.kind === 'lift' || s.name === title || s.len > (s.name === 'Connector' ? 60 : 45)), len, drop, steep, time, rank };
}
/** plan({ level 0-3, trees, base, want }): want is one of WAYS or { trail }. Returns { routes, note } */
export function plan({ level, trees, base, want }) {
  const N = network(), home = N.bases[base], may = (lift, lv = level, wd = trees) => e => e.kind === 'walk' || (e.kind === 'lift' ? lift : e.w.rank <= lv && (wd || !e.w.wood)), found = (a, b, how, m) => how === 'long' ? longest(a, b, m) : way(a, b, COST[how], m);
  if (want.trail) {
    const w = N.runs.filter(q => q.name === want.trail).sort((a, b) => b.len - a.len)[0]; if (!w) return { routes: [], note: 'That trail is not on this map.' };
    const mine = [...N.out.values()].flat().filter(e => e.w === w).sort((a, b) => a.s0 - b.s0), top = N.find(w.marks[0].id), end = N.find(w.marks.at(-1).id), legs = (lv, wd) => { const a = way(home, top, COST.quick, may(true, lv, wd)), b = way(end, home, COST.easy, may(true, lv, wd)); return a && b && [...a, ...mine, ...b]; }; let list = legs(level, trees), note = '';
    if (!list) { list = legs(3, true); note = `Getting to ${w.name} and back from ${base} needs harder trails than you picked.`; } else if (w.rank > level || w.wood && !trees) note = `${w.name} itself is harder than you picked. The rest of the way is not.`;
    return list ? { routes: [sum(list, w.name)], note } : { routes: [], note: `No way to ${w.name} from ${base} on this map.` };
  }
  const routes = [], shut = []; for (const L of N.lifts.filter(l => BASES[base].includes(l.name))) { const first = way(home, L.foot = N.find(L.foot), COST.quick, e => e.kind === 'walk') || [], ride = [...N.out.get(L.foot)].find(e => e.lift === L), down = found(N.find(L.top), home, want.way, may(false)); if (down) routes.push(sum([...first, ride, ...down], L.name)); else { const any = way(N.find(L.top), home, COST.easy, may(false, 3, true)); shut.push([L.name, any && sum(any).rank]); } }
  const key = { easy: r => r.rank * 1e5 + r.steep, long: r => -r.len, steep: r => -r.steep, quick: r => r.time }[want.way]; routes.sort((a, b) => key(a) - key(b));
  return { routes, note: shut.map(([n, r]) => r === null || r === undefined || r === false ? `From the top of ${n} no way back to ${base} is on this map.` : `From the top of ${n} the easiest way back needs a ${LEVELS[r][1].toLowerCase()}.`).join(' ') };
}
/** the points of a route on the glass: [x, y, z, step edge] */
function line(edges, d) {
  const out = []; for (const e of edges) { if (e.kind === 'walk') { if (e.from2 && e.len > 1) for (const p of [e.from2, e.to2]) out.push([p[0], d.height(p[0], p[1]), p[1], e]); continue; } const P = e.kind === 'lift' ? e.lift.path : e.w.path, a = e.kind === 'lift' ? 0 : e.s0, b = e.kind === 'lift' ? P.len : e.s1, n = Math.max(1, Math.ceil((b - a) / .018)), rope = e.kind === 'lift' && d.group.userData.ways?.find(w => w.n0 === e.lift.name); for (let i = out.length ? 1 : 0; i <= n; i++) { const s = lerp(a, b, i / n), [x, z] = P.at(s); out.push([x, rope ? rope.high(s) : d.height(x, z), z, e]); } }
  return out;
}

const $ = id => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const k in props) if (k.includes('-')) e.setAttribute(k, props[k]); e.append(...kids.filter(k => k !== null && k !== undefined && k !== false && k !== '')); return e; };
export const sign = (rank, wood) => el('i', { className: `sg sg-${LEVELS[rank][0]}${wood ? ' sg-wood' : ''}`, 'aria-hidden': 'true' });

/** h: { ctx, glass, unit(), store, say(text), closeOthers(), drawBar(), rig } */
export class Trails {
  constructor(h) {
    this.h = h; const s = h.store.get('trails', {}); this.show = s.show || [true, true, true, true, true]; this.names = s.names !== false; this.ask = { level: 1, trees: false, base: 'Tramside', want: 'easy', ...s.ask }; this.trip = s.trip || []; this.found = null; this.route = null; this.ride = null; this.clock = 0;
    this.box = el('section', { id: 'lv-trails', hidden: true, 'aria-label': 'Trails and trip planner' }); this.key = el('div', { id: 'lv-legend', hidden: true, role: 'group', 'aria-label': 'Trail difficulty' }); this.bar = el('div', { id: 'lv-ride', hidden: true }); this.tags = el('div', { id: 'lv-runs', 'aria-hidden': 'true' }); $('live').append(this.box, this.key, this.bar); document.body.prepend(this.tags);
    const open = $('lv-trails-open'); open.onclick = () => { const v = this.box.hidden; h.closeOthers(); this.box.hidden = !v; if (v) this.draw(); h.drawBar(); };
  }
  get on() { return this.h.glass.name === 'jay'; }
  save() { this.h.store.set('trails', { show: this.show, names: this.names, ask: this.ask, trip: this.trip }); }
  far(m) { return this.h.unit() === 'F' ? m > 800 ? `${(m / 1609).toFixed(1)} mi` : `${(Math.round(m * 3.281 / 10) * 10).toLocaleString()} ft` : m > 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`; }
  tall(m) { return this.h.unit() === 'F' ? `${(Math.round(m * 3.281 / 10) * 10).toLocaleString()} ft` : `${Math.round(m)} m`; }
  /** when a scene opens or the bar is drawn */
  sync() { const on = this.on; $('lv-trails-open').hidden = !on; $('lv-trails-open').setAttribute('aria-expanded', !this.box.hidden); if (!on) { this.box.hidden = this.key.hidden = true; if (this.ride) this.stop(); this.tags.replaceChildren(); this.labels = null; this.route = this.mesh = null; this.was = null; return; } if (this.was !== this.h.glass.group) { this.was = this.h.glass.group; this.labels = null; this.mesh = null; this.route = null; setLevels(this.show); this.legend(); } }
  /** the legend that stays on screen while the trail map is on */
  legend() {
    const N = network(), many = [0, 1, 2, 3].map(r => N.runs.filter(w => w.rank === r && !w.wood && w.r.n).length); many.push(N.runs.filter(w => w.wood && w.r.n).length); this.key.hidden = !trailMap() || !this.on || !!this.ride;
    const chip = i => el('button', { type: 'button', 'aria-pressed': this.show[i], title: i < 4 ? LEVELS[i][2] : 'Between the trees', onclick: () => { this.show[i] = !this.show[i]; setLevels(this.show); this.labels = null; this.save(); this.legend(); if (!this.box.hidden) this.draw(); } }, i < 4 ? sign(i) : sign(2, true), el('span', { textContent: i < 4 ? LEVELS[i][1].replace(' circle', '').replace(' square', '').replace(' diamond', '') : 'Glades' }), el('b', { textContent: many[i] }));
    this.key.replaceChildren(...[0, 1, 2, 3, 4].map(chip)); return chip;
  }
  draw() {
    const h = this.h, a = this.ask, pick = (text, on, act, kid) => el('button', { type: 'button', 'aria-pressed': on, onclick: () => { act(); this.save(); this.draw(); } }, kid, text), N = network(), chip = this.legend(), names = [...new Set(N.runs.filter(w => w.r.n && w.open).map(w => w.name))].sort((x, y) => x.localeCompare(y));
    const want = el('select', { id: 'lv-want', onchange: e => { a.want = e.target.value; this.found = null; this.save(); this.draw(); } }, el('optgroup', { label: 'From the top' }, ...Object.entries(WAYS).map(([k, t]) => el('option', { value: k, textContent: t }))), el('optgroup', { label: 'One trail, there and back' }, ...names.map(n => el('option', { value: 'trail:' + n, textContent: n })))); want.value = a.want; if (want.selectedIndex < 0) want.value = a.want = 'easy';
    const go = el('button', { type: 'button', className: 'lv-main', textContent: 'Find the way', onclick: () => { this.found = plan({ ...a, want: a.want.startsWith('trail:') ? { trail: a.want.slice(6) } : { way: a.want } }); this.draw(); if (this.found.routes[0]) this.mark(this.found.routes[0]); this.box.querySelector('.lv-routes')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } });
    const total = this.trip.map(t => this.again(t)).filter(Boolean), at = this.box.scrollTop;
    this.box.replaceChildren(
      el('div', { className: 'lv-row' }, el('strong', { textContent: 'Jay Peak trails' }), el('button', { type: 'button', className: 'lv-shut', textContent: 'Close', onclick: () => { this.box.hidden = true; h.drawBar(); } })),
      el('div', { className: 'lv-picks' }, pick('Trail map', trailMap(), () => { setTrailMap(!trailMap()); this.legend(); }), pick('Trail names', this.names, () => { this.names = !this.names; this.labels = null; })),
      el('div', { className: 'lv-key' }, ...[0, 1, 2, 3, 4].map(i => { const b = chip(i); b.append(el('em', { textContent: i < 4 ? LEVELS[i][2] : 'Ungroomed, in the trees' })); return b; })),
      el('strong', { textContent: 'Plan a run' }),
      el('div', { className: 'lv-ask' }, el('span', { textContent: 'I ride up to' }), el('div', { className: 'lv-picks' }, ...LEVELS.map(([, t], i) => pick(t.replace(/ (circle|square|diamond)/, ''), a.level === i, () => { a.level = i; this.found = null; }, sign(i))), pick('Glades too', a.trees, () => { a.trees = !a.trees; this.found = null; })),
        el('span', { textContent: 'Start and finish' }), el('div', { className: 'lv-picks' }, ...Object.keys(N.bases).map(k => pick(k, a.base === k, () => { a.base = k; this.found = null; }))),
        el('label', { htmlFor: 'lv-want', textContent: 'I want' }), want), go,
      ...(this.found ? [el('div', { className: 'lv-routes', role: 'status' }, this.found.note && el('p', { textContent: this.found.note }), ...this.found.routes.map(r => this.card(r, a)), !this.found.routes.length && !this.found.note && el('p', { textContent: 'No way like that. Try a harder level or another start.' }))] : []),
      ...(total.length ? [el('strong', { textContent: 'My trip' }), el('p', { textContent: `${total.length} ${total.length === 1 ? 'run' : 'runs'}, ${this.far(total.reduce((s, r) => s + r.len, 0))} of skiing, ${this.tall(total.reduce((s, r) => s + r.drop, 0))} down, about ${this.mins(total.reduce((s, r) => s + r.time, 0))} with lifts and lines.` }), ...this.trip.map((t, i) => { const r = this.again(t); return r && this.card(r, t, i); })] : []),
      el('small', {}, 'Trails and lifts from OpenStreetMap contributors, so a few may be missing or out of date. Lengths and slopes are measured on the terrain. Times are estimates. Check the ', el('a', { href: 'https://jaypeakresort.com', target: '_blank', rel: 'noopener', textContent: 'resort' }), ' for what is open before you go.'));
    this.box.scrollTop = at;
  }
  mins(s) { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; }
  /** a saved run, worked out again from what was asked */
  again(t) { const q = plan({ ...t, want: t.want.startsWith('trail:') ? { trail: t.want.slice(6) } : { way: t.want } }); return q.routes.find(r => r.title === t.title) || null; }
  card(r, a, saved) {
    const how = a.want.startsWith('trail:') ? r.title : `${r.title}, ${WAYS[a.want].toLowerCase()}`, kept = this.trip.some(t => t.title === r.title && t.want === a.want && t.base === a.base && t.level === a.level && t.trees === a.trees);
    return el('article', { className: 'lv-route', 'aria-current': this.route === r || this.route?.key === JSON.stringify([r.title, a.want]) }, el('b', { textContent: how }), el('p', { textContent: `${this.far(r.len)} down, ${this.tall(r.drop)} drop, steepest ${Math.round(r.steep)}°, about ${this.mins(r.time)} with the lift.` }),
      el('ol', {}, ...r.steps.map(s => el('li', {}, s.kind === 'lift' ? el('i', { className: 'sg sg-lift', 'aria-hidden': 'true' }) : sign(s.rank, s.wood), el('span', { textContent: s.name }), el('em', { textContent: s.kind === 'lift' ? `up ${this.tall(s.lift.rise)}` : `${this.far(s.len)}, ${Math.round(s.steep)}°` })))),
      el('div', { className: 'lv-picks' }, el('button', { type: 'button', textContent: 'Show it', onclick: () => { this.mark(r, a); this.frame(); this.tidy(); } }), el('button', { type: 'button', textContent: 'Ski it', onclick: () => { this.mark(r, a); this.start(r); } }), saved === undefined ? el('button', { type: 'button', textContent: kept ? 'In my trip' : 'Add to my trip', disabled: kept, onclick: () => { this.trip.push({ ...a, title: r.title }); this.save(); this.draw(); } }) : el('button', { type: 'button', textContent: 'Remove', onclick: () => { this.trip.splice(saved, 1); this.save(); this.draw(); } })));
  }
  /** turns and moves the view so the whole route is in sight, looking up the hill */
  frame() {
    const P = this.path, rig = this.h.rig, lo = [9, 9, 9], hi = [-9, -9, -9]; if (!P?.length) return; for (const p of P) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } const top = P.reduce((a, b) => b[1] > a[1] ? b : a), end = P.at(-1), size = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), tall = innerHeight > innerWidth ? innerHeight / innerWidth : 1;
    this.h.follow(null); let th = Math.atan2(end[0] - top[0], end[2] - top[2]); while (th - rig.goal.theta > Math.PI) th -= Math.PI * 2; while (th - rig.goal.theta < -Math.PI) th += Math.PI * 2; const R = clamp(size * 1.75 * Math.min(1.6, tall), 2.4, 14), mid = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2);
    // turn a little if one of the glass box's corner posts would stand in the way
    const blocked = a => { const x = Math.sin(a) * R * .81, z = Math.cos(a) * R * .81, l = x * x + z * z; return [-6.05, 6.05].some(px => [-4.05, 4.05].some(pz => { const u = px - mid[0], v = pz - mid[2], t = (u * x + v * z) / l; return t > 0 && t < 1.05 && Math.abs(u * z - v * x) / Math.sqrt(l) < (1 - t) * size * .45 + .25; })); }; for (let i = 1; i < 24 && blocked(th); i++) th += (i % 2 ? 1 : -1) * i * .07;
    Object.assign(rig.goal, { theta: th, phi: .95, radius: R / (rig.fit || 1) }); rig.goalTarget.set(...mid);
  }
  tidy() { if (innerWidth <= 900) { this.box.hidden = true; this.h.drawBar(); } }
  /** ask for one trail from its card */
  planTo(name) { this.ask.want = 'trail:' + name; this.found = plan({ ...this.ask, want: { trail: name } }); this.h.closeOthers(); this.box.hidden = false; if (this.found.routes[0]) this.mark(this.found.routes[0]); this.draw(); this.h.drawBar(); }
  /** draws the route as a bright line with arrows that run the way you go */
  mark(r, a) {
    const { glass } = this.h, T = glass.T, P = line(r.edges, glass), out = [], pos = [], along = [], side = [], up = [], ix = []; this.clear(); this.route = r; if (a) r.key = JSON.stringify([r.title, a.want]); let s = 0;
    P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l; if (i) s += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]); for (const e of [-1, 1]) { const lift = p[3].kind === 'lift'; pos.push(p[0], lift ? p[1] : Math.max(p[1], glass.height(p[0], p[2])) + .006, p[2]); out.push(nx * e, nz * e); along.push(s); side.push(e); up.push(lift ? 1 : 0); } if (i) { const q = i * 2; ix.push(q - 2, q - 1, q, q, q - 1, q + 1); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('s', new T.Float32BufferAttribute(along, 1)); g.setAttribute('out_', new T.Float32BufferAttribute(out, 2)); g.setAttribute('e', new T.Float32BufferAttribute(side, 1)); g.setAttribute('up', new T.Float32BufferAttribute(up, 1)); g.setIndex(ix);
    const make = (seen, order) => { const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: seen, side: T.DoubleSide, uniforms: { uT: this.time ||= { value: 0 }, uA: { value: seen ? 1 : .34 }, uThin: this.thin ||= { value: 0 } }, vertexShader: 'attribute float s, e, up; attribute vec2 out_; uniform float uThin; varying vec3 v; varying float k; void main(){ vec3 p = position; float far = distance(cameraPosition, p), w = mix(clamp(far * .0052, .006, .085), .0022, uThin); p.xz += out_ * w; p.y += up > .5 ? 0. : w * mix(1.1, .4, uThin); k = max(1., w / .022); v = vec3(s, e, up); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: 'uniform float uT, uA; varying vec3 v; varying float k; void main(){ float q = abs(v.y), m = 9. / exp2(ceil(log2(k))), a = fract(v.x * m + q * .32 - uT * .9), w = fwidth(v.x * m) + .03, tip = smoothstep(.0, w, a) * (1. - smoothstep(.36, .36 + w, a)); vec3 c = mix(vec3(1., .33, .02), vec3(1., .93, .8), tip); if (v.z > .5) { if (fract(v.x * 14. - uT * .6) > .55) discard; c = vec3(1., .6, .12); } float edge = 1. - smoothstep(.82, 1., q); gl_FragColor = vec4(c, uA * edge); }' })); m.frustumCulled = false; m.renderOrder = order; m.name = 'route'; glass.group.add(m); return m; }; this.mesh = [make(false, 7), make(true, 8)]; this.path = P;
  }
  clear() { for (const m of this.mesh || []) { m.parent?.remove(m); m.material.dispose(); m.geometry.dispose(); } this.mesh = null; this.route = null; }
  // ---------- skiing the route ----------
  start(r) {
    const P = this.path, s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); const c = this.h.ctx.camera; this.ride = { r, s, len: s.at(-1), at: 0, rate: 4, eye: null, look: null, fov: c.fov, turn: 0, pause: false }; this.h.closeOthers(); this.h.follow(null); this.legend(); this.bar.hidden = false; this.h.drawBar(); this.h.glass.group.userData.guide?.show(true); if (this.thin) this.thin.value = 1; hideTrails(true); this.paint();
  }
  stop() { const c = this.h.ctx.camera; c.fov = this.ride.fov; c.updateProjectionMatrix(); this.ride = null; this.bar.hidden = true; this.h.glass.group?.userData.guide?.show(false); if (this.thin) this.thin.value = 0; hideTrails(false); this.legend(); }
  /** on to the next lift or trail */
  skip() { const q = this.ride, name = e => e.kind === 'run' ? 'r' + e.w.i : e.lift?.name || 'walk', now = name(this.here(q.at)[3]); let i = this.path.findIndex((p, k) => q.s[k] > q.at && name(p[3]) !== now); if (i < 0) return this.stop(); while (i < this.path.length - 1 && name(this.path[i][3]) === 'walk') i++; q.at = q.s[i] + .001; q.eye = q.look = null; this.paint(); }
  paint() {
    const q = this.ride; if (!q) return; const p = this.here(q.at), e = p[3], run = e.kind === 'run' ? e.w : null, key = `${run ? run.i : e.lift?.name || 'walk'}|${q.pause}|${q.rate}`, left = run || e.lift ? this.far((q.len - q.at) / this.unit3()) + ' to go' : '';
    if (q.key !== key) { q.key = key; this.bar.replaceChildren(el('div', {}, run ? sign(run.rank, run.wood) : el('i', { className: 'sg sg-lift' }), el('b', { textContent: run ? run.name : e.lift ? e.lift.name : 'To the next one' }), q.note = el('span')), el('div', { className: 'lv-picks' }, el('button', { type: 'button', textContent: q.pause ? 'Go on' : 'Pause', onclick: () => { q.pause = !q.pause; this.paint(); } }), el('button', { type: 'button', textContent: `Speed ${q.rate}×`, onclick: () => { q.rate = { 1: 4, 4: 10, 10: 1 }[q.rate]; this.paint(); } }), el('button', { type: 'button', textContent: 'Skip', title: 'Go to the next lift or trail', onclick: () => this.skip() }), el('button', { type: 'button', textContent: 'Stop', onclick: () => this.stop() }))); }
    q.note.textContent = run ? `${Math.round(this.slope(q.at))}° here, ${left}` : left;
  }
  unit3() { return network().unit * 1.12; }
  here(at) { const { s } = this.ride, P = this.path; at = clamp(at, 0, s.at(-1)); let a = 0, b = s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; s[m] <= at ? a = m : b = m; } const f = (at - s[a]) / (s[b] - s[a] || 1); return [0, 1, 2].map(k => lerp(P[a][k], P[b][k], f)).concat([P[b][3]]); }
  slope(at) { const a = this.here(at - .04), b = this.here(at + .04), N = network(); return Math.max(0, Math.atan((N.high(a[0], a[2]) - N.high(b[0], b[2])) * N.unit / (Math.hypot(b[0] - a[0], b[2] - a[2]) || 1)) * 57.3); }
  /** after the ordinary camera has been placed */
  look(dt) {
    const { ctx, glass } = this.h; if (this.time) this.time.value += dt; if (!this.on) return; this.label(dt); const q = this.ride; if (!q) return; const T = glass.T, kind = this.here(q.at)[3].kind; if (!q.pause) q.at += Math.min(dt, .1) * network().unit * (kind === 'lift' ? 14 : 6) * q.rate; if (q.at >= q.len) return this.stop();
    const me = this.here(q.at), next = this.here(q.at + .11), back = this.here(q.at - .09), dx = next[0] - back[0], dz = next[2] - back[2], l = Math.hypot(dx, dz) || 1, lift = kind === 'lift', gone = lift ? .24 : .085, off = lift ? .17 : 0, eye = new T.Vector3(me[0] - dx / l * gone - dz / l * off, 0, me[2] - dz / l * gone + dx / l * off); eye.y = Math.max(me[1] + (lift ? .22 : .046), glass.height(eye.x, eye.z) + .03); const look = new T.Vector3(me[0] + dx / l * .07, lerp(me[1], next[1], .6) + .008, me[2] + dz / l * .07), k = q.eye ? 1 - Math.exp(-dt * 3.2) : 1; q.eye ? q.eye.lerp(eye, k) : q.eye = eye; q.look ? q.look.lerp(look, k) : q.look = look; q.eye.y = Math.max(q.eye.y, glass.height(q.eye.x, q.eye.z) + .022);
    const c = ctx.camera; c.position.copy(q.eye); c.lookAt(q.look); if (c.fov !== 58) { c.fov = 58; } c.near = .006; c.updateProjectionMatrix(); c.updateMatrixWorld(); glass.group.userData.guide?.move(me, Math.atan2(dz, dx), kind, q.pause ? 0 : dt * Math.min(2, q.rate)); if ((q.tick = (q.tick || 0) - dt) < 0) { q.tick = .25; this.paint(); }
  }
  // ---------- names on the mountain ----------
  label(dt) {
    if ((this.clock -= dt) > 0) return; this.clock = .06; const { ctx, glass } = this.h, c = ctx.camera, T = glass.T, show = this.names && trailMap(); if (!show) { if (this.tags.firstChild) this.tags.replaceChildren(); this.labels = null; return; }
    this.labels ||= (() => { this.tags.replaceChildren(); const N = network(), seen = new Set(); return N.runs.filter(w => w.r.n && this.show[w.wood ? 4 : w.rank]).sort((a, b) => b.len - a.len).filter(w => !seen.has(w.name) && seen.add(w.name)).map(w => { const [x, z] = w.path.at(w.path.len * .5), e = el('div', { className: 'lv-run' }, sign(w.rank, w.wood), el('span', { textContent: w.name })); e.style.display = 'none'; this.tags.append(e); return { w, e, p: new T.Vector3(x, glass.height(x, z) + .05, z), wide: 34 + w.name.length * 6.6 }; }); })();
    const taken = [], v = new T.Vector3(), most = innerWidth < 600 ? 11 : 26; let n = 0; for (const q of this.labels) { v.copy(q.p).project(c); const x = (v.x * .5 + .5) * innerWidth, y = (.5 - v.y * .5) * innerHeight, far = c.position.distanceTo(q.p), box = [x - q.wide / 2 - 4, y - 14, x + q.wide / 2 + 4, y + 14]; let ok = n < most && v.z < 1 && x > 30 && x < innerWidth - 30 && y > 60 && y < innerHeight - 30 && (!this.ride || far < 1.6) && !taken.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
      if (ok) for (let t = .12; t < .92; t += .08) { const X = lerp(q.p.x, c.position.x, t), Z = lerp(q.p.z, c.position.z, t); if (Math.abs(X) < 6 && Math.abs(Z) < 4 && glass.height(X, Z) > lerp(q.p.y, c.position.y, t) + .02) { ok = false; break; } }
      if (ok) { taken.push(box); n++; q.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; } if (q.ok !== ok) { q.ok = ok; q.e.style.display = ok ? '' : 'none'; } }
  }
}
