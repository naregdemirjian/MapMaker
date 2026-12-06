# (D350) Pictures from space for the too-high land: each row a world's whole picture (as s3.ts writes it; the Earth's
# photograph for a .webp) and two places of it.   highfig.py <out.jpg> "title=folder@lon,lat,km;lon,lat,km" ...
import numpy as np, sys, os
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; W, H = 4096, 2048
rows = [(a.split('=')[0], a.split('=')[1].split('@')[0], [tuple(map(float, p.split(','))) for p in a.split('@')[1].split(';')]) for a in sys.argv[2:]]
def planet(d):
    if d.endswith('.webp'): return np.asarray(Image.open(d).convert('RGB'))
    a = np.fromfile(d + '/planet-base-colour.rgba', dtype=np.uint8).reshape(H, W, 4)[..., :3].copy(); h = np.fromfile(d + '/planet-base-heights.i16', dtype='<i2').reshape(H, W)
    sea = h <= 0; t = np.clip(-h[sea] / 4000.0, 0, 1)[:, None]; a[sea] = (np.array([38, 70, 110]) * (1 - t) + np.array([10, 22, 48]) * t).astype(np.uint8)
    return a
def crop(a, lon, lat, km, size):
    px = int(km / 9.77); cx = int((lon + 180) / 360 * W); cy = int((90 - lat) / 180 * H)
    c = np.take(a, np.arange(cx - px // 2, cx + px // 2) % W, axis=1)[max(0, cy - px // 2):cy + px // 2]
    return Image.fromarray(c).resize((size, size), Image.LANCZOS)
size = 520; pad = 8; font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
ww = 2 * size; sheet = Image.new('RGB', (pad + ww + pad + 2 * (size + pad), len(rows) * (size + pad + 34) + pad), 'white'); dr = ImageDraw.Draw(sheet)
for r, (name, d, places) in enumerate(rows):
    y = pad + r * (size + pad + 34); a = planet(d)
    dr.text((pad, y), name, fill='black', font=font)
    sheet.paste(Image.fromarray(a).resize((ww, size), Image.LANCZOS), (pad, y + 30))
    for k, p in enumerate(places):
        sheet.paste(crop(a, *p, size), (pad + ww + pad + k * (size + pad), y + 30))
sheet.save(out, quality=90)
