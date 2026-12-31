"""Sculpting with formulas, shared by bake_fighters.py: soft clay lumps are joined into one skin, thinned to few triangles and given joints."""
import numpy as np
from numba import njit
from skimage.measure import marching_cubes


class Clay:
    """A list of lumps. Each is joined to what is already there over a soft distance k; cut=True takes away instead."""

    def __init__(self):
        self.lumps = []

    def cone(self, a, b, ra, rb, k=.02, cut=False):
        self.lumps.append(('c', np.array(a, float), np.array(b, float), ra, rb, k, cut)); return self

    def ball(self, c, r, k=.02, turn=None, cut=False):
        """turn: degrees about x, y, z"""
        r = np.array([r] * 3 if np.isscalar(r) else r, float); m = np.eye(3)
        if turn is not None:
            for axis, deg in enumerate(turn):
                c_, s_ = np.cos(np.radians(deg)), np.sin(np.radians(deg)); q = np.eye(3); i, j = [(1, 2), (2, 0), (0, 1)][axis]; q[i, i] = q[j, j] = c_; q[i, j] = -s_; q[j, i] = s_; m = q @ m
        self.lumps.append(('b', np.array(c, float), r, m, None, k, cut)); return self

    def far(self, p):
        """how far each point is from the skin (inside is negative)"""
        d = np.full(len(p), 9.)
        for kind, a, b, u, v, k, cut in self.lumps:
            reach = (max(u, v) + np.linalg.norm(b - a) / 2 if kind == 'c' else b.max()) + k * 3 + .05
            mid = (a + b) / 2 if kind == 'c' else a; near = np.abs(p - mid).max(1) < reach + .03
            if not near.any(): continue
            q = p[near]
            if kind == 'c':
                ab = b - a; h = np.clip(((q - a) @ ab) / max(ab @ ab, 1e-12), 0, 1); e = np.linalg.norm(q - a - h[:, None] * ab, axis=1) - (u + (v - u) * h)
            else:
                w = (q - a) @ u; k0 = np.linalg.norm(w / b, axis=1); k1 = np.linalg.norm(w / (b * b), axis=1); e = np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -b.min())
            o = d[near]
            if cut: t = np.clip(.5 - .5 * (o + e) / k, 0, 1); d[near] = o * (1 - t) - e * t + k * t * (1 - t)
            else: t = np.clip(.5 + .5 * (o - e) / k, 0, 1); d[near] = o * (1 - t) + e * t - k * t * (1 - t)
        return d


def skin(far, low, high, step):
    """the surface where far() is zero, as points and triangles that face outwards"""
    low, high = np.array(low, float), np.array(high, float); n = np.ceil((high - low) / step).astype(int) + 1; ax = [low[i] + np.arange(n[i]) * step for i in range(3)]
    f = np.empty(n)
    for i, x in enumerate(ax[0]):
        y, z = np.meshgrid(ax[1], ax[2], indexing='ij'); f[i] = far(np.stack([np.full(y.size, x), y.ravel(), z.ravel()], 1)).reshape(y.shape)
    v, t, _, _ = marching_cubes(f, 0, spacing=(step,) * 3); v = v + low; g = slope(far, v, step * .5); w = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if (w * g[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    return v, t.astype(np.int64).copy()


def slope(far, p, e):
    g = np.stack([far(p + np.eye(3)[i] * e) - far(p - np.eye(3)[i] * e) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


@njit(cache=True, error_model='numpy')
def _join(v, t, e, order, start, ring):
    """takes away short edges that do not touch each other"""
    held = np.zeros(len(v), np.bool_); to = np.arange(len(v)); done = 0
    for i in order:
        a, b = e[i]
        if held[a] or held[b]: continue
        na = set(); nb = set(); shared = 0
        for k in range(start[a], start[a + 1]):
            for c in t[ring[k]]:
                if c != a and c != b: na.add(c)
        for k in range(start[b], start[b + 1]):
            for c in t[ring[k]]:
                if c != a and c != b: nb.add(c)
        for c in na:
            if c in nb: shared += 1
        if shared != 2 or len(na) + len(nb) - 4 > 9: continue          # exactly two shared neighbours, or the skin would tear
        ok = True; o = (v[a] + v[b]) * .5
        for w, u in ((a, b), (b, a)):
            for k in range(start[w], start[w + 1]):
                f = t[ring[k]]
                if f[0] == u or f[1] == u or f[2] == u: continue
                p = [v[f[0]], v[f[1]], v[f[2]]]; n0 = np.cross(p[1] - p[0], p[2] - p[0]); p[0 if f[0] == w else 1 if f[1] == w else 2] = o; n1 = np.cross(p[1] - p[0], p[2] - p[0])
                if (n0 * n1).sum() < .3 * np.sqrt((n0 * n0).sum() * (n1 * n1).sum()): ok = False; break
            if not ok: break
        if not ok: continue
        v[a] = o; to[b] = a; held[a] = held[b] = True; done += 1
        for c in na: held[c] = True
        for c in nb: held[c] = True
    return to, done


@njit(cache=True, error_model='numpy')
def _flip(v, t):
    """turns the shared edge of two thin triangles the better way"""
    side = {}; n = 0; touched = np.zeros(len(t), np.bool_)
    for f in range(len(t)):
        for k in range(3): side[(t[f, k], t[f, (k + 1) % 3])] = f * 3 + k
    for f in range(len(t)):
        for k in range(3):
            if touched[f]: break
            a, b, c = t[f, k], t[f, (k + 1) % 3], t[f, (k + 2) % 3]; o = side.get((b, a), -1)
            if o < 0 or touched[o // 3]: continue
            g = o // 3; d = t[g, (o % 3 + 2) % 3]
            if c == d or (c, d) in side or (d, c) in side: continue
            u, w = v[a] - v[c], v[b] - v[c]; x, y = v[a] - v[d], v[b] - v[d]; ang = np.arccos((u * w).sum() / np.sqrt((u * u).sum() * (w * w).sum())) + np.arccos((x * y).sum() / np.sqrt((x * x).sum() * (y * y).sum()))
            if not ang > 3.2: continue
            n0 = np.cross(v[b] - v[a], v[c] - v[a]) + np.cross(v[a] - v[b], v[d] - v[b]); n1 = np.cross(v[d] - v[a], v[c] - v[a]); n2 = np.cross(v[c] - v[b], v[d] - v[b]); l = np.sqrt((n0 * n0).sum())
            if (n0 * n1).sum() < .6 * l * np.sqrt((n1 * n1).sum()) or (n0 * n2).sum() < .6 * l * np.sqrt((n2 * n2).sum()): continue
            t[f] = np.array([a, d, c]); t[g] = np.array([b, c, d]); touched[f] = touched[g] = True; n += 1; side[(c, d)] = side[(d, c)] = 0
    return n


def even(far, v, t, size, times=26):
    """an even net of triangles over the same skin. size(points): how long an edge may be there"""
    v = v.copy()
    for step in range(times):
        e = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0); c = np.linalg.norm(v[e[:, 0]] - v[e[:, 1]], axis=1) / size((v[e[:, 0]] + v[e[:, 1]]) / 2); flat = t.ravel(); order = np.argsort(flat, kind='stable'); start = np.concatenate([[0], np.cumsum(np.bincount(flat, minlength=len(v)))]); lim = np.argsort(c); lim = lim[c[lim] < .78]
        to, done = _join(v, t, e, lim, start, order // 3); t = to[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; used, t = np.unique(t, return_inverse=True); v = v[used]; t = t.reshape(-1, 3).copy()
        for _ in range(3): _flip(v, t)
        e = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0); m = np.zeros_like(v); np.add.at(m, e[:, 0], v[e[:, 1]]); np.add.at(m, e[:, 1], v[e[:, 0]]); m = m / np.bincount(e.ravel(), minlength=len(v))[:, None] - v; n = slope(far, v, .0012); v += (m - n * (m * n).sum(1)[:, None]) * .5
        v -= slope(far, v, .0012) * np.clip(far(v), -.004, .004)[:, None]
    return v, t


def shade(far, v, n, reach=.08):
    """how open to the sky each place is: folds and creases are darker"""
    o = np.zeros(len(v)); w = 1.
    for i in range(1, 6): h = reach * i / 5; o += w * np.clip(h - far(v + n * h), 0, None) / h; w *= .75
    return np.clip(1 - o * .5, 0, 1)


def spread(t, w, times, much=.5, only=None):
    """lets the joints' pull run smoothly over the skin"""
    e = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0); cnt = np.bincount(e.ravel(), minlength=len(w))[:, None]
    for _ in range(times):
        s = np.zeros_like(w); np.add.at(s, e[:, 0], w[e[:, 1]]); np.add.at(s, e[:, 1], w[e[:, 0]]); m = w + (s / np.maximum(cnt, 1) - w) * much; w = m if only is None else np.where(only[:, None], m, w)
    return w


def four(w):
    """the four strongest joints of each point, as bytes that add up to 255"""
    j = np.argsort(-w, 1)[:, :4]; k = np.take_along_axis(w, j, 1); k = k / k.sum(1, keepdims=True); b = np.floor(k * 255 + .5).astype(int); b[:, 0] += 255 - b.sum(1); return j.astype(np.uint8), np.clip(b, 0, 255).astype(np.uint8)


ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


@njit(cache=True, error_model='numpy')
def _draw(p, n, c, t, W, H, img, zb):
    for f in range(len(t)):
        a, b, d = p[t[f, 0]], p[t[f, 1]], p[t[f, 2]]; ar = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
        if ar >= 0: continue
        for y in range(max(0, int(min(a[1], b[1], d[1]))), min(H, int(max(a[1], b[1], d[1])) + 2)):
            for x in range(max(0, int(min(a[0], b[0], d[0]))), min(W, int(max(a[0], b[0], d[0])) + 2)):
                u = ((b[0] - x) * (d[1] - y) - (b[1] - y) * (d[0] - x)) / ar; v = ((d[0] - x) * (a[1] - y) - (d[1] - y) * (a[0] - x)) / ar; w = 1 - u - v
                if u < 0 or v < 0 or w < 0: continue
                z = u * a[2] + v * b[2] + w * d[2]
                if z <= zb[y, x]: continue
                zb[y, x] = z; m = u * n[t[f, 0]] + v * n[t[f, 1]] + w * n[t[f, 2]]; l = max(0., (m[0] * -.4 + m[1] * .6 + m[2] * .68)) * .8 + .22; img[y, x] = (u * c[t[f, 0]] + v * c[t[f, 1]] + w * c[t[f, 2]]) * l


def look(name, v, n, c, t, views, size=520):
    """a plain picture to check the shape. views: (turn, tilt, zoom, centre)"""
    from PIL import Image
    out = []
    for a, b, zoom, mid in views:
        a, b = np.radians(a), np.radians(b); r = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]]); r = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]]) @ r; q = (v - np.array(mid)) @ r.T; m = n @ r.T; p = np.stack([size / 2 + q[:, 0] * zoom * size, size / 2 - q[:, 1] * zoom * size, q[:, 2]], 1); img = np.full((size, size, 3), .16); _draw(p, m, c, t, size, size, img, np.full((size, size), -9.)); out.append(img)
    Image.fromarray((np.clip(np.concatenate(out, 1), 0, 1) ** (1 / 1.6) * 255).astype(np.uint8)).save(name)
