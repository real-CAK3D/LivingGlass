"""Weatherglass web server: the page's own files, plus three look-ups that those sites do not let a page make by itself.
Only the fixed addresses below are ever contacted. Listens on this PC only; Tailscale passes the phone through."""
import contextlib, gzip, hashlib, hmac, json, os, re, shutil, secrets, subprocess, sys, threading, time, urllib.parse, urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'api'))
import lights
from lookups import fetch, news, planes, remembered, satellite, satellites, traffic
# The owner's plants, watering log and room sensors. They live outside the project, so they are never published with it.
PRIVATE = os.environ.get('WEATHERGLASS_PLANTS', os.path.join(os.path.dirname(HERE), 'weatherglass-private', 'plants'))
writing = threading.Lock()


def private(name, other):
    try:
        with open(os.path.join(PRIVATE, name), encoding='utf8') as f:
            return json.load(f)
    except FileNotFoundError:
        return other


def read_sensor(s):
    """One room reading: Celsius, percent, the Pi's processor in Celsius or None, and light in lux (l) and air pressure in hPa (p) where it has them. sensors.json says how: "ssh" with "run", or "url" (and "cpu", a second address). Only reads, never changes anything there."""
    if 'ssh' in s:
        tool = shutil.which('ssh') or r'C:\Windows\System32\OpenSSH\ssh.exe'
        r = subprocess.run([tool, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=6', s['ssh'], s['run']], capture_output=True, text=True, timeout=20, stdin=subprocess.DEVNULL, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        if r.returncode:
            raise OSError('no answer')
        d = json.loads(r.stdout)
    else:
        with urllib.request.urlopen(s['url'], timeout=6) as r:
            d = json.loads(r.read(200_000))
        d = d.get('sense', d)
        if d.get('ok') is False or d.get('sensor_fallback') or d.get('error') or time.time() - float(d.get('updated') or time.time()) > 900:
            raise OSError('sensor not working')
    t = next(float(d[k]) for k in ('t', 'temperature', 'temp_c', 'temp') if d.get(k) is not None)
    if s.get('unit') == 'F':
        t = (t - 32) / 1.8
    h = next(float(d[k]) for k in ('h', 'humidity') if d.get(k) is not None)
    if not (-20 < t < 60 and 1 <= h <= 100):
        raise ValueError('reading out of range')
    c = d.get('c')
    if c is None and s.get('cpu'):
        try:
            with urllib.request.urlopen(s['cpu'], timeout=6) as r:
                c = json.loads(r.read(200_000))['system']['temperature_c']
        except (OSError, ValueError, KeyError, TypeError):
            c = None
    c = float(c) if c is not None else None
    more = {}
    for k, names, low, high in (('l', ('l', 'lux'), 0, 130000), ('p', ('p', 'pressure'), 850, 1090)):
        v = next((d[n] for n in names if isinstance(d.get(n), (int, float))), None)
        if v is not None and low <= v <= high:
            more[k] = round(float(v), 1)
    return t, h, c if c is not None and t < c < 100 else None, more


def watch_rooms():
    """Every ten minutes, note the air of each room."""
    while True:
        for room, s in private('sensors.json', {}).items():
            try:
                t, h, c, more = read_sensor(s)
                with writing, open(os.path.join(PRIVATE, 'air.jsonl'), 'a', encoding='utf8') as f:
                    f.write(json.dumps({'at': int(time.time() * 1000), 'room': room, 't': round(t, 2), 'h': round(h, 1), **({'c': round(c, 1)} if c else {}), **more}) + '\n')
            except Exception as e:
                print('sensor:', room, type(e).__name__, flush=True)
        share()
        time.sleep(600)


def air(days=50):
    """The newest reading of each room, and the average of every six hours before that. w is how much too warm the sensor read then.

    A Pi heats its own sensor, and more so when it works hard. "heat" in sensors.json says how much of the gap between processor and sensor
    is added to the reading; the gap is averaged over the last hour, because a processor's temperature jumps about. Readings without a processor temperature use the fixed "warm"."""
    now, last, sums, gaps, lit, rooms = time.time() * 1000, {}, {}, {}, {}, private('sensors.json', {})
    try:
        with open(os.path.join(PRIVATE, 'air.jsonl'), encoding='utf8') as f:
            for line in f:
                try:
                    q = json.loads(line)
                    if now - q['at'] > days * 864e5:
                        continue
                    s, w = rooms.get(q['room'], {}), None
                    if q.get('c'):
                        g = gaps[q['room']] = [x for x in gaps.get(q['room'], []) if q['at'] - x[0] < 36e5] + [(q['at'], q['c'] - q['t'])]
                        gap = sum(x[1] for x in g) / len(g)
                        w = s['heat'] * gap if s.get('heat') else None
                    w = max(-5, min(20, s.get('warm', 0) if w is None else w))
                    last[q['room']] = {'at': q['at'], 't': q['t'], 'h': q['h'], 'w': round(w, 2), **({'gap': round(gap, 2)} if q.get('c') else {}), **({'p': q['p']} if 'p' in q else {})}
                    if 'l' in q:
                        lit.setdefault(q['room'], []).append((q['at'], q['l']))
                    s = sums.setdefault(q['room'], {}).setdefault(int(q['at'] // 216e5), [0, 0, 0, 0])
                    s[0] += q['t']; s[1] += q['h']; s[2] += w; s[3] += 1
                except (ValueError, KeyError):
                    continue
    except FileNotFoundError:
        pass
    # light: now, the brightest and the mean of the last day, and how much of that day was measured. The mean counts each hour once, however many readings it has.
    for r, l in lit.items():
        day, hours = [x for x in l if now - x[0] < 864e5], {}
        for at, v in day:
            hours.setdefault(int(at // 36e5), []).append(v)
        if day:
            last[r].update(l=l[-1][1], lt=l[-1][0], top=max(v for _, v in day), day=round(sum(sum(v) / len(v) for v in hours.values()) / len(hours), 1), hours=len(hours))
    return last, {r: [[k * 216e5, round(a / n, 2), round(b / n, 1), round(w / n, 2)] for k, (a, b, w, n) in sorted(s.items())] for r, s in sums.items()}


def plants(q):
    data, last = private('plants.json', None), air()
    if not data:
        return {'plants': []}
    sensors = private('sensors.json', {})
    return {'now': time.time() * 1000, 'plants': data['plants'], 'log': private('log.json', {}), 'air': last[0], 'past': last[1],
            'rooms': {k: {'name': s.get('name', k), 'by': s.get('by', ''), 'warm': s.get('warm', 0)} for k, s in sensors.items()}}


shared, sharing = [''], threading.Lock()


def share():
    """Sends the web version its copy of the plants, watering log and room air. Off unless share.json, beside plants.json, names a gist.
    Only the fields listed here leave the PC: no photos, house, addresses or computer names, and no light, because lamps going on and off show when someone is home."""
    to = private('share.json', {}).get('gist')
    if not to:
        return
    try:
        with sharing:
            d, keep = plants(None), ('id', 'name', 'latin', 'sure', 'depthIn', 'widthIn', 'pot', 'state', 'room', 'water', 'noDrain', 'vineFt')
            out = json.dumps({'shared': True, 'plants': [{k: p[k] for k in keep if k in p} for p in d['plants']], 'log': d['log'], 'air': {r: {k: v for k, v in a.items() if k in ('at', 't', 'h', 'w', 'gap')} for r, a in d['air'].items()}, 'past': d['past'],
                              'rooms': {k: {'name': r['name'], 'by': 'room sensor', 'warm': r['warm']} for k, r in d['rooms'].items()}}, separators=(',', ':'))
            if out == shared[0] or not d['plants']:
                return
            r = subprocess.run([shutil.which('gh') or 'gh', 'api', '-X', 'PATCH', f'gists/{to}', '--input', '-', '--silent'], input=json.dumps({'files': {'plants.json': {'content': out}}}), text=True, encoding='utf8',
                               capture_output=True, timeout=30, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
            if r.returncode:
                raise OSError(r.stderr[:200])
            shared[0] = out
    except Exception as e:
        print('web copy not sent:', type(e).__name__, e, flush=True)


def set_warm(d):
    """A real thermometer in the room said d['real'] Celsius: remember how much too warm the sensor reads."""
    room, real, last = d['warm'], d['real'], air()[0]
    with writing:
        s = private('sensors.json', {})
        if room not in s or room not in last or time.time() * 1000 - last[room]['at'] > 36e5:
            raise ValueError
        s[room]['warm'] = 0 if real is None else round(last[room]['t'] - float(real), 2)
        if not -5 <= s[room]['warm'] <= 20:
            raise ValueError
        gap = last[room].get('gap', 0)
        s[room]['heat'] = round(s[room]['warm'] / gap, 4) if real is not None and gap > 2 else None
        path = os.path.join(PRIVATE, 'sensors.json')
        with open(path + '.new', 'w', encoding='utf8') as f:
            json.dump(s, f, indent=1)
        os.replace(path + '.new', path)
    return {'warm': s[room]['warm']}


def note_plants(d):
    """Adds to the watering log, or takes the newest note of a plant back."""
    ids, what, at = [str(i) for i in d['ids']], d['what'], float(d.get('at') or time.time() * 1000)
    known = {str(p['id']) for p in private('plants.json', {'plants': []})['plants']}
    if what not in ('water', 'light', 'wet', 'dry', 'undo') or not ids or not set(ids) <= known or not (time.time() - 200 * 86400) * 1000 < at < (time.time() + 60) * 1000:
        raise ValueError
    with writing:
        log = private('log.json', {})
        for i in ids:
            mine = log.setdefault(i, [])
            if what == 'undo':
                if mine:
                    mine.pop()
            else:
                mine.append({'at': int(at), 'what': what})
                del mine[:-80]
        path = os.path.join(PRIVATE, 'log.json')
        # a spare copy of the log for each day of the week, taken before the first change of that day
        spare = os.path.join(PRIVATE, 'spare', time.strftime('log-%a.json'))
        if os.path.exists(path) and not (os.path.exists(spare) and time.time() - os.path.getmtime(spare) < 86400):
            os.makedirs(os.path.dirname(spare), exist_ok=True)
            shutil.copyfile(path, spare)
        with open(path + '.new', 'w', encoding='utf8') as f:
            json.dump(log, f, indent=1)
        os.replace(path + '.new', path)
    return {'log': log}


def homes(q):
    """Houses built by hand from the owner's photos. Kept outside the project, because they say where the owner lives."""
    return private(os.path.join('..', 'house', 'homes.json'), [])


def me(q):
    """The owner's figure on the map: where home and work are, and what they drive. Kept outside the project too."""
    return private(os.path.join('..', 'me.json'), {})


def roofs(q):
    """Measured roofs and trees of one map square of the owner's neighborhood, already packed. Kept outside the project too."""
    with contextlib.suppress(FileNotFoundError), open(os.path.join(PRIVATE, '..', 'house', 'roofs', f"{int(q['x'][0])}_{int(q['y'][0])}.json.gz"), 'rb') as f:
        return f.read()
    return {}


def lift(q):
    """The two-post lift for the owner's garage. Its license does not let the model be handed on, so it is not part of the project."""
    return private(os.path.join('..', 'house', 'lift.json'), {})


# Family and friends who share their place. Only in memory, only for ten minutes, never in a file or a log.
FAMILY, FAMILY_LOCK = {}, threading.Lock()


def family(q=None, mine=None):
    now = time.time()
    with FAMILY_LOCK:
        for k in [k for k, p in FAMILY.items() if now - p['at'] > 600]:
            del FAMILY[k]
        # the phone's own secret number never goes out, only a short name made from it
        return {'people': [{**{k: v for k, v in p.items() if k != 'at'}, 'key': hashlib.sha256(i.encode()).hexdigest()[:12], 'mine': i == mine, 'ago': round(now - p['at'])} for i, p in FAMILY.items()]}


def join_family(d):
    i = str(d['id'])
    if not re.fullmatch(r'[0-9a-f]{32}', i):
        raise ValueError('id')
    if d.get('off'):
        with FAMILY_LOCK:
            FAMILY.pop(i, None)
        return family()
    num = lambda k, lo, hi: min(hi, max(lo, float(d[k])))
    p = {'name': re.sub(r'[^\w .\'-]', '', str(d.get('name', '')))[:24] or 'Someone', 'who': int(num('who', 0, 17)), 'car': re.sub(r'[^a-z]', '', str(d.get('car', '')))[:12] or 'sedan',
         'paint': d['paint'] if re.fullmatch(r'#[0-9a-fA-F]{6}', str(d.get('paint', ''))) else '#5577aa', 'lat': num('lat', -90, 90), 'lon': num('lon', -180, 180), 'mode': d['mode'] if d.get('mode') in ('still', 'walk', 'run', 'drive') else 'still',
         'heading': None if d.get('heading') is None else num('heading', -360, 360), 'speed': num('speed', 0, 90), 'acc': num('acc', 1, 5000), 'at': time.time()}
    if any(v != v for v in p.values()):
        raise ValueError('not a number')
    with FAMILY_LOCK:
        if i not in FAMILY and len(FAMILY) >= 24:
            raise ValueError('full')
        FAMILY[i] = p
    return family(mine=i)


def link(q):
    """The key that lets the public page, on the owner's own devices only, ask this PC for the owner's things. This PC's own page hands it over, window to window."""
    path = os.path.join(PRIVATE, '..', 'link.json')
    with writing:
        k = private(os.path.join('..', 'link.json'), None)
        if not k:
            k = {'key': secrets.token_hex(24)}
            with open(path, 'w', encoding='utf8') as f:
                json.dump(k, f)
    return k


PUBLIC = 'https://livingglass.vercel.app'
LOOKUPS = {'/api/link': link, '/api/family': family, '/api/homes': homes, '/api/lift': lift, '/api/roofs': roofs, '/api/me': me, '/api/planes': planes, '/api/satellites': satellites, '/api/satellite': satellite, '/api/traffic': traffic, '/api/news': news, '/api/plants': plants, '/api/lights': lights.lamps}


class Handler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def __init__(self, *a, **k):
        super().__init__(*a, directory=HERE, **k)

    def linked(self):
        """The public page, on a device that holds the key."""
        return self.headers.get('Origin') == PUBLIC and hmac.compare_digest((self.headers.get('X-Home-Key') or '').encode(), link(None)['key'].encode())

    def pairing(self):
        """The public page asking for the key, from a device inside the owner's own Tailscale network: only those can reach this name, and they can open this page itself anyway."""
        host = (self.headers.get('X-Forwarded-Host') or self.headers.get('Host') or '').split(':')[0]
        return self.headers.get('Origin') == PUBLIC and self.path == '/api/link' and host.endswith('.ts.net')

    def do_OPTIONS(self):
        # a browser asks first whether the public page may call here at all; the key itself is checked on the real request
        self.send_response(204 if self.headers.get('Origin') == PUBLIC and self.path.startswith('/api/') else 403)
        if self.headers.get('Origin') == PUBLIC:
            for k, v in (('Access-Control-Allow-Origin', PUBLIC), ('Access-Control-Allow-Headers', 'X-Home-Key, Content-Type'), ('Access-Control-Allow-Methods', 'GET, POST'), ('Access-Control-Allow-Private-Network', 'true'), ('Access-Control-Max-Age', '600')):
                self.send_header(k, v)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_POST(self):
        # Only this page may write: a page from another site cannot send this kind of request without being let in first.
        size, where = int(self.headers.get('Content-Length') or 0), urllib.parse.urlsplit(self.headers.get('Origin') or '').netloc
        self.close_connection = True
        if self.path not in ('/api/plants', '/api/family', '/api/lights') or not 0 < size < 20_000 or (self.headers.get('Content-Type') or '').split(';')[0] != 'application/json' or not (where in (self.headers.get('Host'), self.headers.get('X-Forwarded-Host')) or self.linked()):
            return self.reply(403, {'error': 'not allowed'})
        try:
            d = json.loads(self.rfile.read(size))
            if self.path == '/api/family':
                return self.reply(200, join_family(d))
            if self.path == '/api/lights':
                return self.reply(200, lights.choose(d))
            self.reply(200, set_warm(d) if 'warm' in d else note_plants(d))
            threading.Thread(target=share, daemon=True).start()
        except (KeyError, ValueError, TypeError):
            self.reply(400, {'error': 'bad request'})
        except OSError:
            self.reply(500, {'error': 'could not save'})

    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        look = LOOKUPS.get(url.path)
        if not look:
            return super().do_GET()
        try:
            code, body = 200, look(urllib.parse.parse_qs(url.query))
        except (KeyError, ValueError, IndexError) as e:
            code, body = (502 if isinstance(e, json.JSONDecodeError) else 400), {'error': 'bad request'}
        except Exception as e:
            print('look-up failed:', url.path, type(e).__name__, e, flush=True)
            code, body = 502, {'error': 'no answer'}
        self.reply(code, body)

    def reply(self, code, body):
        data = body if isinstance(body, bytes) else gzip.compress(json.dumps(body, separators=(',', ':')).encode(), 5)
        self.send_response(code)
        for k, v in (('Content-Type', 'application/json'), ('Content-Encoding', 'gzip'), ('Content-Length', str(len(data))), ('Vary', 'Origin')):
            self.send_header(k, v)
        if self.linked() or self.pairing():
            self.send_header('Access-Control-Allow-Origin', PUBLIC)
        self.end_headers()
        self.wfile.write(data)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')          # so the phone never runs an old copy after an update
        super().end_headers()

    def log_message(self, *a):
        pass


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 256                # a phone asks for many files at once; with the usual 5 the rest were refused and scenes stayed empty
    ThreadingHTTPServer.daemon_threads = True
    ThreadingHTTPServer.allow_reuse_address = os.name != 'nt'   # Windows would otherwise let two copies run at once, both writing the watering log
    try:
        server = ThreadingHTTPServer(('127.0.0.1', int(os.environ.get('PORT', 4815))), Handler)
    except OSError:
        raise SystemExit('Weatherglass is already running at http://localhost:4815')
    print('Weatherglass is at http://localhost:4815', flush=True)
    threading.Thread(target=watch_rooms, daemon=True).start()
    threading.Thread(target=lights.follow, daemon=True).start()
    server.serve_forever()
