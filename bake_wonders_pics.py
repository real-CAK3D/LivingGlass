# Pictures for the monuments of bake_wonders.mjs, shrunk for the page: models/src/*.glb -> models/kukulcan_map.jpg, menkaure_map.jpg, menkaure_normal.jpg. Needs Pillow.
import io, json, struct, os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)) + '/models/'
def one(a):
    file, i, name, size, q = a
    with open(HERE + 'src/' + file + '.glb', 'rb') as f:
        n = struct.unpack('<I', f.read(16)[12:16])[0]; f.read(4); g = json.loads(f.read(n)); v = g['bufferViews'][g['images'][i]['bufferView']]; f.seek(28 + n + v.get('byteOffset', 0)); b = f.read(v['byteLength'])
    im = Image.open(io.BytesIO(b)).convert('RGB').resize((size, size), Image.LANCZOS); t = HERE + name + '.jpg'; im.save(t, quality=q); return name, os.path.getsize(t) // 1024, 'KB'
def floor(name):
    """What lies round a scan: the height and colour of its ground on a 64 x 64 grid reaching one unit each way, carried on past its edges. Goes into its .json as floor and tint."""
    import numpy as np
    path = HERE + name + '.json'; j = json.load(open(path)); b = open(HERE + name + '.bin', 'rb').read(); G = 64; low = np.full((G, G), np.nan); col = np.full((G, G, 3), np.nan); P, C = [], []
    for p in j['still'][name]['parts'] if isinstance(j['still'][name], dict) else j['still'][name]:
        def get(k, n): o, c, t = p[k]; return np.frombuffer(b, np.int16, c, o).reshape(-1, n) / 32767 * t
        im = np.asarray(Image.open(HERE + j['skins'][name + str(p['mat'])]['map']).convert('RGB').resize((1024, 1024))); uv = get('uv', 2) % 1; P.append(get('position', 3)); C.append(im[(uv[:, 1] * 1023).astype(int), (uv[:, 0] * 1023).astype(int)])
    P, C = np.concatenate(P), np.concatenate(C); X = ((P[:, 0] + 1) / 2 * G).astype(int).clip(0, G - 1); Z = ((P[:, 2] + 1) / 2 * G).astype(int).clip(0, G - 1); k = Z * G + X; o = np.argsort(k); k, y, c = k[o], P[o, 1], C[o]
    for q in np.split(np.arange(len(k)), np.flatnonzero(np.diff(k)) + 1):
        if len(q) > 5: a, d = divmod(k[q[0]], G); low[a, d] = np.percentile(y[q], 12); col[a, d] = np.median(c[q], 0)
    known = ~np.isnan(low); n = int(known.sum())
    while np.isnan(low).any():
        L, K = np.pad(low, 1, constant_values=np.nan), np.pad(col, ((1, 1), (1, 1), (0, 0)), constant_values=np.nan); s = [(slice(1 + a, G + 1 + a), slice(1 + d, G + 1 + d)) for a in (-1, 0, 1) for d in (-1, 0, 1)]
        import warnings; warnings.simplefilter('ignore'); m = np.nanmean([L[t] for t in s], 0); h = np.nanmean([K[t] for t in s], 0); e = np.isnan(low) & ~np.isnan(m); low[e], col[e] = m[e], h[e]
    j['floor'] = [int(v) for v in (low * 10000).round().ravel()]; j['tint'] = [int(v) for v in col.round().ravel()]; j['known'] = ''.join('1' if v else '0' for v in known.ravel()); json.dump(j, open(path, 'w'), separators=(',', ':')); return name, n, 'cells of', G * G

M = 'pyramid_of_menkaure_giza_pyramid_complex_egypt'; PICS = [('kukulcan_pyramid', 0, 'kukulcan_map', 3072, 84), (M, 0, 'menkaure_map', 2048, 84), (M, 1, 'menkaure_normal', 2048, 80), ('petra_treasure__al-khazneh_photogrammetrie_test', 0, 'petra_map', 3072, 84), ('ellora_caves__india', 0, 'ellora_map', 3072, 84), ('angkor_wat', 0, 'angkor_map', 3072, 82), ('stonehenge_england_-_vr', 0, 'stonehenge_map', 3072, 82), ('stonehenge_england_-_vr', 1, 'stonehenge2_map', 1024, 80), ('quarry_moai_-_rapa_nuieaster_island', 0, 'moai_map', 2048, 84), ('christ_the_redeemer_rio_de_janeiro_brazil', 0, 'christ_map', 3072, 80), ('colosseum_rome_italy', 0, 'colosseum_map', 4096, 80)]
def clear_sky(name):
    """Takes away the scraps of blue sky that a scan has caught along its edges."""
    import numpy as np
    j = json.load(open(HERE + name + '.json')); b = bytearray(open(HERE + name + '.bin', 'rb').read()); im = np.asarray(Image.open(HERE + name + '_map.jpg').convert('RGB')).astype(float); S = im.shape[0] - 1; n = 0
    for p in j['still'][name]['parts']:
        o, c, t = p['uv']; U = np.frombuffer(bytes(b), np.int16, c, o).reshape(-1, 2) / 32767 * t % 1; o, c = p['index'][:2]; I = np.frombuffer(bytes(b), np.uint32, c, o).reshape(-1, 3).copy(); C = im[(U[:, 1] * S).astype(int), (U[:, 0] * S).astype(int)][I]; sky = (C[..., 2] > C[..., 0] * 1.05).any(1); I[sky] = 0; n += int(sky.sum()); b[o:o + c * 4] = I.tobytes()
    open(HERE + name + '.bin', 'wb').write(b); return name, n, 'sky triangles gone'
def warm(name):
    """Takes the green-blue cast out of the shadows and leaves the leaves alone."""
    import numpy as np
    a = np.asarray(Image.open(HERE + name + '_map.jpg').convert('RGB')).astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]; l = .3 * r + .59 * g + .11 * b; leaf = np.clip((g / np.maximum(b, 1) - 1.25) * 3, 0, 1) * np.clip((g / np.maximum(r, 1) - 1) * 6, 0, 1); cold = np.clip((np.maximum(g, b) / np.maximum(r, 1) - .86) * 4, 0, 1) * (1 - leaf)
    k = (l - 128) * .9 + 116; o = np.stack([r + (k * 1.1 - r) * cold, g + (k * .97 - g) * cold, b + (k * .82 - b) * cold], -1) * np.array([.93, .88, .8]); Image.fromarray(o.clip(0, 255).astype(np.uint8)).save(HERE + name + '_map.jpg', quality=84); return name, 'colours evened'
def natural(name='hermit'):
    """The crab came painted like a toy. This gives its shell and legs the browns, creams and dull reds of a real one. It reads the picture inside models/src/hermit_crab.glb."""
    import numpy as np, struct, io
    b = open(HERE + 'src/hermit_crab.glb', 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L]); v = j['bufferViews'][j['images'][0]['bufferView']]; o = 28 + L + v.get('byteOffset', 0); a = np.asarray(Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB').resize((1024, 1024))).astype(np.float32)
    l = (.3 * a[..., 0] + .5 * a[..., 1] + .2 * a[..., 2])[..., None]; rng = np.random.default_rng(3); n = np.asarray(Image.fromarray((rng.random((128, 128)) * 255).astype(np.uint8)).resize((1024, 1024), 3)).astype(np.float32)[..., None] / 255; f = np.asarray(Image.fromarray((rng.random((512, 512)) * 255).astype(np.uint8)).resize((1024, 1024), 3)).astype(np.float32)[..., None] / 255
    t = np.clip(l / 190, 0, 1); dark, mid, pale = (np.array(c, np.float32) for c in ([46, 27, 20], [142, 92, 60], [226, 204, 172])); c = np.where(t < .5, dark + (mid - dark) * t * 2, mid + (pale - mid) * (t * 2 - 1)); c = c * .8 + a * .2; c *= .72 + n * .34 + f * .22; Image.fromarray(c.clip(0, 255).astype(np.uint8)).save(HERE + 'hermit_map.jpg', quality=86); return name, 'recoloured'
only = sys.argv[1:]; NEW = [n for n in ('ellora', 'angkor', 'stonehenge', 'christ', 'colosseum') if not only or n in only]
with ThreadPoolExecutor(3) as p:
    for r in p.map(one, [q for q in PICS if not only or q[2].rsplit('_', 1)[0].rstrip('2') in only]): print(*r)
if not only or 'petra' in only: print(*clear_sky('petra'))
if not only or 'ellora' in only: print(*warm('ellora'))
if not only or 'hermit' in only: print(*natural())
for n in NEW: print(*floor(n))
