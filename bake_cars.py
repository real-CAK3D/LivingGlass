"""Takes the everyday cars out of models/city.* into a small file of their own, so that a home street does not have to load a city's skyscrapers. Run after bake_city."""
import json, os
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models', '')
rig, data, out, still = json.load(open(HERE + 'city.json')), open(HERE + 'city.bin', 'rb').read(), bytearray(), {}
for name in ('sedan', 'suv', 'minivan', 'hatchback', 'wagon', 'pickup'):
    parts = []
    for p in rig['still'][name]['parts']:
        q = {'mat': p['mat']}
        for k, size in (('position', 2), ('normal', 1), ('uv', 2), ('index', 4)):
            at, n = p[k][:2]
            out += bytes(-len(out) % 4)
            q[k] = [len(out), n, *p[k][2:]]
            out += data[at:at + n * size]
        parts.append(q)
    still[name] = {'size': rig['still'][name]['size'], 'parts': parts}
open(HERE + 'cars.bin', 'wb').write(out)
json.dump({'still': still, 'moving': {}}, open(HERE + 'cars.json', 'w'), separators=(',', ':'))
print(len(out) // 1024, 'KB', {k: v['parts'][0]['index'][1] // 3 for k, v in still.items()})
