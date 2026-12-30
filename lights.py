"""Lets the owner's own lamps follow the real weather, through the Home Assistant in their house.
It only ever changes lamps that are ticked and already on. It never turns one on or off, a change made by hand wins until that lamp is next turned on,
and switching this off puts the lamps back as they were. Address and key live outside the project; the key is locked to this Windows account.
Run this file by itself once to connect: python lights.py"""
import base64, ctypes, getpass, json, os, re, sys, threading, time, urllib.error, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
PLACE = os.path.join(os.environ.get('WEATHERGLASS_PLANTS', os.path.join(os.path.dirname(HERE), 'weatherglass-private', 'plants')), '..', 'lights.json')
LAMP, EVERY, SLOW = re.compile(r'light\.[a-z0-9_]+'), float(os.environ.get('LIGHTS_EVERY', 20)), 4
saving, poke, trial, seen = threading.RLock(), threading.Event(), {}, {'up': False}


class Blob(ctypes.Structure):
    _fields_ = [('n', ctypes.c_ulong), ('p', ctypes.POINTER(ctypes.c_char))]


def locked(data, back=False):
    """Windows' own lock: only this account on this PC can open it again."""
    buf, out = ctypes.create_string_buffer(data, len(data)), Blob()
    src = Blob(len(data), ctypes.cast(buf, ctypes.POINTER(ctypes.c_char)))
    call = ctypes.windll.crypt32.CryptUnprotectData if back else ctypes.windll.crypt32.CryptProtectData
    if not call(ctypes.byref(src), None, None, None, None, 1, ctypes.byref(out)):
        raise OSError('Windows could not lock or open the key')
    try:
        return ctypes.string_at(out.p, out.n)
    finally:
        ctypes.windll.kernel32.LocalFree(ctypes.cast(out.p, ctypes.c_void_p))


def load():
    try:
        with open(PLACE, encoding='utf8') as f:
            return json.load(f)
    except FileNotFoundError:
        return {}


def save(c):
    with open(PLACE + '.new', 'w', encoding='utf8') as f:
        json.dump(c, f, indent=1)
    os.replace(PLACE + '.new', PLACE)


class Stay(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a):      # the key goes to the one address it was given for, never on to another
        return None


opener = urllib.request.build_opener(Stay, urllib.request.ProxyHandler({}))


def ask(c, path, body=None, key=None):
    key = key or locked(base64.b64decode(c['key']), True).decode()
    r = urllib.request.Request(c['url'] + path, None if body is None else json.dumps(body).encode(), {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
    with opener.open(r, timeout=8) as f:
        return json.load(f)


# ---- what each sky looks like as a lamp: brightness %, warmth in kelvin, and the tint a color lamp gets instead (hue, strength)
DAY = {'sunny': (100, 5000, None), 'partlycloudy': (92, 5000, None), 'cloudy': (80, 5400, (210, 10)), 'fog': (60, 4600, (200, 8)), 'rainy': (62, 6000, (214, 34)), 'pouring': (50, 6300, (218, 46)),
       'snowy': (85, 6300, (204, 18)), 'snowy-rainy': (68, 6200, (208, 26)), 'hail': (55, 6300, (205, 36)), 'lightning': (45, 6000, (252, 40)), 'lightning-rainy': (40, 6200, (246, 48))}
NIGHT = {'sunny': (38, 2300, None), 'partlycloudy': (38, 2400, None), 'cloudy': (34, 2500, None), 'fog': (30, 2700, None), 'rainy': (30, 2900, (222, 52)), 'pouring': (26, 3000, (226, 60)),
         'snowy': (42, 3200, (208, 30)), 'snowy-rainy': (34, 3000, (215, 40)), 'hail': (28, 3000, (212, 48)), 'lightning': (24, 3000, (258, 58)), 'lightning-rainy': (22, 3000, (252, 62))}
SAME = {'clear-night': 'sunny', 'windy': 'sunny', 'windy-variant': 'partlycloudy', 'exceptional': 'cloudy'}
WET = ('rainy', 'pouring', 'lightning', 'lightning-rainy', 'hail', 'snowy-rainy')
TRIES = {'sun': ('sunny', 40), 'sunset': ('sunny', 1), 'rain': ('rainy', 30), 'snow': ('snowy', 30), 'storm': ('lightning-rainy', 30), 'night': ('clear-night', -20)}


def look(sky, up):
    """sky: Home Assistant's word for the weather, up: how many degrees the sun stands above the horizon"""
    sky = SAME.get(sky, sky)
    if sky not in DAY:
        return None
    if -5 < up < 6 and sky not in WET:
        return (62, 2400, (26, 72)) if sky in ('sunny', 'partlycloudy') else (55, 2700, (24, 40))
    return (DAY if up >= 0 else NIGHT)[sky]


def order(at, lk, soft):
    """What to tell this lamp, by what it can do."""
    modes, (bri, warm, tint) = set(at.get('supported_color_modes') or []), lk
    if not modes - {'onoff', 'unknown'}:
        return None
    o = {'brightness_pct': bri}
    if tint and modes & {'hs', 'rgb', 'xy', 'rgbw', 'rgbww'}:
        o['hs_color'] = [tint[0], round(tint[1] * (.5 if soft else 1))]
    elif 'color_temp' in modes:
        o['color_temp_kelvin'] = int(min(max(warm, at.get('min_color_temp_kelvin') or 2200), at.get('max_color_temp_kelvin') or 6500))
    elif modes & {'hs', 'rgb', 'xy', 'rgbw', 'rgbww'}:
        o['hs_color'] = [30, 55] if warm < 3500 else [40, 6]
    return o


def now(at):
    return {k: at.get(k) for k in ('brightness', 'color_mode', 'hs_color', 'color_temp_kelvin')}


def moved(a, b):
    """Did somebody change the lamp since it settled? Lamps round their numbers, so small steps do not count."""
    if abs((a['brightness'] or 0) - (b['brightness'] or 0)) > 12 or a['color_mode'] != b['color_mode']:
        return True
    if a['color_mode'] == 'color_temp':
        return abs((a['color_temp_kelvin'] or 0) - (b['color_temp_kelvin'] or 0)) > 250
    p, q = a['hs_color'] or [0, 0], b['hs_color'] or [0, 0]
    return abs(p[1] - q[1]) > 10 or min(p[1], q[1]) > 8 and min(abs(p[0] - q[0]), 360 - abs(p[0] - q[0])) > 12


def tell(c, lamp, o):
    ask(c, '/api/services/light/turn_on', {'entity_id': lamp, 'transition': SLOW, **o})


def put_back(c, lamp, h):
    b = h['before']
    o = {'brightness': b['brightness']} if b['brightness'] else {}
    if b['color_mode'] == 'color_temp' and b['color_temp_kelvin']:
        o['color_temp_kelvin'] = b['color_temp_kelvin']
    elif b['color_mode'] not in ('brightness', 'onoff', 'white', None) and b['hs_color']:
        o['hs_color'] = b['hs_color']
    if o:
        tell(c, lamp, o)


def step(c):
    """One look at the sky and the lamps. c['held'] remembers how each lamp was, across restarts too."""
    held, t, want = c.setdefault('held', {}), time.time(), set(c.get('lamps', [])) if c.get('on') else set()
    lk = None
    if want:
        if trial.get('until', 0) > t:
            lk = look(*TRIES[trial['what']])
        else:
            sky, sun = ask(c, '/api/states/' + c['sky']), ask(c, '/api/states/sun.sun')
            lk = look(sky['state'], float(sun['attributes'].get('elevation', 10)))
            seen.update(sky=sky['state'])
    for lamp in sorted(want | set(held)):
        try:
            s = ask(c, '/api/states/' + lamp)
        except urllib.error.HTTPError as e:
            if e.code == 404:                          # the lamp is gone from the house
                held.pop(lamp, None)
                continue
            raise
        h, at = held.get(lamp), s['attributes']
        if s['state'] == 'unavailable':
            continue                                   # out of reach for a moment: remember it as it was
        if s['state'] != 'on':
            if h:
                h['off'] = True                        # many lamps come back on in the last color they had, so keep how it was before us
            continue
        if h and h.pop('off', None):
            if h.pop('hand', None) or h.get('rest') and moved(now(at), h['rest']):
                h = held.pop(lamp) and None            # it came on some other way: that is how it is now
            elif lamp in want:
                h['sent'] = None
        if h and not h.get('hand') and h.get('sent') and t - h['at'] > SLOW + 4:
            if not h.get('rest'):
                h['rest'] = now(at)
            elif moved(now(at), h['rest']):
                h['hand'] = True
        if lamp not in want:
            if h and not h.get('hand') and h.get('sent'):
                put_back(c, lamp, h)
            held.pop(lamp, None)
            continue
        o = lk and order(at, lk, c.get('soft'))
        if not o or h and (h.get('hand') or h.get('sent') == o):
            continue
        h = held.setdefault(lamp, {'before': now(at)})
        tell(c, lamp, o)
        h.update(sent=o, at=t, rest=None)
    return c


def follow():
    """Runs for as long as the server does."""
    while True:
        poke.wait(EVERY)
        poke.clear()
        try:
            with saving:
                c = load()
                if not c.get('key') or not (c.get('on') or c.get('held')):
                    continue
                was = json.dumps(c, sort_keys=True)
                try:
                    step(c)
                    seen['up'] = True
                finally:
                    if json.dumps(c, sort_keys=True) != was:
                        save(c)
        except Exception as e:
            seen['up'] = False
            print('lights:', type(e).__name__, flush=True)


def lamps(q=None):
    c = load()
    if not c.get('key'):
        return {'ready': False}
    out = {'ready': True, 'up': False, 'on': bool(c.get('on')), 'soft': bool(c.get('soft')), 'picked': c.get('lamps', []), 'lamps': []}
    try:
        for s in ask(c, '/api/states'):
            if LAMP.fullmatch(s['entity_id']):
                able = set(s['attributes'].get('supported_color_modes') or []) - {'onoff', 'unknown'}
                out['lamps'].append({'id': s['entity_id'], 'name': str(s['attributes'].get('friendly_name') or s['entity_id'][6:]), 'state': s['state'], 'able': bool(able), 'hand': bool(c.get('held', {}).get(s['entity_id'], {}).get('hand'))})
            elif s['entity_id'] == c.get('sky'):
                out['sky'] = s['state']
        out['lamps'].sort(key=lambda l: l['name'].lower())
        out['up'] = True
    except (OSError, ValueError, KeyError) as e:
        out['refused'] = getattr(e, 'code', 0) == 401
    return out


def choose(d):
    """The settings page: {'on': bool} {'soft': bool} {'lamp': id, 'use': bool} {'try': name}"""
    with saving:
        c = load()
        if not c.get('key'):
            raise ValueError
        if 'try' in d:
            if d['try'] not in TRIES or not c.get('on'):
                raise ValueError
            trial.update(what=d['try'], until=time.time() + 25)
        for k in ('on', 'soft'):
            if k in d:
                if not isinstance(d[k], bool):
                    raise ValueError
                c[k] = d[k]
        if 'lamp' in d:
            if not isinstance(d['lamp'], str) or not LAMP.fullmatch(d['lamp']) or not isinstance(d['use'], bool):
                raise ValueError
            c['lamps'] = sorted(set(c.get('lamps', [])) - {d['lamp']} | ({d['lamp']} if d['use'] else set()))[:60]
        save(c)
    poke.set()
    return {'ok': True}


def connect():
    c = load()
    print('Connect LivingGlass to Home Assistant\n')
    url = c.get('url') or input('Address of Home Assistant, like http://homeassistant.local:8123: ')
    url = url.strip().rstrip('/')
    if not re.fullmatch(r'https?://[A-Za-z0-9.-]+(:\d+)?', url):
        return print('That does not look like an address.')
    print('Home Assistant:', url)
    print('Open it, click your name at the bottom left, then Security, then Create token under Long-lived access tokens.')
    key = getpass.getpass('Paste the token here and press Enter (nothing will show): ').strip()
    try:
        sky = sorted(s['entity_id'] for s in ask({'url': url}, '/api/states', key=key) if s['entity_id'].startswith('weather.'))
    except urllib.error.HTTPError as e:
        return print('Home Assistant refused that token.' if e.code == 401 else f'Home Assistant answered with error {e.code}.')
    except (OSError, ValueError):
        return print('No answer from Home Assistant at that address. Nothing was saved.')
    if not sky:
        return print('Home Assistant has no weather of its own yet. Add the free Met.no integration there, then run this again.')
    with saving:
        c.update(url=url, key=base64.b64encode(locked(key.encode())).decode(), sky=c.get('sky') if c.get('sky') in sky else sky[0])
        save(c)
    print('\nConnected. In LivingGlass open Settings, Whole app, My lights, and tick the lamps you want. Nothing changes until you do.')


if __name__ == '__main__':
    connect()
