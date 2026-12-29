"""Jay Peak in Vermont for the glass: heights from the open Terrain Tiles, trails, lifts and buildings from OpenStreetMap. Usage: python bake_jay.py osm.json out.json"""
import base64, json, math, struct, sys, urllib.request, zlib
LAT, LON, WIDE, DEEP, GX, GZ, Z = 44.92944, -72.51443, 4700, 3133, 241, 161, 14
KX = 111320 * math.cos(math.radians(LAT)); KY = 111320
def png(b):
    p, idat = 8, b''
    while p < len(b):
        n, k = struct.unpack('>I4s', b[p:p + 8]); d = b[p + 8:p + 8 + n]; p += n + 12
        if k == b'IHDR': w, h, _, kind = struct.unpack('>IIBB', d[:10])
        elif k == b'IDAT': idat += d
    c = {2: 3, 6: 4}[kind]; raw = zlib.decompress(idat); s = w * c; prev = bytearray(s); out = []
    for y in range(h):
        f = raw[y * (s + 1)]; row = bytearray(raw[y * (s + 1) + 1:(y + 1) * (s + 1)])
        for i in range(s):
            a = row[i - c] if i >= c else 0; u = prev[i]; q = prev[i - c] if i >= c else 0
            if f == 1: row[i] = (row[i] + a) & 255
            elif f == 2: row[i] = (row[i] + u) & 255
            elif f == 3: row[i] = (row[i] + (a + u) // 2) & 255
            elif f == 4:
                e = a + u - q; pa, pb, pc = abs(e - a), abs(e - u), abs(e - q); row[i] = (row[i] + (a if pa <= pb and pa <= pc else u if pb <= pc else q)) & 255
        out.append(row); prev = row
    return out, c
tiles = {}
def pixel(x, y):
    k = (x // 256, y // 256)
    if k not in tiles: tiles[k] = png(urllib.request.urlopen(urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{k[0]}/{k[1]}.png', headers={'User-Agent': 'diorama-bake'}), timeout=30).read())
    rows, c = tiles[k]; r = rows[y % 256]; i = (x % 256) * c; return r[i] * 256 + r[i + 1] + r[i + 2] / 256 - 32768
def height(lat, lon):
    n = 256 * 2 ** Z; x = (lon + 180) / 360 * n - .5; s = math.sin(math.radians(lat)); y = (.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n - .5; i, j = int(x), int(y); a, b = x - i, y - j
    return (pixel(i, j) * (1 - a) + pixel(i + 1, j) * a) * (1 - b) + (pixel(i, j + 1) * (1 - a) + pixel(i + 1, j + 1) * a) * b
# in the glass, right is north and the front is east: that way the runs come towards you
spot = lambda lat, lon: [round((lat - LAT) * KY / WIDE * 12, 3), round((lon - LON) * KX / WIDE * 12, 3)]
H = [height(LAT + (i / (GX - 1) - .5) * WIDE / KY, LON + (j / (GZ - 1) - .5) * DEEP / KX) for j in range(GZ) for i in range(GX)]; low = min(H); print('from', round(low), 'to', round(max(H)), 'm')
els = json.load(open(sys.argv[1], encoding='utf8'))['elements']; nodes = {e['id']: (e['lat'], e['lon']) for e in els if e['type'] == 'node'}
line = lambda e: [spot(g['lat'], g['lon']) for g in e['geometry']] if e.get('geometry') else [spot(*nodes[n]) for n in e.get('nodes', []) if n in nodes]
within = lambda p: any(abs(x) < 5.9 and abs(z) < 3.9 for x, z in p); runs, lifts, homes, roads = [], [], [], []
for e in els:
    t = e.get('tags', {})
    if e['type'] != 'way': continue
    p = line(e)
    if len(p) < 2 or not within(p): continue
    if t.get('piste:type') == 'downhill' and p[0] == p[-1] and not t.get('name'): continue   # a whole backcountry mountainside, not a trail
    if t.get('piste:type') == 'downhill': runs.append({'n': t.get('name', ''), 'd': t.get('piste:difficulty', ''), 'p': p, **({'a': 1} if t.get('area') == 'yes' or p[0] == p[-1] else {})})
    elif t.get('aerialway') in ('cable_car', 'chair_lift', 'gondola'): lifts.append({'n': t.get('name', ''), 'k': t['aerialway'], 'p': p})
    elif 'building' in t: homes.append({'n': t.get('name', ''), 'l': float(t.get('building:levels', 0) or 0), 'p': p[:-1] if p[0] == p[-1] else p})
    elif 'highway' in t: roads.append(p)
q = b''.join(struct.pack('<H', round((v - low) * 10)) for v in H); json.dump({'gx': GX, 'gz': GZ, 'low': round(low), 'wide': WIDE, 'h': base64.b64encode(q).decode(), 'runs': runs, 'lifts': lifts, 'homes': homes, 'roads': roads}, open(sys.argv[2], 'w', encoding='utf8'), separators=(',', ':'))
print(len(runs), 'runs', len(lifts), 'lifts', len(homes), 'buildings', len(roads), 'roads'); print([(l['n'], l['p'][0], l['p'][-1]) for l in lifts])
