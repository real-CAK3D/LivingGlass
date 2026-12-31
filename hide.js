// What stands in front of what? A coarse picture of everything solid in the glass box: 240 x 160 columns, each with 32 marks for what it holds up to the lid.
// It is filled in a little at a time after a scene opens, so nothing stutters. A look from the camera to a star then costs only a short walk through the columns.
const NX = 240, NZ = 160, CELL = .05, UP = .22, FROM = -.4;
const BUDGET = 1.5;                                                   // milliseconds a frame for filling in

export class Solids {
  constructor(ctx) { this.ctx = ctx; this.marks = new Int32Array(NX * NZ); this.group = null; this.work = null; this.v = [0, 1, 2].map(() => new ctx.THREE.Vector3()); this.m = new ctx.THREE.Matrix4(); this.ray = new ctx.THREE.Vector3(); }

  mark(x, y, z) { const i = Math.floor((x + 6) / CELL), j = Math.floor((z + 4) / CELL), k = Math.floor((y - FROM) / UP); if (i >= 0 && j >= 0 && i < NX && j < NZ && k >= 0 && k < 32) this.marks[j * NX + i] |= 1 << k; }

  /** every few frames: is this still the same scene, and is there more to fill in? */
  update(dt) {
    const g = this.ctx.scene.children.find(o => o.name === 'diorama') || null; if (g !== this.group) { this.group = g; this.marks.fill(0); this.ready = false; this.wait = g ? 1.2 : 1e9; this.work = null; this.again = 1; }
    if (!g) return; if (!this.work) { if ((this.wait -= dt) > 0) return; this.work = this.fill(g); }
    const t = performance.now(); while (performance.now() - t < BUDGET) if (this.work.next().done) { this.ready = true; this.work = null; this.wait = this.again-- > 0 ? 7 : 1e9; break; }   // once more later, for what was still loading
  }
  *fill(g) {
    const T = this.ctx.THREE, [a, b, c] = this.v, list = []; g.traverse(o => { if (o.isMesh && o.geometry?.attributes.position) list.push(o); });
    for (const o of list) {
      if (!o.visible || o.userData.noReflect || o.material.transparent || o.material.blending === T.AdditiveBlending || o.name === 'throng') continue; const geo = o.geometry, p = geo.attributes.position, ix = geo.index;
      if (geo.attributes.iTree) { const q = geo.attributes.iTree.array; for (let i = 0; i < q.length; i += 4) { const h = q[i + 3], r = h * .22; if (h < .15) continue; for (let y = h * .3; y < h * .95; y += UP * .5) for (let x = -r; x <= r; x += CELL) for (let z = -r; z <= r; z += CELL) if (x * x + z * z < r * r) this.mark(q[i] + x, q[i + 1] + y, q[i + 2] + z); if (i % 64 === 0) yield; } continue; }
      if (geo.isInstancedBufferGeometry) continue; geo.boundingSphere || geo.computeBoundingSphere(); o.updateMatrixWorld(true); const many = o.isInstancedMesh ? o.count : 1, n = ix ? ix.count : p.count; if (many > 1 && many * n > 3e6) continue;
      for (let k = 0; k < many; k++) {
        if (o.isInstancedMesh) { o.getMatrixAt(k, this.m); this.m.premultiply(o.matrixWorld); if (geo.boundingSphere.radius * this.m.getMaxScaleOnAxis() < .2) { yield; continue; } } else this.m.copy(o.matrixWorld);
        for (let i = 0; i + 2 < n; i += 3) {
          if (i % 1500 === 0) yield; for (let e = 0; e < 3; e++) this.v[e].fromBufferAttribute(p, ix ? ix.getX(i + e) : i + e).applyMatrix4(this.m);
          const long = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), s = Math.min(160, Math.ceil(long / (CELL * .8))); for (let u = 0; u <= s; u++) for (let w = 0; w <= s - u; w++) { const f = u / s, h = w / s, q = 1 - f - h; this.mark(a.x * q + b.x * f + c.x * h, a.y * q + b.y * f + c.y * h, a.z * q + b.z * f + c.z * h); }
        }
      }
    }
  }
  /** is something solid between the camera and this spot (a Vector3)? sky: a star is as good as endlessly far, so what stands behind its place on the dome hides it too */
  between(to, sky = false) {
    if (!this.ready) return false; const from = this.ctx.camera.position, d = this.ray.copy(to).sub(from), far = d.length(); d.divideScalar(far || 1); let hits = 0, last = -1;
    // walk only the part inside the box
    let t0 = .05, t1 = sky ? 99 : far - .12; for (const [p, v, lo, hi] of [[from.x, d.x, -6, 6], [from.y, d.y, FROM, FROM + UP * 32], [from.z, d.z, -4, 4]]) { if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) return false; continue; } const a = (lo - p) / v, b = (hi - p) / v; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    for (let t = t0 + .01; t < t1; t += CELL * .8) { const i = Math.floor((from.x + d.x * t + 6) / CELL), j = Math.floor((from.z + d.z * t + 4) / CELL), k = Math.floor((from.y + d.y * t - FROM) / UP), n = (j * NX + i) * 32 + k; if (n === last || i < 0 || j < 0 || i >= NX || j >= NZ || k < 0 || k > 31) continue; last = n; if (this.marks[j * NX + i] & 1 << k && ++hits > 1) return true; }   // two marks: a lamp post alone hides nothing
    return false;
  }
}
