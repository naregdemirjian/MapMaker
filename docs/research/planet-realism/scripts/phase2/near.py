# Phase 2 of the foundation plan: what stands near each kind of plate boundary, on the true Earth and on the Earth
# through our relief: the share of land by distance from the boundary (bands of 50 km to 600 km), and how much of
# that land is narrow (nothing wider than 200 km).   python near.py <scratch> <name> [<name> ...]
import sys, os, json, numpy as np
from scipy.spatial import cKDTree
names = sys.argv[2:]; sys.argv = [sys.argv[0], sys.argv[1]]
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
import measure as M
from planetlib import *
S = sys.argv[1]
steps = json.load(open(S+'/pb2002/steps.json'))['features']
KIND = {'SUB': 'sea floor going down', 'CCB': 'continents colliding', 'CRB': 'rift on land', 'OTF': 'sliding fault', 'CTF': 'sliding fault', 'OCB': 'sea floor closing', 'OSR': 'spreading ridge'}
by = {}
for s in steps:
    c = s['geometry']['coordinates']; k = KIND.get(str(s['properties']['STEPCLASS']))
    if not k: continue
    for a, b in zip(c[:-1], c[1:]):
        for t in np.linspace(0, 1, 5): by.setdefault(k, []).append([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t])
dist = {}
for k, p in by.items():
    p = np.array(p); d, _ = cKDTree(xyz_of(p[:, 0], p[:, 1])).query(M.XYZ, workers=-1); dist[k] = M.arc(d)
near_any = np.minimum.reduce(list(dist.values()))
bands = [(0, 100), (100, 200), (200, 300), (300, 450), (450, 600)]
for name in names:
    land, _ = M.land_of(name); m = land.ravel() & M.NORTH; nar, _ = M.narrow(land, 100); nar = nar.ravel() & M.NORTH
    print('== %s: land %% of the band | of that land, narrow %%' % name)
    for k in ('sea floor going down', 'continents colliding', 'sliding fault', 'rift on land', 'sea floor closing'):
        row = []
        for a, b in bands:
            sel = (dist[k] >= a) & (dist[k] < b) & (near_any >= min(a, 100)-100) & M.NORTH
            A = M.AREA[sel].sum(); L = M.AREA[sel & m].sum(); N = M.AREA[sel & nar].sum()
            row.append('%2.0f|%2.0f' % (100*L/max(A, 1), 100*N/max(L, 1)))
        print('  %-22s %s   (km: %s)' % (k, '  '.join(row), ', '.join('%d-%d' % b for b in bands)))
    far = (near_any >= 600) & M.NORTH; print('  %-22s %2.0f|%2.0f' % ('further than 600 km', 100*M.AREA[far & m].sum()/M.AREA[far].sum(), 100*M.AREA[far & nar].sum()/max(1, M.AREA[far & m].sum())))
