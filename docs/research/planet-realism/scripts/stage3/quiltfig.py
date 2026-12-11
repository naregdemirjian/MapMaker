# (D351) Picture for quilt.py's proof: the Earth as photographed, the planet as it is, the planet with the pattern, at
# three places (PLACES='lon,lat,km;...').   quiltfig.py <scratch> <out.jpg> "title=folder" ...
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFont
S, out = sys.argv[1], sys.argv[2]; dirs = sys.argv[3:]; W, H = 4096, 2048
earth = np.asarray(Image.open('/home/user/MapMaker/data/terrain/earth-photo-4096.webp').convert('RGB'))
def planet(d):
    a = np.fromfile(d + '/planet-base-colour.rgba', dtype=np.uint8).reshape(H, W, 4)[..., :3].copy(); h = np.fromfile(d + '/planet-base-heights.i16', dtype='<i2').reshape(H, W)
    sea = h <= 0; t = np.clip(-h[sea] / 4000.0, 0, 1)[:, None]; a[sea] = (np.array([38, 70, 110]) * (1 - t) + np.array([10, 22, 48]) * t).astype(np.uint8)
    return a
imgs = [('The Earth, photographed', earth)] + [(d.split('=')[0], planet(d.split('=')[1])) for d in dirs]
def crop(a, lon, lat, km, size):
    px = int(km / 9.77); cx = int((lon + 180) / 360 * W); cy = int((90 - lat) / 180 * H)
    c = np.take(a, np.arange(cx - px // 2, cx + px // 2) % W, axis=1)[max(0, cy - px // 2):cy + px // 2]
    return Image.fromarray(c).resize((size, size), Image.LANCZOS if px > size else Image.NEAREST)
places = {'The Earth, photographed': [(22, 5, 5000), (100, 38, 2000), (-62, -8, 2000)]}
import os
pp = [tuple(map(float, p.split(','))) for p in os.environ.get('PLACES', '-52,26,5000;-60,-28,2000;-150,30,2000').split(';')]
size = 560; pad = 8; font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
sheet = Image.new('RGB', (len(imgs) * (size + pad) + pad, 3 * (size + pad) + pad + 40), 'white'); dr = ImageDraw.Draw(sheet)
for k, (name, a) in enumerate(imgs):
    dr.text((pad + k * (size + pad), 8), name, fill='black', font=font)
    for r, p in enumerate(places.get(name, pp)):
        sheet.paste(crop(a, *p, size), (pad + k * (size + pad), 40 + r * (size + pad)))
sheet.save(out, quality=90)
