"""Sculpts the body of the people on the sand of the Roman arena: one strong man, with his joints. Writes models/fighters.bin and .json. python bake_fighters.py"""
import json, os, sys
import numpy as np
from bake_sculpt import Clay, skin, slope, even, shade, spread, four, ease, look

HERE = os.path.dirname(os.path.abspath(__file__))
unit = lambda v: np.array(v, float) / np.linalg.norm(v)

# ---- a man, one unit tall, looking along +z with his left hand at +x, arms half raised. One side is made and mirrored.
S = np.array([.108, .806, -.006]); LEAN = np.radians(45)          # the shoulder, and how far the arm stands out
E = S + [.006, -.178, -.002]; W = E + [0, -.148, .006]            # elbow and wrist of an arm that hangs down
J, K, N = np.array([.052, .525, -.002]), np.array([.056, .287, .004]), np.array([.058, .05, -.014])
TURN = np.array([[np.cos(LEAN), -np.sin(LEAN), 0], [np.sin(LEAN), np.cos(LEAN), 0], [0, 0, 1]])
out = lambda p: S + (np.asarray(p, float) - S) @ TURN.T           # from the hanging arm to the raised one
back = lambda p: S + (np.asarray(p, float) - S) @ TURN


def trunk():
    c = Clay()
    c.ball((0, .715, -.004), (.102, .12, .068)).ball((0, .625, .002), (.079, .1, .051), .03).ball((0, .55, -.004), (.079, .055, .054), .03)
    c.cone((0, .80, -.012), (.09, .806, -.012), .036, .03, .02)
    c.ball((.047, .742, .044), (.054, .037, .026), .012, (0, 18, -8)).ball((.084, .765, .02), (.034, .03, .03), .02)
    c.ball((.082, .70, -.022), (.03, .09, .042), .02, (0, 0, -8)).ball((.055, .765, -.052), (.042, .046, .02), .014, (0, 0, 20))
    c.cone((.012, .868, -.02), (.085, .822, -.022), .02, .02, .018).cone((.021, .55, -.041), (.024, .73, -.050), .021, .019, .02)
    for i, (y, w) in enumerate([(.678, .021), (.644, .0205), (.611, .0195)]): c.ball((.0215, y, .0505 - i * .0012), (w, .0165, .0115), .009)
    c.ball((.02, .566, .037), (.021, .034, .014), .012)
    c.ball((.066, .598, .004), (.027, .06, .043), .02).ball((.074, .672, .026), (.016, .03, .024), .02)
    c.ball((.046, .512, -.04), (.049, .052, .043), .014).ball((0, .495, .022), (.03, .03, .026), .02)
    c.cone((0, .80, -.014), (0, .88, -.004), .037, .035, .02).cone((.01, .818, .022), (.034, .882, -.006), .009, .009, .01).ball((0, .848, .028), (.008, .01, .008), .008)
    return c


def head():
    c = Clay(); c.ball((0, .947, -.01), (.0435, .053, .056), .01).ball((0, .906, .012), (.0335, .036, .034), .02).ball((0, .916, .027), (.0265, .03, .022), .014).ball((0, .8805, .035), (.0145, .0105, .012), .012)
    c.cone((.028, .888, .008), (.036, .912, -.012), .012, .012, .012).ball((.0245, .919, .031), (.0125, .0095, .0125), .012).ball((0, .957, .033), (.033, .022, .0145), .012)
    c.ball((.0165, .9345, .0545), (.0105, .0065, .0085), .006, cut=True).cone((.004, .9465, .045), (.0255, .9455, .0355), .0048, .005, .006).ball((.0165, .9335, .0372), .0092, .0015)
    c.cone((.0095, .9382, .0438), (.0235, .9372, .0402), .002, .002, .0025).cone((.0095, .9292, .0436), (.023, .9298, .0398), .002, .002, .003)
    c.cone((0, .946, .0465), (0, .9185, .0585), .0042, .0062, .007).ball((.0062, .9155, .0525), (.0046, .0042, .0058), .004).ball((0, .9012, .0465), (.013, .0034, .0052), .004).ball((0, .8945, .0455), (.0108, .0038, .0052), .004)
    c.ball((.0455, .9265, -.009), (.0062, .0165, .0105), .003, (0, 24, 0))
    return c


def arm():
    c = Clay(); a = lambda x, y, z: S + [x, y, z]; e = lambda x, y, z: E + [x, y, z]; w = lambda x, y, z: W + [x, y, z]
    c.ball(a(.008, -.024, 0), (.041, .056, .045), .02).cone(a(.003, -.02, 0), E, .032, .0235, .02).ball(a(.002, -.104, .0145), (.0235, .046, .0225), .01).ball(a(.007, -.088, -.0145), (.0245, .054, .0225), .01)
    c.ball(e(0, 0, -.012), (.013, .014, .013), .01).cone(E, W, .025, .0158, .015).ball(e(.009, -.034, .005), (.018, .046, .021), .012).ball(e(-.008, -.045, -.002), (.017, .045, .018), .012)
    c.ball(w(0, -.031, 0), (.0125, .03, .0215), .012)
    for i in range(4):
        z, k = .0175 - i * .0118, [.98, 1.03, 1, .9][i]; p = [w(.007, -.05, z), w(.003, -.0665 * k, z), w(-.0145, -.0665 * k, z), w(-.0185, -.05, z)]
        for u, v, r in [(0, 1, .0078), (1, 2, .0074), (2, 3, .0066)]: c.cone(p[u], p[v], r * k, r * k * .95, .0022)
    c.cone(w(-.004, -.012, .017), w(-.010, -.034, .0275), .010, .0085, .008).cone(w(-.010, -.034, .0275), w(-.0215, -.0535, .02), .008, .0066, .003)
    return c


def leg():
    c = Clay(); c.cone(J + [.001, -.02, 0], K, .053, .034, .024).ball((.067, .405, .021), (.036, .085, .034), .016).ball((.041, .325, .024), (.02, .036, .019), .012).ball((.079, .335, .014), (.018, .046, .022), .012).ball((.055, .40, -.026), (.036, .09, .03), .016)
    c.ball((.056, .289, .0295), (.0175, .021, .0125), .01).cone(K, N, .0305, .0175, .016).ball((.066, .212, -.021), (.0255, .058, .027), .012).ball((.047, .204, -.018), (.022, .053, .025), .012).cone((.056, .262, .022), (.056, .09, .004), .011, .008, .012)
    c.ball((.0425, .056, -.012), .0085, .008).ball((.0745, .05, -.016), .0085, .008)
    c.ball((.058, .021, -.026), (.02, .022, .021), .012).cone((.058, .036, .0), (.061, .017, .062), .0205, .0135, .014).ball((.063, .0135, .058), (.0275, .0135, .024), .01)
    for i in range(5): x, z, r = .0415 + .0108 * i, .076 - .0045 * i, [.0098, .0074, .0068, .0062, .0056][i]; c.cone((x, r, z), (x + .001 * i, r * .85, z + .0215 - i * .0022), r, r * .85, .004)
    return c


TRUNK, HEAD, ARM, LEG = trunk(), head(), arm(), leg()
join = lambda a, b, k: (lambda t: a * (1 - t) + b * t - k * t * (1 - t))(np.clip(.5 + .5 * (a - b) / k, 0, 1))


def man_far(p):
    q = p.copy(); q[:, 0] = np.abs(q[:, 0]); d = join(TRUNK.far(q), HEAD.far(q), .012); d = join(d, LEG.far(q), .014); return np.maximum(join(d, ARM.far(back(q)), .022), .0012 - q[:, 1])


BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavR', 'armR', 'foreR', 'handR', 'clavL', 'armL', 'foreL', 'handL', 'legR', 'shinR', 'footR', 'legL', 'shinL', 'footL']
PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17]
_m = lambda p: [-p[0], p[1], p[2]]
AT = [(0, .54, 0), (0, .60, -.008), (0, .68, -.012), (0, .825, -.014), (0, .872, -.006), None, None, None, None, (.022, .81, -.004), S, out(E), out(W), None, None, None, J, K, N]
for a, b in [(5, 9), (6, 10), (7, 11), (8, 12), (13, 16), (14, 17), (15, 18)]: AT[a] = _m(AT[b])


def man_weights(v, t):
    w = np.zeros((len(v), len(BONES))); x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; q = v.copy(); q[:, 0] = x; h = back(q); da, dl, dt = ARM.far(h), LEG.far(q), np.minimum(TRUNK.far(q), HEAD.far(q)); left = ease(-.006, .006, v[:, 0])
    up = ease(-.03, .05, ((q - S) @ TURN @ [0, -1, 0])) * ease(.03, .004, da); low = ease(E[1] + .022, E[1] - .022, h[:, 1]); hand = ease(W[1] + .012, W[1] - .012, h[:, 1])
    th = ease(.548, .47, y - .35 * np.clip(z, -.05, .05) * 0 + .12 * np.clip(-z - .02, 0, 1)) * (1 - up) * ease(.0, .014, .02 + x - ease(.50, .56, y) * .02); th = np.where(y > .6, 0, th); shin = ease(K[1] + .03, K[1] - .03, y); foot = ease(N[1] + .016, N[1] - .012, y)
    clav = ease(.02, .085, x) * ease(.73, .80, y) * (y < .87); a = ease(.555, .605, y); b = ease(.63, .70, y); nk = ease(.815, .848, y) * ease(.075, .045, x); hd = ease(.866, .892, y + .25 * (z + .01))
    rest = (1 - up) * (1 - th); w[:, 0] = rest * (1 - a); w[:, 1] = rest * a * (1 - b); top = rest * a * b * (1 - nk); w[:, 2] = top * (1 - clav * .75); w[:, 3] = rest * a * b * nk * (1 - hd); w[:, 4] = rest * a * b * nk * hd
    for o, s in [(5, 1 - left), (9, left)]: w[:, o] = top * clav * .75 * s; w[:, o + 1] = up * (1 - low) * s; w[:, o + 2] = up * low * (1 - hand) * s; w[:, o + 3] = up * low * hand * s
    for o, s in [(13, 1 - left), (16, left)]: w[:, o] = th * (1 - shin) * s; w[:, o + 1] = th * shin * (1 - foot) * s; w[:, o + 2] = th * shin * foot * s
    w /= w.sum(1, keepdims=True); hard = (y > .875) | (up * hand > .98) | (y < .04); return spread(t, w, 3, .5, ~hard)


def man_parts(step=.0038):
    v, t = skin(man_far, (-.47, -.008, -.1), (.47, 1.012, .125), step)
    def size(p): x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; s = np.full(len(p), .0165); s = np.minimum(s, np.where((y > .55) & (y < .8) & (z > 0) & (x < .12), .0125, 1)); s = np.minimum(s, np.where((x > .3) & (y < .62), .0078, 1)); s = np.minimum(s, np.where(y < .05, .0095, 1)); return np.minimum(s, np.where((y > .872) & (z > .012), .0052, np.where((y > .905) & (y < .95) & (x > .034) & (z < .005) & (z > -.024), .0058, np.where(y > .86, .0105, 1))))
    v, t = even(man_far, v, t, size); n = slope(man_far, v, .0016); a = shade(man_far, v, n, .05); return v, n, t, np.repeat(a[:, None], 3, 1) * [.8, .6, .45]


def save():
    chunks, size, out = [], 0, {}

    def push(a):
        nonlocal size
        b = a.tobytes(); o = size; b += b'\0' * (-len(b) % 4); chunks.append(b); size += len(b); return [o, int(a.size)]

    def body(v, n, t, c, w, bones, parent, at):
        top = float(np.abs(v).max()); j, k = four(w); c4 = np.round(np.sqrt(np.clip(c, 0, 1)) * 255).astype(np.uint8)
        return {'bones': bones, 'parent': parent, 'at': [[round(float(q), 5) for q in p] for p in at], 'position': push(np.round(v / top * 32767).astype(np.int16)) + [top], 'normal': push(np.round(n * 127).astype(np.int8)), 'color': push(c4), 'joint': push(j), 'weight': push(k), 'index': push(t.astype(np.uint16 if len(v) < 65536 else np.uint32))}
    v, n, t, c = man_parts(); a = c[:, 0] / .8; out['man'] = body(v, n, t, np.repeat(a[:, None], 3, 1), man_weights(v, t), BONES, PARENT, AT)
    open(HERE + '/models/fighters.bin', 'wb').write(b''.join(chunks)); json.dump(out, open(HERE + '/models/fighters.json', 'w')); print(size, {k: (q['position'][1] // 3, q['index'][1] // 3) for k, q in out.items()})


if __name__ == '__main__': save()
