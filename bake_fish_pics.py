# Pictures for the aquarium fish -> models/fish_*. Run after bake_fish.mjs. The bottom sixteenth of each picture holds swatches for the parts that have one plain colour.
from PIL import Image
import json
import numpy as np
Image.MAX_IMAGE_PIXELS = None
for n, w in (('discus', 1024), ('angel', 1024), ('neon', 512), ('gold', 1024), ('clown', 512), ('idol', 512), ('yellow', 512), ('powder', 1024), ('horse', 1024)):
    p = Image.open(f'models/tmp/fish_{n}'); p = p.convert('RGBA' if 'A' in p.getbands() else 'RGB')
    if n == 'discus':                                   # the photo's green background shows through its clear tail: make that glassy instead
        a = np.asarray(p).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]; k = np.clip((g - r + 6) / 30, 0, 1) * (np.abs(b - g) < 70) * (np.maximum(np.maximum(r, g), b) < 175); l = a.mean(-1, keepdims=True); a = a * (1 - k[..., None]) + l * (1.25, 1.1, .9) * k[..., None]; p = Image.fromarray(np.dstack([np.clip(a, 0, 255), 255 - k * 150]).astype('uint8'), 'RGBA')
    s = Image.new(p.mode, (w, w)); s.paste(p.resize((w, w * 15 // 16), Image.LANCZOS), (0, 0))
    for i, c in enumerate(json.load(open(f'models/tmp/fish_{n}.json'))): s.paste(tuple(round(v ** (1 / 2.2) * 255) for v in c) + ((255,) if p.mode == 'RGBA' else ()), (i * w // 8, w * 15 // 16, (i + 1) * w // 8, w))
    s.save(f'models/fish_{n}.' + ('webp' if p.mode == 'RGBA' else 'jpg'), quality=88, **({'exact': True} if p.mode == 'RGBA' else {})); print(n, p.mode, p.size, [b.getextrema() for b in p.split()])
