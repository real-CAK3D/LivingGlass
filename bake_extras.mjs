// The pit bull (moving), Subaru, semi truck, wheel loader, lawn mower, tire stack, ski chair and tram cabin in models/src -> models/extras.*. Colors are baked into the points, so no pictures are loaded.
// Run: node --max-old-space-size=6000 bake_extras.mjs   (ffmpeg is needed to read the pictures). --lift OUT also packs the two-post lift, whose license does not let it be handed on, so it stays out of the project.
import { execFileSync } from 'child_process'; import { writeFileSync } from 'fs';
import { load, bin, pack, small, thin, close, pick, moving, S } from './bake_kit.mjs';
const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, SIZE = 512;
/** a picture inside a .glb as linear colors: at(u, v) */
function picture(g, i) { const im = g.j.images[i], raw = execFileSync('ffmpeg', ['-v', 'error', '-i', '-', '-vf', `scale=${SIZE}:${SIZE}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { input: g.view(im.bufferView), maxBuffer: 1 << 26 }); return (u, v) => { const x = Math.floor((u - Math.floor(u)) * (SIZE - 1)), y = Math.floor((v - Math.floor(v)) * (SIZE - 1)), o = (y * SIZE + x) * 3; return [lin(raw[o]), lin(raw[o + 1]), lin(raw[o + 2])]; }; }
/** all shapes of a file as one list of points with colors. how(material name, node name) gives null to leave it out, or { col, part } to change it */
function solid(file, { how = () => ({}), front = 'z', metres, along = true, cell = 0, only, cut, keep } = {}) {
  const g = load(file), pics = {}, all = [], owner = g.j.nodes.flatMap((o, i) => o.mesh === undefined ? [] : g.j.meshes[o.mesh].primitives.map(() => i)), under = i => { const l = []; for (; i >= 0; i = g.par[i]) l.push(g.j.nodes[i].name); return l; }; for (const [nth, m] of g.meshes().entries()) { m.under = under(owner[nth]);
    const mat = g.j.materials?.[m.mat] || {}, h = how(mat.name || '', m.name || '', m); if (!h) continue; if (only && !only(m, mat.name || '')) continue;
    const q = mat.pbrMetallicRoughness || {}, x = mat.extensions?.KHR_materials_pbrSpecularGlossiness, t = q.baseColorTexture || x?.diffuseTexture, f = x?.diffuseFactor || q.baseColorFactor || [1, 1, 1, 1], tex = t && m.U && !h.col ? pics[g.j.textures[t.index].source] ||= picture(g, g.j.textures[t.index].source) : null, n = m.P.length / 3, C = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const c = h.col || (tex ? tex(m.U[i * 2], m.U[i * 2 + 1]).map((v, k) => v * f[k]) : f); for (let k = 0; k < 3; k++) C[i * 3 + k] = c[k]; }
    all.push({ ...m, C, part: h.part || 0, drop: keep && !keep(m) }); }
  const n = all.reduce((s, m) => s + m.P.length / 3, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), part = new Uint8Array(n), I = [], gone = new Set(); let o = 0;
  const turn = { z: (x, y, z) => [z, y, -x], '-z': (x, y, z) => [-z, y, x], x: (x, y, z) => [x, y, z], '-x': (x, y, z) => [-x, y, -z] }[front];
  for (const m of all) { const c = m.P.length / 3; for (let i = 0; i < c; i++) { P.set(turn(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]), (o + i) * 3); N.set(turn(m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]), (o + i) * 3); part[o + i] = m.part; } C.set(m.C, o * 3); for (const i of m.I) { I.push(o + i); if (m.drop) gone.add(I.length - 1); } o += c; }
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of I) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]); } const s = metres / (along ? hi[0] - lo[0] : hi[1] - lo[1]); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = (P[i * 3 + k] - (k === 1 ? lo[1] : (lo[k] + hi[k]) / 2)) * s;
  return { P, N, C, part, I: Uint32Array.from(keep ? I.filter((_, i) => !gone.has(i)) : cut ? I.filter((_, i) => cut([0, 1, 2].map(k => (P[I[i - i % 3] * 3 + k] + P[I[i - i % 3 + 1] * 3 + k] + P[I[i - i % 3 + 2] * 3 + k]) / 3))) : I), cell, size: hi.map((v, k) => (v - lo[k]) * s) };
}
function put(b, out, name, m) { const t = thin(m, m.cell), P = close(pick(m.P, t.keep, 3), t.cells), N = small(pick(m.N, t.keep, 3)), c = pick(m.C, t.keep, 3), C = new Uint8Array(t.keep.length * 4); t.keep.forEach((v, i) => { for (let k = 0; k < 3; k++) C[i * 4 + k] = Math.round(Math.sqrt(Math.min(1, c[i * 3 + k])) * 255); C[i * 4 + 3] = m.part[v]; }); out[name] = { size: m.size.map(v => +v.toFixed(2)), position: pack(b, P), normal: b.push(N), color: b.push(C), index: b.push(Uint32Array.from(t.I)) }; console.log(name, m.I.length / 3, '->', t.I.length / 3, 'triangles', out[name].size.join(' x ')); }
const lift = process.argv.indexOf('--lift');
if (lift > 0) {
  const b = bin(), out = {}, arms = m => /^lift/.test(m.name); for (const [n, only] of [['posts', m => !arms(m)], ['arms', arms]]) put(b, out, n, solid('two_post_vehicle_lift', { front: 'z', metres: 3.5, cell: .012, keep: only }));
  b.save('tmp_lift', out); }
else {
{ const b = bin(), out = { still: {} }, s = out.still, W = 'WRXSubaru_ImprezaWRXSTI_2014';
  put(b, s, 'wrx', solid('2014_subaru_impreza_wrx_sti_inaccurate', { metres: 4.58, cell: .028, how: n => /Engine|InteriorA|Callipers|BadgeA/.test(n) ? null : /Paint/.test(n) ? { col: [1, 1, 1], part: 1 } : /Window|Light_Glass/.test(n) ? { col: [.012, .015, .018], part: 4 } : /glass_red/.test(n) ? { col: [.32, .008, .008], part: 3 } : /phong3/.test(n) ? { col: [.75, .78, .8], part: 2 } : {} }));
  // the truck is one shape: cut behind the cab, so that it can bend at the hitch
  const cab = p => p[0] > 2.55 || p[1] < 1.02 && p[0] > -.9; put(b, s, 'cab', solid('yellow_semi-truck_with_trailer', { metres: 13.3, cell: .09, cut: cab })); put(b, s, 'trailer', solid('yellow_semi-truck_with_trailer', { metres: 13.3, cell: .09, cut: p => !cab(p) }));
  put(b, s, 'loader', solid('wheel_loader', { front: '-x', metres: 7.6, cell: .045 }));
  put(b, s, 'mower', solid('lawn_mower', { front: '-z', metres: 1.6, cell: .02 }));
  put(b, s, 'tires', solid('old_dirty_stacked_tires_pbr_textures_free', { metres: .72 }));
  b.save('extras', out); }
{ const b = bin(), out = { still: {} }, s = out.still;
  put(b, s, 'chair', solid('chair_lift', { front: 'z', metres: 2.6, along: false, only: (m, n) => m.name.startsWith('01_') || /sige/.test(n) && /^01/.test(m.name) }));
  put(b, s, 'tram', solid('ski_gongola_and_lift_station_detailed_drafts', { front: 'x', metres: 8.4, cell: .07, only: m => m.under.includes('gondola') }));
  put(b, s, 'station', solid('ski_gongola_and_lift_station_detailed_drafts', { front: 'x', metres: 40, cell: .22, only: m => m.under.includes('mechanism') }));
  b.save('ski', out); }
{ const b = bin(), out = { moving: {} }; writeFileSync(new URL('./models/clyde.jpg', import.meta.url), execFileSync('ffmpeg', ['-v', 'error', '-i', '-', '-vf', 'scale=512:-1', '-q:v', '3', '-f', 'mjpeg', '-'], { input: (g => g.view(g.j.images[g.j.textures[g.j.materials[0].pbrMetallicRoughness.baseColorTexture.index].source].bufferView))(load('pitbull')), maxBuffer: 1 << 26 }));
  moving(b, out.moving, 'pit', 'pitbull', [['stand', 'Armature.008|IDdle', 0, 4.96, 8, 1], ['walk', 'Armature.008|Walkl', 0, 1.5, 11, 1], ['run', 'Armature.008|Run', 0, .42, 9, 1], ['sit', 'Armature.008|Sit', 0, 2, 7, 0], ['sniff', 'Armature.008|Eat', 0, 3.5, 9, 1], ['bark', 'Armature.008|Bark', 0, 2.04, 9, 1]], { cell: .03, metres: .5 });
  b.save('clyde', out);
}
}
