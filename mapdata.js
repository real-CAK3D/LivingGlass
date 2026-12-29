// Fetches open map data for My area. Only whole map squares about 2 km wide are ever asked for, so the exact spot stays on the device.
export const Z = 14, N = 2 ** Z;
const cache = new Map(), STORE = 'weatherglass-map-1';
const slow = 'The map service did not answer. Try again in a minute.';
/** One download, remembered on this device so an area opens quickly next time. */
export function get(url, { range, ms = 20000, keep = true } = {}) {
  const key = range ? `${url}?bytes=${range[0]}-${range[1]}` : url;
  if (!cache.has(key)) {
    const p = (async () => {
      const box = keep && typeof caches !== 'undefined' ? await caches.open(STORE).catch(() => null) : null, had = await box?.match(key).catch(() => null);
      if (had && Date.now() - had.headers.get('x-saved') < 30 * 864e5) return had.arrayBuffer();
      const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: range ? { Range: `bytes=${range[0]}-${range[1]}` } : {} });
      if (!r.ok) throw new Error(slow);
      const b = await r.arrayBuffer(); box?.put(key, new Response(b.slice(0), { headers: { 'x-saved': Date.now() } })).catch(() => {}); return b;
    })();
    cache.set(key, p); p.catch(() => cache.delete(key));
  }
  return cache.get(key);
}
export function readTile(bytes) {                                     // Mapbox vector tile reader
  const text = new TextDecoder(), layers = {};
  const walk = (b, fn) => { let p = 0; const num = () => { let v = 0, m = 1, c; do { c = b[p++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; };
    while (p < b.length) { const k = num(), f = Math.floor(k / 8), t = k & 7; if (t === 0) fn(f, num()); else if (t === 2) { const n = num(); fn(f, b.subarray(p, p += n)); } else { const n = t === 1 ? 8 : 4, v = new DataView(b.buffer, b.byteOffset + p, n); p += n; fn(f, t === 1 ? v.getFloat64(0, true) : v.getFloat32(0, true)); } } };
  const nums = b => { const out = []; for (let p = 0; p < b.length;) { let v = 0, m = 1, c; do { c = b[p++]; v += (c & 127) * m; m *= 128; } while (c > 127); out.push(v); } return out; };
  walk(bytes, (f, b) => {
    if (f !== 3) return;
    const l = { extent: 4096, features: [] }, keys = [], vals = [], raw = [];
    walk(b, (k, v) => { if (k === 1) l.name = text.decode(v); else if (k === 2) raw.push(v); else if (k === 3) keys.push(text.decode(v)); else if (k === 4) walk(v, (t, x) => vals.push(t === 1 ? text.decode(x) : t === 6 ? (x % 2 ? -(x + 1) / 2 : x / 2) : x)); else if (k === 5) l.extent = v; });
    for (const r of raw) {
      const q = { props: {}, type: 0, parts: [] }; let geo = [];
      walk(r, (k, v) => { if (k === 2) { const t = nums(v); for (let i = 0; i < t.length; i += 2) q.props[keys[t[i]]] = vals[t[i + 1]]; } else if (k === 3) q.type = v; else if (k === 4) geo = nums(v); });
      let x = 0, y = 0, part; const z = n => n % 2 ? -(n + 1) / 2 : n / 2;
      for (let i = 0; i < geo.length;) { const c = geo[i] & 7, n = geo[i++] >> 3; if (c === 7) continue; for (let j = 0; j < n; j++) { x += z(geo[i++]); y += z(geo[i++]); if (c === 1) q.parts.push(part = []); part.push([x, y]); } }
      l.features.push(q);
    }
    layers[l.name] = l;
  });
  return layers;
}

// ---------- PMTiles: one huge map file, read a few small pieces at a time ----------
const unzip = async (b, how) => how === 2 ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : new Uint8Array(b);
const u64 = (v, o) => v.getUint32(o, true) + v.getUint32(o + 4, true) * 4294967296;
function hilbert(z, x, y) { let id = (4 ** z - 1) / 3; for (let s = 2 ** (z - 1); s >= 1; s /= 2) { const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0; id += s * s * (3 * rx ^ ry); if (!ry) { if (rx) { x = s - 1 - x & s - 1; y = s - 1 - y & s - 1; } else { x &= s - 1; y &= s - 1; } [x, y] = [y, x]; } } return id; }
function entries(b) {
  let p = 0; const num = () => { let v = 0, m = 1, c; do { c = b[p++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; }, n = num(), e = [...Array(n)].map(() => ({})); let id = 0;
  for (const q of e) q.id = id += num(); for (const q of e) q.run = num(); for (const q of e) q.len = num();
  e.forEach((q, i) => { const o = num(); q.off = o === 0 && i ? e[i - 1].off + e[i - 1].len : o - 1; }); return e;
}
export async function pmtile(url, z, x, y) {
  const v = new DataView(await get(url, { range: [0, 126] })), how = v.getUint8(97), tileHow = v.getUint8(98), top = v.getUint8(101);
  while (z > top) { z--; x >>= 1; y >>= 1; }
  const want = hilbert(z, x, y); let at = u64(v, 8), len = u64(v, 16);
  for (let depth = 0; depth < 4; depth++) {
    const e = entries(await unzip(await get(url, { range: [at, at + len - 1] }), how)); let lo = 0, hi = e.length - 1; while (lo < hi) { const m = lo + hi + 1 >> 1; e[m].id <= want ? lo = m : hi = m - 1; }
    const q = e[lo]; if (!q || q.id > want) return null;
    if (q.run === 0) { at = u64(v, 40) + q.off; len = q.len; continue; }
    if (want >= q.id + q.run) return null;
    const o = u64(v, 56) + q.off; return { z, x, y, l: readTile(await unzip(await get(url, { range: [o, o + q.len - 1], ms: 40000 }), tileHow)) };
  }
  return null;
}
const OV = 'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/';
/** The newest published release of Overture's maps. */
export async function overture(theme) { const t = new TextDecoder().decode(await get(OV + '?list-type=2&delimiter=/&prefix=tiles/', { keep: false })), all = [...t.matchAll(/<Prefix>(tiles\/\d[^<]+)<\/Prefix>/g)].map(m => m[1]).sort(); if (!all.length) throw new Error(slow); return OV + all.at(-1) + theme + '.pmtiles'; }

// ---------- aerial photos (USDA NAIP, United States only): infrared, red and green, which shows living plants ----------
const PC = 'https://planetarycomputer.microsoft.com/api/', lonOf = x => x / N * 360 - 180, latOf = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / N))) * 180 / Math.PI;
/** win: {x0, y0, x1, y1} in map squares; w, h: size of the result. Returns { rgb, nir } pixel arrays, or null where there are no photos. */
/** The ground from space, in real colours, about 10 m to a dot: Sentinel-2 cloudless 2016 by EOX (CC BY 4.0). Only asked for around the famous wild places, never for where someone is. */
export async function fromSpace(list, win, w, h) {
  const sx = w / (win.x1 - win.x0), sy = h / (win.y1 - win.y0), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; let bad = 0;
  await Promise.all(list.map(async ([x, y]) => { try { const p = await createImageBitmap(new Blob([await get(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${Z}/${y}/${(x + N) % N}.jpg`)])); g.drawImage(p, (x - win.x0) * sx, (y - win.y0) * sy, sx + .5, sy + .5); p.close(); } catch { bad++; } }));
  return bad > list.length * .3 ? null : { canvas: c, rgb: g.getImageData(0, 0, w, h).data, w, h };
}
export async function aerial(list, win, w, h, zoom) {
  const lat = latOf(list[0][1]), lon = lonOf(list[0][0]); if (lat < 24 || lat > 50 || lon < -125.5 || lon > -66) return null;
  const xs = list.map(t => t[0]), ys = list.map(t => t[1]), e = 1e-4, bbox = [lonOf(Math.min(...xs)) + e, latOf(Math.max(...ys) + 1) + e, lonOf(Math.max(...xs) + 1) - e, latOf(Math.min(...ys)) - e].map(v => v.toFixed(5)).join();
  const found = JSON.parse(new TextDecoder().decode(await get(`${PC}stac/v1/search?collections=naip&bbox=${bbox}&limit=100&sortby=-datetime`))).features, sheets = new Map();
  for (const f of found) { const q = f.id.split('_').slice(2, 4).join(); if (!sheets.has(q)) sheets.set(q, f); }       // the newest photo of each sheet
  if (!sheets.size) return null;
  const k = 2 ** (zoom - Z), jobs = [];
  for (const [X, Y] of list) for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) for (const f of sheets.values()) {
    const x = X + i / k, y = Y + j / k, [a, b, c, d] = f.bbox; if (lonOf(x) >= c || lonOf(x + 1 / k) <= a || latOf(y) <= b || latOf(y + 1 / k) >= d) continue;
    jobs.push({ x, y, url: `${PC}data/v1/item/tiles/WebMercatorQuad/${zoom}/${X * k + i}/${Y * k + j}@2x.webp?collection=naip&item=${f.id}&assets=image&asset_bidx=image%7C`, seen: x < win.x1 && x + 1 / k > win.x0 && y < win.y1 && y + 1 / k > win.y0 });
  }
  const sx = w / (win.x1 - win.x0), sy = h / (win.y1 - win.y0), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; let bad = 0; const total = jobs.filter(j => j.seen).length;
  const queue = [...jobs], pull = async () => { for (let j; j = queue.shift();) try { const b = await get(j.url + '4,1,2', { ms: 25000 }); if (!j.seen) continue; const p = await createImageBitmap(new Blob([b])); g.drawImage(p, (j.x - win.x0) * sx, (j.y - win.y0) * sy, sx / k + .5, sy / k + .5); p.close(); } catch (e) { if (!j.again) { j.again = true; queue.push(j); } else if (j.seen) { bad++; console.warn('[photo] a square is missing', e?.message); } } };
  await Promise.all(Array.from({ length: 24 }, pull)); if (bad > total * .3) return null;
  // One picture carries infrared, red and green. Blue is worked out from red and green, which is close enough for roofs and pavement.
  const nir = g.getImageData(0, 0, w, h).data, rgb = new Uint8ClampedArray(nir.length); let has = 0; for (let i = 0; i < nir.length; i += 4) { const R = nir[i + 1], G = nir[i + 2]; rgb[i] = R; rgb[i + 1] = G; rgb[i + 2] = G - (R - G) * .6; rgb[i + 3] = nir[i + 3]; if (nir[i + 3] > 200) has++; }
  return has > w * h * .7 ? { rgb, nir, w, h, year: Math.max(...[...sheets.values()].map(f => +f.properties.datetime.slice(0, 4))) } : null;
}

/** Bare-ground heights in metres: USGS where it answers, otherwise the worldwide terrain tiles. Returns at(x, y) in map squares. */
export async function relief(list, us, px) {
  const R = 20037508.342789, S = 2 * R / N, key = (x, y) => x + ',' + y, grids = new Map();
  const survey = async (x, y) => { const b = await get(`https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox=${-R + x * S},${R - (y + 1) * S},${-R + (x + 1) * S},${R - y * S}&bboxSR=3857&imageSR=3857&size=${px},${px}&format=tiff&pixelType=F32&f=image`, { ms: 6000 }), v = new DataView(b);
    if (v.getUint16(0) !== 0x4949) throw 0; const tag = {}; let p = v.getUint32(4, true); for (let n = v.getUint16(p, true), i = 0; i < n; i++) { const o = p + 2 + i * 12, type = v.getUint16(o + 2, true), c = v.getUint32(o + 4, true), s = type === 3 ? 2 : 4, at = c * s > 4 ? v.getUint32(o + 8, true) : o + 8; if (type === 3 || type === 4) tag[v.getUint16(o, true)] = Array.from({ length: c }, (_, q) => s === 2 ? v.getUint16(at + q * 2, true) : v.getUint32(at + q * 4, true)); }
    if (tag[259]?.[0] !== 1 || !tag[324]) throw 0; const T = tag[322][0], H = tag[323][0], a = Math.ceil(px / T), g = new Float32Array(px * px); tag[324].forEach((o, i) => { for (let r = 0; r < H; r++) for (let c = 0; c < T; c++) { const X = i % a * T + c, Y = Math.floor(i / a) * H + r; if (X < px && Y < px) { const m = v.getFloat32(o + (r * T + c) * 4, true); if (!(m > -500 && m < 9000)) throw 0; g[Y * px + X] = m; } } }); return { g, px }; };
  const world = async (x, y) => { const m = await createImageBitmap(new Blob([await get(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${(x + N) % N}/${y}.png`)])), c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(m, 0, 0); const d = q.getImageData(0, 0, 256, 256).data, g = new Float32Array(65536); for (let i = 0; i < 65536; i++) g[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; return { g, px: 256 }; };
  const all = fn => Promise.all(list.map(async ([x, y]) => grids.set(key(x, y), await fn(x, y)))); let fine = us;
  if (us) try { await all(survey); } catch { fine = false; } if (!fine) { try { await all(world); } catch { return null; } }
  const cell = (x, y, n) => { const X = Math.floor(x / n), Y = Math.floor(y / n), t = grids.get(key(X, Y)); if (t) return t.g[(y - Y * n) * n + x - X * n]; const [a, b] = list.reduce((m, q) => Math.abs(q[0] - X) + Math.abs(q[1] - Y) < Math.abs(m[0] - X) + Math.abs(m[1] - Y) ? q : m), g = grids.get(key(a, b)).g; return g[Math.max(0, Math.min(n - 1, y - b * n)) * n + Math.max(0, Math.min(n - 1, x - a * n))]; };
  const n = grids.values().next().value.px, at = (x, y) => { const u = x * n - .5, v = y * n - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, q = v - j; return (cell(i, j, n) * (1 - f) + cell(i + 1, j, n) * f) * (1 - q) + (cell(i, j + 1, n) * (1 - f) + cell(i + 1, j + 1, n) * f) * q; };
  return { at, fine };
}

/** Reads the photo: where trees stand, what is paved. m = metres per pixel. */
export function readPhoto({ rgb, nir, w, h }, m) {
  const n = w * h, blank = i => nir[i * 4 + 3] < 200, lum = new Float32Array(n), veg = new Float32Array(n), mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const r = rgb[i * 4], g = rgb[i * 4 + 1], b = rgb[i * 4 + 2], q = nir[i * 4]; lum[i] = r * .3 + g * .59 + b * .11; veg[i] = blank(i) ? 9 : (q - r) / (q + r + 8); }
  const sums = a => { const s = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let t = 0; for (let x = 0; x < w; x++) { t += a[y * w + x]; s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + t; } } return s; };
  const mean = (s, x, y, r) => { const a = Math.max(0, x - r), b = Math.max(0, y - r), c = Math.min(w, x + r + 1), d = Math.min(h, y + r + 1), k = w + 1; return (s[d * k + c] - s[b * k + c] - s[d * k + a] + s[b * k + a]) / ((c - a) * (d - b)); };
  const sl = sums(lum), sq = sums(lum.map(v => v * v)), R = Math.max(1, Math.round(1.4 / m)), like = new Float32Array(n).fill(-9), hist = new Float32Array(200); let seen = 0;
  // Crowns are greener, darker and lumpier than lawn. Each photo is exposed differently, so the dividing line is found from the photo itself (Otsu's method).
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (veg[i] < .06 || veg[i] > 1 || lum[i] < 28) continue; const a = mean(sl, x, y, R), v = Math.sqrt(Math.max(0, mean(sq, x, y, R) - a * a)) / (a + 12); like[i] = veg[i] - lum[i] / 200 + Math.min(.12, v * .5); hist[Math.max(0, Math.min(199, Math.floor((like[i] + 1) * 100)))]++; seen++; }
  let line = -.3, best = -1, wa = 0, ta = 0, all = 0; hist.forEach((c, i) => { all += c * i; }); hist.forEach((c, i) => { wa += c; ta += c * i; const wb = seen - wa; if (!wa || !wb) return; const q = wa * wb * (ta / wa - (all - ta) / wb) ** 2; if (q > best) { best = q; line = (i + 1) / 100 - 1; } }); line = Math.max(-.42, Math.min(-.12, line));
  const st = sums(like.map(v => v > line ? 1 : 0)), B = Math.max(1, Math.round(.8 / m)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[y * w + x] = mean(st, x, y, B) > .5 ? 1 : 0;
  // Distance from each crown pixel to open ground gives the size of the crown.
  const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = mask[i] ? 1e4 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x) d[i] = Math.min(d[i], d[i - 1] + 1); if (y) { d[i] = Math.min(d[i], d[i - w] + 1); if (x) d[i] = Math.min(d[i], d[i - w - 1] + 1.414); if (x < w - 1) d[i] = Math.min(d[i], d[i - w + 1] + 1.414); } }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (x < w - 1) d[i] = Math.min(d[i], d[i + 1] + 1); if (y < h - 1) { d[i] = Math.min(d[i], d[i + w] + 1); if (x) d[i] = Math.min(d[i], d[i + w - 1] + 1.414); if (x < w - 1) d[i] = Math.min(d[i], d[i + w + 1] + 1.414); } }
  const sv = sums(veg), hard = new Uint8Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; hard[i] = !mask[i] && mean(sv, x, y, 1) < -.04 && mean(sl, x, y, 1) > 84 ? 1 : 0; }
  let cover = 0; for (const v of mask) cover += v;
  return { mask, crown: d, hard, lum, veg, line, cover: cover / n };
}
/** Stands trees on the crowns the photo shows, big ones first. ok(x, y) says whether a trunk may stand there. Returns [x, y, radius in metres]. */
export function plantCrowns(p, w, h, m, rnd, most, ok, gap) {
  const list = [], cells = new Map(), step = Math.max(1.6, gap * .5) / m, size = 7 / m, key = (x, y) => Math.floor(x / size) + Math.floor(y / size) * 4096;
  for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) { const X = Math.min(w - 1, x + (rnd() - .5) * step), Y = Math.min(h - 1, y + (rnd() - .5) * step), c = p.crown[Math.floor(Y) * w + Math.floor(X)] * m; if (c > .5 && ok(X, Y)) list.push([X, Y, Math.min(c * 1.15, 3.4 + rnd() * 2.6)]); }
  list.sort((a, b) => b[2] - a[2]); const out = [];
  for (const t of list) { const r = Math.max(t[2], 1.3); let free = true; for (let j = -1; j < 2 && free; j++) for (let i = -1; i < 2 && free; i++) for (const q of cells.get(key(t[0] + i * size, t[1] + j * size)) || []) if (Math.hypot(q[0] - t[0], q[1] - t[1]) * m < Math.max(gap, (r + q[2]) * .68)) { free = false; break; } if (!free) continue; const k = key(t[0], t[1]), q = [t[0], t[1], r]; cells.has(k) ? cells.get(k).push(q) : cells.set(k, [q]); out.push(q); }
  if (out.length > most) { for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } const grow = Math.min(1.35, Math.sqrt(out.length / most)); out.length = most; out.forEach(q => { q[2] *= grow; }); }
  return out;
}
