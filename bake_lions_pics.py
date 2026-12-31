# The coats of the lions in bake_lions.mjs, shrunk for the page. Run: python bake_lions_pics.py [folder of the .glb files]. Needs Pillow.
import io, json, os, struct, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)) + '/models/'
FROM = sys.argv[1] + '/' if len(sys.argv) > 1 else HERE + 'src/'


def picture(file, i):
    b = open(FROM + file + '.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); v = g['bufferViews'][g['images'][i]['bufferView']]; o = 28 + n + v.get('byteOffset', 0)
    return Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB')


for name, file, i, size, quality in [('lion', 'lion_male', 0, 1024, 86), ('lion_normal', 'lion_male', 2, 1024, 78), ('lioness', 'lioness', 0, 1536, 84)]:
    out = HERE + 'lions_' + name + '.jpg'; picture(file, i).resize((size, size), Image.LANCZOS).save(out, quality=quality); print(name, os.path.getsize(out) // 1024, 'KB')
