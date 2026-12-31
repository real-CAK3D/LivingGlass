// A river that runs from one glass wall to the other in its own bed, with a waterfall on the way.
//   river(group, d, { rows, bed, lip, drop })
//   rows: from the source to the mouth, each { x, z, y, half, rush } where x is the middle of the water at that z, y its surface, half how far the
//   sheet reaches to each side (a little into the banks, which cut it off), rush how white it is, from 0 to 1. Rows run along x, so both ends are cut straight by the glass.
//   bed(x, z): the ground. drop: { from, to } the two rows between which the water falls.
// The water is one unbroken skin: what is quick above, white in the fall and green below is only a change of colour in it.
const COLS = 18;

export function river(group, d, { rows, bed, drop, metre }) {
  const T = d.T, ctx = d.ctx, P = [], A = [], F = [], I = [], over = (a, b, f) => a + (b - a) * f; let s = 0, last = null, n = 0, tau = 0;
  const line = (r, kind) => {
    if (last) { const l = Math.hypot(r.x - last.x, r.y - last.y, r.z - last.z); s += l; tau += l / metre / over(1.5, 4.5, r.rush); } last = r;   // tau: how many seconds the water has been on its way
    for (let j = 0; j <= COLS; j++) {
      const e = j / COLS * 2 - 1, x = r.x + e * r.half, deep = kind ? 1 : Math.max(-.02, r.y - bed(x, r.z));
      // the sheet of the fall bulges in the middle and hangs in folds
      const out = kind * (.03 * (1 - e * e) + .008 * Math.sin(j * 2.4));
      P.push(x, r.y, r.z + out); A.push(e, s, deep / metre, r.rush); F.push(kind, tau);
    }
    if (n++) for (let j = 0; j < COLS; j++) { const q = n * (COLS + 1) - COLS - 1 + j, o = q - COLS - 1; I.push(o, q, o + 1, o + 1, q, q + 1); }
  };
  rows.forEach((r, i) => {
    line(r, 0); if (i !== drop) return;
    // over the lip: the water keeps its speed forwards and falls faster and faster
    const to = rows[i + 1], high = r.y - to.y; for (let k = 1; k <= 26; k++) { const f = k / 27; line({ x: over(r.x, to.x, f), z: r.z + .17 * Math.sqrt(f) * (1 - .25 * f), y: r.y - high * f, half: over(r.half * .8, to.half * .62, f), rush: 1 }, Math.min(1, k / 2)); }
  });
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('flow', new T.Float32BufferAttribute(A, 4)); geo.setAttribute('falls', new T.Float32BufferAttribute(F, 2)); geo.setIndex(I); geo.computeVertexNormals();
  const clock = { value: 0 }, look = (cut) => {
    const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .1, transparent: true, depthWrite: false, side: T.DoubleSide, envMapIntensity: 1 });
    m.onBeforeCompile = q => {
      Object.assign(q.uniforms, ctx.uniforms, { uRun: clock });
      q.vertexShader = 'attribute vec4 flow; attribute vec2 falls; varying vec4 vFlow; varying float vFalls, vSince; varying vec3 vAt;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlow = flow; vFalls = falls.x; vSince = falls.y; vAt = position;');
      q.fragmentShader = `${ctx.GLSL_COMMON}\n#define METRE ${metre.toFixed(5)}\nuniform float uRun; varying vec4 vFlow; varying float vFalls, vSince; varying vec3 vAt; float gWhite = 0.; vec3 gBump = vec3(0.);
float waves(vec2 q) { return wgNoise(q * vec2(1., .7)) * .6 + wgNoise(q * vec2(2.3, 1.5) + 7.) * .4; }\n` + q.fragmentShader.replace('#include <map_fragment>', cut ? `
  { float t = clamp(vFlow.w, 0., 1.); vec3 c = mix(vec3(.02, .075, .06), vec3(.05, .16, .13), t); c = mix(c, vec3(.5, .62, .6), smoothstep(.96, 1., t)); diffuseColor = vec4(c, .86); }` : `
  { vec2 q = vec2(vFlow.x * 7., (vSince - uRun) * 3.); float far = fwidth(vFlow.y) / METRE, deep = vFlow.z, rush = vFlow.w, fine = 1. - smoothstep(.5, 3., far);
    // the pattern is carried by the water: where it runs faster, it is drawn out. A second one passes over it a little slower
    vec2 a = q * vec2(.42, .34), b = q * vec2(.95, .7) + vec2(3., uRun * .6); float w0 = waves(a), w1 = waves(b), torn = w0 * .55 + w1 * .45;
    float grain = wgNoise(q * vec2(4., 3.)), froth = wgNoise(q * vec2(1.9, 1.3) + vec2(0., uRun * .4));
    float shallow = 1. - smoothstep(.1, 1.5, deep), quick = rush * (.62 + .55 * wgNoise(vec2(vAt.x * 6., vAt.z * 5.)));
    gWhite = smoothstep(.78 - .4 * quick, .92 - .32 * quick, torn * .72 + froth * .28 + (grain - .5) * .2 * fine) * smoothstep(.02, .3, quick); gWhite = max(gWhite, .5 * smoothstep(.35, .05, deep) * smoothstep(.45, .7, w1) * smoothstep(.05, .4, quick));
    vec3 c = mix(vec3(.018, .048, .036), vec3(.11, .12, .07), shallow); c = mix(c, vec3(.05, .135, .105), quick * .6); c *= .65 + .7 * w0;
    float cover = smoothstep(.0, .35, deep) * mix(.62, .95, smoothstep(.1, 1.3, deep));
    // the fall: green glass at the lip, then threads of white that run down faster than the folds behind them
    if (vFalls > .001) { float down = vFlow.y / METRE, x = vFlow.x; float fold = wgNoise(vec2(x * 7., down * .05 - uRun * .55)), thread = wgNoise(vec2(x * 38., down * .16 - uRun * 2.3)), thin = wgNoise(vec2(x * 90. + 4., down * .4 - uRun * 5.)); float white = .35 * fold + .4 * thread + .25 * mix(.5, thin, fine); float glass = smoothstep(.75, 0., vFalls) ;
      gWhite = mix(gWhite, clamp(.5 + 1.1 * white - .9 * glass, 0., 1.), vFalls); c = mix(c, vec3(.2, .36, .36) * (.55 + .9 * white), vFalls); cover = mix(cover, smoothstep(1., .78, abs(x) + .3 * (wgNoise(vec2(down * .12 - uRun * 1.6, x * 3.)) - .5)) * (.72 + .28 * smoothstep(.25, .55, white)), vFalls); }
    c = mix(c, vec3(.78, .83, .83), gWhite); c = mix(c, dot(c, vec3(.3, .59, .11)) * vec3(.9, 1., 1.1), .5 * uNight); diffuseColor = vec4(c, max(cover, gWhite * smoothstep(0., .25, deep) * (1. - vFalls)));
    gBump = vec3(w0 - .5, 0., w1 - .5) * (.12 + .5 * rush) * (.35 + .65 * fine) + vec3(grain - .5, 0., .5 - grain) * .16 * fine; }`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${cut ? '.25' : 'mix(.09 + .1 * vFlow.w, .85, max(gWhite, vFalls))'};`)
        .replace('#include <normal_fragment_maps>', cut ? '' : 'normal = normalize(normal + (viewMatrix * vec4(gBump * (1. - .6 * vFalls), 0.)).xyz);')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse *= cloudShadowAt(vAt); reflectedLight.directSpecular *= cloudShadowAt(vAt);');
    };
    m.customProgramCacheKey = () => 'river' + cut; return m;
  };
  const skin = new T.Mesh(geo, look(false)); skin.receiveShadow = true; skin.frustumCulled = false; skin.renderOrder = 3; skin.name = 'river'; group.add(skin);
  // where the glass cuts the river you look into it from the side, down to the bed
  { const p = [], f = [], ix = []; for (const r of [rows[0], rows.at(-1)]) { const at = p.length / 3, N = 40; for (let j = 0; j <= N; j++) { const x = r.x + (j / N * 2 - 1) * r.half, y0 = Math.min(r.y, bed(x, r.z)); p.push(x, y0 - .002, r.z, x, r.y, r.z); f.push(0, 0, 0, y0 < r.y ? .5 : 1, 0, 0, 0, 1); if (j && Math.min(bed(x, r.z), bed(x - r.half * 2 / N, r.z)) < r.y) { const q = at + j * 2; ix.push(q - 2, q, q - 1, q - 1, q, q + 1); } } }
    const g = new T.BufferGeometry(), up = new Float32Array(p.length); for (let i = 2; i < up.length; i += 3) up[i] = p[i] > 0 ? 1 : -1; g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(up, 3)); g.setAttribute('flow', new T.Float32BufferAttribute(f, 4)); g.setAttribute('falls', new T.BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); const o = new T.Mesh(g, look(true)); o.frustumCulled = false; o.renderOrder = 3; o.name = 'river-cut'; group.add(o); }
  d.tickers.push((dt, t) => { clock.value = t; });
  return skin;
}
