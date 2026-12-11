# Phase 4 of the foundation plan: how wrinkled a coast is at each size, stretch by stretch (D309: coasts with small
# even lobes all along them, where the Earth's are smooth in one place and ragged in another). On the cube at 5 km:
# in each block of 320 km with coast in it, the coast's length counted with 5 km cells over its length with 20 km
# cells (the small wrinkles: bays and lobes of 10 to 40 km), in each block of 640 km its length with 20 km cells
# over its length with 80 km cells (the middle shapes), and in each block of 1,280 km with 80 km over 320 km cells
# (the large shapes: peninsulas, gulfs). For each: the lowest tenth, the middle and the highest tenth
# of the stretches, and the share of stretches nearly smooth and very wrinkled.
#   python coastscales.py <scratch> earth | <name> ...      (names: bench folders holding a relief)
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
sys.argv = [sys.argv[0], sys.argv[1]] + sys.argv[2:]
import measure as M
from planetlib import *
S = sys.argv[1]
def edges(mk): return (mk[:, :, 1:] != mk[:, :, :-1]), (mk[:, 1:] != mk[:, :-1])
def length(mk, B):
    """Coast sides counted in blocks of B cells."""
    n = mk.shape[1]; eh, ev = edges(mk); idx = np.arange(0, n, B)
    out = np.add.reduceat(np.add.reduceat(np.pad(eh, ((0, 0), (0, 0), (0, 1))), idx, 1), idx, 2).astype(float)
    return out + np.add.reduceat(np.add.reduceat(np.pad(ev, ((0, 0), (0, 1), (0, 0))), idx, 1), idx, 2)
def coarser(mk, k): n = mk.shape[1]; return mk.reshape(6, n//k, k, n//k, k).mean((2, 4)) >= 0.5
rows = []
def band(fine, coarse, bf, bc, lat, least):
    """The coast's length with the finer cells over its length with cells four times as large, block by block."""
    a, b = length(fine, bf), length(coarse, bc); ok = (b >= least) & (lat > -60); r = a[ok]/(4*b[ok])
    p = np.percentile(r, [10, 50, 90]); return [*p, 100*(r < 1.1).mean(), 100*(r > 1.6).mean(), p[2]/p[0]]
def lat_of(n, k):
    return np.degrees(np.arcsin(cube_xyz(n//k).reshape(-1, 3)[:, 2])).reshape(6, n//k, n//k)
for name in sys.argv[2:]:
    if name == 'earth': l5 = M.earth_land3()
    else: pl = Planet(S+'/s2/'+name, water=False); l5 = pl.h > 0   # (the heights alone: the same for worlds with and without their water worked out)
    n = l5.shape[1]; l20 = coarser(l5, 4); l80 = coarser(l20, 4); l320 = coarser(l80, 4)
    rows.append(band(l5, l20, 64, 16, lat_of(n, 64), 6) + band(l20, l80, 32, 8, lat_of(n, 128), 4) + band(l80, l320, 16, 4, lat_of(n, 256), 3))
R = np.array(rows); m = np.median(R, axis=0)
print('%d world(s), the middle of each:' % len(rows))
for i, nm in enumerate(['small wrinkles (5 km over 20 km, by 320 km) ', 'middle shapes (20 km over 80 km, by 640 km)  ', 'large shapes (80 km over 320 km, by 1,280 km)']):
    print('  %s:  lowest tenth %.2f, middle %.2f, highest tenth %.2f;  nearly smooth %.0f %%, very wrinkled %.0f %%;  highest over lowest %.2f' % (nm, *m[6*i:6*i+6]))
