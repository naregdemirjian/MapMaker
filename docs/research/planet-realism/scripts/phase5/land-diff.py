# (D335) Two reliefs of the same planets (before, after): the land lost and made between them, the land masses that
# are new (no land under them before) and gone, and how many of the land's dots differ at all.
#   python land-diff.py name=before.i16:after.i16 ...
import numpy as np, sys
from scipy import ndimage
W, H = 4096, 2048; R = 6371.0
lat = (np.pi / 2 - (np.arange(H) + 0.5) * np.pi / H); px = (2 * np.pi * R / W) * (np.pi * R / H) * np.cos(lat); PX = np.broadcast_to(px[:, None], (H, W))
FORM = 'land lost %.0f km2, made %.0f km2 | new land masses %.1f (300 km2+ %.1f, 3,000+ %.1f) | land masses gone %.1f (300 km2+ %.1f) | dots of land that differ %.0f (%.1f %% of the land\'s)'
tot = np.zeros(9)
for arg in sys.argv[1:]:
    name, rest = arg.split('='); bf, af = rest.split(':')
    a = np.fromfile(bf, np.int16).reshape(H, W).astype(np.float32); b = np.fromfile(af, np.int16).reshape(H, W).astype(np.float32)
    lost = (a > 0) & (b <= 0); made = (b > 0) & (a <= 0)
    lab, n = ndimage.label(b > 0); was = ndimage.maximum((a > 0).astype(np.uint8), lab, index=np.arange(1, n + 1)); area = ndimage.sum(PX, lab, index=np.arange(1, n + 1)); new = area[was == 0]
    labA, nA = ndimage.label(a > 0); isB = ndimage.maximum((b > 0).astype(np.uint8), labA, index=np.arange(1, nA + 1)); areaA = ndimage.sum(PX, labA, index=np.arange(1, nA + 1)); gone = areaA[isB == 0]
    differ = ((a > 0) & (a != b)).sum()
    row = np.array([PX[lost].sum(), PX[made].sum(), len(new), (new >= 300).sum(), (new >= 3000).sum(), len(gone), (gone >= 300).sum(), differ, 100 * differ / max(1, (a > 0).sum())])
    tot += row; print(name, FORM % tuple(row))
if len(sys.argv) > 2: print('mean', FORM % tuple(tot / (len(sys.argv) - 1)))
