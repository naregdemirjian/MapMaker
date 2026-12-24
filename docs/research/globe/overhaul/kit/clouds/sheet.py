# The made-up weather over the real Earth's ground, beside the app's own Earth and NASA's photographs (as the trial's
# sheet, D1060): python3 -I sheet.py <cloud picture .rgba of bake.mjs> <folder for the photographs> <out.jpg> [flat]
# (flat: the picture itself as well, unrolled: thickness, and the kinds in colour.)
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS = None
SRC, EPIC, OUT = sys.argv[1:4]; note = json.load(open(SRC + '.json')); W, H = note['width'], note['height']; d = np.pi / 180
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../../..'))
px = np.frombuffer(open(SRC, 'rb').read(), np.uint8).reshape(H, W, 4); cloud = px[..., 0].astype(np.float32) / 255
def read(v, p):
    h, w = v.shape[:2]; x = (np.arctan2(p[..., 1], p[..., 0]) / (2 * np.pi) + .5) * w - .5; y = (.5 - np.arcsin(np.clip(p[..., 2], -1, 1)) / np.pi) * h - .5; i, j = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32); fx, fy = (x - i)[..., None].astype(np.float32), (y - j)[..., None].astype(np.float32); a, b = np.clip(j, 0, h - 1), np.clip(j + 1, 0, h - 1)
    return (v[a, i % w] * (1 - fx) + v[a, (i + 1) % w] * fx) * (1 - fy) + (v[b, i % w] * (1 - fx) + v[b, (i + 1) % w] * fx) * fy
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4); srgb = lambda x: np.where(x <= .0031308, 12.92 * x, 1.055 * np.clip(x, 0, 1) ** (1 / 2.4) - .055)
GW = 4096; pic = lambda n, m: np.asarray(Image.open(f'{ROOT}/data/globe/{n}').convert(m).resize((GW, GW // 2), Image.LANCZOS), dtype=np.float32) / 255
ground = lin(pic('earth-day-8k.webp', 'RGB')) * 1.6
def globe(c, la, lo, N):
    y, x = np.meshgrid(1 - (np.arange(N) + .5) * 2 / N, -1 + (np.arange(N) + .5) * 2 / N, indexing='ij'); r2 = x * x + y * y; z = np.sqrt(np.clip(1 - r2, 0, 1)); a, b = la * d, lo * d; f = z * np.cos(a) - y * np.sin(a)
    p = np.stack([f * np.cos(b) - x * np.sin(b), f * np.sin(b) + x * np.cos(b), z * np.sin(a) + y * np.cos(a)], -1); k = np.clip(read(c[..., None], p), 0, 1)
    col = read(ground, p) * (1 - k) + np.array([.86, .88, .9]) * k; l = np.clip(z * .95 + x * .075 + y * .045, 0, 1)[..., None]; out = (col + np.array([.09, .153, .288]) * (1 - z)[..., None] ** 2.2 + np.array([.018, .035, .075])) * l; out[r2 > 1] = 0
    return Image.fromarray((srgb(out) * 255).clip(0, 255).astype(np.uint8))
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)
except OSError: font = ImageFont.load_default()
N = int(os.environ.get('N', 660)); views = [(0, 20, '20151022100451', 'Africa'), (0, -170, '20151022224113', 'the Pacific'), (8, -45, '20160417150053', 'the Atlantic'), (15, 170, '20160417003633', 'the north Pacific')]
only = os.environ.get('VIEWS'); views = [views[int(i)] for i in only.split(',')] if only else views
real = np.clip((pic('earth-clouds-8k.webp', 'L') - .06) * 1.15, 0, 1); os.makedirs(EPIC, exist_ok=True)
rows = [('made up', cloud), ("the app's own Earth", real), ('photograph (NASA EPIC)', None)]
if os.environ.get('ROWS'): rows = [rows[int(i)] for i in os.environ['ROWS'].split(',')]
sheet = Image.new('RGB', (len(views) * (N + 6), len(rows) * (N + 24)), (20, 20, 20)); dr = ImageDraw.Draw(sheet)
for i, (la, lo, e, name) in enumerate(views):
    f = f'{EPIC}/{e}.jpg'
    if not os.path.exists(f): subprocess.run(['curl', '-s', '-f', '-m', '60', '-o', f, f'https://epic.gsfc.nasa.gov/archive/natural/{e[:4]}/{e[4:6]}/{e[6:8]}/jpg/epic_1b_{e}.jpg'])
    for r, (text, c) in enumerate(rows):
        if c is None:
            ph = Image.open(f).convert('RGB') if os.path.exists(f) else Image.new('RGB', (100, 100)); w, h = ph.size; k = .8 * min(w, h); im = ph.crop((int(w / 2 - k / 2), int(h / 2 - k / 2), int(w / 2 + k / 2), int(h / 2 + k / 2))).resize((N, N), Image.LANCZOS)
        else: im = globe(c, la, lo, N)
        sheet.paste(im, (i * (N + 6), r * (N + 24))); dr.text((i * (N + 6) + 4, r * (N + 24) + N + 3), f'{text}, {name}', fill=(230, 230, 230), font=font)
sheet.save(OUT, quality=88)
if len(sys.argv) > 4:
    kind = px[..., 1].astype(np.float32) / 255; c = cloud[..., None]
    hue = np.stack([1 - np.abs(2 * kind - 1), np.clip(2 * kind - 1, 0, 1), np.clip(1 - 2 * kind, 0, 1)], -1)   # blue: sheets; red: heaps; green: decks
    flat = np.concatenate([np.repeat(c, 3, 2), .15 + .85 * hue * np.sqrt(c)], 0); im = Image.fromarray((flat * 255).astype(np.uint8)); im.thumbnail((2000, 2000)); im.save(OUT.replace('.jpg', '-flat.jpg'), quality=88)
w = np.cos(np.radians(90 - (np.arange(H) + .5) * 180 / H))[:, None] * np.ones((1, W))
print('cover asked %.1f %%, drawn %.1f %%; thicker than a twentieth %.1f %% of the globe (the Earth\'s picture: 58.9), than a half %.1f %% (16); mean %.3f (0.195)' % (100 * note['asked'], 100 * note['drawn'], 100 * ((cloud > .05) * w).sum() / w.sum(), 100 * ((cloud > .5) * w).sum() / w.sum(), (cloud * w).sum() / w.sum()))
