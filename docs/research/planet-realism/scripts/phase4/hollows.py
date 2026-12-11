# Phase 4 of the foundation plan: a world's lakes by size and by depth (the relief's own, at 5 km: water-lines.ts at
# level 3): the land under lakes of each size, % of the land; and the land under lakes by the lake's mean depth.
# The Earth from HydroLAKES (kit/fetch-earth.sh): its lakes by size (their depths are not in the extract).
#   python hollows.py <scratch> earth | <name> ...
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import *
import measure as M
S = sys.argv[1]; SIZE = [(50, 1e3), (1e3, 1e4), (1e4, 1e5), (1e5, 1e12)]; SN = ['50 to 1,000 km2', '1,000 to 10,000', '10,000 to 100,000', 'over 100,000']
DEPTH = [(0, 2), (2, 10), (10, 50), (50, 1e9)]; DN = ['under 2 m', '2 to 10 m', '10 to 50 m', 'over 50 m']
rows = []
for name in sys.argv[2:]:
    if name == 'earth':
        hl = dict(np.load(S+'/ref/lakes10.npz')); k = (hl['Lake_type'] != 2) & (hl['Pour_lat'] > -60); a = hl['Lake_area'][k].astype(float)
        L = 510.1e6*0.2665  # (the land north of 60 S, as measure.py's)
        rows.append([100*a[(a >= lo) & (a < hi)].sum()/L for lo, hi in SIZE] + [np.nan]*4 + [np.nan]); continue
    pl = Planet(S+'/s2/'+name, level=3); n = pl.M; xyz = cube_xyz(n).reshape(-1, 3).astype(np.float64); ca = cube_area(n).reshape(-1)
    kind = pl.kind.ravel(); lat = np.degrees(np.arcsin(xyz[:, 2])); land = (kind != 1) & (lat > -60); L = ca[land].sum()
    lake = ((kind == 2) | (kind == 3)).reshape(6, n, n); lb, a = M.components(lake, n, xyz, ca)
    vol = np.bincount(lb, weights=ca*np.maximum(0, pl.depth.ravel()), minlength=a.size+1)[1:]; la = np.bincount(lb, weights=ca*lat, minlength=a.size+1)[1:]/np.maximum(1e-9, a)
    ok = la > -60; a = a[ok]; d = vol[ok]/np.maximum(1e-9, a); big = a >= 50
    salt = ca[(kind == 3) & land].sum()
    rows.append([100*a[(a >= lo) & (a < hi)].sum()/L for lo, hi in SIZE] + [100*a[big & (d >= lo) & (d < hi)].sum()/L for lo, hi in DEPTH] + [100*salt/L])
R = np.array(rows); mid = np.nanmedian(R, axis=0) if len(rows) > 1 else R[0]
print('%d world(s), the middle of each: land under lakes, %% of the land' % len(rows))
print('  by size:  ' + ';  '.join('%s %.2f' % (SN[i], mid[i]) for i in range(4)) + ';  all over 50 km2 %.2f' % mid[:4].sum())
if not np.isnan(mid[4]): print('  by the lake\'s mean depth:  ' + ';  '.join('%s %.2f' % (DN[i], mid[4+i]) for i in range(4)) + ';  lakes with no way out (salt) %.2f' % mid[8])
