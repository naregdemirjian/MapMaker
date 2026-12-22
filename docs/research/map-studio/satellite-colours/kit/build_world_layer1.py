# Step 2 (D4003): the whole Earth's layer 1 on the grid of the shipped picture (8,192 x 4,096, 4.9 km), from the grids of
# step1_layer1.py, as plain bytes for scripts/build-mapcolour-earth.ts (which colours them by the app's own rule):
#   <scratch>/l1/world8192/<field>.u8   plants (density, 0 to 255), the kinds of land (shares), ice; bare.rgb (the bare ground's tone)
# Water is filled in from the land around (the sea takes the nearest land's values).
#   python3 -I build_world_layer1.py <scratch folder>
import sys, os
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image, ImageDraw
import shapefile
W = sys.argv[1].rstrip('/'); OUT = W + '/l1/world8192/'; os.makedirs(OUT, exist_ok=True)
TW, TH = 8192, 4096
GROUPS = dict(rain=[2], conif=[1, 3], mixed=[4, 5], woodsav=[8], sav=[9], shrub=[6, 7], grass=[10], wet=[11], crop=[12], mosaic=[14], town=[13], barren=[16])
ss = lambda a, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((a - lo) / (hi - lo), 0, 1))
def half(a): return a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, *a.shape[2:]).mean(axis=(1, 3)).astype(np.float32)
def blur(x, s):
    n = int(s / 3)
    if n < 2: return gaussian_filter(x, s, mode=('nearest', 'wrap'))
    hh, ww = -(-x.shape[0] // n) * n, -(-x.shape[1] // n) * n; xp = np.pad(x, ((0, hh - x.shape[0]), (0, ww - x.shape[1])), mode='edge')
    small = gaussian_filter(xp.reshape(hh // n, n, ww // n, n).mean(axis=(1, 3)), s / n, mode='nearest')
    rr, cc = np.meshgrid((np.arange(x.shape[0]) + 0.5) / n - 0.5, (np.arange(x.shape[1]) + 0.5) / n - 0.5, indexing='ij')
    return map_coordinates(small, [rr, cc], order=1, mode='nearest')
def filled(a, w, s=0.6):   # smoothed a little; where nothing counts, from further and further around
    out = None; cover = None
    for sig in (s, 4, 16, 64, 256):
        num, den = blur(a * w, sig), blur(w, sig); v = num / np.maximum(den, 1e-6); t = np.clip(den / (0.3 if sig == s else 0.02), 0, 1)
        if out is None: out, cover = v * t, t
        else: out, cover = out + (1 - cover) * t * v, cover + (1 - cover) * t
    return out / np.maximum(cover, 1e-6)
def to_target(a):          # from a grid of the whole Earth to the picture's cells
    ppd = a.shape[1] / 360; lat = 90 - (np.arange(TH) + 0.5) * 180 / TH; lon = -180 + (np.arange(TW) + 0.5) * 360 / TW
    rr, cc = np.meshgrid((90 - lat) * ppd - 0.5, (lon + 180) * ppd - 0.5, indexing='ij')
    return map_coordinates(a, [rr, cc], order=1, mode='grid-wrap')
def save(name, a): np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8).tofile(OUT + name); print(name, round(float(a.mean()), 3))

world = np.load(W + '/l1/world.npz'); kind = world['kind5']                      # 20,480 x 10,240
water = kind >= 17; landw = half((~water).astype(np.float32)) + 1e-4            # 10,240 x 5,120
F = {}
for key, codes in GROUPS.items():
    F[key] = filled(half(np.isin(kind, codes).astype(np.float32)), landw); save(key + '.u8', to_target(F[key]))
# lasting ice: the land cover's, and Natural Earth's glaciated areas (small glaciers the 500 m cells miss)
ice = half((kind == 15).astype(np.float32))
im = Image.new('L', (10240, 5120), 0); d = ImageDraw.Draw(im)
for shp in shapefile.Reader(W + '/ref/ne-ice/ne_10m_glaciated_areas.shp').shapes():
    pts = shp.points; parts = list(shp.parts) + [len(pts)]
    for i in range(len(parts) - 1):
        ring = [((x + 180) / 360 * 10240, (90 - y) / 180 * 5120) for x, y in pts[parts[i]:parts[i + 1]]]
        if len(ring) > 2: d.polygon(ring, fill=255)
glac = np.asarray(im, dtype=np.float32) / 255
# (D4008) where ice may count: within some 25 km of mapped glaciers, or in the far north and south (the second build's gate)
save('glnear.u8', to_target(np.maximum(ss(gaussian_filter(glac, 5.0 * 10240 / 8192, mode=('nearest', 'wrap')), 0.01, 0.08), ss(np.abs(90 - (np.arange(5120) + 0.5) * 180 / 5120), 78, 84)[:, None] * np.ones((1, 10240), dtype=np.float32))))
save('ice.u8', to_target(gaussian_filter(np.maximum(ice, glac), 0.6))); save('icecover.u8', to_target(gaussian_filter(ice, 0.6)))
# plants: the three greenest months; water, wet ground and their banks not counted; farmland smoothed wider
pl = world['plants']; bad = gaussian_filter(np.maximum(half(water.astype(np.float32)), half((kind == 11).astype(np.float32))), 1.0)
ok = (~np.isnan(pl)).astype(np.float32) * (1 - ss(bad, 0.08, 0.3)) + 1e-5; pl = np.nan_to_num(pl)
p1 = filled(pl, ok, 0.6); p3 = blur(pl * ok, 2.0) / np.maximum(blur(ok, 2.0), 1e-6); t = ss(F['crop'] + F['town'], 0.2, 0.7)
save('plants.u8', to_target(np.clip((p1 + (p3 - p1) * t - 0.12) / 0.62, 0, 1)))
# (D4007) the year's mean greenness as a share of the green season's (year_green.py makes l1/year.npy), calm over farmland
if os.path.exists(W + '/l1/year.npy'):
    yr = np.load(W + '/l1/year.npy'); oky = (~np.isnan(yr)).astype(np.float32) * (1 - ss(bad, 0.08, 0.3)) + 1e-5
    save('year.u8', to_target(filled(np.nan_to_num(yr), oky, 2.5)))
del world, kind, F
# the bare ground's tone
b = half(np.load(W + '/l1/bare.npy', mmap_mode='r')[:, :, :].astype(np.float32) / 255)       # 10,800 x 5,400
lum = 0.2126 * b[..., 0] + 0.7152 * b[..., 1] + 0.0722 * b[..., 2]; exg = (2 * b[..., 1] - b[..., 0] - b[..., 2]) / np.maximum(b.sum(axis=2), 0.05)
bw = (b[..., 2] > b[..., 0] * 1.12) & (b[..., 2] > b[..., 1] * 0.9) & (lum < 0.4)
wb = ((~bw) * ss(lum, 0.1, 0.22) * (1 - ss(exg, 0.0, 0.07)) * (1 - ss(b.min(axis=2), 0.72, 0.85)) + 1e-4).astype(np.float32)
rgb = np.stack([to_target(filled(b[..., c], wb, 0.7)) for c in range(3)], axis=-1)
np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8).tofile(OUT + 'bare.rgb'); print('bare.rgb')
