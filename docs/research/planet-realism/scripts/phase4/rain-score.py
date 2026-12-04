# Scores trials of the engine's rain over the Earth's land against the measured rain (WorldClim, the gauges' loss made
# good): the rain by region, distance from the sea and latitude; the runoff the engine's own balance makes of it; and
# the length of the rivers that runoff gives when sent down the Earth test's own river network (its relief at 5 km).
#   python rain-score.py <bench> <the Earth test's folder> <cells-climate.f32> name=<rain.f32> ...
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import Planet, cube_xyz, cube_area, lonlat_of
from scipy.spatial import cKDTree
S, folder, cells = sys.argv[1:4]; trials = [a.split('=', 1) for a in sys.argv[4:]]
arc = lambda c: 2*6371.0*np.arcsin(np.minimum(1, c/2)); DAYS = 30.4375; OMEGA = 2.6
d = np.fromfile(cells, '<f4').reshape(-1, 40).astype(float); lon, lat, area, land = d[:, 0], d[:, 1], d[:, 2], d[:, 3] > 0
T, P0, SUN = d[:, 4:16], d[:, 16:28], d[:, 28:40]; n = lon.size
m_ = np.load(cells.replace('.f32', '-measured.npz')); RP, RT, both = m_['RP'], m_['RT'], m_['both']
GP = RP*(1+0.05+0.25*np.clip((2-RT)/4, 0, 1))
def F(x): return 1+x-(1+x**OMEGA)**(1/OMEGA)
def runoff(p, t):
    pp = p.sum(1); e = (0.0023*(SUN*86400/2.45e6)*np.maximum(0, t+17.8)*np.sqrt(12)*DAYS).sum(1); phi = e/np.maximum(1e-9, pp)
    return np.maximum(0, pp-np.where((pp > 0) & (e > 0), pp*F(phi), 0))
g = np.load(folder+'/runoff-grid.npz'); far = g['far']; GH, GW = far.shape; G = 360.0/GW
gi = np.clip(((lon+180)/G).astype(int), 0, GW-1); gj = np.clip(((90-lat)/G).astype(int), 0, GH-1); cfar = far[gj, gi]
REGIONS = [('S America', -82, -34, -56, 13), ('N America', -170, -52, 13, 75), ('Africa', -18, 52, -35, 37), ('Europe', -11, 60, 37, 72),
           ('N Asia', 60, 180, 45, 78), ('S+E Asia', 60, 150, -11, 45), ('Australia', 110, 180, -48, -11)]
creg = np.full(n, -1)
for k, (_, w_, e, s, n_) in enumerate(REGIONS): creg[(creg < 0) & (lon >= w_) & (lon < e) & (lat >= s) & (lat < n_)] = k
ok = both & (RT.max(1) >= 0)
groups = [(name, creg == k) for k, (name, *_) in enumerate(REGIONS)] + [('0-300 km', cfar < 300), ('300-800', (cfar >= 300) & (cfar < 800)), ('800-1500', (cfar >= 800) & (cfar < 1500)), ('beyond', cfar >= 1500)]
groups += [('lat %d..%d' % (lo, hi), (lat >= lo) & (lat < hi)) for lo, hi in ((-60, -30), (-30, -10), (-10, 10), (10, 30), (30, 50), (50, 80))]
# The Earth test's network at 5 km, and each of its cells' nearest foundation cell.
Pl = Planet(folder, 3); N = Pl.M; xyz = cube_xyz(N).reshape(-1, 3).astype(np.float64); ca = cube_area(N).reshape(-1)
kind = Pl.kind.ravel(); recv = Pl.recv.astype(np.int64); me = np.arange(recv.size); pl_land = kind != 1; plat = np.degrees(np.arcsin(xyz[:, 2]))
seg = arc(np.linalg.norm(xyz[recv]-xyz, axis=1)); go = pl_land & (recv != me) & (kind[recv] != 1)
nearf = folder+'/near-cells.npy'
if os.path.exists(nearf): near = np.load(nearf)
else:
    rad = np.radians; cxyz = np.c_[np.cos(rad(lat))*np.cos(rad(lon)), np.cos(rad(lat))*np.sin(rad(lon)), np.sin(rad(lat))]
    near = cKDTree(cxyz).query(xyz, workers=-1)[1].astype(np.int32); np.save(nearf, near)
fronts = []; indeg = np.bincount(recv[go], minlength=recv.size); front = np.flatnonzero(pl_land & (indeg == 0))
while front.size:
    s = front[go[front]]; r = recv[s]; fronts.append((s, r)); np.subtract.at(indeg, r, 1); front = np.unique(r[indeg[r] == 0])
sel = pl_land & (plat > -60); L3 = ca[sel].sum()
def rivers(run_mm):
    f = np.where(pl_land, run_mm[near]*ca/31557.6, 0.0)
    for s, r in fronts: np.add.at(f, r, f[s])
    return [seg[sel & (f >= t)].sum()/L3*1e6 for t in (100, 1000, 10000)]
mean = lambda v, m: (v[m]*area[m]).sum()/max(1e-9, area[m].sum())
q = lambda r, m: (r[m]*area[m]).sum()/31557.6/1e3
truth = runoff(GP, RT)
print('%-22s' % '' + ' '.join('%9s' % g_[0] for g_ in groups) + '   lnRMS  | rivers km/Mkm2: 100, 1000, 10000 m3/s')
print('%-22s' % 'measured rain, mm' + ' '.join('%9.0f' % mean(GP.sum(1), m & ok) for _, m in groups))
print('%-22s' % ' its runoff, 1000m3/s' + ' '.join('%9.0f' % q(truth, m & ok) for _, m in groups) + '          | ' + ' '.join('%6.0f' % x for x in rivers(np.where(ok, truth, 0))))
for name, path in [('today', None)] + trials:
    P = P0 if path is None else np.fromfile(path, '<f4').reshape(-1, 12).astype(float)
    e = np.log((P.sum(1)+50)/(GP.sum(1)+50)); rms = np.sqrt((e[ok]**2*area[ok]).sum()/area[ok].sum()); R = runoff(P, T)
    print('%-22s' % (name+', rain %') + ' '.join('%9.0f' % (100*mean(P.sum(1), m & ok)/mean(GP.sum(1), m & ok)) for _, m in groups) + '   %5.3f' % rms)
    print('%-22s' % ' its runoff' + ' '.join('%9.0f' % q(R, m & ok) for _, m in groups) + '          | ' + ' '.join('%6.0f' % x for x in rivers(np.where(ok, R, 0))))
