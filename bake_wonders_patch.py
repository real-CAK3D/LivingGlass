# Closes the small holes in the photo scan of Stonehenge and paints over its black specks:
#   models/stonehenge.bin, .json and models/stonehenge_map.jpg are read and written again. Run once, after bake_wonders.mjs and bake_wonders_pics.py. Needs numpy, scipy and Pillow.
import io, json, os, subprocess, sys
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__)) + '/models/'
NAME, WIDEST = 'stonehenge', .03                 # a wider opening is the open underside of a stone or the rim of the scan
info = json.load(open(HERE + NAME + '.json'))
data = open(HERE + NAME + '.bin', 'rb').read()
parts = info['still'][NAME]['parts']

P, N, UV, F, first = [], [], [], [], []
for q in parts:
    a, n, top = q['position']; first.append(sum(map(len, P))); P.append(np.frombuffer(data, '<i2', n, a).reshape(-1, 3) / 32767 * top)
    a, n = q['normal'][:2]; N.append(np.frombuffer(data, 'i1', n, a).reshape(-1, 4)[:, :3] / 127.)
    a, n, top = q['uv']; UV.append(np.frombuffer(data, '<i2', n, a).reshape(-1, 2) / 32767 * top)
    a, n = q['index']; F.append(np.frombuffer(data, '<u4', n, a).reshape(-1, 3))
part = np.concatenate([np.full(len(p), i) for i, p in enumerate(P)])
faces = np.concatenate([f + o for f, o in zip(F, first)])
P, N, UV = map(np.concatenate, (P, N, UV))
weld = np.unique(np.round(P * 20000).astype(int), axis=0, return_inverse=True)[1].reshape(-1)

# every side of a triangle without a neighbour going the other way belongs to an opening
W = weld[faces]
good = (W[:, 0] != W[:, 1]) & (W[:, 1] != W[:, 2]) & (W[:, 0] != W[:, 2])
faces, W = faces[good], W[good]
# triangles that look into the stone, or lie twice in one place, are thrown out first; the openings they leave are closed with the rest
face = np.cross(P[faces[:, 1]] - P[faces[:, 0]], P[faces[:, 2]] - P[faces[:, 0]]); face /= np.linalg.norm(face, axis=1)[:, None] + 1e-15
right = (N[faces].mean(1) * face).sum(1); order = np.argsort(-right); keep = np.zeros(len(faces), bool)
keep[order[np.unique(np.sort(W, 1)[order], axis=0, return_index=True)[1]]] = True; keep &= right > .1
print('thrown out', int((~keep).sum()), 'of', len(faces)); faces, W = faces[keep], W[keep]
have = {}
for t, (a, b, c) in enumerate(W.tolist()):
    for i, e in enumerate(((a, b), (b, c), (c, a))): have.setdefault(e, []).append((t, i))
after = {}
for (a, b), where in have.items():
    if (b, a) not in have: after.setdefault(b, []).append((a, where[0]))      # the patch runs the other way round

def loops():
    """Walks round each opening; where two openings touch in one point, the shortest way round is taken."""
    for start in list(after):
        while after.get(start):
            trail, seen, at = [], {start: 0}, start
            while after.get(at):
                nxt, side = after[at].pop(); trail.append((at, side)); at = nxt
                if at in seen:
                    k = seen[at]; yield trail[k:]; trail = trail[:k]; seen = {start: 0, **{v: i + 1 for i, (v, _) in enumerate(trail[1:])}} if trail else {start: 0}
                    for i, (v, _) in enumerate(trail): seen[v] = i
                    seen[at] = len(trail)
                    if not trail: break
                else: seen[at] = len(trail)

added = [[] for _ in parts]; newP, newN, newUV = [[] for _ in parts], [[] for _ in parts], [[] for _ in parts]
filled = big = 0
for ring in loops():
    if len(ring) < 3: continue
    corners = []                                      # the triangle corner that each point of the ring comes from
    for _, (t, i) in ring: corners.append(faces[t][(i + 1) % 3])
    pts = P[corners]
    if np.ptp(pts, axis=0).max() > WIDEST or len(ring) > 60: big += 1; continue
    mats = np.bincount(part[corners]); home = int(mats.argmax())
    uv = UV[corners].copy(); same = part[corners] == home; ref = np.median(uv[same], 0)
    span = np.linalg.norm(np.ptp(pts, axis=0)); far = np.linalg.norm(uv - ref, axis=1) > max(.004, span * 1.2)
    uv[far | ~same] = ref                              # points from another piece of the picture take the colour of their neighbours
    nrm = N[corners].copy(); mean = nrm.mean(0); mean /= np.linalg.norm(mean) + 1e-9
    base = sum(map(len, newP[home])); newP[home].append(pts); newN[home].append(nrm); newUV[home].append(uv)
    # ear clipping on the plane of the opening
    flat = np.zeros(3)
    for a, b in zip(pts, np.roll(pts, -1, 0)): flat += np.cross(a - pts[0], b - pts[0])
    if np.linalg.norm(flat) < 1e-12: flat = mean
    flat = flat / np.linalg.norm(flat); u = np.cross(flat, [0, 1, 0] if abs(flat[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); v = np.cross(flat, u)
    xy = np.c_[pts @ u, pts @ v]; fresh = []; left = list(range(len(ring))); turn = lambda a, b, c: (xy[b][0] - xy[a][0]) * (xy[c][1] - xy[a][1]) - (xy[b][1] - xy[a][1]) * (xy[c][0] - xy[a][0])
    while len(left) > 3:
        best, score = 1, -9
        for k in range(len(left)):
            a, b, c = left[k - 1], left[k], left[(k + 1) % len(left)]; s = turn(a, b, c); d = np.linalg.norm(xy[a] - xy[c]) + 1e-9
            if s > 0 and any(turn(a, b, o) >= 0 and turn(b, c, o) >= 0 and turn(c, a, o) >= 0 for o in left if o not in (a, b, c)): continue
            s = s / d ** 2
            if s > score: best, score = k, s
        fresh.append((left[best - 1], left[best], left[(best + 1) % len(left)])); left.pop(best)
    fresh.append(tuple(left))
    for a, b, c in fresh:                              # where the skin folds over itself the patch would look inwards: nothing is missing there
        look = np.cross(pts[b] - pts[a], pts[c] - pts[a]); look /= np.linalg.norm(look) + 1e-15
        if look @ (nrm[a] + nrm[b] + nrm[c]) > .15: added[home].append((base + a, base + b, base + c))
    filled += 1
print('openings closed', filled, 'left open because they are wide', big, 'triangles added', sum(map(len, added)))

if 'again' not in sys.argv:
    # the black specks in the picture take the colour round them
    path = HERE + info['skins'][NAME + '0']['map']; im = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    dark = ndimage.binary_dilation(ndimage.binary_opening(im.max(2) < 15, iterations=1), iterations=2)
    near = ndimage.distance_transform_edt(dark, return_distances=False, return_indices=True); soft = im[near[0], near[1]]
    blur = np.stack([ndimage.gaussian_filter(soft[..., k], 3) for k in range(3)], -1); im[dark] = blur[dark]
    print('picture painted over', round(float(dark.mean()) * 100, 2), '%')
    # the scan came in two pictures, dark green inside the ring and mustard outside; both, and the ground laid round them, get the green of one summer meadow
    GRASS = np.array([88., 95., 47.])
    def lush(a): hi = a.max(-1); t = (((hi - a.min(-1)) / np.maximum(hi, 1) - .36) / .22).clip(0, 1) * ((hi - 20) / 20).clip(0, 1); return (t * t * (3 - 2 * t))[..., None]
    def meadow(a, wide=0):
        w = lush(a); mean = (a * w).reshape(-1, 3).sum(0) / w.sum()
        if wide: low = lambda q: ndimage.gaussian_filter(q, (wide, wide, 0)); mean = (low(a * w) + mean * .02) / (low(w) + .02)      # the light and dark parts of the scan's lawn are evened out
        return a + (a * np.clip(GRASS / mean, .5, 4) - a) * w
    Image.fromarray(meadow(im, 45).clip(0, 255).astype(np.uint8)).save(path, quality=80)
    second = HERE + info['skins'][NAME + '1']['map']; Image.fromarray(meadow(np.asarray(Image.open(second).convert('RGB')).astype(np.float32), 18).clip(0, 255).astype(np.uint8)).save(second, quality=82)
    info['tint'] = [int(v) for v in meadow(np.array(info['tint'], float).reshape(64, 64, 3), 3).round().clip(0, 255).ravel()]

out = io.BytesIO()
def put(a):
    while out.tell() % 4: out.write(b'\0')
    at = out.tell(); out.write(a.tobytes()); return at, a.size
for i, q in enumerate(parts):
    get = lambda key, kind: np.frombuffer(data, kind, q[key][1], q[key][0]); had = q['position'][1] // 3
    more = np.concatenate(newP[i]) if newP[i] else np.zeros((0, 3)); norm = np.concatenate(newN[i]) if newN[i] else np.zeros((0, 3)); uv = np.concatenate(newUV[i]) if newUV[i] else np.zeros((0, 2))
    short = lambda v, top: (v / top * 32767).round().clip(-32767, 32767).astype('<i2').ravel()
    a, n = put(np.r_[get('position', '<i2'), short(more, q['position'][2])]); pos = [a, n, q['position'][2]]
    a, n = put(np.r_[get('normal', 'i1'), np.c_[(norm * 127).round(), np.zeros(len(norm))].astype('i1').ravel()]); nor = [a, n]
    a, n = put(np.r_[get('uv', '<i2'), short(uv, q['uv'][2])]); tex = [a, n, q['uv'][2]]
    a, n = put(np.r_[(faces[part[faces[:, 0]] == i] - first[i]).astype('<u4').ravel(), (np.array(added[i], int).reshape(-1) + had).astype('<u4')]); q.update(position=pos, normal=nor, uv=tex, index=[a, n])
open(HERE + NAME + '.bin', 'wb').write(out.getvalue()); json.dump(info, open(HERE + NAME + '.json', 'w'), separators=(',', ':'))
print('file', len(data) // 1024, '->', len(out.getvalue()) // 1024, 'KB')
# a few openings only show once their neighbours are closed
if 'again' not in sys.argv: subprocess.run([sys.executable, os.path.abspath(__file__), 'again'], check=True)
