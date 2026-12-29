// The models made by bake_extras.mjs: Clyde the pit bull, the Subaru, semi truck, wheel loader, lawn mower, tire stack, ski chair, tram car and its station. Sizes are in metres, looking along +x, standing on y = 0.
import { stored } from './stored.js';
const at = n => stored(n);
const wide = (bin, [a, n, top]) => { const s = new Int16Array(bin, a, n), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = s[i] / 32767 * top; return o; };
async function again(url, kind) { for (const wait of [400, 1500, 0]) { try { const r = await fetch(url); if (!r.ok) throw r.status; return await r[kind](); } catch (e) { if (!wait || e === 404) throw e; await new Promise(r => setTimeout(r, wait)); } } }
/** one shape as geometry: colors are kept as square roots, so dark paint stays smooth. The fourth color number says which part it is (1 paint, 2 lamp, 3 tail light, 4 glass). */
export function shape(T, bin, q, paint) {
  const g = new T.BufferGeometry(), c = new Uint8Array(bin, ...q.color), n = c.length / 4, C = new Float32Array(n * 3), N4 = new Int8Array(bin, ...q.normal), N = new Float32Array(n * 3), p = paint && new T.Color(paint), R = p && [p.r, p.g, p.b];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = (c[i * 4 + k] / 255) ** 2; C[i * 3 + k] = R && c[i * 4 + 3] === 1 ? v * R[k] : v; N[i * 3 + k] = N4[i * 4 + k] / 127; }
  g.setAttribute('position', new T.BufferAttribute(wide(bin, q.position), 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(bin, ...q.index), 1)); return g;
}
/** { still(name, paint) -> mesh, geo(name, paint) -> geometry, pit(coat) -> the dog } */
const asked = {};
export const loadExtras = (T, set = 'extras') => asked[set] ||= (async () => {
  const [info, bin] = await Promise.all([again(at(set + '.json'), 'json'), again(at(set + '.bin'), 'arrayBuffer')]), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .1, side: T.DoubleSide }), made = {};
  const geo = (name, paint = '') => made[name + paint] ||= shape(T, bin, info.still[name], paint);
  return { info, geo, mat, still(name, paint) { const o = new T.Mesh(geo(name, paint), mat); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; } };
})().catch(e => { asked[set] = null; throw e; });
/** Clyde, in his own color: the dark fur of the picture takes the coat's color, his white chest and paws stay white */
export async function loadPit(T, coat = '#8d8f94') {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.src = at('clyde.jpg'); const [info, bin] = await Promise.all([again(at('clyde.json'), 'json'), again(at('clyde.bin'), 'arrayBuffer'), i.decode()]), map = new T.CanvasTexture(i); map.flipY = false; map.colorSpace = 'srgb'; map.anisotropy = 4;
  const m = new T.MeshStandardMaterial({ map, roughness: .78 }), paint = { value: new T.Color(coat) }; m.onBeforeCompile = s => { s.uniforms.uCoat = paint; s.fragmentShader = 'uniform vec3 uCoat;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 c = diffuseColor.rgb; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), fur = (1. - smoothstep(.05, .16, hi)) * (1. - smoothstep(.3, .6, (hi - lo) / max(hi, .01) - .25)); diffuseColor.rgb = mix(c, uCoat * clamp(.45 + hi * 24., .5, 1.25), fur); }'); };
  return new Pit(T, info.moving.pit, bin, m);
}

/** Clyde: recorded steps blended into each other. One unit tall, looking along +x. coat { base, chest } colors him. */
class Pit {
  constructor(T, a, bin, coat) {
    this.a = a; this.bin = bin; this.object = new T.Group(); this.how = 'stand'; this.t = 0; this.metres = a.metres;
    this.parts = a.parts.map((p, i) => { const g = new T.BufferGeometry(), P = wide(bin, a.clips.stand.frames[0][i].position); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(P.length), 3)); g.setAttribute('uv', new T.BufferAttribute(wide(bin, p.uv), 2)); g.setIndex(new T.BufferAttribute(new Uint32Array(bin, ...p.index), 1)); const m = new T.Mesh(g, coat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.rotation.y = Math.PI / 2; this.object.add(m); return { g, from: P.slice(), blend: 1 }; });
    this.update(0, 'stand', 1);
  }
  read(f) { return f.open ||= f.map(q => [wide(this.bin, q.position), new Int8Array(this.bin, ...q.normal)]); }
  /** how: stand, walk, run, sit, sniff or bark; pace: how fast its legs go (1 is as recorded) */
  update(dt, how, pace = 1) {
    if (how !== this.how) { for (const p of this.parts) { p.from.set(p.g.attributes.position.array); p.blend = 0; } this.how = how; this.t = 0; } this.t += dt * pace;
    const c = this.a.clips[how], n = c.frames.length, f = c.loop ? this.t / c.seconds * n % n : Math.min(n - 1, this.t / c.seconds * (n - 1)), i = Math.floor(f), w = f - i, A = this.read(c.frames[i]), B = this.read(c.frames[c.loop ? (i + 1) % n : Math.min(n - 1, i + 1)]);
    this.parts.forEach((p, k) => { p.blend = Math.min(1, p.blend + dt * 5); const P = p.g.attributes.position, N = p.g.attributes.normal, [a, m] = A[k], [b, o] = B[k], e = p.blend * p.blend * (3 - 2 * p.blend); for (let v = 0; v < P.count; v++) for (let r = 0; r < 3; r++) { const q = v * 3 + r, z = a[q] + (b[q] - a[q]) * w; P.array[q] = e < 1 ? p.from[q] + (z - p.from[q]) * e : z; N.array[q] = (m[v * 4 + r] + (o[v * 4 + r] - m[v * 4 + r]) * w) / 127; } P.needsUpdate = N.needsUpdate = true; });
  }
}
