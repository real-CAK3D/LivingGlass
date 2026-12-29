"""The three look-ups a page cannot make by itself: planes, satellites and news. Only the fixed addresses below are ever contacted.
server.py uses them on the PC, and Vercel runs this same file for the web version. The web version also reads a copy of the plants, watering log and room air, which the PC sends every ten minutes (share in server.py)."""
import csv, gzip, json, math, os, re, struct, threading, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from http.server import BaseHTTPRequestHandler

SAVED = '/tmp/weatherglass' if os.environ.get('VERCEL') else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'cache')
memory, locks, guard, last_call, refused = {}, {}, threading.Lock(), {}, {}


def fetch(url, wait=0, limit=8_000_000, patience=20):
    """One download. wait = shortest time in seconds between two calls to the same site."""
    host = urllib.parse.urlsplit(url).netloc
    with guard:
        pause = max(0, last_call.get(host, 0) + wait - time.time())
        last_call[host] = time.time() + pause
    time.sleep(pause)
    req = urllib.request.Request(url, headers={'User-Agent': 'weatherglass/1.0 (personal, non-commercial)', 'Accept-Encoding': 'gzip'})
    with urllib.request.urlopen(req, timeout=patience) as r:
        body = r.read(limit)
        return gzip.decompress(body) if r.headers.get('Content-Encoding') == 'gzip' else body


def remembered(key, seconds, make):
    """The saved answer while it is fresh. If the site fails, the old answer is used for up to 20 times as long."""
    with guard:
        lock = locks.setdefault(key, threading.Lock())
        if len(memory) > 200:
            for k in sorted(memory, key=lambda k: memory[k][0])[:100]:
                memory.pop(k, None)
    with lock:
        had = memory.get(key)
        if had and time.time() - had[0] < seconds:
            return had[1]
        try:
            made = make()
        except Exception:
            if had and time.time() - had[0] < seconds * 20:
                return had[1]
            raise
        memory[key] = (time.time(), made)
        return made


def planes(q):
    lat, lon = round(float(q['lat'][0]), 1), round(float(q['lon'][0]), 1)      # about 10 km: the exact spot is never sent
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValueError
    def make():
        rows = json.loads(fetch(f'https://opendata.adsb.fi/api/v3/lat/{lat}/lon/{lon}/dist/25', 1.1))
        now = time.time()
        keep = ('hex', 'flight', 'r', 't', 'desc', 'alt_baro', 'alt_geom', 'gs', 'track', 'baro_rate', 'lat', 'lon', 'category', 'year', 'ownOp', 'squawk', 'emergency', 'nav_altitude_mcp')
        return [{**{k: a[k] for k in keep if k in a}, 'at': now - float(a.get('seen_pos', 0))} for a in rows.get('ac', rows.get('aircraft', [])) if 'lat' in a and float(a.get('seen_pos', 99)) < 60]
    return {'now': time.time(), 'planes': remembered(('planes', lat, lon), 8, make)}


def satellites(q):
    group = q['group'][0]
    if group not in ('starlink', 'visual', 'stations'):
        raise ValueError
    path = os.path.join(SAVED, group + '.csv')
    def make():
        # CelesTrak asks for no more than one download per update, so the list is kept on disk for six hours.
        old = os.path.getmtime(path) if os.path.exists(path) else 0
        if time.time() - old > 6 * 3600 and time.time() - refused.get(group, 0) > 7200:
            try:
                raw = fetch(f'https://celestrak.org/NORAD/elements/gp.php?GROUP={group}&FORMAT=csv', 1)
                if not raw.startswith(b'OBJECT_NAME'):
                    raise ValueError('unexpected answer')
                os.makedirs(SAVED, exist_ok=True)
                with open(path + '.new', 'wb') as f:
                    f.write(raw)
                os.replace(path + '.new', path)
            except Exception as e:
                refused[group] = time.time()                  # do not ask again for two hours
                print('satellite list not updated:', group, e, flush=True)
        if time.time() - old > 5 * 86400 and not (os.path.exists(path) and time.time() - os.path.getmtime(path) < 5 * 86400):
            raise OSError('no recent satellite list')
        cols = ('MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'MEAN_MOTION_DOT')
        with open(path, encoding='utf8') as f:
            return [[r['OBJECT_NAME'], r['OBJECT_ID'], r['EPOCH'], *(float(r[c]) for c in cols)] for r in csv.DictReader(f)]
    return remembered(('sats', group), 3600, make)


def news(q):
    words = re.sub(r"[^\w .,'\"-]", '', q['q'][0])[:80].strip()
    if not words:
        raise ValueError
    def make():
        root, out = ET.fromstring(fetch('https://www.bing.com/news/search?' + urllib.parse.urlencode({'q': words, 'format': 'rss', 'setmkt': 'en-US', 'qft': 'interval="8"'}), 1.1)), []
        for item in root.iter('item'):
            f = {c.tag.split('}')[-1]: (c.text or '').strip() for c in item}
            real = urllib.parse.parse_qs(urllib.parse.urlsplit(f.get('link', '')).query).get('url', [f.get('link', '')])[0]
            if not re.match(r'https?://', real):
                continue
            try:
                when = parsedate_to_datetime(f.get('pubDate', '')).timestamp()
            except Exception:
                when = None
            out.append({'title': f.get('title', ''), 'about': f.get('description', ''), 'link': real, 'from': f.get('Source', ''), 'when': when})
        return out
    return remembered(('news', words), 900, make)


PLANTS = 'https://gist.githubusercontent.com/real-CAK3D/fe0ea7a77846607728cd1d8c62707527/raw/plants.json'


def plants_copy(q):
    return remembered('plants', 60, lambda: json.loads(fetch(PLANTS)))


def satellite(q):
    """The public record of one satellite: whose it is, when and where it was launched, how big."""
    i = q['id'][0]
    if not re.fullmatch(r'\d{4}-\d{3}[A-Z]{1,3}', i):
        raise ValueError
    def make():
        rows = [r for r in json.loads(fetch(f'https://celestrak.org/satcat/records.php?INTDES={i}&FORMAT=JSON', 1, patience=27)) if r.get('OBJECT_ID') == i]     # this service often needs 10 to 25 seconds
        out = {k: rows[0].get(k) for k in ('NORAD_CAT_ID', 'OBJECT_TYPE', 'OPS_STATUS_CODE', 'OWNER', 'LAUNCH_DATE', 'LAUNCH_SITE', 'RCS')} if rows else {}
        try:                                                   # these facts hardly ever change, so they are kept on disk
            os.makedirs(SAVED, exist_ok=True)
            with open(path, 'w', encoding='utf8') as f:
                json.dump(out, f)
        except OSError:
            pass
        return out
    path = os.path.join(SAVED, f'sat-{i}.json')
    if os.path.exists(path) and time.time() - os.path.getmtime(path) < 30 * 86400:
        with open(path, encoding='utf8') as f:
            return json.load(f)
    return remembered(('satellite', i), 86400, make)


# ---------- traffic ----------
# The key is never sent to the page, written to a log or put in an answer. On the PC it is read from the settings file of the project it belongs to.
ZOOM = 13                                                      # map squares about 3.5 km wide: the exact spot is never sent
MOST = {'flow': 400, 'events': 300}                            # downloads a day, so the free allowance lasts and other projects can use it too
spent = {}


def traffic_key():
    key = os.environ.get('TOMTOM_API_KEY', '')
    if not key and not os.environ.get('VERCEL'):
        try:
            with open(os.environ.get('WEATHERGLASS_KEYS', os.path.join(os.path.dirname(os.path.dirname(SAVED)), 'CAK3Dvision', '.env')), encoding='utf8') as f:
                key = next((m[1].strip().strip('"\'') for m in (re.match(r'\s*TOMTOM_API_KEY\s*=(.*)', l) for l in f) if m), '')
        except OSError:
            pass
    return key


def spend(kind):
    path, day = os.path.join(SAVED, 'traffic.json'), time.strftime('%Y-%m-%d', time.gmtime())
    with guard:
        if not spent:
            try:
                with open(path, encoding='utf8') as f:
                    spent.update(json.load(f))
            except (OSError, ValueError):
                pass
        if spent.get('day') != day:
            spent.clear()
            spent['day'] = day
        if spent.get(kind, 0) >= MOST[kind]:
            raise OSError('daily traffic allowance used')
        spent[kind] = spent.get(kind, 0) + 1
        try:
            os.makedirs(SAVED, exist_ok=True)
            with open(path, 'w', encoding='utf8') as f:
                json.dump(spent, f)
        except OSError:
            pass


def number(b, i):
    r = s = 0
    while True:
        c = b[i]
        i += 1
        r |= (c & 127) << s
        s += 7
        if c < 128:
            return r, i


def parts(b):
    """The fields of a protocol buffer message."""
    i = 0
    while i < len(b):
        k, i = number(b, i)
        if k & 7 == 0:
            v, i = number(b, i)
        else:
            n = 0
            if k & 7 == 2:
                n, i = number(b, i)
            else:
                n = {1: 8, 5: 4}[k & 7]
            v = b[i:i + n]
            i += n
        yield k >> 3, v


def numbers(b):
    i, out = 0, []
    while i < len(b):
        v, i = number(b, i)
        out.append(v)
    return out


def roads_of(tile):
    """Every road in a vector tile as [speed (0 to 1 of the usual, -1 closed), x, y, x, y, ...] in 4096ths of the square."""
    out = []
    for f, layer in parts(tile):
        if f != 3:
            continue
        rows, keys, values = [], [], []
        for g, v in parts(layer):
            if g == 2:
                rows.append(v)
            elif g == 3:
                keys.append(v.decode())
            elif g == 4:
                values.append(next(({1: lambda: w.decode(), 2: lambda: struct.unpack('<f', w)[0], 3: lambda: struct.unpack('<d', w)[0]}.get(h, lambda: w)() for h, w in parts(v)), None))
        for row in rows:
            got = dict(parts(row))
            t = numbers(got.get(2, b''))
            tags = {keys[a]: values[b] for a, b in zip(t[::2], t[1::2])}
            level = -1 if tags.get('road_closure') else tags.get('traffic_level')
            if level is None:
                continue
            g, i, x, y, line = numbers(got.get(4, b'')), 0, 0, 0, []
            while i < len(g):
                what, many = g[i] & 7, g[i] >> 3
                i += 1
                if what == 7:
                    continue
                for _ in range(many):
                    if what == 1 and line:
                        out.append([round(level, 2), *line])
                        line = []
                    x += (g[i] >> 1) ^ -(g[i] & 1)
                    y += (g[i + 1] >> 1) ^ -(g[i + 1] & 1)
                    i += 2
                    line += [x, y]
            if len(line) > 2:
                out.append([round(level, 2), *line])
    return out


def events_of(rows):
    out = []
    for r in rows:
        p, c = r.get('properties', {}), r.get('geometry', {}).get('coordinates') or []
        if c and isinstance(c[0], list):
            c = c[len(c) // 2]
        if len(c) == 2:
            out.append({'kind': p.get('iconCategory'), 'delay': p.get('delay'), 'text': ', '.join(e.get('description', '') for e in (p.get('events') or [])[:2]), 'from': p.get('from'), 'to': p.get('to'), 'lon': c[0], 'lat': c[1]})
    return out


def traffic(q):
    x, y, key = int(q['x'][0]), int(q['y'][0]), traffic_key()
    if not (0 <= x < 2 ** ZOOM and 0 <= y < 2 ** ZOOM):
        raise ValueError
    if not key:
        return {'able': False}
    def ask(kind, url):
        spend(kind)
        try:
            return fetch(url + '&key=' + urllib.parse.quote(key) if '?' in url else url + '?key=' + urllib.parse.quote(key))
        except Exception as e:                                  # the address holds the key, so only the kind of error is passed on
            raise OSError('traffic ' + str(getattr(e, 'code', type(e).__name__))) from None
    def flow():
        return {'at': time.time(), 'roads': roads_of(ask('flow', f'https://api.tomtom.com/traffic/map/4/tile/flow/relative/{ZOOM}/{x}/{y}.pbf'))}
    def events():
        lat = lambda v: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * v / 2 ** ZOOM))))
        lon = lambda v: v / 2 ** ZOOM * 360 - 180
        want = urllib.parse.quote('{incidents{geometry{type,coordinates},properties{iconCategory,delay,from,to,events{description}}}}')
        return events_of(json.loads(ask('events', f'https://api.tomtom.com/traffic/services/5/incidentDetails?bbox={lon(x):.4f},{lat(y + 1):.4f},{lon(x + 1):.4f},{lat(y):.4f}&fields={want}&language=en-US&timeValidityFilter=present')).get('incidents', []))
    out = {**remembered(('flow', x, y), 180, flow), 'able': True}
    try:
        out['events'] = remembered(('events', x, y), 600, events)
    except Exception as e:
        print('no road events:', type(e).__name__, e, flush=True)
        out['events'] = []
    return out


# name: (look-up, seconds Vercel may hand the same answer to everyone)
WEB = {'planes': (planes, 8), 'satellites': (satellites, 21600), 'news': (news, 900), 'plants': (plants_copy, 60), 'satellite': (satellite, 86400), 'traffic': (traffic, 180)}


class handler(BaseHTTPRequestHandler):                          # the name Vercel looks for
    def do_GET(self):
        q, keep = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query), 0
        try:
            look, keep = WEB[q['what'][0]]
            code, body = 200, look(q)
        except (KeyError, ValueError, IndexError) as e:
            code, body = (502 if isinstance(e, json.JSONDecodeError) else 400), {'error': 'bad request'}
        except Exception as e:
            print('look-up failed:', type(e).__name__, e, flush=True)
            code, body = 502, {'error': 'no answer'}
        data = json.dumps(body, separators=(',', ':')).encode()
        self.send_response(code)
        for k, v in (('Content-Type', 'application/json'), ('Content-Length', str(len(data))), ('Cache-Control', f'public, max-age=0, s-maxage={keep}' if code == 200 else 'no-store')):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)
