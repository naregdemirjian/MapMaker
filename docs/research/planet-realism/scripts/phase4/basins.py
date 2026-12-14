# How the land and its water are gathered into basins: the real Earth's mapped rivers (HydroRIVERS) beside bench worlds
# (their water at 5 km): the land by the size of the basin it drains in, the water by the size of the river that
# brings it to the sea, and the great rivers' length for the land.   python basins.py <bench> <world folder> ...
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import Planet, cube_xyz, cube_area, hydro_rivers, xyz_of
S, folders = sys.argv[1], sys.argv[2:]
arc = lambda c: 2*6371.0*np.arcsin(np.minimum(1, c/2))
AREAS = (1e5, 3e5, 1e6, 3e6); FLOWS = (1000, 10000)
def figures(basin_area, basin_flow, land, km1000, km100):
    return ([100*basin_area[basin_area >= a].sum()/land for a in AREAS] + [1e8*(basin_area >= 1e6).sum()/land, 100*basin_area.max()/land]
            + [100*basin_flow[basin_flow >= f].sum()/basin_flow.sum() for f in FLOWS] + [basin_flow.sum()/land*31557.6, km1000, km100])
rows = []
hr = hydro_rivers(S+'/ref'); q = hr['DIS_AV_CMS']; A = hr['UPLAND_SKM']; nd = hr['NEXT_DOWN']; co = hr['coords'].astype(np.float64); off = hr['off']
a_ = xyz_of(co[off[:-1], 0], co[off[:-1], 1]); b_ = xyz_of(co[off[1:]-1, 0], co[off[1:]-1, 1]); ch = arc(np.linalg.norm(a_-b_, axis=1)); wig = np.median(hr['LENGTH_KM']/np.maximum(1e-9, ch))
LAND = 134.1e6   # the land without Antarctica and Greenland's ice (the mapped rivers' own land), km2
m = nd == 0
rows.append(('the real Earth', figures(A[m], q[m], LAND, ch[q >= 1000].sum()/LAND*1e6, ch[q >= 100].sum()/LAND*1e6)))
xyz = None
for f in folders:
    P = Planet(f, 3); n = P.M
    if xyz is None: xyz = cube_xyz(n).reshape(-1, 3).astype(np.float64); ca = cube_area(n).reshape(-1); lat = np.degrees(np.arcsin(xyz[:, 2]))
    kind = P.kind.ravel(); flow = P.flow.ravel().astype(np.float64); recv = P.recv.astype(np.int64); me = np.arange(recv.size)
    isl = kind != 1; land = isl & (lat > -60) if 'e-h' in f else isl; seg = arc(np.linalg.norm(xyz[recv]-xyz, axis=1))
    up = np.where(isl, ca, 0.0); indeg = np.bincount(recv[recv != me], minlength=recv.size); front = np.flatnonzero((indeg == 0) & isl)
    while front.size:
        r = recv[front]; go = (r != front) & (kind[r] != 1); ff, r = front[go], r[go]
        np.add.at(up, r, up[ff]); np.subtract.at(indeg, r, 1); front = np.unique(r[indeg[r] == 0])
    mouth = land & (kind[recv] == 1) & (recv != me); sink = land & (recv == me); ends = mouth | sink; Lk = ca[land].sum()
    rows.append((f.rstrip('/').split('/')[-1], figures(up[ends], flow[ends], Lk, seg[land & (flow >= 1000)].sum()/Lk*1e6, seg[land & (flow >= 100)].sum()/Lk*1e6))); print(rows[-1][0], 'done', flush=True)
head = ['land in basins over 0.1', '0.3', '1', '3 M km2, %', 'basins over 1 M / 100 M km2', 'greatest, % of land', 'water by rivers of 1,000', '10,000 m3/s, %', 'runoff mm', 'km of 1,000', 'km of 100']
print('\n' + ' | '.join(head))
def line(name, v): print('%-16s' % name + ' '.join('%8.1f' % x for x in v))
for r in rows[:2]: line(*r)
pl = [r for r in rows[1:] if r[0].startswith('lp')]
for r in pl: line(*r)
if pl: line('planets, middle', np.median(np.array([r[1] for r in pl]), 0)); line('least', np.min(np.array([r[1] for r in pl]), 0)); line('most', np.max(np.array([r[1] for r in pl]), 0))
