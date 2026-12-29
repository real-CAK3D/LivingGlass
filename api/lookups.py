"""The three look-ups a page cannot make by itself: planes, satellites and news. Only the fixed addresses below are ever contacted.
server.py uses them on the PC, and Vercel runs this same file for the web version. The web version also reads a copy of the plants, watering log and room air, which the PC sends every ten minutes (share in server.py)."""
import csv, gzip, json, os, re, threading, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from http.server import BaseHTTPRequestHandler

SAVED = '/tmp/weatherglass' if os.environ.get('VERCEL') else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'cache')
memory, locks, guard, last_call, refused = {}, {}, threading.Lock(), {}, {}


def fetch(url, wait=0, limit=8_000_000):
    """One download. wait = shortest time in seconds between two calls to the same site."""
    host = urllib.parse.urlsplit(url).netloc
    with guard:
        pause = max(0, last_call.get(host, 0) + wait - time.time())
        last_call[host] = time.time() + pause
    time.sleep(pause)
    req = urllib.request.Request(url, headers={'User-Agent': 'weatherglass/1.0 (personal, non-commercial)', 'Accept-Encoding': 'gzip'})
    with urllib.request.urlopen(req, timeout=20) as r:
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
        keep = ('hex', 'flight', 'r', 't', 'desc', 'alt_baro', 'alt_geom', 'gs', 'track', 'baro_rate', 'lat', 'lon', 'category')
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


# name: (look-up, seconds Vercel may hand the same answer to everyone)
WEB = {'planes': (planes, 8), 'satellites': (satellites, 21600), 'news': (news, 900), 'plants': (plants_copy, 60)}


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
