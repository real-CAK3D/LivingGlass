# Pictures for the koi pond -> models/pond_*. Run after bake_pond.mjs. The fish scales are drawn here, so that they repeat without a seam; koi.js gives every fish its own colours.
from PIL import Image
import numpy as np
M = 'models'
N, ACROSS, ROWS = 1024, 8, 16
y, x = np.mgrid[0:N, 0:N] / N
rng = np.random.default_rng(4); out = np.zeros((N, N)); done = np.zeros((N, N), bool); tone = 1 + (rng.random((ROWS, ACROSS)) - .5) * .16
for back in range(4):                                   # each scale is covered by the ones in front of it
    row = np.floor(y * ROWS) - back
    off = (row % 2) * .5; col = np.floor(x * ACROSS - off + .5); dx = x * ACROSS - off - col; dy = y * ROWS - row
    r = np.hypot(dx / .62, dy / 2.35); hit = (r < 1) & ~done
    rays = .5 + .5 * np.cos(np.arctan2(dx, dy + .5) * 46); v = .78 + .26 * np.clip(1 - r, 0, 1) - .55 * np.clip((r - .86) / .14, 0, 1) ** 1.6 + .1 * np.clip(1 - np.abs(r - .72) / .16, 0, 1) - .05 * rays * np.clip(r, 0, 1)
    out[hit] = (v * tone[(row % ROWS).astype(int), (col % ACROSS).astype(int)])[hit]; done |= hit
Image.fromarray((np.clip(out, 0, 1.05) / 1.05 * 255).astype('uint8')).convert('RGB').save(f'{M}/pond_koi.jpg', quality=90); print('scales covered', done.mean())
for i in range(3):
    p = Image.open(f'{M}/tmp/pond_weed{i}'); k = 1.9
    if p.mode == 'RGBA':
        q = np.asarray(p).astype(float); q[..., :3] = np.clip(q[..., :3] * k + (0, 6, 0), 0, 255); Image.fromarray(q.astype('uint8')).save(f'{M}/pond_weed{i}.webp', quality=86, exact=True)
    else: p.convert('RGB').point(lambda v: min(255, int(v * k))).save(f'{M}/pond_weed{i}.jpg', quality=86)
