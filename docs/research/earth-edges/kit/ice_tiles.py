"""The lasting ice as it is mapped, for the terrain view close in (D2000): pictures data/terrain/mapcolour/ice-<x>-<y>.webp, each 45 x 45
degrees, laid like the other colour tiles (none where there is no ice).
Each is grey, 2,048 wide: 4,096 rows of the ice's share (0 to 255; cells of 0.011 degrees of latitude, 1.2 km, by 0.022 of longitude),
and under it, 1,024 x 2,048 at the left, how bare the ice is (0 fresh snow, about 100 a glacier's bare grey ice in summer, 255 blue ice).
Both are the share of the land, not of the cell, and are carried on some 12 km over the sea (all round Antarctica as ice), so that no
ground shows between the ice and the water.
  share: the Randolph Glacier Inventory 7.0 (world_ice.py); Greenland's ice sheet (PROMICE-2022, polar_masks.py); south of 60 S all
         land and floating ice of the SCAR Antarctic Digital Database without its bare rock (polar_masks.py)
  bare:  Antarctica's blue ice (blue.py); in the north the ice below the height where a summer's melt takes all of the winter's
         snow (ELA below: rough, a faint tint only), from the heights of poles.py; a shelf that floats a touch (SHELF), to read beside the land's
Also writes <work>/ice-share.u8 and ice-bare.u8, the same on the cells of the far picture (8,192 x 4,096).
The land around is Natural Earth's (data/natural-earth/ne-10m.json).
usage: python3 -I ice_tiles.py <work folder> <out folder> <repository> [quality, 82]"""
import sys, os, json, time
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt
from pyproj import Transformer
w, out, repo = (a.rstrip('/') for a in sys.argv[1:4]); Q = int(sys.argv[4]) if len(sys.argv) > 4 else 82; SHELF = 0.1; FAR = 10; os.makedirs(out, exist_ok=True); t0 = time.time()
N, C = 17000, 400
code, rock, blue = (np.memmap(f'{w}/{f}.u8', dtype=np.uint8, mode='r', shape=(N, N)) for f in ('south', 'rock', 'blue'))
gj = json.load(open(w + '/green.json')); green = np.memmap(w + '/green.u8', dtype=np.uint8, mode='r', shape=(gj['h'], gj['w'])); rgi = np.memmap(w + '/rgi65.u8', dtype=np.uint8, mode='r', shape=(32768, 65536))
P = 2800; PT = np.tan(np.radians(15.5)); high = np.memmap(w + '/pole-n-land.i16', dtype='<i2', mode='r', shape=(P, P))
s3031 = Transformer.from_crs(4326, 3031, always_xy=True); s3413 = Transformer.from_crs(4326, 3413, always_xy=True)
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# Heights (m) of the line above which ice keeps some of its snow through a summer: longitude, latitude, height.
ELA = np.array([(-46, 61, 1250), (-48, 64, 1400), (-48, 67, 1500), (-49, 70, 1350), (-53, 73, 1250), (-60, 76, 1100), (-63, 79, 950), (-55, 81, 900), (-42, 82.5, 800), (-25, 80.5, 950), (-22, 78, 1100), (-25, 74, 1450), (-28, 70, 1300), (-36, 67, 1150), (-42, 63.5, 1100),
                (-18, 64.5, 1200), (-22, 66, 900), (16, 78, 450), (24, 79.7, 500), (55, 80.5, 250), (95, 80.5, 350), (100, 78.5, 500), (60, 76, 550), (-78, 82, 950), (-80, 79.5, 1050), (-92, 79.5, 800), (-82, 75, 900), (-72, 72, 1000), (-66, 67, 900),
                (7, 61.5, 1550), (14, 66.7, 1100), (20, 69.7, 1050), (-141, 60.3, 1000), (-150, 61, 1100), (-144, 62, 1900), (-150, 63, 1900), (-150, 68.5, 2000), (170, 62, 1500), (66, 67.5, 1000)], dtype=np.float64)
def ela(lo, la):                                      # the points' heights, the nearest counting most
    a, b = np.radians(ELA[:, 0]), np.radians(ELA[:, 1]); v = np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], 1)
    x, y = np.radians(lo), np.radians(la); u = np.stack([np.cos(y) * np.cos(x), np.cos(y) * np.sin(x), np.sin(y)], -1); d = np.arccos(np.clip(u @ v.T, -1, 1)) + 0.02; g = d ** -3; return (g @ ELA[:, 2]) / g.sum(-1)
def at(a, x, y, x0, y1, ok): i = np.floor((x - x0) / C).astype(np.int64); j = np.floor((y1 - y) / C).astype(np.int64); k = ok & (i >= 0) & (j >= 0) & (i < a.shape[1]) & (j < a.shape[0]); o = np.zeros(x.shape, dtype=np.float32); o[k] = a[j[k], i[k]]; return o
def lands():                                          # Natural Earth's land, its rings in degrees with their boxes
    f = json.load(open(repo + '/data/natural-earth/ne-10m.json')); q = f['quantum']; o = []
    for item in f['layers']['land']['items']:
        rings = [np.cumsum(np.array(r, dtype=np.float64).reshape(-1, 2), axis=0) * q for r in item]; o.append((rings[0].min(0), rings[0].max(0), rings))
    return o
LAND = lands()
def landmask(west, north, n):                         # n x n cells of a tile of 45 x 45 degrees: is it land?
    im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im); k = n / 45
    for lo, hi, rings in LAND:
        if hi[0] < west or lo[0] > west + 45 or hi[1] < north - 45 or lo[1] > north: continue
        for i, r in enumerate(rings): d.polygon([((x - west) * k - 0.5, (north - y) * k - 0.5) for x, y in r], fill=0 if i else 255)
    return np.asarray(im) > 0
farS, farB = np.zeros((4096, 8192), dtype=np.uint8), np.zeros((4096, 8192), dtype=np.uint8); total = 0
for ty in range(4):
    north = 90 - 45 * ty
    for tx in range(8):
        west = -180 + 45 * tx; L = landmask(west, north, 8192); known = np.zeros((4096, 2048), dtype=np.float32); r = rgi[8192 * ty:8192 * (ty + 1), 8192 * tx:8192 * (tx + 1)]; share = np.zeros((4096, 2048), dtype=np.float32); bare = np.zeros((4096, 2048), dtype=np.float32)
        for a in range(0, 4096, 512):
            g = np.asarray(r[2 * a:2 * a + 1024]) > 0; cells = lambda q: q.reshape(512, 2, 2048, 4).mean(axis=(1, 3)).astype(np.float32); s = cells(g); land = cells(g | L[2 * a:2 * a + 1024]); la0 = north - (a + 256) * 45 / 4096; b = np.zeros_like(s); la_lo, la_hi = north - (a + 512) * 45 / 4096, north - a * 45 / 4096
            def mean(f, qx, qy):
                t = 0
                for j in range(qy):
                    for i in range(qx):
                        LO, LA = np.meshgrid(west + (np.arange(2048) + (i + 0.5) / qx) * 45 / 2048, north - (a + np.arange(512) + (j + 0.5) / qy) * 45 / 4096); t = t + f(LO, np.clip(LA, -89.9999, 89.9999))
                return t / (qx * qy)
            if ty == 0 and la_hi > 59 and west < -10 and west + 45 > -75:
                s = np.maximum(s, mean(lambda LO, LA: at(green, *s3413.transform(LO, LA), gj['x0'], gj['y1'], (LA > 59) & (LO > -76) & (LO < -8)) / 255, 3, 3))
            if ty == 3 and la_lo < -60:
                def south(LO, LA):
                    x, y = s3031.transform(LO, LA); ok = LA < -60; k = at(code, x, y, -N * C / 2, N * C / 2, ok) > 0; R = at(rock, x, y, -N * C / 2, N * C / 2, ok) / 255; B = at(blue, x, y, -N * C / 2, N * C / 2, ok) / 255
                    R = np.where(LA < -82.6, R * (1 - B), R)                         # (the far south's rock outlines are older and rough: blue ice stays ice)
                    return np.stack([np.where(k, 1 - R, 0), np.where(k, np.maximum(B, SHELF * (at(code, x, y, -N * C / 2, N * C / 2, ok) >= 2)), 0), k, LA < -60])
                m = mean(south, 3, 3); land = land * (1 - m[3]) + m[2]; s = np.maximum(s, m[0]); b = m[1] / np.maximum(m[2], 0.05)
            if ty == 0 and la_hi > 59 and s.max() > 0:
                LO, LA = np.meshgrid(west + (np.arange(2048) + 0.5) * 45 / 2048, north - (a + np.arange(512) + 0.5) * 45 / 4096); k = (s > 0) & (LA > 59)
                lo, la = LO[k], LA[k]; q = np.tan(np.radians(90 - la) / 2) / PT; u, v = (1 + q * np.sin(np.radians(lo))) * P / 2 - 0.5, (1 - q * np.cos(np.radians(lo))) * P / 2 - 0.5; i, j = np.clip(u.astype(int), 0, P - 2), np.clip(v.astype(int), 0, P - 2); fx, fy = u - i, v - j
                h = (high[j, i] * (1 - fx) + high[j, i + 1] * fx) * (1 - fy) + (high[j + 1, i] * (1 - fx) + high[j + 1, i + 1] * fx) * fy
                e = np.concatenate([ela(lo[c:c + 200000], la[c:c + 200000]) for c in range(0, len(lo), 200000)]) if len(lo) else np.zeros(0); b[k] = 0.4 * (1 - ss(h, e - 350, e + 100))
            share[a:a + 512], bare[a:a + 512], known[a:a + 512] = np.minimum(1, s / np.maximum(land, np.maximum(s, 0.02))), b, np.maximum(land, s)
        far, (fj, fi) = distance_transform_edt(known < 0.05, return_indices=True); south = (north - (np.arange(4096) + 0.5) * 45 / 4096 < -60)[:, None]
        share = np.where(far <= FAR, share[fj, fi], np.where(south, 1, 0)); bare = np.where(far <= FAR, bare[fj, fi], 0)   # (over the sea: as the nearest land)
        S8 = np.round(np.clip(share, 0, 1) * 255).astype(np.uint8); half = lambda a, y, x: a.reshape(a.shape[0] // y, y, a.shape[1] // x, x).mean(axis=(1, 3))
        wb = half(bare * np.maximum(share, 0.01), 2, 2) / half(np.maximum(share, 0.01), 2, 2); B8 = np.round(np.clip(wb, 0, 1) * 255).astype(np.uint8)
        farS[1024 * ty:1024 * (ty + 1), 1024 * tx:1024 * (tx + 1)] = np.round(half(share, 4, 2) * 255); farB[1024 * ty:1024 * (ty + 1), 1024 * tx:1024 * (tx + 1)] = np.round(half(wb, 2, 1) * 255)
        im = np.zeros((6144, 2048), dtype=np.uint8); im[:4096] = S8; im[4096:, :1024] = B8; f = f'{out}/ice-{tx}-{ty}.webp'
        if S8.max() == 0: print(tx, ty, 'no ice'); continue
        Image.fromarray(im).save(f, 'WEBP', quality=Q, method=6); total += os.path.getsize(f); print(tx, ty, os.path.getsize(f) // 1024, 'kB', round(time.time() - t0), 's', flush=True)
farS.tofile(w + '/ice-share.u8'); farB.tofile(w + '/ice-bare.u8'); print('bytes', total)
