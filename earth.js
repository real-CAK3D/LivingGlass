// Photographed ground for the tanks: sand ("sand_01") and leafy soil ("brown_mud_leaves_01") from Poly Haven, both CC0. The picture and its bumps share one texture, because the ground is near the limit of how many it may use.
import { stored } from './stored.js';
const TILE = { desert: 1 / 3.1, giza: 1 / 2.2, gobekli: 1 / 2.6, island: 1 / 2.4, pond: 1 / 2.8, lake: 1 / 2.2, garden: 1 / 2.8, terrarium: 1 / 4.3, snakes: 1 / 3.6, spiders: 1 / 4, scorpions: 1 / 3.4, frogs: 1 / 3.4 }, ready = {}, waiting = {}, N = 1024;
export const earthOf = name => ready[name];
export const loadEarth = (T, name) => !TILE[name] ? null : waiting[name] ||= (async () => {
  const data = new Uint8Array(N * N * 8), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true });
  for (const [i, end] of ['', '_n'].entries()) { const p = new Image(); p.crossOrigin = 'anonymous'; p.src = stored(`earth_${{ island: 'desert', giza: 'desert', gobekli: 'desert', pond: 'terrarium', lake: 'terrarium', garden: 'terrarium', frogs: 'terrarium', scorpions: 'desert' }[name] || name}${end}.jpg`); await p.decode(); g.drawImage(p, 0, 0, N, N); data.set(g.getImageData(0, 0, N, N).data, N * N * 4 * i); }
  const t = new T.DataArrayTexture(data, N, N, 2); t.wrapS = t.wrapT = 1000; t.minFilter = 1008; t.magFilter = 1006; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; ready[name] = { texture: t, tile: TILE[name] };
})().catch(e => { delete waiting[name]; console.warn('Using the painted ground:', e); });
export const EARTH_HEAD = 'uniform mediump sampler2DArray earthTex;\nuniform float earthTile;\n';
/** two turned copies of the photo, mixed in patches, so that it does not look tiled */
export const earthy = paint => paint.replace(/vec3 pcl = pow\(pc\.rgb[^;]*;/, `vec2 e1 = vTPos.xz * earthTile, e2 = mat2(.8, .6, -.6, .8) * e1 * 1.13 + .37; float em = smoothstep(.4, .6, wgNoise(vTPos.xz * .9 + 7.));
    vec3 pcl = mix(pow(texture(earthTex, vec3(e1, 0.)).rgb, vec3(2.2)), pow(texture(earthTex, vec3(e2, 0.)).rgb, vec3(2.2)), em) * (.85 + .3 * g2) * (1. - .45 * wetp);
    vec2 b1 = texture(earthTex, vec3(e1, 1.)).xy * 2. - 1., b2 = texture(earthTex, vec3(e2, 1.)).xy * 2. - 1.; b1.y = -b1.y; b2.y = -b2.y; b2 = b2 * mat2(.8, .6, -.6, .8); vec2 eb = mix(b1, b2, em);`)
  .replace(/float crack = [^\n]*/, '').replace('normalize(vTNrm), pa * .85)', 'normalize(normalize(vTNrm) + vec3(eb.x, 0., eb.y) * 1.1), pa * .95)');
