# Pictures for the houseplants -> models/house_*. Run after bake_plants.mjs. The leaves of the plants that have no model yet are drawn here.
from PIL import Image
import numpy as np
Image.MAX_IMAGE_PIXELS = None
M = 'models'
def spread(a, ok):
    """the black gaps between the pieces of the picture get the colours beside them, so that no dark cracks show"""
    if ok.all() or min(ok.shape) < 2: return a
    h, w = ok.shape; n = ok.reshape(h // 2, 2, w // 2, 2).sum((1, 3)); c = (a * ok[..., None]).reshape(h // 2, 2, w // 2, 2, 3).sum((1, 3)) / np.maximum(n, 1)[..., None]
    c = spread(c, n > 0); return np.where(ok[..., None], a, c.repeat(2, 0).repeat(2, 1))
def lift(name, out, size, k, warm=(1, 1, 1), q=88, fill=False):
    p = Image.open(f'{M}/tmp/{name}').convert('RGB').resize((size, size), Image.LANCZOS); a = np.asarray(p) / 255.
    if fill: a = spread(a, a.max(2) > .07)
    a = 1 - (1 - np.clip(a, 0, 1)) ** k; Image.fromarray((np.clip(a * warm, 0, 1) * 255).astype('uint8')).save(f'{M}/{out}.jpg', quality=q)
lift('house_snake0', 'house_snake', 2048, 1.35); lift('house_snakeb0', 'house_snakeb', 1024, 1.35); lift('house_cactus0', 'house_cactus', 2048, 1.9, fill=True)
lift('house_begonia4', 'house_begonia4', 256, 1); lift('house_begonia5', 'house_begonia5', 512, 1.5)
Image.open(f'{M}/tmp/house_peace3').convert('RGBA').save(f'{M}/house_peace3.webp', quality=88, exact=True); f = np.asarray(Image.open(f'{M}/tmp/house_peace5').convert('RGBA')).astype(float); v = f[..., 0]; v = np.where(f[..., 3] > 128, v, v[f[..., 3] > 128].mean()) / 255; f[..., :3] = np.clip((.62 + .38 * v)[..., None] * (255, 251, 232), 0, 255); Image.fromarray(f.astype('uint8')).save(f'{M}/house_peace5.webp', quality=90, exact=True)
for n, c in {'begonia2': (86, 104, 40), 'begonia3': (246, 214, 148), 'peace2': (92, 122, 48), 'peace4': (238, 232, 206)}.items(): Image.new('RGB', (8, 8), c).save(f'{M}/house_{n}.jpg', quality=95)
# drawn leaves, base at the bottom: rubber plant (Tineke), dieffenbachia, nerve plant, small trailing leaf, narrow woody leaf, plain green stem colour
W, H = 256, 512; rng = np.random.default_rng(5); sheet = np.zeros((H, W * 6, 4))
def blur(a, n):
    for _ in range(3):
        for ax in (0, 1): a = sum(np.roll(a, i, ax) for i in range(-n, n + 1)) / (2 * n + 1)
    return a
def cloud(n): a = blur(rng.random((H, W)), n); return (a - a.min()) / (a.max() - a.min())
yy, xx = np.mgrid[0:H, 0:W]; t = 1 - (yy + .5) / H; s = (xx + .5) / W * 2 - 1
mix = lambda a, b, f: np.asarray(a) * (1 - f[..., None]) + np.asarray(b) * f[..., None]
step = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
def leaf(col, a, b, fat, paint, veins, bend, seed=0):
    half = np.sin(np.pi * np.clip(t, 0, 1) ** a) ** b * fat; e = np.abs(s) / np.maximum(half, 1e-4); inside = (e < 1) & (t > .015)
    d = np.abs(s) / np.maximum(half, .05); v = (t - bend * np.abs(s)) * veins; line = np.exp(-((v - np.round(v)) / .1) ** 2) * step(1, .3, e); rib = np.exp(-(s / (.03 * (1.25 - t))) ** 2)
    rgb = paint(e, line, rib); rgb = rgb * (.93 + .14 * cloud(3)[..., None]); c = sheet[:, col * W:(col + 1) * W]; c[..., :3] = rgb; c[..., 3] = inside
A = cloud(9); B = cloud(4); C = cloud(14)
def rubber(e, line, rib):
    g = mix((.13, .25, .1), (.3, .4, .2), step(.45, .6, A)); edge = step(.42, .62, e + (B - .5) * .9 + (A - .5) * .5); c = mix(g, (.86, .85, .62), edge); c = mix(c, (.75, .78, .55), line * .22); return mix(c, (.85, .45, .42), rib * .8)
def dumb(e, line, rib):
    g = mix((.1, .27, .08), (.17, .38, .12), A); mid = step(.85, .15, e + (B - .5) * .9); spots = step(.56, .66, B) * step(1.05, .5, e); c = mix(g, (.8, .85, .55), np.clip(mid * .85 + spots * .55, 0, 1)); return mix(mix(c, (.7, .8, .45), line * .3), (.88, .92, .7), rib * .7)
def nerve(e, line, rib):
    g = mix((.12, .24, .1), (.2, .32, .14), A); net = np.zeros((H, W))
    for k, (u, w) in enumerate(((9, 7), (13, 10))): p = (t * u + np.abs(s) * w + A * 1.6), (t * u - np.abs(s) * w + C * 1.6); net = np.maximum(net, np.maximum(*[np.exp(-((q - np.round(q)) / .1) ** 2) for q in p]) * (.75 - k * .3))
    return mix(mix(g, (.92, .38, .48), np.clip(net + line, 0, 1) * .85), (.96, .5, .56), rib)
plain = lambda a, b, r: lambda e, line, rib: mix(mix(mix(a, b, A), np.array(b) * 1.25, line * .3), r, rib * .6)
leaf(0, .8, .75, .92, rubber, 22, .12); leaf(1, .72, .8, .9, dumb, 14, .35); leaf(2, .8, .62, .9, nerve, 7, .4); leaf(3, .85, .7, .85, plain((.13, .28, .1), (.22, .4, .16), (.45, .55, .3)), 6, .35); leaf(4, .95, .9, .5, plain((.3, .36, .2), (.42, .46, .28), (.62, .64, .45)), 9, .4)
sheet[:, 5 * W:, :3] = mix((.36, .44, .18), (.45, .5, .24), A); sheet[:, 5 * W:, 3] = 1
rgb = sheet[..., :3].copy(); a = sheet[..., 3:]        # colour under the clear parts, so edges do not go dark
for _ in range(14):
    n = sum(np.roll(rgb * a, d, ax) for d in (-1, 1) for ax in (0, 1)); w = sum(np.roll(a, d, ax) for d in (-1, 1) for ax in (0, 1)); f = (a < .5) & (w > 0); rgb = np.where(f, n / np.maximum(w, 1e-6), rgb); a = np.where(f, 1, a)
sheet[..., :3] = rgb; Image.fromarray((np.clip(sheet, 0, 1) * 255).astype('uint8')).save(f'{M}/house_leaves.webp', quality=92, exact=True)
bg = Image.new('RGB', (W * 6, H), (225, 225, 225)); p = Image.open(f'{M}/house_leaves.webp'); bg.paste(p, (0, 0), p); bg.save(f'{M}/tmp/leaves.png')
q = Image.open(f'{M}/wild_pothos.webp').convert('RGBA'); al = np.asarray(q)[..., 3] > 128; print(q.size)
seen = np.zeros(al.shape, bool)                         # where the six pothos leaves lie in their picture
for y in range(0, al.shape[0], 8):
    for x in range(0, al.shape[1], 8):
        if al[y, x] and not seen[y, x]:
            st, x0, x1, y0, y1, n = [(y, x)], x, x, y, y, 0; seen[y, x] = True
            while st:
                b, c = st.pop(); n += 1; x0, x1, y0, y1 = min(x0, c), max(x1, c), min(y0, b), max(y1, b)
                for dy, dx in ((0, 4), (0, -4), (4, 0), (-4, 0)):
                    u, v = b + dy, c + dx
                    if 0 <= u < al.shape[0] and 0 <= v < al.shape[1] and al[u, v] and not seen[u, v]: seen[u, v] = True; st.append((u, v))
            if n > 100: print([round(v, 4) for v in (x0 / q.width, y0 / q.height, x1 / q.width, y1 / q.height)])
