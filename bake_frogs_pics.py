# Skin pictures for the tank frogs -> models/frog_*.jpg. Run after bake_frogs.mjs --pics. The black gaps between the pieces of skin are filled with the colours beside them, so that no dark seams show from afar.
from PIL import Image
import numpy as np
for n in ('redeye', 'japan', 'schlegel', 'common', 'gold'):
    p = Image.open(f'models/tmp/frog_{n}0').convert('RGB'); scan = n in ('japan', 'schlegel'); p.thumbnail((2048, 2048) if scan else (1024, 1024)); a = np.asarray(p).astype(np.float32)
    if scan:
        has = a.sum(2) > 24; a[~has] = 0
        for _ in range(24):
            c = has.astype(np.float32); t = np.zeros_like(a); w = np.zeros_like(c)
            for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): t += np.roll(a, (dy, dx), (0, 1)); w += np.roll(c, (dy, dx), (0, 1))
            new = ~has & (w > 0); a[new] = t[new] / w[new][:, None]; has |= new
        a[~has] = a[has].mean(0)
    Image.fromarray(a.clip(0, 255).astype('uint8')).save(f'models/frog_{n}.jpg', quality=88); print(n, p.size)
Image.new('RGB', (16, 16), (6, 5, 5)).save('models/frog_eye.jpg')
