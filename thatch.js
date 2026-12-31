// A thatched roof: rows of dry palm or grass bundles laid over a ridge that runs along x, each row hanging over the one below.
import { Shape } from './shapes.js';
import { hex, random } from './diorama.js';
/** x, z: the middle; low, high: heights of the eaves and the ridge; w along the ridge, deep across it */
export function thatch(d, group, { x, z, low, high, w, deep, rows = 9, seed = 4, blade = 1 }) {
  const T = d.T, rnd = random(seed), s = new Shape(), per = Math.round(w / (.0075 * blade)), COL = [0x9a8052, 0xa88d5c, 0x7f6a44, 0xb59b6a, 0x8b7550].map(hex), rise = high - low, len = deep / 2 / rows * 2.6;
  const slope = Math.atan2(rise, deep / 2), n = [0, Math.cos(slope), Math.sin(slope)];
  for (const e of [-1, 1]) for (let j = 0; j < rows; j++) { const f = (rows - j) / rows; for (let i = 0; i < per; i++) {
    const u = x + (i + rnd()) / per * w - w / 2, shade = (.62 + rnd() * .5) * (.8 + .2 * j / rows), c = COL[rnd() * 5 | 0].map(v => v * shade), l = len * (.8 + rnd() * .4), wide = (.0048 + rnd() * .004) * blade, sway = (rnd() - .5) * .014 * Math.sqrt(blade), a = f - 1 / rows * 1.2, at = (g, lift) => [low + rise * (1 - g) + lift, z + e * deep / 2 * g];
    const [y0, z0] = at(Math.max(a, 0), .008), [y1, z1] = at(Math.max(a, 0) + l / (deep / 2) * Math.cos(slope), .011 + rnd() * .006), N = [(rnd() - .5) * .7, n[1], n[2] * e], ring = [[u - wide / 2, y0, z0], [u + wide / 2, y0, z0], [u + sway + wide * .3, y1 - .003, z1], [u + sway - wide * .3, y1 - .003 - rnd() * .006, z1 + e * rnd() * .006]]; s.flat(ring, c, N); } }
  if (blade === 1) for (let i = 0; i < 26; i++) { const u = x - w / 2 + (i + .5) / 26 * w; s.limb([[u, high - .012, z - .032], [u, high + .008, z - .012], [u, high + .013, z], [u, high + .008, z + .012], [u, high - .012, z + .032]], w / 52 * 1.15, COL[i % 5].map(v => v * .72), { sides: 6 }); }   // the bound ridge
  else {                                                              // a real ridge: loose fronds bent over the top, held down by three poles
    for (let i = 0; i < per * 1.6; i++) { const u = x + rnd() * w - w / 2, a = (.05 + rnd() * .035), b = (.05 + rnd() * .035), wide = (.005 + rnd() * .004) * blade, c = COL[rnd() * 5 | 0].map(v => v * (.6 + rnd() * .4)), up = high + .009 + rnd() * .004, sway = (rnd() - .5) * .02, drop = v => v * Math.tan(slope) * .92; s.flat([[u - wide / 2, up - drop(a), z - a], [u + wide / 2, up - drop(a), z - a], [u + wide / 2 + sway, up, z], [u - wide / 2 + sway, up, z]], c, [0, n[1], -n[2]]); s.flat([[u - wide / 2 + sway, up, z], [u + wide / 2 + sway, up, z], [u + wide / 2, up - drop(b), z + b], [u - wide / 2, up - drop(b), z + b]], c, n); }
    for (const [e, k] of [[-1, .03], [1, .03], [0, 0]]) s.limb([-.5, -.2, .1, .5].map((f, i) => [x + f * w, high + .015 - k * Math.tan(slope) * .85 + (i % 2) * .001, z + e * k]), .0021, COL[2].map(v => v * .6), { sides: 6 });
  }
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide }), o = new T.Mesh(s.geometry(T), m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); return o;
}
