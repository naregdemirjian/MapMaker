# Phase 4 of the foundation plan: the land that drains to no sea, by how wet it is. For each basin (a river mouth or
# a sink with no way out) its area and the water that reaches its end; the land is then sorted by its basin's mean
# run-off (the water at the end over the area, mm a year). The Earth from HydroRIVERS' outlets (kit/fetch-earth.sh).
#   python sinks.py <scratch> earth | <name> ...        (names as chain.sh made them, with water-lines.ts at level 1)
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import *
S = sys.argv[1]; CL = [(0, 10), (10, 50), (50, 200), (200, 1e9)]; NAMES = ['under 10', '10 to 50', '50 to 200', 'over 200']
def table(area, q, endo):
    """area km2, q m3/s at the end, endo bool: per basin. -> shares of all land, % (to the sea, to no sea) by class, and sinks."""
    ro = q*31.557e6/np.maximum(area, 1e-9)/1e6*1e3  # mm a year
    A = area.sum(); out = []
    for lo, hi in CL:
        k = (ro >= lo) & (ro < hi); out += [100*area[k & ~endo].sum()/A, 100*area[k & endo].sum()/A]
    big = endo & (area >= 1e4)
    return out + [100*area[endo].sum()/A, float(big.sum())/A*1e8, 100*area[endo & (area >= 1e6)].sum()/A]
rows = []
for name in sys.argv[2:]:
    if name == 'earth':
        o = dict(np.load(S+'/ref/outlets.npz')); rows.append(table(o['UPLAND_SKM'].astype(float), o['DIS_AV_CMS'].astype(float), o['ENDORHEIC'] == 1)); continue
    pl = Planet(S+'/s2/'+name, level=1); M = pl.M; ca = cube_area(M).ravel()
    kind = pl.kind.ravel(); flow = pl.flow.ravel().astype(float); recv = pl.recv.astype(np.int64); me = np.arange(recv.size); land = kind != 1
    up = np.where(land, ca, 0.0); indeg = np.bincount(recv[recv != me], minlength=recv.size)
    front = np.flatnonzero((indeg == 0) & land)
    while front.size:
        r = recv[front]; go = (r != front) & land[r]; f, r = front[go], r[go]
        np.add.at(up, r, up[f]); np.subtract.at(indeg, r, 1); front = np.unique(r[indeg[r] == 0])
    mouth = land & (~land[recv]) & (recv != me); sink = land & (recv == me); end = mouth | sink
    rows.append(table(up[end], flow[end], sink[end]))
R = np.array(rows); mid = np.median(R, axis=0)
print('%d world(s), the middle of each. Land by its basin\'s mean run-off (mm a year): %% of all land that drains to the sea, to no sea' % len(rows))
for i, nm in enumerate(NAMES): print('  %-10s  to the sea %5.1f   to no sea %5.1f' % (nm, mid[2*i], mid[2*i+1]))
print('  all land draining to no sea %.1f %%; sinks with over 10,000 km2 behind them, for each 100 million km2 of land: %.0f; land in basins to no sea of over 1 million km2: %.1f %%' % (mid[8], mid[9], mid[10]))
