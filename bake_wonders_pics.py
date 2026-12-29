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
M = 'pyramid_of_menkaure_giza_pyramid_complex_egypt'
with ThreadPoolExecutor(3) as p:
    for r in p.map(one, [('kukulcan_pyramid', 0, 'kukulcan_map', 3072, 84), (M, 0, 'menkaure_map', 2048, 84), (M, 1, 'menkaure_normal', 2048, 80)]): print(*r)
