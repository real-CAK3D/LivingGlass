// The head of Christ the Redeemer, modelled from distances to simple bodies that melt together, then skinned: a long calm face, centre-parted hair to the shoulders, a short beard.
import { clamp, lerp, smooth, noise } from './diorama.js';
const len = Math.hypot, sin = Math.sin, ell = (x, y, z, a, b, c) => { const k = len(x / a, y / b, z / c); return k < 1e-6 ? -Math.min(a, b, c) : k * (k - 1) / len(x / (a * a), y / (b * b), z / (c * c)); };
const mix = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); }, cut = (a, b, k) => -mix(-a, b, k);
const rod = (x, y, z, a, b, r, q) => { const p = [x - a[0], y - a[1], z - a[2]], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = clamp((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), 0, 1); return len(p[0] - d[0] * t, p[1] - d[1] * t, p[2] - d[2] * t) - lerp(r, q, t); };
/** the surface, in head units: the head is about 2 high, x to its left, z to the front */
export function face(x, y, z) {
  const X = Math.abs(x);
  let f = ell(x, y - .22, z + .08, .62, .74, .74); f = mix(f, ell(x, y + .16, z - .2, .47, .68, .5), .16); f = mix(f, ell(X - .27, y + .02, z - .47, .15, .12, .13), .12);              // skull, face, cheekbones
  f = mix(f, ell(x, y - .22, z - .6, .4, .09, .1), .1); f = cut(f, ell(X - .2, y - .1, z - .77, .135, .075, .12), .05); f = mix(f, ell(X - .2, y - .095, z - .605, .088, .06, .07), .02); f = cut(f, ell(X - .2, y - .068, z - .69, .085, .009, .035), .012);   // brow, eyes looking down
  f = mix(f, rod(x, y, z, [0, .2, .66], [0, -.09, .81], .045, .062), .05); f = mix(f, ell(X - .055, y + .1, z - .745, .042, .036, .05), .025);                               // nose
  f = mix(f, ell(x, y + .27, z - .665, .135, .03, .055), .03); f = mix(f, ell(x, y + .335, z - .655, .11, .034, .055), .03); f = cut(f, ell(x, y + .302, z - .74, .12, .008, .06), .012);        // lips
  // beard and moustache, combed downward
  const comb = sin(x * 46 + sin(y * 9) * 1.2) * .011 + sin(x * 81 + y * 6) * .006; let b = mix(ell(x, y + .52, z - .42, .3, .3, .25), ell(X - .08, y + .7, z - .47, .13, .2, .13), .08); b = mix(b, ell(X - .33, y + .3, z - .2, .1, .3, .2), .1); b = mix(b, rod(X, y, z, [.03, -.215, .71], [.17, -.35, .6], .034, .024), .03) + comb; f = mix(f, b, .035);
  f = mix(f, rod(x, y, z, [0, -.45, -.05], [0, -1.5, -.12], .33, .42), .12);
  // hair: parted in the middle, over the ears and down to the shoulders in long waves
  const wave = sin(y * 7 + 1) * .03, lock = Math.atan2(X, z + .1), strand = sin(lock * 26 + y * 3 + sin(y * 6) * .9) * .02 + sin(lock * 55 + y * 7) * .009, part = .05 * Math.exp(-((x / .045) ** 2)) * smooth(-.2, .5, z + y * .4); let h = ell(x, y - .27, z + .13, .7, .75, .76); h = mix(h, rod(X, y, z, [.5, .25, -.02], [.6 + wave, -.55, -.02], .2, .23), .14); h = mix(h, rod(X, y, z, [.6 + wave, -.5, -.02], [.56, -1.38, .06], .23, .15), .1); h = mix(h, ell(x, y + .55, z + .36, .58, .85, .3), .14); h += strand + part;
  const open = ell(x, y + .12, z - .78, .5, .92, .7); return mix(f, cut(h, open, .05), .025);   // drawn back from the face
}
/** a skin over f < 0 in the box lo..hi, one point in every cell of size h the surface runs through */
export function melt(T, f, lo, hi, h, colour) {
  const N = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), ix = (i, j, k) => (k * N[1] + j) * N[0] + i, V = new Float32Array(N[0] * N[1] * N[2]), id = new Int32Array(V.length).fill(-1), P = [], C = [], M = [], I = [];
  for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) V[ix(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) { let n = 0, s = [0, 0, 0]; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const c = a | b, p = V[ix(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], q = V[ix(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (p < 0 !== q < 0) { const t = p / (p - q); s = s.map((v, e) => v + lerp(a >> e & 1, c >> e & 1, t)); n++; } }
    if (!n) continue; id[ix(i, j, k)] = P.length / 3; const p = s.map((v, e) => lo[e] + ([i, j, k][e] + v / n) * h), e = h * .6, g = [0, 1, 2].map(a => { const u = [...p], v = [...p]; u[a] += e; v[a] -= e; return f(...u) - f(...v); }), l = len(...g) || 1, m = g.map(v => v / l); P.push(...p); M.push(...m); const deep = clamp(.55 + f(...p.map((v, a) => v + m[a] * h * 4)) / (h * 4) * .45, 0, 1); C.push(...colour(p, deep)); }
  for (let k = 1; k < N[2] - 1; k++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) { const v = V[ix(i, j, k)] < 0; for (const [a, b, c] of [[ix(i + 1, j, k), [0, 1, 0], [0, 0, 1]], [ix(i, j + 1, k), [0, 0, 1], [1, 0, 0]], [ix(i, j, k + 1), [1, 0, 0], [0, 1, 0]]]) { if (v === V[a] < 0) continue; const q = [id[ix(i, j, k)], id[ix(i - b[0], j - b[1], k - b[2])], id[ix(i - b[0] - c[0], j - b[1] - c[1], k - b[2] - c[2])], id[ix(i - c[0], j - c[1], k - c[2])]]; if (Math.min(...q) < 0) continue; v ? I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : I.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  const g = new T.BufferGeometry(); for (const [n, a] of [['position', P], ['normal', M], ['color', C]]) g.setAttribute(n, new T.Float32BufferAttribute(a, 3)); g.setIndex(I); return g;
}
/** the finished head: c is the colour of the stone, fine the size of a cell */
export const bust = (T, c, fine) => melt(T, face, [-1.02, -1.6, -1.02], [1.02, 1.2, 1.02], fine, (p, deep) => c.map(v => v * (.5 + .5 * deep) * (.95 + noise(p[0] * 9 + 3, p[1] * 9 + p[2] * 5) * .1)));
