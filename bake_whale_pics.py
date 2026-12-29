# The skin of the whale in bake_whale.mjs, shrunk for the page: models/src/*.glb -> models/whale_*.jpg. Needs Pillow.
import io, json, struct, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)) + '/models/'
b = open(HERE + 'src/humpback_whale_swimming.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n])
for i, name, size, q in ((0, 'skin', 2048, 86), (2, 'normal', 1024, 84)):
    v = g['bufferViews'][g['images'][i]['bufferView']]; o = 28 + n + v.get('byteOffset', 0)
    im = Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB').resize((size, size), Image.LANCZOS); f = HERE + 'whale_' + name + '.jpg'; im.save(f, quality=q); print(f, os.path.getsize(f) // 1024, 'KB')
