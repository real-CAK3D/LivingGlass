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
    ('return{root:n,shape:o,tint:a,count:l}', 'if(SH)SH.blades(o);return{root:n,shape:o,tint:a,count:l}'),
    ('return{root:n,shape:o,count:a}', 'if(SH)SH.blades(o);return{root:n,shape:o,count:a}'),
    ('return{root:s,shape:n,tint:o,count:l}', 'if(SH)SH.blades(n);return{root:s,shape:n,tint:o,count:l}'),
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
    ('text:"Weatherglass"', 'text:"LivingGlass"'), ('"Weatherglass & Co."', '"LivingGlass & Co."'),
    ('window.__wg=S;', 'window.__wgKit={set shape(v){SH=v},XE,MR,RC,rC,ZE,jE,QE,lC,eR,aR,Ne,Va,Ki,le,TC};window.__wg=S;'),
]:
    assert s.count(old) == 1, old
    s = s.replace(old, new)
s = 'var SH=null;' + s
open('scene.js', 'w', encoding='utf8').write(s)
