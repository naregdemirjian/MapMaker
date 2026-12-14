# Where the rivers' water is made on bench worlds (each cell's own runoff at 5 km), by distance from the sea, beside
# the real Earth's (runoff-where.py's grid), and the length of their great rivers for the land.
#   python planet-water.py <the Earth test's runoff-grid.npz> <world folder> ...
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import Planet, cube_xyz, cube_area, lonlat_of
from scipy import ndimage
gridf, folders = sys.argv[1], sys.argv[2:]
G = 2.0; W, H = int(360/G), int(180/G); cellkm = 111.2*G
arc = lambda c: 2*6371.0*np.arcsin(np.minimum(1, c/2))
BANDS = ((0, 300), (300, 800), (800, 1500), (1500, 9e9)); LATS = ((0, 10), (10, 30), (30, 50), (50, 90))
def grid(lon, lat, w):
    i = np.clip(((lon+180)/G).astype(int), 0, W-1); j = np.clip(((90-lat)/G).astype(int), 0, H-1)
    return np.bincount(j*W+i, weights=w, minlength=W*H).reshape(H, W)
glat = 90-(np.arange(H)+0.5)*G; LA = np.repeat(glat[:, None], W, 1)
def tables(q, a, landg, far):
    mm = lambda m: 31557.6*q[m].sum()/max(1e-9, a[m].sum())
    return ([mm(landg & (far >= lo) & (far < hi)) for lo, hi in BANDS], [100*a[landg & (far >= lo) & (far < hi)].sum()/a[landg].sum() for lo, hi in BANDS],
            [100*q[landg & (far >= lo) & (far < hi)].sum()/q[landg].sum() for lo, hi in BANDS], [mm(landg & (abs(LA) >= lo) & (abs(LA) < hi)) for lo, hi in LATS], mm(landg))
g = np.load(gridf); rows = [('the real Earth', tables(g['eq'], g['ea'], g['landg'] & (LA > -60), g['far']), None), ('the Earth test', tables(g['pq'], g['pa'], g['landg'] & (LA > -60), g['far']), None)]
xyz = ca = None
for f in folders:
    P = Planet(f, 3); n = P.M
    if xyz is None: xyz = cube_xyz(n).reshape(-1, 3).astype(np.float64); ca = cube_area(n).reshape(-1); plon, plat = lonlat_of(xyz)
    kind = P.kind.ravel(); flow = P.flow.ravel().astype(np.float64); recv = P.recv.astype(np.int64); me = np.arange(recv.size)
    land = kind != 1; go = land & (recv != me); inflow = np.bincount(recv[go], weights=flow[go], minlength=recv.size); own = np.where(land, flow-inflow, 0)
    pq = grid(plon[land], plat[land], own[land]); pa = grid(plon[land], plat[land], ca[land])
    landg = pa > 0.5*(cellkm**2)*np.cos(np.radians(glat))[:, None]
    far = ndimage.distance_transform_edt(np.pad(landg, ((0, 0), (W, W)), mode='wrap'))[:, W:2*W]*cellkm
    seg = arc(np.linalg.norm(xyz[recv]-xyz, axis=1)); A = ca[land].sum()/1e6
    km = [seg[go & (flow >= t)].sum()/A for t in (1000, 100)]
    rows.append((f.rstrip('/').split('/')[-1], tables(pq, pa, landg, far), km)); print(rows[-1][0], 'done', flush=True)
print('\n%-16s | %s | %s | %s | %s | %5s | %s' % ('', 'runoff mm by distance from the sea', 'share of the land %', 'share of the water %', 'mm by latitude 0-10,-30,-50,-90', 'all', 'rivers km / M km2: 1000, 100'))
def line(name, t, km):
    print('%-16s | ' % name + ' '.join('%7.0f' % x for x in t[0]) + '    | ' + ' '.join('%4.0f' % x for x in t[1]) + ' | ' + ' '.join('%4.0f' % x for x in t[2]) + '  | ' + ' '.join('%6.0f' % x for x in t[3]) + '    | %5.0f | ' % t[4] + ('%6.0f %6.0f' % tuple(km) if km is not None else ''))
for r in rows: line(*r)
pl = rows[2:]
if pl:
    med = tuple(np.median(np.array([np.asarray(r[1][k], float) for r in pl]), 0) for k in range(5)); line('planets, middle', med, np.median(np.array([r[2] for r in pl]), 0))
