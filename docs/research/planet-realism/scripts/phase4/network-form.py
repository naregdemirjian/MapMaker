# The river network's form apart from the rain: the length of channels by the land they drain (not by their water),
# and by their water, for the land: the real Earth's mapped rivers beside bench worlds.
#   python network-form.py <bench> <world folder> ...
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import Planet, cube_xyz, cube_area, hydro_rivers, xyz_of
S, folders = sys.argv[1], sys.argv[2:]
arc = lambda c: 2*6371.0*np.arcsin(np.minimum(1, c/2))
AREAS = (1e4, 3e4, 1e5, 3e5, 1e6); FLOWS = (100, 1000, 10000)
rows = []
hr = hydro_rivers(S+'/ref'); q = hr['DIS_AV_CMS']; A = hr['UPLAND_SKM']; co = hr['coords'].astype(np.float64); off = hr['off']
a_ = xyz_of(co[off[:-1], 0], co[off[:-1], 1]); b_ = xyz_of(co[off[1:]-1, 0], co[off[1:]-1, 1]); ch = arc(np.linalg.norm(a_-b_, axis=1)); LAND = 134.1e6
rows.append(('the real Earth', [ch[A >= a].sum()/LAND*1e6 for a in AREAS] + [ch[q >= f].sum()/LAND*1e6 for f in FLOWS] + [ch[(q >= 1000) & (A >= 1e5)].sum()/max(1e-9, ch[A >= 1e5].sum())*100, np.median(q[(A >= 0.9e5) & (A < 1.1e5)]/1e2)*31.5576]))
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
    Lk = ca[land].sum(); run = land & (recv != me)
    rows.append((f.rstrip('/').split('/')[-1], [seg[run & (up >= a)].sum()/Lk*1e6 for a in AREAS] + [seg[run & (flow >= t)].sum()/Lk*1e6 for t in FLOWS]
                 + [seg[run & (flow >= 1000) & (up >= 1e5)].sum()/max(1e-9, seg[run & (up >= 1e5)].sum())*100, np.median(flow[run & (up >= 0.9e5) & (up < 1.1e5)]/1e2)*31.5576])); print(rows[-1][0], 'done', flush=True)
print('\nkm of channel for each million km2 of land, by the land drained: 10,000 | 30,000 | 100,000 | 300,000 | 1 million km2 || by water: 100 | 1,000 | 10,000 m3/s || of channels draining 100,000 km2, % carrying 1,000 m3/s | the middle runoff of a basin of 100,000 km2, mm')
def line(name, v): print('%-16s' % name + ' '.join('%8.0f' % x for x in v))
for r in rows[:2]: line(*r)
pl = [r for r in rows[1:] if r[0].startswith('lp')]
if pl: line('planets, middle', np.median(np.array([r[1] for r in pl]), 0)); line('least', np.min(np.array([r[1] for r in pl]), 0)); line('most', np.max(np.array([r[1] for r in pl]), 0))
