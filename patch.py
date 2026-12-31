"""Makes scene.js from scene.orig.js: lets the readouts show real values while live is on."""
s = open('scene.orig.js', encoding='utf8').read()
L = 'window.__wgLive?.'
for old, new in [
    ('i=MP(e);this.clockTxt.set(i)', f'i={L}clock()??MP(e);this.clockTxt.set(i)'),
    ('this.tempTxt.set(cw(t.seaLevelTemp??10))', f'this.tempTxt.set({L}temp()??cw(t.seaLevelTemp??10))'),
    ('const i=CP(t);this.condTxt.set(i)', f'const i={L}cond()??CP(t);this.condTxt.set(i)'),
    ('this.hum.set(`${Math.round((t.humidity||0)*100)}%`),this.wind.set(hw(t.windEnergy||0))',
     f'this.hum.set({L}hum()??`${{Math.round((t.humidity||0)*100)}}%`),this.wind.set({L}wind()??hw(t.windEnergy||0))'),
]:
    assert s.count(old) == 1, old
    s = s.replace(old, new)
# Lets diorama.js stand a different landscape in the same code: while SH is set, the ground shape,
# shoreline, planting and rocks come from it. With SH null everything is the original.
for old, new in [
    ('function We(r,t){', 'function We(r,t){if(SH)return SH.height(r,t);'),
    ('function fs(r,t){', 'function fs(r,t){if(SH)return SH.ell(r,t);'),
    ('function Vs(r,t,e={}){', 'function Vs(r,t,e={}){if(SH)return null;'),
    ('function br(r,t,e="grass"){', 'function br(r,t,e="grass"){if(SH)return SH.suit(r,t,e);'),
    ('function so(r,t){', 'function so(r,t){if(SH)return SH.dry(r,t);'),
    ('function PC(r,t){', 'function PC(r,t){if(SH)return 9;'),
    ('function kC(r,t){', 'function kC(r,t){if(SH)return SH.plants();'),
    ('function VE(r){', 'function VE(r){if(SH)return SH.rocks();'),
    ('return{root:n,shape:o,tint:a,count:l}', 'if(SH)SH.blades(o,"grass");return{root:n,shape:o,tint:a,count:l}'),
    ('return{root:n,shape:o,count:a}', 'if(SH)SH.blades(o,"flower");return{root:n,shape:o,count:a}'),
    ('return{root:s,shape:n,tint:o,count:l}', 'if(SH)SH.blades(n,"reed");return{root:s,shape:n,tint:o,count:l}'),
    # stems, leaves and flower heads have fixed widths made for the valley: in another scene they follow its scale
    ('key:t?"veg-reed":"veg-grass",', 'key:(t?"veg-reed":"veg-grass")+(SH?SH.key:""),'), ('vertex:{beginnormal_vertex:iR,', 'vertex:{beginnormal_vertex:SH?SH.small(iR):iR,'),
    ('key:"veg-cattail",', 'key:"veg-cattail"+(SH?SH.key:""),'), ('vertex:{beginnormal_vertex:cR,', 'vertex:{beginnormal_vertex:SH?SH.small(cR):cR,'),
    ('key:"veg-flowers",', 'key:"veg-flowers"+(SH?SH.key:""),'), ('vertex:{beginnormal_vertex:gR,', 'vertex:{beginnormal_vertex:SH?SH.small(gR):gR,'),
    # soft shadows were scattered by a full random turn at every dot, first to ask whether a spot is near an edge and again to soften it, so neighbours gave different answers: a coarse dotted weave close up.
    # Now the asking is the same for all dots, the answer changes smoothly, and only a small turn is left, which hides the eight samples just as well.
    ('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;\n\t\t\tfloat rWide', 'float phi = 0.6;\n\t\t\tfloat rWide'),
    ('float phi2 = phi + 0.7;', 'float phi2 = interleavedGradientNoise( gl_FragCoord.xy ) * 0.8;'),
    ('for ( int i = 0; i < ${r}; i ++ ) s += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, ${r}, phi2 ) * r, shadowCoord.z ) );\n\t\t\treturn mix( 1.0, s * ${(1/r).toFixed(5)}, shadowIntensity );', 'for ( int i = 0; i < ${r}; i ++ ) s += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, ${r}, phi2 ) * r, shadowCoord.z ) );\n\t\t\ts *= ${(1/r).toFixed(5)}; s = mix( s, 1.0, smoothstep( 3.5, 4.0, lit ) ); s *= smoothstep( 0.0, 0.5, lit );\n\t\t\treturn mix( 1.0, s, shadowIntensity );'),
    ('let u,d;if(i()<.62)', 'let u,d;if(SH){const q=SH.shore(i);if(!q)break;u=q[0];d=q[1]}else if(i()<.62)'),
    ('p=.022*e', 'p=.008*e'),  # wiped glass stays clear about two minutes
    # A broken or negative brightness in one dot can turn the whole picture black on some phones, through the glow effect. Clean it first.
    ('this.composer.addPass(this.renderPass),this.bloom=', 'this.composer.addPass(this.renderPass),this.composer.addPass(new Gh({uniforms:{tDiffuse:{value:null}},vertexShader:Cd.vertexShader,fragmentShader:`uniform sampler2D tDiffuse;varying vec2 vUv;float k(float v){return v>=0.&&v<400.?v:(v>=400.?400.:0.);}void main(){vec4 c=texture2D(tDiffuse,vUv);gl_FragColor=vec4(k(c.r),k(c.g),k(c.b),1.);}`})),this.bloom='),
    # with smooth edges on, the colour of a tiny triangle can be read just outside it and come out below zero: black specks on far trees
    ('diffuseColor *= vColor;', 'diffuseColor *= max(vColor, vec4(0.));'),
    # lights glow less the closer you look, so a lamp does not turn into a white blob
    # rounding could put this a hair below 0, and pow() of that is not a number: a glaring line on the water in line with the sun or moon
    ('float az = dot(rh, lh) * inversesqrt(max(dot(rh, rh) * dot(lh, lh), 1e-8)) * 0.5 + 0.5;', 'float az = wSat(dot(rh, lh) * inversesqrt(max(dot(rh, rh) * dot(lh, lh), 1e-8)) * 0.5 + 0.5);'),
    ('+i.night*.25,this.composer.render(t)', '+i.night*.25,this.bloom.strength*=window.__wgGlow??1,this.composer.render(t)'),
    ('Xn(.7,.95,p)*Xn(.35,1,v))}}_fitShadow', 'Xn(.7,.95,p)*Xn(.35,1,v)*(window.__wgLens??1))}}_fitShadow'),   # some scenes want everything in focus
    ('text:"Weatherglass"', 'text:"LivingGlass"'), ('"Weatherglass & Co."', '"LivingGlass & Co."'),
    ('p.fillText("WEATHERGLASS",', 'p.fillText("LIVINGGLASS",'),
    # Phones were drawn with no edge smoothing and at as little as 0.6 dots per pixel, so everything looked like blocks. Now: smooth edges, at least 1.25 dots,
    # and fewer dots only while that really makes it faster (when the processor is what holds it up, they come back).
    ('s.tier===0?0:4', 's.tier===0&&!s.mobile?0:4'), ('h=r.quality.tier>0,f=fr(', 'h=r.quality.tier>0||r.quality.mobile,f=fr('),
    ('this.maxDpr=Math.max(.75,Math.min(window.devicePixelRatio||1,i,s)),', 'this.maxDpr=this.mobile?Math.max(1.25,Math.min(window.devicePixelRatio||1,2.2,Math.sqrt(26e5/Math.max(1,e))))*(window.__wgSharp||1):Math.max(.75,Math.min(window.devicePixelRatio||1,i,s)),'),
    ('this.minDpr=.6,', 'this.minDpr=this.mobile?1.25:.6,this.mobile&&(this.dpr=Math.min(this.maxDpr,1.6)),'),
    ('sample(t){if(!this.adaptive', 'phone(t){if(!this.adaptive||t>.5||(this._acc+=t,this._frames++,this._cool-=t,this._acc<1.2))return;const e=this._frames/this._acc;this._acc=0;this._frames=0;if(this._cool>0)return;const go=(v,c)=>{this.dpr=v;this._cool=c;this.onChange?.(v)};this._stuck=Math.max(0,(this._stuck||0)-1.2);if(this._was){const[w,f]=this._was;this._was=null;if(e<f*1.1){this._stuck=40;this.postLevel>0&&e<20&&(this.postLevel--,this.onPostLevel?.(this.postLevel));go(w,2);return}}if(e<27&&this.dpr>this.minDpr+.01&&!this._stuck){this._was=[this.dpr,e];go(Math.max(this.minDpr,this.dpr*.82),1.2)}else if(e>45&&this.dpr<this.maxDpr-.01)go(Math.min(this.maxDpr,this.dpr*1.12),2)}sample(t){if(this.mobile)return this.phone(t);if(!this.adaptive'),
    ('window.__wg=S;', 'window.__wgKit={set shape(v){SH=v},XE,MR,RC,rC,ZE,jE,QE,lC,eR,aR,Ne,Va,Ki,le,TC};window.__wg=S;'),
]:
    assert s.count(old) == 1, old
    s = s.replace(old, new)
# Birds keep to the scale of the place: a real bird over a whole city is a speck. window.__wgBird holds how big they are drawn.
old = '$v.replace("#ifdef BIRD_NORMALS","#if 0")'
assert s.count(old) == 2
s = s.replace(old, '(' + old + '+"\\n transformed *= uBird;\\n")')
for old, new in [
    ('l.vertexShader=t.GLSL_COMMON+Yv+c', 'l.uniforms.uBird=window.__wgBird||(window.__wgBird={value:1}),l.vertexShader=t.GLSL_COMMON+"uniform float uBird;\\n"+Yv+c'),
    ('a.onBeforeCompile=l=>{l.vertexShader=Yv+l.vertexShader.replace(', 'a.onBeforeCompile=l=>{l.uniforms.uBird=window.__wgBird||(window.__wgBird={value:1});l.vertexShader="uniform float uBird;\\n"+Yv+l.vertexShader.replace('),
]:
    assert s.count(old) == 1, old
    s = s.replace(old, new)
# Butterflies, dragonflies and fireflies too: window.__wgBug holds how big they are drawn.
for old, new in [
    ('\n  transformed *= iBug.w;', '\n  transformed *= iBug.w * uBug;'),
    ('attribute vec4 iBug;', 'uniform float uBug;\nattribute vec4 iBug;'),
    ('e.vertexShader=r.GLSL_COMMON+nw+e.vertexShader.replace(', 'e.uniforms.uBug=window.__wgBug||(window.__wgBug={value:1}),e.vertexShader=r.GLSL_COMMON+nw+e.vertexShader.replace('),
    ('g.vertexShader=nw+g.vertexShader.replace(', 'g.uniforms.uBug=window.__wgBug||(window.__wgBug={value:1}),g.vertexShader=nw+g.vertexShader.replace('),
    ('uniform float uFireflies;', 'uniform float uFireflies;uniform float uBug;'),
    ('size = 0.1 * (0.7 + aSeed.w * 0.6)', 'size = 0.1 * max(uBug, .12) * (0.7 + aSeed.w * 0.6)'),
    ('uMotes:{value:0},uPointScale', 'uMotes:{value:0},uBug:window.__wgBug||(window.__wgBug={value:1}),uPointScale'),
]:
    assert s.count(old) == 1, (s.count(old), old)
    s = s.replace(old, new)
# The random pattern under the ground, snow, frost and leaves multiplied rounding errors. Phone chips round differently, so squares showed on lawns and glass there.
# Whole numbers come out the same on every chip.
MIX = 'n = (n ^ (n >> 15u)) * 2246822519u; n = (n ^ (n >> 13u)) * 3266489917u; return float((n ^ (n >> 16u)) >> 8u) / 16777216.0; }'
for old, new in [
    ('float wgHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
     'float wgHash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 64.0 + 0.5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; ' + MIX),
    ('float wgHash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
     'float wgHash3(vec3 p) { uvec3 q = uvec3(ivec3(floor(p * 64.0 + 0.5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u ^ q.z * 2798796415u; ' + MIX),
    # Winter lawns: olive and straw, still standing, with only a touch of rime. They were gray mud with half the blades gone.
    ('col = mix(col, vec3(0.33, 0.28, 0.18) * (0.6 + 0.5 * tuft), winter * 0.6);',
     'col = mix(col, mix(vec3(0.17, 0.2, 0.07), vec3(0.36, 0.3, 0.14), smoothstep(0.3, 0.72, nB * 0.5 + nC * 0.3 + nD * 0.2)) * (0.55 + 0.6 * tuft), winter * 0.85);'),
    ('vec3(1.02, 1.06, 1.12), frost * 0.22);', 'vec3(1.02, 1.06, 1.12), frost * 0.08);'),
    ('float rime = frost * (0.06 + 0.16 *', 'float rime = frost * (0.02 + 0.13 *'),
    ('alive = step(rnd, 1.0 - winter * 0.5);', 'alive = step(rnd, 1.0 - winter * 0.12);'),
    ('base = mix(base, vec3(0.5, 0.43, 0.29) * (0.78 + 0.44 * fract(rnd * 5.3)), winter * 0.8);',
     'base = mix(base, mix(vec3(0.24, 0.3, 0.1), vec3(0.5, 0.42, 0.21), smoothstep(0.25, 0.8, nB * 0.5 + fract(rnd * 9.7) * 0.5)) * (0.78 + 0.44 * fract(rnd * 5.3)), winter * 0.88);'),
    # The water leans when the phone is tilted, and the tide takes it down (motion.js, tide.js).
    ('uWaterLevel:{value:.1}', 'uWaterLevel:{value:.1},uSlosh:{value:new Q(0,0)}'), ('uniform float uWaterLevel;', 'uniform float uWaterLevel; uniform vec2 uSlosh;'),
    ('ke.uWaterLevel.value=e.lakeLevel,', 'ke.uWaterLevel.value=e.lakeLevel+(window.__wgSea?.tide||0),ke.uSlosh.value.set(window.__wgSea?.x||0,window.__wgSea?.z||0),'),
    ('p.y = uWaterLevel + min(disp, 0.0) - 0.0008 * k;', 'p.y = uWaterLevel + min(disp, 0.0) - 0.0008 * k + dot(p.xz, uSlosh) * k;'),
    ('float top = uWaterLevel + (wv.x * W_WAVE_H + wRippleH(p.xz) * W_RIPPLE_H) * k;', 'float top = uWaterLevel + (wv.x * W_WAVE_H + wRippleH(p.xz) * W_RIPPLE_H + dot(p.xz, uSlosh)) * k;'),
    # The out-of-focus blur took five samples however wide it was, so on a sharp screen every rope, rail and root showed up several times side by side.
    # The same softness now comes from samples about two dots apart, as many as the width asks for. Where the picture is in focus it still takes one.
    ("""      vec4 sum = texture2D(tDiffuse, vUv) * 0.2270270270;
      if (r < 0.05) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
      vec2 st = uDir / uResolution * r;
      sum += texture2D(tDiffuse, vUv + st * 1.3846153846) * 0.3162162162;
      sum += texture2D(tDiffuse, vUv - st * 1.3846153846) * 0.3162162162;
      sum += texture2D(tDiffuse, vUv + st * 3.2307692308) * 0.0702702703;
      sum += texture2D(tDiffuse, vUv - st * 3.2307692308) * 0.0702702703;
      gl_FragColor = sum;""",
     """      vec4 sum = texture2D(tDiffuse, vUv);
      if (r < 0.05) { gl_FragColor = sum; return; }
      float s = 1.7 * r, n = clamp(ceil(s * 1.15 + 0.25), 1.0, 11.0), gap = max(1.0, s * 2.3 / (n * 2.0 + 0.5)), all = 1.0;
      vec2 st = uDir / uResolution;
      for (int i = 1; i <= 11; i++) {
        if (float(i) > n) break;
        float o = (float(i) * 2.0 - 0.5) * gap, w = 2.0 * exp(-0.5 * o * o / (s * s));
        sum += (texture2D(tDiffuse, vUv + st * o) + texture2D(tDiffuse, vUv - st * o)) * w; all += 2.0 * w;
      }
      gl_FragColor = sum / all;"""),
    # The layers of earth under a scene went nearly black at night: the lamp in the room now reaches them a little, less towards the bottom.
    ('reflectedLight.directDiffuse *= mix(0.75, 1.0, tS.ao);`)},e.customProgramCacheKey=()=>"wg-terrain-soil"', 'reflectedLight.directDiffuse *= mix(0.75, 1.0, tS.ao);\n        totalEmissiveRadiance += min(diffuseColor.rgb, vec3(0.3)) * vec3(1.0, 0.74, 0.5) * 0.12 * uNight * tS.ao * mix(0.6, 1.0, smoothstep(T_BOTTOM_Y, 0.2, vSPos.y));`)},e.customProgramCacheKey=()=>"wg-terrain-soil"'),
    # Boulders seen close had the outline of a cut gem: three times as many triangles on each.
    ('=UE(t.pick(1,2,3))', '=UE(t.pick(4,5,6))'),
    # A tap draws a ring on the glass; a scene where people tap the figures can turn it off (games.js).
    ('this.panes.ring(n.k,n.u,n.v,1)', 'this.panes.ring(n.k,n.u,n.v,window.__wgTap??1)'),
    # Shadows start a little away from what casts them, so that surfaces do not shade themselves; close to small figures that gap shows, and a scene can make it smaller.
    ('e.shadow.normalBias=b*Xn(', 'e.shadow.normalBias=(window.__wgSole??1)*b*Xn('),
    # The ring that shows where the glass is wiped goes away when the finger is lifted.
    ('this.wiping=null},onHover', 'this.wiping=null,this.panes.brush(-1)},onHover'),
    ('  grad += wRippleGrad(p);', '  grad += wRippleGrad(p) + uSlosh;'),
    ('float wH = wRippleH(wBase.xz) * W_RIPPLE_H;', 'float wH = wRippleH(wBase.xz) * W_RIPPLE_H + dot(wBase.xz, uSlosh);'),
]:
    assert s.count(old) == 1, old
    s = s.replace(old, new)
s = 'var SH=null;' + s
# rain falls from single clouds, but on a rainy day all of the ground gets damp, only slower and less than under a cloud
old, new = 'S=Math.max(0,S-e*(d+A*9e-4)*(b>.2?.2:1));', 'S=Math.max(0,S-e*(d+A*9e-4)*(b>.2?.2:1));if(M>.5&&S<damp)S=Math.min(damp,S+e*.05);'
assert s.count(old) == 1; s = s.replace(old, new)
old, new = 'const c=i.seaLevelTemp,h=c-i.temperatureAt(1),f=Math.exp(-e*2.5)', 'const damp=i.rainfall>.25?Math.min(.62,i.rainfall*.45):0,c=i.seaLevelTemp,h=c-i.temperatureAt(1),f=Math.exp(-e*2.5)'
assert s.count(old) == 1; s = s.replace(old, new)
open('scene.js', 'w', encoding='utf8').write(s)
