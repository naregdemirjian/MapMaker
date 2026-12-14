# The land's small relief (D343): how much the land stands up and down at each size, 20 to 320 km, on the true
# Earth and on a world through our relief (pictures of heights, 4,096 x 2,048, int16 or float32).
#   python small-relief.py <truth.f32> label=heights ...
# Bands: the heights smoothed at one size less the heights smoothed at twice that size (Gaussians, the wavelength
# shown is about six times the finer sigma). Land is judged well inland (nine tenths land within 60 km), between
# 60 S and 66 N, Greenland left out; by how high the land stands on the truth's picture smoothed at 100 km.
# With TRUTHCLASS=0 each world is classed by its own heights (for planets: give any picture as the truth).
import numpy as np, sys, os
from scipy import ndimage
H, W = 2048, 4096
latd = 90 - (np.arange(H) + 0.5) / H * 180; lat = np.radians(latd); cell = 20015.0 / H
lond = (np.arange(W) + 0.5) / W * 360 - 180
area = (np.cos(lat))[:, None] * np.ones((1, W))
def load(f):
    n = os.path.getsize(f)
    return np.fromfile(f, dtype=np.int16 if n == H * W * 2 else np.float32).reshape(H, W).astype(np.float32)
def gauss(h, sigma_km):
    s = sigma_km / cell
    a = ndimage.gaussian_filter1d(h, s, axis=0, mode='nearest')
    F = np.fft.rfft(a, axis=1); k = np.fft.rfftfreq(W) * 2 * np.pi
    srow = s / np.maximum(np.cos(lat), 0.05)
    F *= np.exp(-0.5 * (k[None, :] * srow[:, None]) ** 2)
    return np.fft.irfft(F, n=W, axis=1).astype(np.float32)
SIG = [0, 7, 14, 28, 56]                      # bands of about 20-40, 40-80, 80-160, 160-320 km
CLS = [(-1e9, 200), (200, 500), (500, 1000), (1000, 2000), (2000, 1e9)]
NAMES = ['under 200 m', '200-500', '500-1,000', '1,000-2,000', 'over 2,000', 'all']
def measure(h, cls_h, ok):
    land = (h > 0).astype(np.float32)
    inland = (gauss(land, 60) > 0.9) & (h > 0) & ok
    reg = gauss(np.maximum(cls_h, 0), 100)
    sm = [h] + [gauss(h, s) for s in SIG[1:]] + [gauss(h, 2 * SIG[-1])]
    out = []
    for lo, hi in CLS + [(-1e9, 1e9)]:
        m = inland & (reg >= lo) & (reg < hi); w = area[m]
        row = [100 * w.sum() / area[inland].sum()]
        for b in range(len(SIG)):
            d = (sm[b] - sm[b + 1])[m]
            row.append(float(np.sqrt((d * d * w).sum() / max(w.sum(), 1e-9))))
        # (The slope seen from space: the mean steepness between neighbouring cells of the 10 km picture, m a km.)
        gy = np.abs(np.diff(h, axis=0))[:, :-1] / cell
        row.append(float((gy[m[:-1, :-1]] * area[:-1, :-1][m[:-1, :-1]]).sum() / max(area[:-1, :-1][m[:-1, :-1]].sum(), 1e-9)))
        out.append(row)
    return out
truth = load(sys.argv[1])
ok = ((latd > -60) & (latd < 66))[:, None] & ~(((latd > 58) & (latd < 85))[:, None] & ((lond > -75) & (lond < -10))[None, :])
own = os.environ.get('TRUTHCLASS', '1') == '0'
worlds = ([] if own else [('the real Earth', truth)]) + [(a.split('=')[0], load(a.split('=')[1])) for a in sys.argv[2:]]
print('RMS of the heights in each band (m); the last column the mean slope between neighbouring 10 km cells (m a km)')
print('%-16s %-22s %6s %8s %8s %8s %8s %8s %7s' % ('world', 'land standing', 'share', '<20 km', '20-40', '40-80', '80-160', '160-320', 'slope'))
for name, h in worlds:
    if own: ok2 = (np.abs(latd) < 66)[:, None] & np.ones((1, W), bool)
    r = measure(h, h if own else truth, ok2 if own else ok & (truth > 0))
    for n, row in zip(NAMES, r):
        print('%-16s %-22s %5.0f%% %8.0f %8.0f %8.0f %8.0f %8.0f %7.1f' % (name, n, row[0], row[1], row[2], row[3], row[4], row[5], row[6]))
