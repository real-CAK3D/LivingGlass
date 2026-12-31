// The ground close up, at its real size: grains, gravel, needles, fallen leaves and bits of straw, each as big as it is in the world, whatever the scale of the scene.
// The original valley has pebbles as wide as a dinner plate and wandering crack lines, which suits a toy. On a scene with houses and people they became craters and scribbles.
// Everything here fades out before it gets smaller than a dot on the screen, so nothing sparkles from afar.

/** what lies on the bare ground of a scene. gravel, needles, leaves, straw: how much of it, 0 to 1 */
const LIES = {
  sequoia: { needles: .85, leaves: .3, gravel: .06 }, yellowstone: { needles: .25, gravel: .3, straw: .2 }, grandcanyon: { gravel: .55 }, canyon: { gravel: .5 }, serengeti: { straw: .4, gravel: .14 }, machu: { gravel: .3 }, stonehenge: { straw: .12 },
  iceland: { gravel: .6 }, moai: { gravel: .22, straw: .15 }, farm: { straw: .35, gravel: .15 }, giza: { gravel: .2 }, gobekli: { gravel: .35, straw: .15 }, petra: { gravel: .4 }, bay: { gravel: .25 }, hawaii: { gravel: .1 }, everest: {}, antarctica: {}, northpole: {}, amazon: { leaves: .7 },
};
const F = v => { const s = String(+v.toFixed(7)); return /[.e]/.test(s) ? s : s + '.'; };
export const metreOf = desc => desc.metre || desc.unit || .05;
const lies = desc => ({ gravel: 0, needles: 0, leaves: 0, straw: 0, ...(desc.lies || LIES[desc.name] || { gravel: .15 }) });
export const soilKey = desc => '-m' + metreOf(desc) + JSON.stringify(Object.values(lies(desc)));

/** goes before the original's ground code, and is called from it */
const head = desc => { const l = lies(desc); return `
#define WG_M ${F(metreOf(desc))}
float soilSee(float perDot, float size) { return 1. - smoothstep(.22, .7, perDot / size); }
/** small stones, no two alike: x inside one, y how domed, z which one */
vec3 soilStones(vec2 q) {
  vec2 i = floor(q), f = fract(q); vec3 best = vec3(0.); float near = 9.;
  for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) { vec2 g = vec2(float(a), float(b)), c = i + g; float h = wgHash(c + 5.17), k = h * 6.28; vec2 r = g + vec2(wgHash(c), wgHash(c + 17.31)) * .7 + .15 - f; r = vec2(r.x * cos(k) + r.y * sin(k), (r.y * cos(k) - r.x * sin(k)) * (1.1 + .7 * fract(h * 7.3)));
    float w = atan(r.y, r.x), d = length(r) / (.13 + .3 * fract(h * 13.7) * fract(h * 13.7)) * (1. + .13 * sin(w * 2. + h * 40.) + .09 * sin(w * 3. + h * 90.)); if (d < near) { near = d; best.z = h; } }
  best.x = 1. - smoothstep(.86, 1., near); best.y = sqrt(max(0., 1. - near * near)); return best;
}
/** thin or flat things scattered on the ground: x covered, y which one, z along it */
vec3 soilBits(vec2 q, float slim) { vec2 i = floor(q), f = fract(q) - .5; float h = wgHash(i + 3.3), a = h * 6.28; f -= (vec2(wgHash(i + 9.1), wgHash(i + 1.7)) - .5) * .3; f = vec2(f.x * cos(a) + f.y * sin(a), f.y * cos(a) - f.x * sin(a)); f.y += f.x * f.x * (h - .5) * .8; float e = length(vec2(f.x / .36, f.y / (.36 * slim))); return vec3(1. - smoothstep(.75, 1.05, e), fract(h * 17.), f.x); }
/** a fallen leaf: pointed at both ends, with a rib down the middle; x covered, y which one, z how light */
vec3 soilLeaf(vec2 q) { vec2 i = floor(q), f = fract(q) - .5; float h = wgHash(i + 3.3), a = h * 6.28, r = .3 + .18 * wgHash(i + 6.6); f -= (vec2(wgHash(i + 9.1), wgHash(i + 1.7)) - .5) * .26; f = vec2(f.x * cos(a) + f.y * sin(a), f.y * cos(a) - f.x * sin(a)); f.y += f.x * f.x * (h - .5) * 1.4; float u = f.x / r, w = r * (.3 + .2 * h) * max(0., 1. - u * u); return vec3(1. - smoothstep(w * .86, w + .004, abs(f.y)), fract(h * 17.), .8 + .35 * u - .3 * smoothstep(.02, 0., abs(f.y))); }
vec3 soilOf(vec3 c, vec2 xz, float perDot) {
  vec2 q = xz / WG_M; float top = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b)), earth = smoothstep(.1, .3, (top - low) / max(top, 1e-3)) * step(c.b, c.r), n = wgNoise(q * .6 + 4.);
  // what is too small to see from here is not worked out at all
  float fine = 0.; if (perDot < .19) { fine = (wgNoise(q * 3.7) - .5) * .2 * soilSee(perDot, .27); if (perDot < .047) fine += (wgNoise(q * 15.) - .5) * .22 * soilSee(perDot, .066); if (perDot < .01) fine += (wgNoise(q * 70.) - .5) * .26 * soilSee(perDot, .014); }
  c *= 1. + (n - .5) * .16 + fine * (.35 + .65 * earth);
  c = mix(c, dot(c, vec3(.3, .59, .11)) * vec3(.98, .92, .5), .6 * uNight * smoothstep(0., .02, c.g - c.r));   // by moonlight the eye sees hardly any green
  if (earth < .02) return c;
${l.needles ? `  { float s = soilSee(perDot, .03) * earth; if (s > .01) for (int k = 0; k < 3; k++) { vec3 b = soilBits((q + float(k) * 7.7) * mat2(.8, .6, -.6, .8) * (11. + float(k) * 3.), .05); c = mix(c, mix(vec3(.2, .09, .035), vec3(.36, .2, .09), b.y), b.x * s * step(b.y * .8, ${F(l.needles)} * (.5 + n)) * .8); } }\n` : ''}${l.leaves ? `  { float s = soilSee(perDot, .07) * earth; if (s > .01) for (int k = 0; k < 2; k++) { vec3 b = soilLeaf((q + float(k) * 3.1) * mat2(.6, .8, -.8, .6) * (9. - float(k) * 3.6)); c = mix(c, mix(vec3(.075, .036, .016), b.y > .93 ? vec3(.34, .22, .05) : vec3(.23, .115, .045), b.y) * b.z, b.x * s * step(fract(b.y * 5.3), ${F(l.leaves)} * (.4 + n)) * .85); } }\n` : ''}${l.straw ? `  { float s = soilSee(perDot, .03) * earth; if (s > .01) for (int k = 0; k < 2; k++) { vec3 b = soilBits((q + float(k) * 5.9) * mat2(.8, .6, -.6, .8) * (6. + float(k) * 2.), .035); c = mix(c, vec3(.5, .4, .2) * (.7 + .5 * b.y), b.x * s * step(b.y, ${F(l.straw)} * (.5 + n)) * .75); } }\n` : ''}${l.gravel ? `  { float s = soilSee(perDot, .035) * earth; if (s > .01) { vec3 b = soilStones(q * 9.); s *= b.x * step(fract(b.z * 3.3), ${F(l.gravel)} * (.35 + 1.1 * n)); c = mix(c, c * (.55 + .5 * fract(b.z * 9.1)) + vec3(.05, .048, .044), s) * (1. + s * (b.y - .6) * .5); } }\n` : ''}  return c;
}
`; };
const swap = (f, a, b) => { if (!f.includes(a)) console.warn('soil: not found', a.slice(0, 50)); return f.replace(a, b); };
/** the original's ground, with everything in it brought to size */
export function soil(f, desc) {
  const m = metreOf(desc), cell = .1 * m, k = cell * 26;                // stones of 2 to 8 cm, one to every 10 cm at most
  f = swap(f, 'struct TSurf {', head(desc) + 'struct TSurf {');
  f = swap(f, 'peb = tPebbles(p.xz, 26.0);', `{ float s = soilSee(fw, ${F(cell * .5)}); if (s > .01) { peb = soilStones(p.xz * ${F(1 / cell)}); peb.x *= s; } }`);
  f = f.replace(/peb\.y \* 0\.00(\d)/g, (_, d) => `peb.y * ${F(d / 1000 * k)}`);
  f = swap(f, '* 70.0 + nB * 6.0) * fine;', `* ${F(6.28 / (.14 * m))} + nB * 6.0) * soilSee(fw, ${F(.05 * m)});`);
  f = swap(f, 'rock *= 1.0 - crack * 0.22;', 'crack *= 0.5 * smoothstep(0.42, 0.62, r1); rock *= 1.0 - crack * 0.22;');   // cracks that break off, not drawn lines
  f = swap(f, 'col = mix(col, soil, bareM);', 'col = mix(col, soilOf(soil, p.xz, fw / WG_M), bareM);');
  f = swap(f, 'sand = mix(sand, pebCol, bsp);', `if (fw < ${F(.28 * m)}) sand *= 1. + (wgNoise(p.xz / WG_M * 60.) - .5) * .22 * soilSee(fw, ${F(.016 * m)}) + (wgNoise(p.xz / WG_M * 2.3) - .5) * .12 * soilSee(fw, ${F(.4 * m)}); sand = mix(sand, pebCol, bsp);`);
  // from afar a meadow is a soft pile of clumps, close up a mat of old stems
  f = swap(f, 'float rough = 0.92;', `{ vec2 q = p.xz / WG_M; float pd = fw / WG_M; if (bareM < .99 && pd < 1.54) { float s = (wgNoise(q * .45) - .5) * .2 * soilSee(pd, 2.2); if (pd < .336) s += (wgNoise(q * 2.1 + 7.) - .5) * .24 * soilSee(pd, .48); if (pd < .07) s += (wgNoise(q * vec2(9., 11.)) - .5) * .3 * soilSee(pd, .1); if (pd < .014) s += (wgNoise(q * 48.) - .5) * .4 * soilSee(pd, .02); col *= 1. + s; } }\n  col = mix(col, dot(col, vec3(.3, .59, .11)) * vec3(.98, .92, .5), .6 * uNight * smoothstep(0., .02, col.g - col.r));\n  float rough = 0.92;`);
  return f;
}
