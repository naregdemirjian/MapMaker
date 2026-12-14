# Where the rivers' water is made: the real Earth (each mapped reach's own gain of water over its own gain of area,
# HydroRIVERS) beside a bench world (each cell's own runoff: its flow less what flows into it), by region, by distance
# from the sea and by latitude.   python runoff-where.py <bench> <world folder>
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import Planet, cube_xyz, cube_area, hydro_rivers, xyz_of, lonlat_of
from scipy import ndimage
S, folder = sys.argv[1:3]; REF = S + '/ref'
REGIONS = [('South America', -82, -34, -56, 13), ('North America', -170, -52, 13, 75), ('Africa', -18, 52, -35, 37), ('Europe', -11, 60, 37, 72),
           ('North Asia', 60, 180, 45, 78), ('South and East Asia', 60, 150, -11, 45), ('Australia', 110, 180, -48, -11)]
def region(lon, lat):
    r = np.full(lon.shape, -1)
    for k, (_, w, e, s, n) in enumerate(REGIONS):
        r[(r < 0) & (lon >= w) & (lon < e) & (lat >= s) & (lat < n)] = k
    return r
G = 2.0; W, H = int(360/G), int(180/G)
def grid(lon, lat, w):
    i = np.clip(((lon+180)/G).astype(int), 0, W-1); j = np.clip(((90-lat)/G).astype(int), 0, H-1)
    return np.bincount(j*W+i, weights=w, minlength=W*H).reshape(H, W)
# The real Earth: each reach's own gain.
hr = hydro_rivers(REF); q = hr['DIS_AV_CMS']; A = hr['UPLAND_SKM']; co = hr['coords'].astype(np.float64); off = hr['off']
ids = hr['HYRIV_ID']; nd = hr['NEXT_DOWN']; order = np.argsort(ids); pos = np.searchsorted(ids[order], nd); ok = (nd > 0) & (pos < ids.size)
dn = np.full(ids.size, -1); dn[ok] = order[pos[ok]]; ok &= ids[np.maximum(dn, 0)] == nd
inq = np.bincount(dn[ok], weights=q[ok], minlength=ids.size); ina = np.bincount(dn[ok], weights=A[ok], minlength=ids.size)
dq = q - inq; da = np.maximum(0, A - ina)
mid = (off[:-1] + off[1:]) // 2; elon, elat = co[mid, 0], co[mid, 1]
eq = grid(elon, elat, dq); ea = grid(elon, elat, da)
# The bench world: each land cell's own runoff.
P = Planet(folder, 3); n = P.M; xyz = cube_xyz(n).reshape(-1, 3).astype(np.float64); ca = cube_area(n).reshape(-1)
kind = P.kind.ravel(); flow = P.flow.ravel().astype(np.float64); recv = P.recv.astype(np.int64); me = np.arange(recv.size)
land = kind != 1; go = land & (recv != me)
inflow = np.bincount(recv[go], weights=flow[go], minlength=recv.size); own = np.where(land, flow - inflow, 0)
plon, plat = lonlat_of(xyz); pq = grid(plon[land], plat[land], own[land]); pa = grid(plon[land], plat[land], ca[land])
# The land of the grid and its distance from the sea (by the bench world's land, which is the Earth's).
cellkm = 111.2*G; landg = pa > 0.5*(cellkm**2)*np.cos(np.radians(90-(np.arange(H)+0.5)*G))[:, None]
far = ndimage.distance_transform_edt(np.pad(landg, ((0, 0), (W, W)), mode='wrap'))[:, W:2*W]*cellkm
glat = 90-(np.arange(H)+0.5)*G; glon = -180+(np.arange(W)+0.5)*G; LO, LA = np.meshgrid(glon, glat); reg = region(LO, LA)
mm = lambda qq, aa: 31557.6*qq/np.maximum(1e-9, aa)   # m3/s over km2 -> mm a year
print('Water made on the land (thousand m3/s; and mm a year over the land it is made on):')
print('%-22s %10s %10s %8s %10s %10s' % ('', 'the Earth', 'the world', 'share', 'mm Earth', 'mm world'))
def row(name, m):
    print('%-22s %10.0f %10.0f %7.0f %% %10.0f %10.0f' % (name, eq[m].sum()/1e3, pq[m].sum()/1e3, 100*pq[m].sum()/max(1e-9, eq[m].sum()), mm(eq[m].sum(), ea[m].sum()), mm(pq[m].sum(), pa[m].sum())))
for k, (name, *_) in enumerate(REGIONS): row(name, reg == k)
row('All', np.ones_like(reg, bool))
print('\nBy distance from the sea (land of the grid):')
for lo, hi in ((0, 300), (300, 800), (800, 1500), (1500, 9e9)): row('%d to %d km' % (lo, hi) if hi < 1e9 else 'beyond %d km' % lo, landg & (far >= lo) & (far < hi))
print('\nBy latitude:')
for lo, hi in ((-60, -30), (-30, -10), (-10, 10), (10, 30), (30, 50), (50, 80)): row('%d to %d' % (lo, hi), (LA >= lo) & (LA < hi))
np.savez(folder + '/runoff-grid.npz', eq=eq, ea=ea, pq=pq, pa=pa, far=far, landg=landg)
