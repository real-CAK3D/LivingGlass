# The real shape of the ground for the national parks, from the public elevation tiles (Terrain Tiles on AWS: USGS 3DEP and others). Writes models/<name>.bin: heights as 16 bit numbers, north to south, west to east.
# python bake_parks.py [folder for a preview picture]
import json, math, struct, sys, zlib, urllib.request, concurrent.futures as cf
PARKS = {'grandcanyon': (36.0790, -112.1130, 9600, 14, 721, 481)}   # middle, metres from side to side, tile zoom, points
def png(b):
    p, w, h, c, d = 8, 0, 0, 3, b''
    while p < len(b):
        n, k = struct.unpack('>I4s', b[p:p + 8]); q = b[p + 8:p + 8 + n]; p += 12 + n
        if k == b'IHDR': w, h, bits, kind = struct.unpack('>IIBB', q[:10]); c = {2: 3, 6: 4}[kind]; assert bits == 8
        elif k == b'IDAT': d += q
    d = zlib.decompress(d); s = w * c; rows = []; last = bytearray(s)
    for y in range(h):
        f = d[y * (s + 1)]; r = bytearray(d[y * (s + 1) + 1:(y + 1) * (s + 1)])
        for i in range(s):
            a = r[i - c] if i >= c else 0; u = last[i]; e = last[i - c] if i >= c else 0
            if f == 1: r[i] = r[i] + a & 255
            elif f == 2: r[i] = r[i] + u & 255
            elif f == 3: r[i] = r[i] + (a + u >> 1) & 255
            elif f == 4: g = a + u - e; pa, pb, pc = abs(g - a), abs(g - u), abs(g - e); r[i] = r[i] + (a if pa <= pb and pa <= pc else u if pb <= pc else e) & 255
        rows.append(bytes(r)); last = r
    return rows, c
def fetch(t): return t, png(urllib.request.urlopen(urllib.request.Request('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png' % t, headers={'User-Agent': 'diorama-bake'}), timeout=30).read())
for name, (lat, lon, wide, Z, NX, NZ) in PARKS.items():
    n = 2 ** Z * 256; deep = wide * 8 / 12; M = 111320; X = lambda x: (lon + x / (M * math.cos(math.radians(lat))) + 180) / 360 * n - .5; Y = lambda z: (1 - math.asinh(math.tan(math.radians(lat - z / M))) / math.pi) / 2 * n - .5
    need = {(Z, x, y) for x in range(int(X(-wide / 2)) // 256, (int(X(wide / 2)) + 1) // 256 + 1) for y in range(int(Y(-deep / 2)) // 256, (int(Y(deep / 2)) + 1) // 256 + 1)}
    with cf.ThreadPoolExecutor(8) as net: raw = dict(net.map(fetch, need))
    def at(x, y): rows, c = raw[(Z, x // 256, y // 256)]; r = rows[y % 256]; i = x % 256 * c; return r[i] * 256 + r[i + 1] + r[i + 2] / 256 - 32768
    H = []
    for j in range(NZ):
        v = Y((j / (NZ - 1) - .5) * deep); b = int(v); g = v - b
        for i in range(NX): u = X((i / (NX - 1) - .5) * wide); a = int(u); f = u - a; H.append((at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g)
    lo, hi = min(H), max(H); q = [round((h - lo) / (hi - lo) * 65535) for h in H]; open(f'models/{name}.bin', 'wb').write(struct.pack(f'<{len(q)}H', *q)); json.dump({'w': NX, 'h': NZ, 'low': round(lo, 1), 'high': round(hi, 1), 'wide': wide}, open(f'models/{name}.json', 'w')); print(name, len(need), 'tiles', round(lo), 'to', round(hi), 'm')
    if len(sys.argv) > 1:
        s = wide / (NX - 1); P = bytearray()
        for j in range(NZ):
            for i in range(NX): k = j * NX + i; e = (H[k] - H[k - 1]) / s if i else 0; t = (H[k] - H[k - NX]) / s if j else 0; l = max(0, min(1, .55 + (e + t) * .32)); f = (H[k] - lo) / (hi - lo); P += bytes((int(255 * l * (.55 + .45 * f)), int(235 * l * (.45 + .5 * f)), int(210 * l * (.4 + .45 * f))))
        open(f'{sys.argv[1]}/{name}.ppm', 'wb').write(b'P6 %d %d 255\n' % (NX, NZ) + P)
    # the map laid over it: trails, roads, rails, houses (© OpenStreetMap contributors), from an Overpass answer saved as <folder>/osm.json. Whole metres from the middle; x east, z south
    if len(sys.argv) > 1 and name == 'grandcanyon':
        try: el = json.load(open(f'{sys.argv[1]}/osm.json', encoding='utf8'))['elements']
        except OSError: continue
        K = M * math.cos(math.radians(lat)); P = lambda g: [round((g['lon'] - lon) * K), round((lat - g['lat']) * M)]; inn = lambda p: abs(p[0]) < wide / 2 and abs(p[1]) < deep / 2; out = {'trails': [], 'paths': [], 'roads': [], 'rail': [], 'river': [], 'creeks': [], 'bridges': [], 'houses': [], 'spots': []}
        def thin(pts, tol):   # Douglas-Peucker
            if len(pts) < 3: return pts
            a, b = pts[0], pts[-1]; l = math.hypot(b[0] - a[0], b[1] - a[1]); best, k = 0, 0
            for i in range(1, len(pts) - 1): q = pts[i]; e = abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / l if l else math.hypot(q[0] - a[0], q[1] - a[1]); best, k = max((best, k), (e, i))
            return [a, b] if best < tol else thin(pts[:k + 1], tol)[:-1] + thin(pts[k:], tol)
        for e in el:
            t = e.get('tags', {})
            if e['type'] == 'node':
                p = P(e)
                if inn(p) and t.get('name') and (t.get('tourism') == 'viewpoint' or 'natural' in t): out['spots'].append([t['name'], *p])
                continue
            pts = [P(g) for g in e['geometry']]; runs, run = [], []
            if 'building' in t:
                if not all(map(inn, pts)): continue
                best = None   # the tightest box around the outline
                for a, b in zip(pts, pts[1:]):
                    l = math.hypot(b[0] - a[0], b[1] - a[1])
                    if l < 1: continue
                    c, s = (b[0] - a[0]) / l, (b[1] - a[1]) / l; u = [p[0] * c + p[1] * s for p in pts]; v = [-p[0] * s + p[1] * c for p in pts]; w, d = max(u) - min(u), max(v) - min(v); m, n2 = (max(u) + min(u)) / 2, (max(v) + min(v)) / 2
                    if best is None or w * d < best[0]: best = (w * d, [round(m * c - n2 * s), round(m * s + n2 * c), round(w), round(d), round(math.atan2(s, c), 3)])
                if best: out['houses'].append(best[1] + [int(float(t.get('building:levels', 1) or 1))] + ([t['name']] if t.get('name') and not any(ch.isdigit() for ch in t['name']) else []))
                continue
            for p in pts:
                if inn(p): run.append(p)
                elif run: runs.append(run); run = []
            if run: runs.append(run)
            nm = t.get('name', ''); hw = t.get('highway'); key = 'rail' if 'railway' in t else 'river' if t.get('waterway') == 'river' else 'creeks' if 'waterway' in t else 'bridges' if 'Suspension Bridge' in nm or nm == 'Bright Angel Campground Route' and 'bridge' in t else 'trails' if any(q in nm for q in ('Bright Angel Trail', 'South Kaibab Trail', 'River Trail', 'Tonto Trail', 'Plateau Point Trail', 'Clear Creek Trail')) else 'paths' if hw in ('path', 'track', 'bridleway') or nm in ('Rim Trail', 'West Rim Trail') else 'roads' if hw in ('primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'primary_link', 'tertiary_link', 'service') else None
            for r in runs:
                if key and len(r) > 1: r = thin(r, 2 if key in ('trails', 'rail', 'bridges') else 4); out[key].append([nm, r] if key in ('trails', 'bridges') else r)
        meta = json.load(open(f'models/{name}.json')); meta.update(out); json.dump(meta, open(f'models/{name}.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); print({k: len(v) for k, v in out.items()})
