# Puts the pictures bake_city.mjs collected in models/tmp onto shared sheets in models/.
import glob, json, os, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
ONLY = sys.argv[1:]   # for example: python bake_city_pics.py sea
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models')
for name, kind in (('city_cars', 'webp'), ('city_towers', 'jpg'), ('boats', 'jpg'), ('sea', 'webp'), ('tokyo', 'webp'), ('ocean_row', 'jpg')):
    if ONLY and name not in ONLY: continue
    d = json.load(open(f'{M}/tmp/{name}.json')); s = Image.new('RGBA', (d['w'], d['h']), (60, 60, 60, 255))
    for c in d['cells']:
        x, y, w, h = c['rect']
        if c.get('file'):
            p = Image.open(f"{M}/tmp/{c['file']}").convert('RGBA')
            if c['file'].startswith('tug'): p = p.resize((2048, 2048)).point([min(255, int((i / 255) ** .72 * 255)) for i in range(256)] * 3 + list(range(256)))
            g = min(3, w // 4); s.paste(p.resize((w, h), Image.LANCZOS), (x, y)); s.paste(p.resize((w - 2 * g, h - 2 * g), Image.LANCZOS), (x + g, y + g))
        else: s.paste(tuple(int(255 * min(1, max(0, v)) ** (1 / 2.2)) for v in c['colour']) + (255,), (x, y, x + w, y + h))
    if kind == 'webp': s.save(f'{M}/{name}.webp', quality=86, exact=True)
    else: s.convert('RGB').save(f'{M}/{name}.jpg', quality=84)
    print(name, s.size, os.path.getsize(f'{M}/{name}.{kind}') // 1024, 'KB')
if not ONLY or 'crowd' in ONLY: Image.open(f'{M}/tmp/crowd').convert('RGB').save(f'{M}/crowd.jpg', quality=88)
if not ONLY or 'sea' in ONLY:
    for f in glob.glob(f'{M}/tmp/sea_*'):   # one picture for each swimmer
        p = Image.open(f).convert('RGB'); n = 1024 if 'dolphin1' in f else 512; p.resize((n, n), Image.LANCZOS).save(f'{M}/{os.path.basename(f)}.jpg', quality=87)

if not ONLY or 'tokyo' in ONLY:                     # the neon signs, 128 dots wide, one under another in columns of up to 1024
    sizes = [q if isinstance(q, int) else q[3] // 128 for q in json.load(open(f'{M}/tokyo.json'))['signs']]; s = Image.new('RGB', (1024, 1024)); x = y = 0; at = []
    for i, n in sorted(enumerate(sizes), key=lambda q: -q[1]):
        if y + n * 128 > 1024: x += 128; y = 0
        s.paste(Image.open(f'{M}/tmp/sign_{i}').convert('RGB').transpose(Image.FLIP_TOP_BOTTOM).resize((128, n * 128), Image.LANCZOS), (x, y)); at.append((i, [x, y, 128, n * 128])); y += n * 128
    s.save(f'{M}/tokyo_signs.jpg', quality=88); j = json.load(open(f'{M}/tokyo.json')); j['signs'] = [r if isinstance(r, list) else r for _, r in sorted(at)]; json.dump(j, open(f'{M}/tokyo.json', 'w'), separators=(',', ':')); print('signs', x + 128)
if not ONLY or 'ocean' in ONLY:
    for f in glob.glob(f'{M}/tmp/ocean_*'):
        n = os.path.basename(f)
        if n[-5:] == '.json' or 'row' in n: continue
        p = Image.open(f).convert('RGB'); k = 1024 if n in ('ocean_shark4', 'ocean_turtle0') else 512 if n in ('ocean_gull0', 'ocean_angler2') else 256; p = p.resize((k, k), Image.LANCZOS)
        if n == 'ocean_angler2':                        # flat cartoon yellow: a worn oilskin instead
            a = Image.effect_noise((40, 40), 70).resize((k, k), Image.BICUBIC); p = Image.merge('RGB', [c.point([int(i * f) for i in range(256)]) for c, f in zip(p.split(), (.78, .68, .72))]); p = Image.composite(Image.new('RGB', (k, k), (110, 92, 40)), p, a.point([max(0, min(60, int((i - 110) * .5))) for i in range(256)]))
        p.save(f'{M}/{n}.jpg', quality=87)
    for n, c in (('angler0', (92, 74, 52)), ('angler1', (225, 228, 230)), ('angler3', (214, 208, 190))): Image.new('RGB', (8, 8), c).save(f'{M}/ocean_{n}.jpg')
    import random; random.seed(4); base = Image.new('RGB', (512, 512), (150, 74, 52))   # the octopus came without a picture: mottled red-brown
    for size, amount in ((5, 60), (11, 50), (26, 38), (60, 18)):
        a = Image.effect_noise((size, size), 90).resize((512, 512), Image.BICUBIC); base = Image.composite(Image.new('RGB', (512, 512), (206, 138, 98)), base, a.point([max(0, min(255, int((i - 128) * 1.6 * amount / 50))) for i in range(256)])); base = Image.composite(Image.new('RGB', (512, 512), (86, 30, 26)), base, a.point([max(0, min(255, int((118 - i) * 1.5 * amount / 50))) for i in range(256)]))
    base.save(f'{M}/ocean_octopus0.jpg', quality=88)
if not ONLY or 'mouse' in ONLY:                     # the rat becomes a white mouse: grey-brown fur turns white, pink skin and dark eyes stay
    import colorsys
    p = Image.open(f'{M}/tmp/mouse').convert('RGB').resize((512, 512), Image.LANCZOS); q = p.load()
    for y in range(512):
        for x in range(512):
            r, g, b = q[x, y]
            if min((x - 45) ** 2 + (y - 225) ** 2, (x - 45) ** 2 + (y - 285) ** 2) < 90: q[x, y] = (38 + r // 4, 10 + g // 6, 14 + b // 6); continue   # the eyes
            if 340 < x < 428 and y < 350: k = .55 + (r + g + b) / 765 * .9; q[x, y] = tuple(min(255, int(v * k)) for v in (236, 176, 170)); continue   # the tail
            l = (r * .35 + g * .45 + b * .2) / 255; pink = max(0, min(1, ((r - b) / 255 - .16) * 6)) * max(0, min(1, (l - .28) * 5)); w = (.74 + min(1, l * 2.2) * .24) * 255; q[x, y] = tuple(int(a * (1 - pink) + c * pink) for a, c in ((w, min(255, r * 1.12 + 30)), (w * .985, min(255, g * 1.05 + 28)), (w * .95, min(255, b * 1.05 + 30))))
    p.save(f'{M}/pet_mouse.jpg', quality=88)
