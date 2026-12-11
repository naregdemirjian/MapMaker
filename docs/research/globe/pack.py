"""Packs the globe's pictures for the app (D401): writes data/globe/ from the concept's prepared pictures.

    python3 docs/research/globe/pack.py <scratch folder>/prep <land.json> data/globe

The prepared pictures come from concept/fetch-data.sh and concept/prep.py; land.json (Natural Earth's 50m land and
lakes) from `node docs/research/globe/land-rings.ts <land.json>`. Needs numpy, scipy and Pillow.

What it writes (about 16 MB in all, against 75 MB as the concept kept them):
  earth-day-8k.webp      the Earth by day (Blue Marble NG), 8192 x 4096, WebP quality 90
  earth-night-8k.webp    the lights at night (Black Marble 2016): the red channel alone, grey (the picture's moonlit
                         land, blue, falls away), quality 85
  earth-clouds-8k.webp   the clouds (Solar System Scope), grey, quality 75
  earth-water-4k.png     where water is (Natural Earth's sea and lakes), 4096 x 2048, its edges smoothed
  moon-4k.webp           the Moon's colours (LRO), 4096 x 2048
  moon-heights-2k.bin    the Moon's heights (LOLA), 2048 x 1024: 'MHT1', width, height (int32), then rows of
                         int16 steps of 2 m, each row as differences from the one before along it, deflated
  stars-glow-2k.webp     the sky's smooth light (the Milky Way, the stars too faint to stand out), 2048 x 1024; its
                         light as log2 from 2^-16 to 1, a byte for each colour: v = 2^(16 b / 255 - 16)
  stars-points.bin       the stars that stand above it, each one point: 'STP2', count, width, height (int32), then
                         deflated: the gaps between the texels they stand in (uint32), where in its texel each stands
                         (a byte: sixteenths across, then down), and its light (three bytes, log2 from 2^-16 to 2^10)

The star map (NASA SVS Deep Star Maps 2020, linear light, 4096 x 2048) kept whole would take 20 MB even without loss.
Split, it takes under 3: the glow is smooth (a smaller picture is enough), and each star is kept as one point, its
light summed from the texels it was drawn over. The app draws the glow as a picture and each star as a point of
light where it is, so that stars stay sharp points however close the camera looks (D401).
"""
import io
import json
import os
import sys
import zlib

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

Image.MAX_IMAGE_PIXELS = None
src, land_json, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)


def save(img, name, **kw):
    path = os.path.join(out, name)
    img.save(path, **kw)
    print(name, round(os.path.getsize(path) / 1e6, 2), 'MB')


# ---- the Earth
day = Image.open(os.path.join(src, 'earth_day_8k.jpg')).convert('RGB')
save(day, 'earth-day-8k.webp', quality=90, method=6)
night = Image.open(os.path.join(src, 'earth_night_8k.jpg')).convert('RGB').getchannel('R')
save(night, 'earth-night-8k.webp', quality=85, method=6)
clouds = Image.open(os.path.join(src, 'earth_clouds_8k.jpg')).convert('L')
save(clouds, 'earth-clouds-8k.webp', quality=75, method=6)

# Where water is: drawn at twice the size, then each pixel the share of its four that is water.
W, H, K = 4096, 2048, 2
shapes = json.load(open(land_json))
mask = Image.new('L', (W * K, H * K), 255)
d = ImageDraw.Draw(mask)
xy = lambda ring: [((lon + 180) / 360 * W * K, (90 - lat) / 180 * H * K) for lon, lat in ring]
for poly in shapes['land']:
    d.polygon(xy(poly[0]), fill=0)
    for hole in poly[1:]:
        d.polygon(xy(hole), fill=255)
for poly in shapes['lakes']:
    d.polygon(xy(poly[0]), fill=255)
    for hole in poly[1:]:
        d.polygon(xy(hole), fill=0)
save(mask.resize((W, H), Image.BOX), 'earth-water-4k.png', optimize=True)

# ---- the Moon
save(Image.open(os.path.join(src, 'moon_4k.jpg')).convert('RGB'), 'moon-4k.webp', quality=90, method=6)
mh = np.fromfile(os.path.join(src, 'moon_h_2k.f32'), np.float32).reshape(1024, 2048)
steps = np.round(mh * 1000 / 2).astype(np.int32)                 # 2 m steps
diffs = np.diff(steps, axis=1, prepend=0).astype('<i2')
with open(os.path.join(out, 'moon-heights-2k.bin'), 'wb') as f:
    f.write(b'MHT1' + np.array([2048, 1024], '<i4').tobytes() + zlib.compress(diffs.tobytes(), 9))
print('moon-heights-2k.bin', round(os.path.getsize(os.path.join(out, 'moon-heights-2k.bin')) / 1e6, 2), 'MB')

# ---- the stars. Light in log2, a byte for each colour: the glow from 2^-16 to 1 (16 steps a doubling), the stars'
# light from 2^-16 to 2^10 (about 10 a doubling; a star's light is the sum of its texels').
SW, SH = 4096, 2048
LO, HI = -16.0, 10.0
rgb = np.fromfile(os.path.join(src, 'stars_4k.f16'), np.float16).astype(np.float32).reshape(SH, SW, 3)


def box(a, k):
    return a.reshape(a.shape[0] // k, k, a.shape[1] // k, k, *a.shape[2:]).mean(axis=(1, 3))


def enc(v, hi=0.0):
    return np.clip((np.log2(np.maximum(v, 2 ** LO)) - LO) * 255 / (hi - LO) + 0.5, 0, 255).astype(np.uint8)


# The sky's glow: the mean of each 8 x 8 block over the texels that are not stars, made smooth; a texel is a star's
# where it stands above 1.6 times the glow there, plus a little. Found again four times, as the glow falls once the
# stars' own light is left out of it.
star = np.zeros((SH, SW), bool)
for _ in range(4):
    w = (~star).astype(np.float32)
    den = box(w, 8)
    g = box(rgb * w[..., None], 8) / np.maximum(den, 1e-6)[..., None]
    empty = den < 1e-6
    if empty.any():
        gs = ndi.uniform_filter(np.where(empty[..., None], 0, g), (3, 3, 1), mode='wrap')
        ws = ndi.uniform_filter((~empty).astype(np.float32), 3, mode='wrap')
        g[empty] = (gs / np.maximum(ws, 1e-6)[..., None])[empty]
    gup = ndi.zoom(g, (8, 8, 1), order=1, mode='grid-wrap', grid_mode=True)
    star = ((rgb - 1.6 * gup - 0.004) > 0).any(axis=2)
glow = np.where(star[..., None], gup, rgb)
save(Image.fromarray(enc(box(glow, 2)), 'RGB'), 'stars-glow-2k.webp', quality=95, method=6)

# The stars: each texel of a star climbs to its brightest neighbour until it can go no higher; the texels that reach
# the same top (or the same flat top, where the picture is saturated) are one star. The climb reads the picture as it
# is: less the glow, a saturated top is no longer flat and a bright star broke in two (D401). Its light is their light
# above the glow, summed; its place their middle, weighted by that light (so that it can stand between texels).
ex = np.maximum(rgb - gup, 0) * star[..., None]
# Toward the poles a texel is narrow on the sky and a star is drawn across many in a row: there the climb reads each
# row through a box as wide as a texel is high on the sky, and looks as far along the row for a brighter neighbour, or
# the star breaks into a row of points (four times as many stars at 85 degrees as at the equator before, D401).
lum = rgb.sum(axis=2)
dec_row = (0.5 - (np.arange(SH) + 0.5) / SH) * np.pi
width = np.minimum(2 * np.round((1 / np.cos(dec_row) - 1) / 2).astype(np.int64) + 1, SW - 1)
for k in np.unique(width[width > 1]):
    rows = width == k
    lum[rows] = ndi.uniform_filter1d(lum[rows], int(k), axis=1, mode='wrap')
lum = np.where(star, lum, -1.0)
n = SW * SH
ids = np.arange(n).reshape(SH, SW)
best, up = lum.copy(), ids.copy()
reach = np.minimum(np.maximum(1, np.round(1 / np.cos(dec_row))), SW // 2).astype(np.int64)
for r in np.unique(reach):
    rows = np.flatnonzero(reach == r)
    b, u = best[rows], up[rows]
    for dy in (-1, 0, 1):
        src = np.clip(rows + dy, 0, SH - 1)
        near = np.where(((rows + dy >= 0) & (rows + dy < SH))[:, None], lum[src], -1.0)   # (none beyond the poles)
        for dx in range(-r, r + 1):
            if dy == 0 and dx == 0:
                continue
            sh = np.roll(near, -dx, axis=1)
            better = sh > b
            b[better], u[better] = sh[better], np.roll(ids[src], -dx, axis=1)[better]
    best[rows], up[rows] = b, u
up = up.ravel()
for _ in range(24):                                 # (each texel's way to the top, halved each round)
    up = up[up]
tops = (up == np.arange(n)) & star.ravel()
plateau, _ = ndi.label(tops.reshape(SH, SW), structure=np.ones((3, 3)))
key = plateau.ravel()[up]
sel = np.flatnonzero(star.ravel())
key = key[sel]
uniq, inv = np.unique(key, return_inverse=True)
m = len(uniq)
flux = np.stack([np.bincount(inv, ex.reshape(-1, 3)[sel, c], m) for c in range(3)], 1)
wt = np.maximum(flux.sum(1), 1e-12)
yy, xx = np.divmod(sel, SW)
root_x = np.zeros(m); root_x[inv] = xx                 # (a texel of each star, to measure across the seam from)
dxw = ((xx - root_x[inv] + SW / 2) % SW) - SW / 2
lw = ex.reshape(-1, 3)[sel].sum(1)
cx = (root_x + np.bincount(inv, lw * dxw, m) / wt + 0.5) % SW
cy = np.bincount(inv, lw * (yy + 0.5), m) / wt
order = np.lexsort((cx, np.floor(cy)))
cx, cy, flux = cx[order], cy[order], flux[order]
tx, ty = np.minimum(np.floor(cx), SW - 1).astype(np.int64), np.minimum(np.floor(cy), SH - 1).astype(np.int64)
at = ty * SW + tx
order = np.argsort(at, kind='stable')
at, cx, cy, flux, tx, ty = at[order], cx[order], cy[order], flux[order], tx[order], ty[order]
sub = (np.minimum(((cx - tx) * 16).astype(np.int64), 15) << 4 | np.minimum(((cy - ty) * 16).astype(np.int64), 15)).astype(np.uint8)
gaps = np.diff(np.concatenate([[0], at])).astype('<u4')
body = gaps.tobytes() + sub.tobytes() + enc(flux, HI).tobytes()
with open(os.path.join(out, 'stars-points.bin'), 'wb') as f:
    f.write(b'STP2' + np.array([m, SW, SH], '<i4').tobytes() + zlib.compress(body, 9))
print('stars-points.bin', round(os.path.getsize(os.path.join(out, 'stars-points.bin')) / 1e6, 2), 'MB,', m, 'stars;',
      'the light in stars', round(float(flux.sum() / (flux.sum() + glow.sum())) * 100, 1), '%')
