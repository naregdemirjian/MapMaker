# The real Earth's runoff sent down a bench world's own river network: is the great rivers' shortfall the climate's
# (where the water is made) or the network's (where it runs)?   python route-real.py <bench> <world folder>
# (After runoff-where.py, which leaves the two runoff fields on a grid of 2 degrees in the world's folder.)
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import Planet, cube_xyz, cube_area, lonlat_of
S, folder = sys.argv[1:3]
arc = lambda c: 2 * 6371.0 * np.arcsin(np.minimum(1, c / 2))
g = np.load(folder + '/runoff-grid.npz'); eq, pq, pa = g['eq'], g['pq'], g['pa']; H, W = eq.shape; G = 360.0/W
P = Planet(folder, 3); n = P.M; xyz = cube_xyz(n).reshape(-1, 3).astype(np.float64); ca = cube_area(n).reshape(-1)
kind = P.kind.ravel(); flow = P.flow.ravel().astype(np.float64); recv = P.recv.astype(np.int64); me = np.arange(recv.size)
land = kind != 1; lon, lat = lonlat_of(xyz); seg = arc(np.linalg.norm(xyz[recv]-xyz, axis=1))
gi = np.clip(((lon+180)/G).astype(int), 0, W-1); gj = np.clip(((90-lat)/G).astype(int), 0, H-1); gc = gj*W+gi
go = land & (recv != me) & (kind[recv] != 1)
def route(own):
    f = np.where(land, own, 0.0).copy(); indeg = np.bincount(recv[go], minlength=recv.size); front = np.flatnonzero(land & (indeg == 0))
    while front.size:
        s = front[go[front]]; r = recv[s]
        np.add.at(f, r, np.maximum(0, f[s])); np.subtract.at(indeg, r, 1); front = np.unique(r[indeg[r] == 0])
    return f
L3 = ca[land & (lat > -60)].sum()
def km(f, name):
    print('%-58s' % name + '  '.join('%6.0f' % (seg[land & (lat > -60) & (f >= t)].sum()/L3*1e6) for t in (10, 100, 1000, 10000)))
print('%-58s' % 'km of river for each million km2 of land, carrying' + '  '.join('%6s' % t for t in ('10', '100', '1,000', '10,000 m3/s and more')))
km(flow, 'the world as its water works it out')
inflow = np.bincount(recv[land & (recv != me)], weights=flow[land & (recv != me)], minlength=recv.size); own = np.where(land, flow - inflow, 0)
f0 = route(np.maximum(0, own)); km(f0, 'its own runoff, no water lost on the way')
share = np.where(land, ca/np.maximum(1e-9, pa.ravel()[gc]), 0)
real = eq.ravel()[gc]*share; f1 = route(np.maximum(0, real)); km(f1, "the real Earth's runoff down the world's rivers")
# The same total, spread as the world's own runoff is within each region of 2 degrees but with the Earth's amounts by
# distance from the sea: not done here.
np.save(folder + '/flow-real-runoff.npy', f1.astype(np.float32))
