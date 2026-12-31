// Many cars of a few kinds, each drawn finely when it is near and with a tenth of the triangles when it is far away.
// One pair of instanced meshes for each kind; every frame the cars are dealt out again over the two.
const SHARP = 105;                                                     // from this length on the screen, in real pixels, a car gets its fine shape

export class Cars {
  /** kinds: { name: [fine shape, light shape or null, how many at most] }; add(mesh) puts a mesh in the scene */
  constructor(d, kinds, skin, add) {
    const { T, ctx } = d; this.ctx = ctx; this.size = new T.Vector2(); this.eye = ctx.camera.position; this.kinds = {};
    for (const n in kinds) {
      const [fine, light, most] = kinds[n], make = g => { const m = add(new T.InstancedMesh(g, skin, most)); m.name = 'cars-' + n; m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; return m; };
      this.kinds[n] = { fine: make(fine), light: light ? make(light) : null };
    }
  }
  begin() {
    const cam = this.ctx.camera; this.reach = cam.projectionMatrix.elements[5] * this.ctx.renderer.getDrawingBufferSize(this.size).y * .5 / SHARP;
    for (const n in this.kinds) { const k = this.kinds[n]; k.fine.count = 0; if (k.light) k.light.count = 0; }
  }
  /** one car: its place as a matrix, how long it is, and a colour if it has its own */
  put(name, matrix, long, colour = null) {
    const k = this.kinds[name], e = matrix.elements, m = k.light && Math.hypot(e[12] - this.eye.x, e[13] - this.eye.y, e[14] - this.eye.z) > long * this.reach ? k.light : k.fine;
    if (colour) m.setColorAt(m.count, colour); m.setMatrixAt(m.count++, matrix);
  }
  end() { for (const n in this.kinds) for (const m of [this.kinds[n].fine, this.kinds[n].light]) if (m?.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
}
