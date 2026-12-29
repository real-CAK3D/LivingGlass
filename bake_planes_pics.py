# Paint for the aircraft in bake_planes.mjs: models/src/*.glb -> models/fly_*.jpg. The company markings are taken off.
# fly_X.jpg is the picture; fly_X_paint.jpg is white where the owner's own colour goes. Needs Pillow and numpy.
import io, json, struct, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)) + '/models/'
def images(file):
    b = open(HERE + 'src/' + file + '.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n])
    def get(t, size=2048):
        v = g['bufferViews'][g['images'][g['textures'][t]['source']]['bufferView']]; o = 28 + n + v.get('byteOffset', 0); return np.asarray(Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB').resize((size, size), Image.LANCZOS)).astype(float)
    return get
def area(size, shapes, but=()):
    im = Image.new('L', (size, size)); d = ImageDraw.Draw(im)
    for on, l in ((255, shapes), (0, but)):
        for s in l: (d.rectangle if len(s) == 2 else d.polygon)([(x * size, y * size) for x, y in s], fill=on)
    return np.asarray(im) > 0
R = lambda x0, y0, x1, y1: [(x0, y0), (x1, y1)]
def save(name, rgb, paint, small):
    paint = np.asarray(Image.fromarray((np.clip(paint, 0, 1) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(7))) / 255   # a little over the edge, so no pale line shows
    for n, a, s, q in ((name, rgb, rgb.shape[0], 86), (name + '_paint', np.repeat(paint[..., None] * 255., 3, 2), small, 84)):
        f = HERE + 'fly_' + n + '.jpg'; Image.fromarray(np.clip(a, 0, 255).astype('uint8')).resize((s, s), Image.LANCZOS).save(f, quality=q); print(f[len(HERE):], os.path.getsize(f) // 1024, 'KB')
def sheet(tiles):                                                    # up to four pictures on one sheet, each 1024
    out = np.zeros((2048, 2048, 3)); mask = np.zeros((2048, 2048))
    for i, (a, m) in enumerate(tiles): y, x = i // 2 * 1024, i % 2 * 1024; out[y:y + 1024, x:x + 1024] = a.reshape(1024, 2, 1024, 2, 3).mean((1, 3)); mask[y:y + 1024, x:x + 1024] = m.reshape(1024, 2, 1024, 2).mean((1, 3))
    return out, mask
# the airliner: white, dark windows, grey belly, and the tail in the airline's colour
a = images('a320-200_with_cockpit_ver_viii')(0, 4096); S = 4096; r, g, b = a[..., 0], a[..., 1], a[..., 2]
navy = (r < 100) & (b > r + 15); grey = (abs(r - g) < 6) & (abs(g - b) < 6) & (r < 175)
words = area(S, [R(.0, .54, .059, .76), R(.268, .54, .335, .76), R(.055, .78, .09, .803), R(.25, .78, .28, .803), R(.105, .81, .132, .842), R(.204, .81, .232, .842), R(.355, .72, .385, .757), R(.47, .72, .505, .757), R(.055, .545, .12, .595)])
glass = area(S, [R(.05, .235, .11, .545), R(.05, .597, .11, .796), R(.235, .235, .285, .545), R(.235, .597, .285, .796), R(.35, .09, .375, .401), R(.35, .455, .38, .662), R(.473, .09, .505, .401), R(.473, .455, .505, .662), R(.386, .733, .475, .79), R(.095, .84, .13, .9), R(.205, .84, .24, .9)])
shade = (a @ [.3, .59, .11]) / 230 * 240; shade[(navy | (r < 90)) & words] = 240; shade[grey] = 236; shade[grey & glass & ~words] = 26
paint = navy & ~words; badge = area(S, [R(.515, .0, .612, .47)]) & ~grey; paint |= badge; shade[paint] = 250
save('jet', np.stack([shade, shade, shade * 1.01], 2).reshape(2048, 2, 2048, 2, 3).mean((1, 3)), paint.reshape(2048, 2, 2048, 2).mean((1, 3)), 1024)
# the small plane: its blue becomes any colour
p = images('plane'); tiles = []
for t in (3, 9, 15):
    a = p(t); blue = np.clip((a[..., 2] - a[..., 0] - 45) / 40, 0, 1); s = np.clip(a.max(2) / 160 * 235, 0, 255); tiles.append((a * (1 - blue[..., None]) + s[..., None] * blue[..., None], blue))
save('prop', *sheet(tiles), 1024)
# the helicopter: its yellow and red become any colour, lettering, flags and badges painted over
h = images('ec_135'); Y = np.array([232., 210, 0])
def heli(t, fill, but=(), flags=()):
    a = h(t); a[area(2048, flags)] = Y; f = area(2048, fill, but); a[f & ~((a[..., 0] > 150) & (a[..., 2] < 60) & (a[..., 1] > 130))] = Y; a[(a[..., 2] > 100) & (a[..., 0] < 60)] = Y
    m = np.clip((a[..., 0] - a[..., 2] - 25) / 40, 0, 1); s = a[..., 0] / 232 * 240; g = a @ [.3, .59, .11]; return np.where(m > 0, s, g)[..., None].repeat(3, 2), m
back = heli(6, [R(.072, .128, .11, .168), R(.698, .567, .737, .608), R(.708, .198, .748, .243), R(.402, .343, .443, .39), R(.708, .26, .762, .292), R(.39, .412, .442, .44)], flags=[[(.084, .312), (.332, .312), (.222, .464), (.003, .472)], [(.475, .754), (.727, .754), (.822, .916), (.584, .907)]])
outer = heli(15, [[(.56, .055), (.62, .055), (.75, .14), (.89, .19), (.885, .28), (.85, .335), (.77, .325), (.7, .285), (.6, .225), (.555, .19)], [(.55, .72), (.66, .69), (.7, .655), (.79, .6), (.83, .595), (.905, .69), (.83, .77), (.7, .82), (.62, .86), (.55, .8)],
    R(.23, .1, .345, .19), R(.34, 0, .386, .092), R(.384, 0, .432, .058), R(.388, .126, .492, .163), R(.41, .16, .47, .2), R(.23, .735, .345, .82), R(.34, .832, .386, .921), R(.384, .862, .432, .925), R(.41, .73, .47, .785), R(.388, .781, .492, .801), R(.512, .323, .612, .346), R(.512, .578, .612, .601), R(.53, .402, .642, .432), R(.532, .493, .642, .523)],
    [R(.66, .25, .693, .28), R(.705, .291, .77, .331), R(.66, .65, .693, .68), R(.705, .598, .77, .637)])
rot = h(0); save('heli', *sheet([(rot, np.zeros((2048, 2048))), back, outer]), 1024)
