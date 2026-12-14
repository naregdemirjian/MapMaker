# Phase 4 of the foundation plan: how a world's land is shared among its rivers to the sea. Of the land that drains to
# the sea: the share in basins of each size, and the number of river mouths of each size for each 100 million km2 of
# that land. Many small basins side by side (streams that never join) against few great ones.
# The Earth from HydroRIVERS' outlets (kit/fetch-earth.sh); planets from water-lines.ts at level 3 (5 km).
#   python mouths.py <scratch> earth | <name> ...
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import *
S = sys.argv[1]; CL = [(0, 1e3), (1e3, 1e4), (1e4, 1e5), (1e5, 1e6), (1e6, 1e12)]; NM = ['under 1,000 km2', '1,000 to 10,000', '10,000 to 100,000', '100,000 to 1 million', 'over 1 million']
rows = []
for name in sys.argv[2:]:
    if name == 'earth':
        o = dict(np.load(S+'/ref/outlets.npz')); k = o['ENDORHEIC'] == 0; a = o['UPLAND_SKM'][k].astype(float)
    else:
        pl = Planet(S+'/s2/'+name, level=3); ca = cube_area(pl.M).ravel(); kind = pl.kind.ravel(); recv = pl.recv.astype(np.int64); me = np.arange(recv.size); land = kind != 1
        up = np.where(land, ca, 0.0); indeg = np.bincount(recv[recv != me], minlength=recv.size); front = np.flatnonzero((indeg == 0) & land)
        while front.size:
            r = recv[front]; go = (r != front) & land[r]; f, r = front[go], r[go]
            np.add.at(up, r, up[f]); np.subtract.at(indeg, r, 1); front = np.unique(r[indeg[r] == 0])
        a = up[land & (~land[recv]) & (recv != me)]
    A = a.sum(); rows.append([100*a[(a >= lo) & (a < hi)].sum()/A for lo, hi in CL] + [((a >= lo) & (a < hi)).sum()/A*1e8 for lo, hi in CL])
R = np.array(rows); mid = np.median(R, axis=0)
print('%d world(s), the middle of each; of the land that drains to the sea:' % len(rows))
for i, nm in enumerate(NM): print('  basins %-22s %5.1f %% of that land   %7.0f mouths for each 100 million km2' % (nm, mid[i], mid[5+i]))
