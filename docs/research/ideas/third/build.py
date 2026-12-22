"""Plan mode's page to try, in one file (D662): the software photographed (layers.mjs), its map live.
   python3 build.py <folder> [out.html]      the folder: what layers.mjs made (room.png, story.png, dark, light, lines .png, ids.bin, map.json)"""
import base64, io, json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
HERE, SRC = Path(__file__).parent, Path(sys.argv[1]); OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / 'try-it.html'
def uri(im, kind, **k):
    f = io.BytesIO(); im.save(f, kind, **k); return f"data:image/{kind.lower()};base64," + base64.b64encode(f.getvalue()).decode()

m = json.loads((SRC / 'map.json').read_text()); W, H = m['count']['w'], m['count']['H']; FREE = 254
dark, light = (np.asarray(Image.open(SRC / f'{n}.png').convert('RGB')).astype(np.float32) for n in ('dark', 'light'))
ids = np.fromfile(SRC / 'ids.bin', np.uint8).reshape(H, W).copy(); k = (light - dark).mean(2) / 255; strength = float(np.median(k[(ids > 0) & (ids < 255)])); k = np.clip(k / strength, 0, 1); k[ids == 0] = 0
lines = np.asarray(Image.open(SRC / 'lines.png').convert('RGBA'))[..., 3].copy()
for _ in range(6):                                                                         # (a pixel between two colours: the nearest country's)
    if not (ids == 255).any(): break
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        near = np.roll(ids, (dy, dx), (0, 1)); take = (ids == 255) & (near != 255) & (near != 0); ids[take] = near[take]
ids[ids == 255] = 0
y, x = np.ogrid[:H, :W]; hole = (x - 1833) ** 2 + (y - 650) ** 2 < 30 ** 2                # (a small round hole the example has in one country, closed)
ids[hole] = ids[650, 1780]; k[hole] = 1; lines[hole] = 0; ring = (x - 1833) ** 2 + (y - 650) ** 2 < 24 ** 2; dark[ring] = dark[700, 1833]
# Land of no country: the ground that is not the sea's blue (rivers on it count as land).
g = dark; land = (ids == 0) & ~((g[..., 2] > g[..., 1] * 1.18) & (g[..., 0] < 45)); ids[land] = FREE
f = Image.fromarray(((ids == FREE) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(9)); ids[(ids == FREE) & (np.asarray(f) == 0)] = 0   # (not the thin fringe along coasts)
keep = {i + 1: e for i, e in enumerate(m['lands']) if (ids == i + 1).any()}; size = 1602
seen = {l['id']: l for l in m['labels'] if l['x'] < size + 40} | {l['id']: l for l in m['narrow']}   # (names where the window has them; under the lists, where a wider one has them)
lands = {i: {'n': e['name'], 'c': e['color'], 'x': 0, 'y': 0, 's': 0, 'l': [e['name']]} for i, e in keep.items()}
for i, e in keep.items():
    l = seen.get(e['id'])
    if l: lands[i].update(x=round(l['x'], 1), y=round(l['y'], 1), s=round(l['size'], 2), l=l['lines'])
data = {'strength': round(strength, 4), 'lands': lands, 'cities': [[round(c['x'], 1), round(c['y'], 1)] for c in m['cities'] if c['x'] < size],
        # The border of the example note: along the Amu Darya, from the steppe to the mountains.
        'example': [[781, 430], [800, 423], [822, 416], [846, 421], [868, 442], [892, 474], [922, 498], [956, 520], [994, 541], [1030, 556], [1064, 566]],
        'ground': uri(Image.fromarray(dark.clip(0, 255).astype(np.uint8)), 'WEBP', quality=82, method=6), 'layers': uri(Image.fromarray(np.dstack([ids, np.round(k * 255).astype(np.uint8), lines])), 'PNG', optimize=True)}
for n in ('room', 'story'):
    if (SRC / f'{n}.png').exists():
        im = np.asarray(Image.open(SRC / f'{n}.png').convert('RGB')).copy()
        if n == 'room': im[142:2012, 646:3202] = 25                                        # (the map itself is drawn live)
        data[n] = uri(Image.fromarray(im), 'WEBP', quality=90, method=6)
fonts = ''.join(f"@font-face{{font-family:Inter;font-weight:{w};src:url(data:font/woff2;base64,{base64.b64encode((HERE.parents[3] / f'data/fonts/inter-latin-{w}-normal.woff2').read_bytes()).decode()}) format('woff2')}}\n" for w in (400, 600))
page = (HERE / 'page.html').read_text()
for a, b in (('/*FONTS*/', fonts), ('/*DATA*/', json.dumps(data, separators=(',', ':'), ensure_ascii=False)), ('/*CODE*/', (HERE / 'plan.js').read_text())): page = page.replace(a, b, 1)
OUT.write_text(page); print(OUT, round(OUT.stat().st_size / 1e6, 2), 'MB', {n: round(len(v) / 1e6, 2) for n, v in data.items() if isinstance(v, str)}, 'strength', data['strength'], 'lands', len(lands))
