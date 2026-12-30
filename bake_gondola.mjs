// The Venetian gondola in models/src -> models/gondola.bin/.json and two pictures. Sizes in metres, prow along +x, keel on y = 0. Run: node bake_gondola.mjs   (needs ffmpeg)
import { execFileSync } from 'child_process';
import { load, bin, pack, small, here } from './bake_kit.mjs';
const g = load('gondola'), { j } = g, b = bin(), out = { parts: [] }, all = g.meshes(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (const m of all) for (let i = 0; i < m.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.P[i]); hi[i % 3] = Math.max(hi[i % 3], m.P[i]); }
const k = 10.85 / (hi[0] - lo[0]), mid = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2], way = process.argv.includes('--back') ? -1 : 1;
for (const mat of [0, 1]) { const P = [], N = [], U = [], I = []; for (const m of all) if (m.mat === mat) { const o = P.length / 3; for (let i = 0; i < m.P.length; i += 3) { P.push(way * (m.P[i] - mid[0]) * k, (m.P[i + 1] - mid[1]) * k, way * (m.P[i + 2] - mid[2]) * k); N.push(way * m.N[i], m.N[i + 1], way * m.N[i + 2]); } for (const v of m.U) U.push(v); for (const i of m.I) I.push(o + i); }
  out.parts.push({ position: pack(b, Float32Array.from(P)), normal: b.push(small(Float32Array.from(N))), uv: pack(b, Float32Array.from(U)), index: b.push(Uint32Array.from(I)) });
  const M = j.materials[mat].pbrMetallicRoughness, pic = (t, name, size) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', '-', '-vf', `scale=${size}:${size}:flags=lanczos`, '-q:v', '3', decodeURI(here(name).pathname.slice(1))], { input: g.view(j.images[j.textures[t].source].bufferView), maxBuffer: 1 << 28 }); pic(M.baseColorTexture.index, `gondola${mat}.jpg`, 1024); pic(M.metallicRoughnessTexture.index, `gondola${mat}_rough.jpg`, 512); console.log('part', mat, I.length / 3, 'triangles'); }
out.size = hi.map((v, i) => +((v - lo[i]) * k).toFixed(2)); b.save('gondola', out); console.log(out.size.join(' x '));
