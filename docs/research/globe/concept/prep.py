"""Turns the downloaded pictures (fetch-data.sh) into the textures the globe concept loads.

    python prep.py <scratch folder>

Writes <scratch folder>/prep/: the Earth by day and by night (8192 x 4096), the Moon's colours (4096 x 2048) and
heights (km, float32, 2048 x 1024), and the star map (half floats, RGB, 4096 x 2048). Needs numpy, Pillow,
tifffile and OpenEXR.
"""
import os
import sys

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
src = sys.argv[1]
out = os.path.join(src, 'prep')
os.makedirs(out, exist_ok=True)


def stitch(kind, ext):
    big = Image.new('RGB', (20 * 512, 10 * 512))
    for row in range(10):
        for col in range(20):
            tile = Image.open(os.path.join(src, 'tiles', kind, f'{row}_{col}.{ext}')).convert('RGB')
            big.paste(tile, (col * 512, row * 512))
    return big.resize((8192, 4096), Image.LANCZOS)


day = os.path.join(out, 'earth_day_8k.jpg')
if not os.path.exists(day):
    stitch('day', 'jpeg').save(day, quality=94)
night = os.path.join(out, 'earth_night_8k.jpg')
if not os.path.exists(night):
    stitch('night', 'png').save(night, quality=94)

clouds = os.path.join(out, 'earth_clouds_8k.jpg')
if not os.path.exists(clouds):
    os.link(os.path.join(src, 'earth_clouds_8k.jpg'), clouds)

import tifffile  # noqa: E402

moon = os.path.join(out, 'moon_4k.jpg')
if not os.path.exists(moon):
    a = tifffile.imread(os.path.join(src, 'lroc_color_poles_4k.tif'))
    if a.dtype != np.uint8:
        a = (a.astype(np.float32) / a.max() * 255).astype(np.uint8)
    Image.fromarray(a[..., :3]).save(moon, quality=94)

mh = os.path.join(out, 'moon_h_2k.f32')
if not os.path.exists(mh):
    h = tifffile.imread(os.path.join(src, 'ldem_16.tif')).astype(np.float32)   # km against 1737.4 km
    print('moon heights', h.shape, float(h.min()), float(h.max()))
    img = Image.fromarray(h, mode='F').resize((2048, 1024), Image.BOX)
    np.asarray(img, dtype=np.float32).tofile(mh)

stars = os.path.join(out, 'stars_4k.f16')
if not os.path.exists(stars):
    import OpenEXR
    with OpenEXR.File(os.path.join(src, 'starmap_2020_4k.exr')) as f:
        ch = f.channels()
        print('star map channels', list(ch.keys()))
        if 'RGB' in ch:
            rgb = ch['RGB'].pixels.astype(np.float32)
        else:
            rgb = np.stack([ch[c].pixels.astype(np.float32) for c in 'RGB'], axis=-1)
    print('stars', rgb.shape, float(rgb.max()), 'mean', float(rgb.mean()), 'p99.9', float(np.percentile(rgb, 99.9)))
    rgb.astype(np.float16).tofile(stars)

for name in sorted(os.listdir(out)):
    print(name, os.path.getsize(os.path.join(out, name)))

# Sharper pictures of a few places (level 6 tiles, 4.5 degrees each): one picture per place, and its box in degrees.
import json  # noqa: E402
import re  # noqa: E402
boxes = {}
ddir = os.path.join(src, 'detail')
for name in sorted(os.listdir(ddir)) if os.path.isdir(ddir) else []:
    r0, r1, c0, c1 = map(int, re.search(r'rows (\d+)-(\d+), columns (\d+)-(\d+)', open(os.path.join(ddir, name, 'box.txt')).read()).groups())
    files = os.listdir(os.path.join(ddir, name))
    ext = 'png' if any(f.endswith('.png') for f in files) else 'jpeg'
    big = Image.new('RGB', ((c1 - c0 + 1) * 512, (r1 - r0 + 1) * 512))
    for r in range(r0, r1 + 1):
        for c in range(c0, c1 + 1):
            big.paste(Image.open(os.path.join(ddir, name, f'{r}_{c}.{ext}')).convert('RGB'), ((c - c0) * 512, (r - r0) * 512))
    big.save(os.path.join(out, f'detail_{name}.jpg'), quality=93)
    boxes[name] = {'west': c0 * 4.5 - 180, 'east': (c1 + 1) * 4.5 - 180, 'north': 90 - r0 * 4.5, 'south': 90 - (r1 + 1) * 4.5, 'night': ext == 'png', 'size': big.size}
    print('detail', name, boxes[name])
json.dump(boxes, open(os.path.join(out, 'detail.json'), 'w'), indent=1)
