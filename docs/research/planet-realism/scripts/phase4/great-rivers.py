# Where the great rivers' length is: the real Earth's mapped rivers (HydroRIVERS) beside a bench world's (its water at
# 5 km), by region and river by river.   python great-rivers.py <bench> <world folder>
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import Planet, cube_xyz, cube_area, hydro_rivers, xyz_of, lonlat_of
S, folder = sys.argv[1:3]; REF = S + '/ref'
arc = lambda c: 2 * 6371.0 * np.arcsin(np.minimum(1, c / 2))
REGIONS = [('South America', -82, -34, -56, 13), ('North America', -170, -52, 13, 75), ('Africa', -18, 52, -35, 37), ('Europe', -11, 60, 37, 72),
           ('North Asia', 60, 180, 45, 78), ('South and East Asia', 60, 150, -11, 45), ('Australia', 110, 180, -48, -11)]
def region(lon, lat):
    r = np.full(lon.shape, -1)
    for k, (_, w, e, s, n) in enumerate(REGIONS):
        r[(r < 0) & (lon >= w) & (lon < e) & (lat >= s) & (lat < n)] = k
    return r
# The real Earth.
hr = hydro_rivers(REF); q = hr['DIS_AV_CMS']; co = hr['coords'].astype(np.float64); off = hr['off']
a = xyz_of(co[off[:-1], 0], co[off[:-1], 1]); b = xyz_of(co[off[1:]-1, 0], co[off[1:]-1, 1]); ch = arc(np.linalg.norm(a-b, axis=1))
elon, elat = co[off[:-1], 0], co[off[:-1], 1]; ereg = region(elon, elat)
nd = hr['NEXT_DOWN']; endo = hr['ENDORHEIC']; main = hr['MAIN_RIV']; ids = hr['HYRIV_ID']
mouth = (nd == 0)
print('The real Earth (reaches of 10 m3/s and more): water to the sea %.0f thousand m3/s; into sinks %.0f' % (q[mouth & (endo == 0)].sum()/1e3, q[mouth & (endo == 1)].sum()/1e3))
# The bench world.
P = Planet(folder, 3); n = P.M; xyz = cube_xyz(n).reshape(-1, 3).astype(np.float64); ca = cube_area(n).reshape(-1)
kind = P.kind.ravel(); flow = P.flow.ravel().astype(np.float64); recv = P.recv.astype(np.int64); me = np.arange(recv.size)
plon, plat = lonlat_of(xyz); preg = region(plon, plat); seg = arc(np.linalg.norm(xyz[recv]-xyz, axis=1))
land = kind != 1; pm = land & (kind[recv] == 1) & (recv != me); sink = land & (recv == me)
print('The bench world: water to the sea %.0f thousand m3/s (mouths of 10 m3/s and more %.0f); into sinks %.0f' % (flow[pm].sum()/1e3, flow[pm & (flow >= 10)].sum()/1e3, flow[sink].sum()/1e3))
landkm = {k: ca[land & (preg == k)].sum() for k in range(len(REGIONS))}
print('\nRivers, km for each million km2 of the region\'s land (the real Earth; the bench world; the share):')
print('%-22s %28s %28s %28s' % ('', '10 m3/s and more', '100 and more', '1,000 and more'))
tot = {}
for k, (name, *_) in enumerate(REGIONS + [('All (south to 60 S)', 0, 0, 0, 0)]):
    row = '%-22s' % name
    for thr in (10, 100, 1000):
        if k < len(REGIONS):
            e = ch[(ereg == k) & (q >= thr)].sum(); p = seg[land & (preg == k) & (flow >= thr)].sum(); A = landkm[k]
        else:
            e = ch[(elat > -60) & (q >= thr)].sum(); p = seg[land & (plat > -60) & (flow >= thr)].sum(); A = ca[land & (plat > -60)].sum()
        row += ' %8.0f %8.0f %6.0f %%  ' % (e/A*1e6, p/A*1e6, 100*p/max(1e-9, e))
    print(row)
# River by river: the real Earth's greatest by their water at the mouth; the bench world's river at the same mouth
# (the greatest mouth within 300 km), its water there and its length carrying 1,000 m3/s and more.
order = np.argsort(ids); pos = np.searchsorted(ids[order], main); bas = order[np.minimum(pos, ids.size-1)]   # each reach's basin's mouth reach
km1000 = np.bincount(bas, weights=np.where(q >= 1000, ch, 0), minlength=ids.size); km100 = np.bincount(bas, weights=np.where(q >= 100, ch, 0), minlength=ids.size)
# The bench world's basins: every cell's mouth, by doubling.
root = np.where(land & ~pm & ~sink, recv, me)
for _ in range(40):
    nx = root[root]
    if np.array_equal(nx, root): break
    root = nx
pk1000 = np.bincount(root, weights=np.where(land & (flow >= 1000), seg, 0), minlength=recv.size); pk100 = np.bincount(root, weights=np.where(land & (flow >= 100), seg, 0), minlength=recv.size)
parea = np.bincount(root, weights=np.where(land, ca, 0), minlength=recv.size)
mi = np.flatnonzero(pm | sink); mx = xyz[mi]
top = np.argsort(-np.where(mouth, q, 0))[:40]
print('\nThe real Earth\'s 40 greatest rivers by their water at the mouth, and the bench world\'s river with its mouth there:')
print('%7s %7s | %9s %9s %8s %8s | %9s %9s %8s %8s %5s' % ('lon', 'lat', 'm3/s', 'area', 'km>1000', 'km>100', 'm3/s', 'area', 'km>1000', 'km>100', 'away'))
se = sp = 0
for t in top:
    lo, la = co[off[t+1]-1]; x = xyz_of(np.array([lo]), np.array([la]))[0]
    d = arc(np.linalg.norm(mx - x, axis=1)); near = np.flatnonzero(d < 400)
    if near.size:
        j = near[np.argmax(flow[mi[near]])]; c = mi[j]
        print('%7.1f %7.1f | %9.0f %9.0f %8.0f %8.0f | %9.0f %9.0f %8.0f %8.0f %5.0f%s' % (lo, la, q[t], hr['UPLAND_SKM'][t], km1000[t], km100[t], flow[c], parea[c], pk1000[c], pk100[c], d[j], '  (a sink)' if sink[c] else ''))
        se += km1000[t]; sp += pk1000[c]
print('these rivers together, km carrying 1,000 m3/s and more: the real Earth %.0f, the bench world %.0f' % (se, sp))
print('all the real Earth: %.0f; all the bench world: %.0f' % (ch[(q >= 1000)].sum(), seg[land & (flow >= 1000)].sum()))
