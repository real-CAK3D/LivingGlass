// Looking after the small worlds: food, water and cleaning that run down in real time, even while the app is closed. What was done is kept on this phone or PC only. Nobody ever dies here; they just get slower and let you know.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), HOUR = 36e5;
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
/** needs: { key: [name, hours until empty, words when low] }; acts: [[button, need or null, how much, what is said, what happens]] */
export class Keep {
  constructor(d, scene, title, needs, acts) {
    this.key = 'livingglass.keep.' + scene; this.needs = needs; this.v = {}; this.d = d; let old = {}; try { old = JSON.parse(localStorage.getItem(this.key)) || {}; } catch { /* start fresh */ } const gone = clamp((Date.now() - (old.at || Date.now())) / HOUR, 0, 9999);
    for (const [k, [, hours]] of Object.entries(needs)) this.v[k] = Number.isFinite(old[k]) ? clamp(old[k] - gone / hours * 100, 0, 100) : 55;
    const box = this.box = el('section', { id: 'lv-hunt', className: 'lv-keep' }), fold = el('button', { type: 'button' }), shut = v => { box.classList.toggle('is-shut', v); fold.textContent = v ? 'Care' : 'Close'; fold.setAttribute('aria-expanded', !v); }; box.setAttribute('aria-label', `Looking after: ${title}`); fold.onclick = () => shut(!box.classList.contains('is-shut')); this.word = el('span');
    this.bars = Object.fromEntries(Object.entries(needs).map(([k, [name]]) => { const m = el('meter', { min: 0, max: 100, low: 25, high: 60, optimum: 100 }); m.setAttribute('aria-label', name); return [k, m]; })); this.note = el('p', { className: 'lv-hunt-note' }); this.note.setAttribute('aria-live', 'polite');
    box.append(el('div', { className: 'lv-row' }, el('strong', { textContent: title }), this.word, fold), ...Object.entries(needs).map(([k, [name]]) => el('label', { className: 'lv-need' }, el('span', { textContent: name }), this.bars[k])), el('div', { className: 'lv-picks' }, ...acts.map(([name, k, by, words, go]) => { const b = el('button', { type: 'button', textContent: name }); b.onclick = () => { if (k && this.v[k] > 97) { this.say(`${needs[k][0]}: that is plenty for now.`); return; } if (go?.() === false) return; if (k) this.add(k, by); this.say(words); d.ctx.audio?.play?.('pop', { volume: .06, pitch: .8 }); }; return b; })), this.note);
    (document.getElementById('live') || document.body).append(box); shut(true); d.trash.push({ dispose: () => { this.save(); box.remove(); } }); this.wait = 0; this.draw(); d.tickers.push(dt => { for (const [k, [, hours]] of Object.entries(needs)) this.v[k] = clamp(this.v[k] - dt / 36 / hours, 0, 100); if ((this.wait -= dt) < 0) { this.wait = 1; this.draw(); if (++this.n % 10 === 0) this.save(); } }); this.n = 0;
  }
  add(k, by) { this.v[k] = clamp(this.v[k] + by, 0, 100); if (by > 0) { this.draw(); this.save(); } }
  say(words) { this.note.textContent = words; }
  /** the need that is lowest, if any is low */
  get low() { const [k] = Object.keys(this.v).sort((a, b) => this.v[a] - this.v[b]); return this.v[k] < 25 ? k : null; }
  draw() { for (const k in this.bars) this.bars[k].value = Math.round(this.v[k]); const l = this.low; this.word.textContent = l ? this.needs[l][2] : Object.values(this.v).every(v => v > 60) ? 'Happy' : 'Doing fine'; this.box.classList.toggle('is-low', !!l); }
  save() { try { localStorage.setItem(this.key, JSON.stringify({ at: Date.now(), ...Object.fromEntries(Object.entries(this.v).map(([k, v]) => [k, +v.toFixed(2)])) })); } catch { /* no room to save */ } }
}
/** many small things of which only some are there: crumbs, scraps, droppings. how() gives 0 to 1. New ones fall from above */
export function heap(d, group, geometry, material, spots, how, { size = 1, fall = 1.6 } = {}) {
  const T = d.T, n = spots.length, m = new T.InstancedMesh(geometry, material, n), O = new T.Object3D(), up = new Float32Array(n).fill(-1); let first = true, shown = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m);
  d.tickers.push(dt => { const want = Math.round(clamp(how(), 0, 1) * n); let moved = first || want !== shown; for (let i = 0; i < n; i++) { if (i < want && up[i] < 0) up[i] = first ? 0 : fall * (1 + (i * 7 % 10) / 14); else if (i >= want) up[i] = -1; if (up[i] > 0) { up[i] = Math.max(0, up[i] - Math.min(dt, .05) * 3.4); moved = true; } } first = false; shown = want; if (!moved) return; for (let i = 0; i < want; i++) { const [x, y, z, k = 1] = spots[i]; O.position.set(x, y + up[i], z); O.rotation.set(i * 1.3 % .8 - .4 + up[i], i * 2.4, i * .9 % .8 - .4); O.scale.setScalar(k * size); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.count = want; m.instanceMatrix.needsUpdate = true; }); return m;
}
/** a fine spray that sinks from the top; call it to start one */
export function spray(d, group, top = 6.4, low = 1) {
  const T = d.T, n = d.ctx.quality.pick(500, 900, 1400), P = new Float32Array(n * 3), S = Array.from({ length: n }, () => [(Math.random() - .5) * 11, Math.random(), (Math.random() - .5) * 7]), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); const o = new T.Points(g, new T.PointsMaterial({ color: 0xdcefff, size: .035, transparent: true, opacity: 0, depthWrite: false })); o.frustumCulled = false; o.visible = false; group.add(o); let t = 9;
  d.tickers.push(dt => { if (t > 4) { o.visible = false; return; } t += Math.min(dt, .05); o.visible = true; o.material.opacity = .75 * Math.min(1, t * 3, (4 - t) * .8); for (let i = 0; i < n; i++) { const [x, w, z] = S[i], f = Math.max(0, t - w * 1.4) / 2.4; P[i * 3] = x + Math.sin(t * 2 + w * 30) * .05; P[i * 3 + 1] = f > 1 ? -9 : top + (low - top) * f; P[i * 3 + 2] = z; } g.attributes.position.needsUpdate = true; }); return () => { t = 0; };
}
/** pieces of food that lie about until somebody has eaten them */
export function morsels(d, group, geometry, material, height) {
  const T = d.T, list = []; d.tickers.push(dt => { for (const m of [...list]) { m.o.position.y = Math.max(height(m.x, m.z) + .03, m.o.position.y - Math.min(dt, .05) * 3); m.o.scale.setScalar(m.k * (.25 + .75 * m.left)); if (m.left <= 0) { group.remove(m.o); list.splice(list.indexOf(m), 1); } } });
  return { list, drop(x, z, k = 1) { const o = new T.Mesh(geometry, material); o.castShadow = true; o.position.set(x, height(x, z) + 3, z); o.rotation.y = Math.random() * 6; group.add(o); list.push({ x, z, k, o, left: 1, by: null }); }, near(q) { let best = null, far = 1e9; for (const m of list) { if (m.by && m.by !== q) continue; const r = Math.hypot(m.x - q.x, m.z - q.z); if (r < far) { far = r; best = m; } } if (best) { for (const m of list) if (m.by === q && m !== best) m.by = null; best.by = q; } return best && [best, far]; } };
}
