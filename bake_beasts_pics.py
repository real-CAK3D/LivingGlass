# The skins of the animals in bake_beasts.mjs, shrunk for the page: models/src/*.glb -> models/beast_*. Needs Pillow.
import io, json, struct, os, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)) + '/models/'
def images(file):
    b = open(HERE + 'src/' + file + '.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n])
    def get(t):
        v = g['bufferViews'][g['images'][g['textures'][t]['source']]['bufferView']]; o = 28 + n + v.get('byteOffset', 0); return Image.open(io.BytesIO(b[o:o + v['byteLength']]))
    return get
def save(im, name, size, q=84):
    im = im.convert('RGBA' if name.endswith('webp') else 'RGB').resize((size, size), Image.LANCZOS); im.save(HERE + 'beast_' + name, quality=q); print(name, os.path.getsize(HERE + 'beast_' + name) // 1024, 'KB')
if sys.argv[1:] == ['moose']: m = images('moose_-_realistic_3d_model_demo_free'); save(m(1), 'moose1.jpg', 2048, 86); save(m(0), 'moose0.jpg', 512); sys.exit()
e = images('african_elephant_bull_-_rigged__animated'); save(e(0), 'elephant0.jpg', 2048); save(e(2), 'elephant0_normal.jpg', 2048, 80); save(e(3), 'elephant1.jpg', 256)
g = images('reticulated_giraffe_-_rigged__animated'); save(g(0), 'giraffe0.jpg', 2048); save(g(2), 'giraffe0_normal.jpg', 1024, 80); save(g(3), 'giraffe1.jpg', 256); save(g(4), 'giraffe2.webp', 512)
z = images('zebra__animation'); save(z(0), 'zebra0.jpg', 1024, 88)
