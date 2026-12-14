# Great rivers by latitude: in each belt of latitude (either side of the equator), the land's share, the runoff, the
# length of rivers carrying 1,000 m3/s and of channels draining 100,000 km2 for the belt's land: the real Earth's
# mapped rivers (HydroRIVERS) beside bench worlds (their water at 5 km).
#   python rivers-by-latitude.py <bench> <the Earth test's folder> <world folder> ...
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import Planet, cube_xyz, cube_area, hydro_rivers, xyz_of
S, efolder, folders = sys.argv[1], sys.argv[2], sys.argv[3:]
arc = lambda c: 2*6371.0*np.arcsin(np.minimum(1, c/2)); BANDS = ((0, 15), (15, 35), (35, 55), (55, 90))
xyz = ca = lat = None
def world(f, earth=False):
    global xyz, ca, lat
    P = Planet(f, 3); n = P.M
    if xyz is None: xyz = cube_xyz(n).reshape(-1, 3).astype(np.float64); ca = cube_area(n).reshape(-1); lat = np.degrees(np.arcsin(xyz[:, 2]))
    kind = P.kind.ravel(); flow = P.flow.ravel().astype(np.float64); recv = P.recv.astype(np.int64); me = np.arange(recv.size)
    isl = kind != 1; land = isl & (lat > -60) if earth else isl; seg = arc(np.linalg.norm(xyz[recv]-xyz, axis=1))
    up = np.where(isl, ca, 0.0); indeg = np.bincount(recv[recv != me], minlength=recv.size); front = np.flatnonzero((indeg == 0) & isl)
    while front.size:
        r = recv[front]; go = (r != front) & (kind[r] != 1); ff, r = front[go], r[go]
        np.add.at(up, r, up[ff]); np.subtract.at(indeg, r, 1); front = np.unique(r[indeg[r] == 0])
    go = isl & (recv != me); inflow = np.bincount(recv[go], weights=flow[go], minlength=recv.size); own = np.where(isl, flow-inflow, 0)
    rows = []
    for lo, hi in BANDS:
        m = land & (abs(lat) >= lo) & (abs(lat) < hi); A = ca[m].sum()
        rows.append([100*A/ca[land].sum(), 31557.6*own[m].sum()/max(1e-9, A), seg[m & (flow >= 1000)].sum()/max(1e-9, A)*1e6, seg[m & (up >= 1e5)].sum()/max(1e-9, A)*1e6, seg[m & (up >= 1e5) & (flow >= 1000)].sum()/max(1e-9, seg[m & (up >= 1e5)].sum())*100])
    return np.array(rows), (land, )
te, (eland, ) = world(efolder, True)
hr = hydro_rivers(S+'/ref'); q = hr['DIS_AV_CMS']; A_ = hr['UPLAND_SKM']; co = hr['coords'].astype(np.float64); off = hr['off']; nd = hr['NEXT_DOWN']; ids = hr['HYRIV_ID']
a_ = xyz_of(co[off[:-1], 0], co[off[:-1], 1]); b_ = xyz_of(co[off[1:]-1, 0], co[off[1:]-1, 1]); ch = arc(np.linalg.norm(a_-b_, axis=1)); rl = co[(off[:-1]+off[1:])//2, 1]
order = np.argsort(ids); pos = np.searchsorted(ids[order], nd); okk = (nd > 0) & (pos < ids.size); dn = np.full(ids.size, -1); dn[okk] = order[pos[okk]]
dq = q - np.bincount(dn[okk], weights=q[okk], minlength=ids.size)
real = []
for lo, hi in BANDS:
    m = (abs(rl) >= lo) & (abs(rl) < hi); A = ca[eland & (abs(lat) >= lo) & (abs(lat) < hi)].sum()
    real.append([100*A/ca[eland].sum(), 31557.6*dq[m].sum()/A, ch[m & (q >= 1000)].sum()/A*1e6, ch[m & (A_ >= 1e5)].sum()/A*1e6, ch[m & (A_ >= 1e5) & (q >= 1000)].sum()/max(1e-9, ch[m & (A_ >= 1e5)].sum())*100])
pl = [world(f)[0] for f in folders]
print('%-22s' % 'belt of latitude' + ''.join('%26s' % ('%d to %d' % b) for b in BANDS))
for k, name in enumerate(('share of the land, %', 'runoff, mm a year', 'rivers of 1,000 m3/s, km/Mkm2', 'channels draining 100,000 km2', ' of those carrying 1,000, %')):
    print(name); 
    for who, t in (('the real Earth', np.array(real)), ('the Earth test', te)) + ((('planets, middle', np.median(np.array(pl), 0)), ('  least', np.min(np.array(pl), 0)), ('  most', np.max(np.array(pl), 0))) if pl else ()):
        print('  %-20s' % who + ''.join('%26.0f' % t[b, k] for b in range(len(BANDS))))
