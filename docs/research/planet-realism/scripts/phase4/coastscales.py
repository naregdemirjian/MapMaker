# Phase 4 of the foundation plan: how wrinkled a coast is at each size, stretch by stretch (D309: coasts with small
# even lobes all along them, where the Earth's are smooth in one place and ragged in another). On the cube at 5 km:
# in each block of 320 km with coast in it, the coast's length counted with 5 km cells over its length with 20 km
# cells (the small wrinkles: bays and lobes of 10 to 40 km), and in each block of 640 km its length with 20 km cells
# over its length with 80 km cells (the larger shapes). For each: the lowest tenth, the middle and the highest tenth
# of the stretches, and the share of stretches nearly smooth and very wrinkled.
#   python coastscales.py <scratch> earth | <name> ...      (names: bench folders with water-lines.ts at level 3)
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
for name in sys.argv[2:]:
    if name == 'earth': l5 = M.earth_land3()
    else: pl = Planet(S+'/s2/'+name); l5 = (pl.kind != 1) if pl.kind is not None else (pl.h > 0)
    n = l5.shape[1]; lat = np.degrees(np.arcsin(cube_xyz(n//64).reshape(-1, 3)[:, 2])).reshape(6, n//64, n//64)
    l20 = coarser(l5, 4); l80 = coarser(l20, 4)
    f5, f20 = length(l5, 64), length(l20, 16); ok = (f20 >= 6) & (lat > -60); small = f5[ok]/(4*f20[ok])
    lat2 = lat.reshape(6, n//128, 2, n//128, 2).mean((2, 4)); g20, g80 = length(l20, 32), length(l80, 8); ok2 = (g80 >= 4) & (lat2 > -60); large = g20[ok2]/(4*g80[ok2])
    p = np.percentile(small, [10, 50, 90]); q = np.percentile(large, [10, 50, 90])
    rows.append([*p, 100*(small < 1.1).mean(), 100*(small > 1.6).mean(), p[2]/p[0], *q, 100*(large < 1.1).mean(), 100*(large > 1.6).mean(), q[2]/q[0]])
R = np.array(rows); m = np.median(R, axis=0)
print('%d world(s), the middle of each:' % len(rows))
print('  small wrinkles (5 km over 20 km, by 320 km):  lowest tenth %.2f, middle %.2f, highest tenth %.2f;  nearly smooth %.0f %%, very wrinkled %.0f %%;  highest over lowest %.2f' % tuple(m[:6]))
print('  larger shapes (20 km over 80 km, by 640 km):  lowest tenth %.2f, middle %.2f, highest tenth %.2f;  nearly smooth %.0f %%, very wrinkled %.0f %%;  highest over lowest %.2f' % tuple(m[6:]))
