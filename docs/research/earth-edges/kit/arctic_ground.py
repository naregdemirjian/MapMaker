"""The Arctic's bare ground as it is in high summer (D2000). NASA's Blue Marble, which the satellite colours take the ground's tone from,
shows the high Arctic white under snow in every month, so its ground there was a guess from a few half-snowy cells: a cold grey. Here the
66 summer days of fetch-arctic-days.sh are laid together (of each place's days the darker ones, a tenth to a quarter from the darkest: no cloud,
no late snow, no cloud's shadow), brought to Blue Marble's own tones by a straight line a colour (fitted where both see the ground), and
written on the cells of the far picture's northern 680 rows (90 to 60.1 N):
  <work>/arctic-ground.rgb   the ground's tone, green places left out and filled from around, as the finished map's own ground is
  <work>/arctic-ground.u8    how far to take it: wholly on Greenland, Iceland, Canada's islands and barren grounds and everywhere from 73 N;
                             on the mainland, finished before, not below 68 N
usage: python3 -I arctic_ground.py <the days' folder> <l1 folder> <work folder>"""
import sys, glob
import numpy as np
from PIL import Image
from pyproj import Transformer
from scipy.ndimage import map_coordinates, gaussian_filter
Image.MAX_IMAGE_PIXELS = None
days, l1, w = (a.rstrip('/') for a in sys.argv[1:4]); F = sorted(glob.glob(days + '/*.jpg')); N = 3200; ROWS = 680
A = np.zeros((len(F), N, N, 3), dtype=np.uint8)
for i, f in enumerate(F): A[i] = np.asarray(Image.open(f).convert('RGB'))
out = np.zeros((N, N, 3), dtype=np.float32)
for r in range(0, N, 200):
    x = A[:, r:r + 200].astype(np.float32); lum = x @ np.array([.2126, .7152, .0722], dtype=np.float32); lum = np.where(lum < 6, 999, lum); n = (lum < 999).sum(0); o = np.argsort(lum, axis=0)
    a, b = np.floor(n * 0.10).astype(int), np.maximum(np.ceil(n * 0.25), 1).astype(int); rank = np.arange(len(F))[:, None, None]; k = (rank >= a) & (rank < np.maximum(b, a + 1))
    s = np.take_along_axis(x, o[..., None], axis=0); out[r:r + 200] = (s * k[..., None]).sum(0) / np.maximum(k.sum(0), 1)[..., None]
del A
lat = 90 - (np.arange(ROWS) + 0.5) * 180 / 4096; lon = -180 + (np.arange(8192) + 0.5) * 360 / 8192; LO, LA = np.meshgrid(lon, lat); X, Y = Transformer.from_crs(4326, 3413, always_xy=True).transform(LO, LA)
px, py = (X + 3200000) / 2000 - 0.5, (3200000 - Y) / 2000 - 0.5; M = np.stack([map_coordinates(out[..., c], [py, px], order=1, mode='constant', cval=0) for c in range(3)], -1)
ice = np.fromfile(w + '/ice-share.u8', dtype=np.uint8, count=ROWS * 8192).reshape(ROWS, 8192) / 255.0; B = np.fromfile(l1 + '/l1/world8192/bare.rgb', dtype=np.uint8, count=ROWS * 8192 * 3).reshape(ROWS, 8192, 3).astype(np.float32)
clear = np.zeros((ROWS, 8192), dtype=np.float32); land = np.zeros_like(clear); h = round(ROWS * 10800 / 4096)
for m in (7, 8):                                      # where Blue Marble itself sees ground in July and August
    a = np.asarray(Image.open(l1 + f'/ref/bmng12/{m:02d}.jpg').convert('RGB').crop((0, 0, 21600, h + 4))).astype(np.float32); mn = a.min(2); sea = (a[..., 2] > a[..., 0] * 1.12) & (a.mean(2) < 100); ok = (~sea & (mn < 110)).astype(np.float32)
    f = lambda q: map_coordinates(gaussian_filter(q, 1.0), [np.repeat(((np.arange(ROWS) + 0.5) * 10800 / 4096 - 0.5)[:, None], 8192, 1), np.repeat(((np.arange(8192) + 0.5) * 21600 / 8192 - 0.5)[None], ROWS, 0)], order=1, mode='nearest')
    clear += f(ok) / 2; land += f((~sea).astype(np.float32)) / 2
part = gaussian_filter(clear, 3) / np.maximum(gaussian_filter(land, 3), 0.02)
mm = M.min(2); warm = M[..., 0] > M[..., 2] * 0.98; good = (mm < 120) & (M.mean(2) > 25) & warm & (land > 0.95) & (ice < 0.02)
plants = np.fromfile(l1 + '/l1/world8192/plants.u8', dtype=np.uint8, count=ROWS * 8192).reshape(ROWS, 8192) / 255.0; green = (2 * M[..., 1] - M[..., 0] - M[..., 2]) / np.maximum(M.sum(2), 1)
fit = good & (part > 0.85) & (LA > 61.5) & (plants < 0.3) & (green < 0.02);   # (bare ground only: where plants grow the finished map keeps the soil's tone)
print('cells to fit', int(fit.sum()), 'mean day', M[fit].mean(0).round(), 'mean tone', B[fit].mean(0).round())
G = np.zeros_like(M)
for c in range(3):
    x, y = M[fit][:, c], B[fit][:, c]; sl = np.std(y) / np.std(x); ic = y.mean() - sl * x.mean(); G[..., c] = x_ = M[..., c] * sl + ic; print('RGB'[c], 'tone = %.2f x day + %.1f' % (sl, ic), 'correlation %.2f' % np.corrcoef(x, y)[0, 1])
def filled(v, k):                                     # where no ground was seen: from around
    o = None; cov = None
    for s in (1.0, 3, 10, 40, 160):
        d = gaussian_filter(k, s, mode=('nearest', 'wrap')); q = gaussian_filter(v * k, s, mode=('nearest', 'wrap')) / np.maximum(d, 1e-6); t = np.clip(d / (0.3 if s == 1.0 else 0.03), 0, 1)
        o, cov = (q * t, t) if o is None else (o + (1 - cov) * t * q, cov + (1 - cov) * t)
    return o / np.maximum(cov, 1e-6)
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
g = (good * (1 - ss(green, 0.0, 0.05)) * (1 - ss(mm, 95, 120))).astype(np.float32) + 1e-6; G = np.stack([filled(np.clip(G[..., c], 0, 255), g) for c in range(3)], -1)
main = ss(LA, 68, 73); green_land = ss(LO, -75, -72) * (1 - ss(LO, -12, -9)); arctic = ss(LO, -128, -120) * (1 - ss(LO, -66, -62)) * ss(LA, 61.5 + 6 * (1 - ss(LO, -120, -108)), 64.5 + 6 * (1 - ss(LO, -120, -108)))
use = np.maximum(main, np.maximum(green_land, arctic)); np.round(np.clip(G, 0, 255)).astype(np.uint8).tofile(w + '/arctic-ground.rgb'); np.round(use * 255).astype(np.uint8).tofile(w + '/arctic-ground.u8')
Image.fromarray(np.round(np.clip(out, 0, 255)).astype(np.uint8)).save(w + '/arctic-days.jpg', quality=88); print('written')
