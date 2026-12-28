# Pictures for the reading room -> models/room_*. Run after bake_room.mjs.
import json, os
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
M = 'models'
total = 0
for name, size in json.load(open(f'{M}/tmp/room_pics.json')).items():
    p = Image.open(f'{M}/tmp/{name}').convert('RGB'); n = size if name.endswith('_map') else min(size, 1024) if name.endswith('_normal') else 512
    k = min(1, n / max(p.size)); p = p.resize((max(1, round(p.width * k)), max(1, round(p.height * k))), Image.LANCZOS)
    p.save(f'{M}/{name}.jpg', quality=86 if name.endswith('_map') else 84); b = os.path.getsize(f'{M}/{name}.jpg'); total += b; print(name, p.size, round(b / 1e3), 'kB')
print('all', round(total / 1e6, 1), 'MB')
# the rug: its 400,000 scanned triangles seen from straight above become one picture and its bumps
import numpy as np
mats = json.load(open(f'{M}/tmp/rug.json')); pics = [np.asarray(Image.open(f'{M}/tmp/rugpic_{i}').convert('RGB')) for i in range(2)]; W, H = 2048, 1426; rd = lambda i, k, t: np.fromfile(f'{M}/tmp/rug_{i}_{k}', t)
P = [rd(i, 'P', '<f4').reshape(-1, 3) for i in range(len(mats))]; lo = np.min([p.min(0) for p in P], 0); hi = np.max([p.max(0) for p in P], 0); wide = hi[0] - lo[0] > hi[2] - lo[2]
rgb = np.zeros((H * W, 3), 'f4'); top = np.full(H * W, -9., 'f4'); rng = np.random.default_rng(1); a, c = (0, 2) if wide else (2, 0); cut = .02
for i, m in enumerate(mats):
    I = rd(i, 'I', '<u4').reshape(-1, 3); U = rd(i, 'U', '<f4').reshape(-1, 2); p, u, img = P[i][I], U[I], pics[m]
    for _ in range(36):
        q = rng.random((len(I), 2), 'f4'); f = q.sum(1) > 1; q[f] = 1 - q[f]; b = np.stack([1 - q.sum(1), q[:, 0], q[:, 1]], 1)[..., None]; v = (p * b).sum(1); t = (u * b).sum(1) % 1
        x = (((v[:, a] - lo[a]) / (hi[a] - lo[a]) - cut) / (1 - 2 * cut) * W).astype(int); y = (((v[:, c] - lo[c]) / (hi[c] - lo[c]) - cut) / (1 - 2 * cut) * H).astype(int); ok = (x >= 0) & (x < W) & (y >= 0) & (y < H); k = (y * W + x)[ok]; h = v[ok, 1]; t = t[ok]
        o = np.argsort(h); k, h, t = k[o], h[o], t[o]; new = h > top[k]; k, h, t = k[new], h[new], t[new]; top[k] = h; rgb[k] = img[(t[:, 1] * (img.shape[0] - 1)).astype(int), (t[:, 0] * (img.shape[1] - 1)).astype(int)]
rgb = rgb.reshape(H, W, 3); top = top.reshape(H, W); print('rug: still empty', round(float((top < -8).mean() * 100), 2), '%')
for _ in range(12):
    e = top < -8
    if not e.any(): break
    n = np.zeros((H, W)); s = np.zeros((H, W, 3)); z = np.zeros((H, W))
    for d in ((0, 1), (0, -1), (1, 0), (-1, 0)): g = np.roll(~e, d, (0, 1)); n += g; s += np.roll(rgb, d, (0, 1)) * g[..., None]; z += np.roll(np.where(e, 0, top), d, (0, 1)) * g
    f = e & (n > 0); rgb[f] = s[f] / n[f][:, None]; top[f] = z[f] / n[f]
Image.fromarray(np.clip(rgb, 0, 255).astype('uint8')).save(f'{M}/room_rug0_map.jpg', quality=86)
for _ in range(2): top = (top + np.roll(top, 1, 0) + np.roll(top, -1, 0) + np.roll(top, 1, 1) + np.roll(top, -1, 1)) / 5
g = 260 / (hi[a] - lo[a]); nx = -(np.roll(top, -1, 1) - np.roll(top, 1, 1)) * g; ny = (np.roll(top, -1, 0) - np.roll(top, 1, 0)) * g; nn = np.stack([nx, ny, np.ones_like(nx)], 2); nn /= np.linalg.norm(nn, axis=2)[..., None]
Image.fromarray(((nn * .5 + .5) * 255).astype('uint8')).resize((1024, 713), Image.LANCZOS).save(f'{M}/room_rug0_normal.jpg', quality=84)
