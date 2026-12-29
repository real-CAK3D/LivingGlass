// A bank of soil cut open along its front, the way an ant farm shows it: tunnels and rooms are pressed into the cut face as real hollows.
import { clamp, lerp, smooth, noise, fbm, random } from './diorama.js';
export const FRONT = 3.74, DEEP = .95, X = 5.93;
const seg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
/** tunnels: { p: [[x, y], ...], r }; rooms: [x, y, half width, half height]; top(x): the height of the ground above; color(x, y): linear colour of the soil */
export class Bank {
  constructor({ tunnels = [], rooms = [], top, color, floor = .1, fine = 1, sod = [.1, .085, .05] }) {
    this.top = top; this.floor = floor; const NX = this.nx = Math.round(560 * fine), high = this.high = Math.max(...Array.from({ length: 60 }, (_, i) => top(-6 + i * .2))), NY = this.ny = Math.round(190 * fine * Math.max(1, high / 3.5)), G = this.g = new Float32Array((NX + 1) * (NY + 1));
    for (const t of tunnels) for (let k = 1; k < t.p.length; k++) { const a = t.p[k - 1], b = t.p[k], R = t.r * 1.35; this.each(Math.min(a[0], b[0]) - R, Math.max(a[0], b[0]) + R, Math.min(a[1], b[1]) - R, Math.max(a[1], b[1]) + R, (x, y, q) => { const r = t.r * (.82 + .36 * noise(x * 5, y * 5)), d = seg([x, y], a, b) / r; if (d < 1) G[q] = Math.max(G[q], Math.sqrt(1 - d * d) * r * 1.5); }); }
    for (const [cx, cy, a, b] of rooms) this.each(cx - a * 1.25, cx + a * 1.25, cy - b * 1.25, cy + b * 1.25, (x, y, q) => { const w = .9 + .24 * noise(x * 3.2 + 7, y * 3.2), v = (y - cy) / b, d = Math.hypot((x - cx) / a, v < 0 ? v * 1.12 : v) / w; if (d < 1) G[q] = Math.max(G[q], (1 - d ** 5) * Math.min(.72, Math.min(a, b) * 1.45)); });
    this.color = color; this.sod = sod;
  }
  each(x0, x1, y0, y1, f) { const { nx, ny } = this, H = this.high - this.floor; for (let j = Math.max(0, Math.floor((y0 - this.floor) / H * ny)); j <= Math.min(ny, Math.ceil((y1 - this.floor) / H * ny)); j++) for (let i = Math.max(0, Math.floor((x0 + X) / (2 * X) * nx)); i <= Math.min(nx, Math.ceil((x1 + X) / (2 * X) * nx)); i++) f(-X + i / nx * 2 * X, this.floor + j / ny * H, j * (nx + 1) + i); }
  /** how far the hollow goes in at a spot on the cut face */
  depth(x, y) { const { nx, ny, g } = this, u = clamp((x + X) / (2 * X) * nx, 0, nx - .001), v = clamp((y - this.floor) / (this.high - this.floor) * ny, 0, ny - .001), i = Math.floor(u), j = Math.floor(v), q = j * (nx + 1) + i; return lerp(lerp(g[q], g[q + 1], u - i), lerp(g[q + nx + 1], g[q + nx + 2], u - i), v - j); }
  /** the back of the hollow */
  z(x, y) { return FRONT - this.depth(x, y); }
  ground = (x, z) => { const t = this.top(x); return lerp(t + (fbm(x * .8, z * .8, 3) - .5) * .22 * smooth(FRONT - 1, FRONT - 2.4, z), this.floor + .02, smooth(FRONT - DEEP - .08, FRONT - DEEP + .02, z)); };
  mesh(d) {
    const { nx, ny, floor, top } = this, T = d.T, P = [], C = [], U = [], I = [], back = 6, W = nx + 1, soft = (x, y) => { let s = 0; for (let k = 0; k < 8; k++) s += this.depth(x + Math.cos(k * .785) * .11, y + Math.sin(k * .785) * .11); return s / 8; };
    for (let j = 0; j <= ny + back; j++) for (let i = 0; i <= nx; i++) { const x = -X + i / nx * 2 * X, t = top(x), y = j <= ny ? floor - .03 + (t - floor + .03) * j / ny : t + .02 * Math.sin((j - ny) / back * 3.14), D = j <= ny ? this.depth(x, y) : 0, crumb = (fbm(x * 9, y * 9, 4) - .5) * .05 + (noise(x * 34, y * 34) - .5) * .014, z = j <= ny ? FRONT - D + crumb * (1 - .6 * clamp(D * 6, 0, 1)) - smooth(t - .06, t, y) * .04 : FRONT - .04 - (j - ny) / back * (DEEP + .1); P.push(x, y, z);
      const near = j <= ny ? soft(x, y) : 0, lip = clamp((near - D) * 3, -.25, .5), dark = 1 + .5 * smooth(.02, .3, D) - .42 * smooth(.3, .75, D) + lip * .5 - .35 * clamp((D - near) * 4, 0, .5), c = j <= ny ? this.color(x, y, D) : this.sod; C.push(c[0] * dark * 1.4, c[1] * dark * 1.36, c[2] * dark * 1.3); U.push(x * .5, (y - z) * .5); }
    for (let j = 0; j < ny + back; j++) for (let i = 0; i < nx; i++) { const k = j * W + i; I.push(k, k + 1, k + W, k + 1, k + W + 1, k + W); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const [map, bump] = grain(T), o = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, map, bumpMap: bump, bumpScale: 2.2, roughness: .96 })); o.receiveShadow = true; o.frustumCulled = false; o.name = 'bank'; d.trash.push(map, bump); return o;
  }
  /** closes the two ends of the bank, against the glass */
  sides(s, col) { for (const e of [-1, 1]) s.box(e * (X - .03), this.floor - .05, FRONT - DEEP / 2 - .05, .05, this.top(e * X) - this.floor + .02, DEEP + .1, col); }
}
/** crumbs of earth, sand and tiny stones: light and dark, and how high */
function grain(T) {
  const N = 1024, rnd = random(31), make = plain => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = plain ? '#777' : '#c9c3bb'; g.fillRect(0, 0, N, N); const r = random(8); for (let i = 0; i < 15000; i++) { const x = r() * N, y = r() * N, q = .8 + r() ** 5 * 11, v = r(), a = .25 + r() * .5; for (const dx of [0, N]) for (const dy of [0, N]) { if (dx && x > q * 2 || dy && y > q * 2) continue; const k = plain ? Math.round(60 + v * 190) : Math.round(110 + v * 145); g.fillStyle = plain ? `rgba(${k},${k},${k},${a})` : `rgba(${k},${Math.round(k * (.93 + v * .05))},${Math.round(k * (.84 + v * .1))},${a})`; g.beginPath(); g.ellipse(x + dx, y + dy, q, q * (.6 + r() * .4), r() * 3.1, 0, 6.3); g.fill(); } } return c; };
  void rnd; return [false, true].map(p => { const t = new T.CanvasTexture(make(p)); t.wrapS = t.wrapT = 1000; t.anisotropy = 8; if (!p) t.colorSpace = 'srgb'; return t; });
}
