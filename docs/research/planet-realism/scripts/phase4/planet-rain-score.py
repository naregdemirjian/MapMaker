# Trials of the rain's law on the bench planets' own land (planet-rain.ts): the land's rain, the runoff the engine's
# balance makes of it by belt of latitude, and the length of the rivers that runoff gives sent down each planet's own
# river network (its relief at 5 km); the middle of the planets, today's rain beside each trial's.
#   python planet-rain-score.py <bench> <folder of climate-aNN.f32> name=<pattern with %s for the planet's number> ...
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import Planet, cube_xyz, cube_area
from scipy.spatial import cKDTree
S, here = sys.argv[1:3]; trials = [a.split('=', 1) for a in sys.argv[3:]]
arc = lambda c: 2*6371.0*np.arcsin(np.minimum(1, c/2)); DAYS = 30.4375; OMEGA = 2.6; BELTS = ((0, 15), (15, 35), (35, 55), (55, 90))
def F(x): return 1+x-(1+x**OMEGA)**(1/OMEGA)
rows = {name: [] for name in ['today']+[t[0] for t in trials]}
N = None
for i in os.environ.get('PLANETS', '01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16').split():
    d = np.fromfile('%s/climate-a%s.f32' % (here, i), '<f4').reshape(-1, 40).astype(float); lon, lat, area, land = d[:, 0], d[:, 1], d[:, 2], d[:, 3] > 0
    T, P0, SUN = d[:, 4:16], d[:, 16:28], d[:, 28:40]; al = abs(lat)
    def runoff(p):
        pp = p.sum(1); e = (0.0023*(SUN*86400/2.45e6)*np.maximum(0, T+17.8)*np.sqrt(12)*DAYS).sum(1); phi = e/np.maximum(1e-9, pp)
        return np.maximum(0, pp-np.where((pp > 0) & (e > 0), pp*F(phi), 0))
    Pl = Planet('%s/s2/lp%s' % (S, i), 3)
    if N != Pl.M: N = Pl.M; xyz = cube_xyz(N).reshape(-1, 3).astype(np.float64); ca = cube_area(N).reshape(-1); plat = abs(np.degrees(np.arcsin(xyz[:, 2])))
    kind = Pl.kind.ravel(); recv = Pl.recv.astype(np.int64); me = np.arange(recv.size); pl_land = kind != 1
    seg = arc(np.linalg.norm(xyz[recv]-xyz, axis=1)); go = pl_land & (recv != me) & (kind[recv] != 1)
    rad = np.radians; cxyz = np.c_[np.cos(rad(lat))*np.cos(rad(lon)), np.cos(rad(lat))*np.sin(rad(lon)), np.sin(rad(lat))]
    near = cKDTree(cxyz).query(xyz, workers=-1)[1]
    fronts = []; indeg = np.bincount(recv[go], minlength=recv.size); front = np.flatnonzero(pl_land & (indeg == 0))
    while front.size:
        s = front[go[front]]; r = recv[s]; fronts.append((s, r)); np.subtract.at(indeg, r, 1); front = np.unique(r[indeg[r] == 0])
    L3 = ca[pl_land].sum(); mean = lambda v, m: (v[m]*area[m]).sum()/max(1e-9, area[m].sum())
    for name, pat in [('today', None)]+trials:
        P = P0 if pat is None else np.fromfile(pat % i, '<f4').reshape(-1, 12).astype(float); R = np.where(land, runoff(P), 0)
        f = np.where(pl_land, R[near]*ca/31557.6, 0.0)
        for s, r in fronts: np.add.at(f, r, f[s])
        riv = [seg[pl_land & (f >= t)].sum()/L3*1e6 for t in (100, 1000, 10000)]
        byb = [seg[pl_land & (f >= 1000) & (plat >= lo) & (plat < hi)].sum()/max(1e-9, ca[pl_land & (plat >= lo) & (plat < hi)].sum())*1e6 for lo, hi in BELTS]
        rows[name].append([mean(P.sum(1), land)]+[mean(P.sum(1), land & (al >= lo) & (al < hi)) for lo, hi in BELTS]+[mean(R, land & (al >= lo) & (al < hi)) for lo, hi in BELTS]+riv+byb)
    print('planet', i, 'done', flush=True)
print('middle of %d planets          land rain | rain by belt 0-15 15-35 35-55 55-90 | runoff by belt               | rivers 100, 1000, 10000 m3/s | of 1000 by belt' % len(rows['today']))
for name, v in rows.items():
    m = np.median(np.array(v), axis=0)
    print('%-28s %6.0f    | ' % (name, m[0]) + ' '.join('%6.0f' % x for x in m[1:5]) + '      | ' + ' '.join('%6.0f' % x for x in m[5:9]) + ' | ' + ' '.join('%7.0f' % x for x in m[9:12]) + '      | ' + ' '.join('%6.0f' % x for x in m[12:16]))
