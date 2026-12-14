# Phase 2 of the foundation plan: what the Earth's regional shapes sit beside. For each long narrow land, long narrow
# sea, island in a row and sea nearly shut in (as measure.py finds them on the mapped Earth), the kind of plate boundary
# nearest it within 600 km (Bird 2003: where the sea floor goes down, where continents collide, rifts on land,
# spreading ridges, faults that slide), and how far. Shares by kind, and the greatest of each named by its place.
#   python causes.py <scratch>
import sys, os, json, numpy as np
from scipy.spatial import cKDTree
sys.argv = [sys.argv[0], sys.argv[1]]
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
import measure as M
from planetlib import *
S = sys.argv[1]
steps = json.load(open(S+'/pb2002/steps.json'))['features']
KIND = {'SUB': 'sea floor going down', 'CCB': 'continents colliding', 'CRB': 'rift on land', 'OSR': 'spreading ridge', 'OTF': 'sliding fault', 'CTF': 'sliding fault', 'OCB': 'sea floor closing'}
pts, cls = [], []
for s in steps:
    c = s['geometry']['coordinates']; k = KIND.get(str(s['properties']['STEPCLASS']))
    if not k: continue
    for a, b in zip(c[:-1], c[1:]):
        for t in (0.0, 0.5, 1.0): pts.append([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]); cls.append(k)
pts = np.array(pts); tree = cKDTree(xyz_of(pts[:, 0], pts[:, 1])); cls = np.array(cls)
def nearest(p):
    d, i = tree.query(p); km = M.arc(d); return (cls[i] if km <= 600 else 'none within 600 km'), km
def table(title, items):
    """items: (weight, unit vector, label)."""
    tot = sum(w for w, _, _ in items); by = {}
    for w, p, _ in items: k, km = nearest(p); by[k] = by.get(k, 0)+w
    print('\n%s (%d)' % (title, len(items)))
    for k, w in sorted(by.items(), key=lambda x: -x[1]): print('   %-24s %4.0f %%' % (k, 100*w/tot))
    for w, p, lab in sorted(items, key=lambda x: -x[0])[:14]:
        lon, lat = lonlat_of(p); k, km = nearest(p); print('      %s at %4.0f E %3.0f N: %s, %d km' % (lab, lon, lat, k, km))
land, _ = M.land_of('earth'); m = land.ravel()
nres, _ = M.narrow(land, 100); sres, _ = M.narrow(~land, 100)
for key, res in (('land', nres), ('sea', sres)):
    lb, a = M.components(res & M.NORTH.reshape(res.shape)); ps = [p for p in M.pieces(lb, a, 2000) if p[1]**2/p[0] >= 4 and p[1] >= 500]
    table('Long narrow %s (over 500 km long), by length' % key, [(p[1], p[2], '%5.0f km long, %6.0f km2' % (p[1], p[0])) for p in ps])
lab, ar = M.components(land); isl = [p for p in M.pieces(lab, ar, 300) if p[0] < 1e6 and np.degrees(np.arcsin(p[2][2])) > -60]
c = np.array([p[2] for p in isl]); ch = M.island_chains(c)
table('Islands in rows of four or more, by number', [(1, p[2], '%6.0f km2' % p[0]) for p, k in zip(isl, ch) if k >= 4])
table('Islands not in rows, by number', [(1, p[2], '%6.0f km2' % p[0]) for p, k in zip(isl, ch) if k < 4])
# Seas nearly shut in: each basin's middle.
_, deep = M.narrow(~land, 50); lb, a = M.components(deep, diag=False)
idx = np.flatnonzero(~m); di = np.flatnonzero(deep.ravel()); _, near = cKDTree(M.XYZ[di]).query(M.XYZ[idx], workers=-1); own = lb[di][near]
basin = np.bincount(own, weights=M.AREA[idx], minlength=a.size+1)[1:]; items = []
for k in np.flatnonzero((np.arange(a.size) != np.argmax(basin)) & (basin >= 50000)):
    cells = idx[own == k+1]; mid = (M.XYZ[cells]*M.AREA[cells, None]).sum(0); mid /= np.linalg.norm(mid)
    if np.degrees(np.arcsin(mid[2])) > -60: items.append((basin[k], mid, '%7.0f km2' % basin[k]))
table('Seas nearly shut in, by area', items)
