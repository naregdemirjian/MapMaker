# How the Earth's rain and runoff fall off with distance from the sea, counted as the plate history's erosion counts
# it (cells of 240 km from the sea, the first land cell 0 km), beside its rule (erode.ts inlandWater: the water that
# runs off falls as exp(-km/800), never under 0.02).   python -I inland-water.py <cells-climate.f32> <runoff-grid.npz>
import sys, numpy as np
from scipy.spatial import cKDTree
cells, gridf = sys.argv[1:3]; DAYS = 30.4375; OMEGA = 2.6
d = np.fromfile(cells, '<f4').reshape(-1, 40).astype(float); lon, lat, area, land = d[:, 0], d[:, 1], d[:, 2], d[:, 3] > 0; SUN = d[:, 28:40]; n = lon.size
m_ = np.load(cells.replace('.f32', '-measured.npz')); RP, RT, both = m_['RP'], m_['RT'], m_['both']
GP = RP*(1+0.05+0.25*np.clip((2-RT)/4, 0, 1))
def F(x): return 1+x-(1+x**OMEGA)**(1/OMEGA)
def runoff(p, t):
    pp = p.sum(1); e = (0.0023*(SUN*86400/2.45e6)*np.maximum(0, t+17.8)*np.sqrt(12)*DAYS).sum(1); phi = e/np.maximum(1e-9, pp)
    return np.maximum(0, pp-np.where((pp > 0) & (e > 0), pp*F(phi), 0))
rad = np.radians; xyz = np.c_[np.cos(rad(lat))*np.cos(rad(lon)), np.cos(rad(lat))*np.sin(rad(lon)), np.sin(rad(lat))]
nb = cKDTree(xyz).query(xyz, k=7)[1][:, 1:]   # (the mesh's neighbours: the six nearest; a few cells have five)
hop = np.where(land, -1, 0); front = np.flatnonzero(~land); k = 1
while front.size:
    nx = np.unique(nb[front].ravel()); nx = nx[hop[nx] < 0]; hop[nx] = k; front = nx; k += 1
# The mapped rivers' own runoff (runoff-where.py's grid of 2 degrees), read at the cells.
g = np.load(gridf); eq, ea = g['eq'], g['ea']; GH, GW = eq.shape; G = 360.0/GW
gi = np.clip(((lon+180)/G).astype(int), 0, GW-1); gj = np.clip(((90-lat)/G).astype(int), 0, GH-1)
ok = both & (RT.max(1) >= 0); R = runoff(GP, RT); P = GP.sum(1); cellkm = 240
print('%-18s %6s %8s %8s %8s %10s %10s %12s' % ('km from the sea', 'land %', 'rain mm', 'runoff', 'of rain', 'runoff/coast', 'rule 800', 'mapped rivers'))
base = None; rows = []
for lo, hi in ((1, 1), (2, 2), (3, 3), (4, 4), (5, 6), (7, 9), (10, 99)):
    m = ok & (hop >= lo) & (hop <= hi); a = area[m].sum(); p = (P[m]*area[m]).sum()/a; r = (R[m]*area[m]).sum()/a
    km = ((hop[m]-1)*cellkm*area[m]).sum()/a
    gm = np.zeros((GH, GW), bool); gm[gj[m], gi[m]] = True; hr = 31557.6*eq[gm].sum()/max(1e-9, ea[gm].sum())
    if base is None: base = (r, hr)
    rows.append((km, r/base[0], hr/base[1]))
    print('%-18.0f %6.1f %8.0f %8.0f %8.2f %10.2f %10.2f %12.2f' % (km, 100*a/area[ok].sum(), p, r, r/p, r/base[0], max(0.02, np.exp(-km/800)), hr/base[1]))
rows = np.array(rows[1:]); print('the distance in which the runoff falls to 1/e: by the measured climate %.0f km; by the mapped rivers %.0f km' % tuple(np.mean(rows[:5, 0]/-np.log(rows[:5, k])) for k in (1, 2)))
# The engine's own: its rain over the Earth's land (as the plate history's erosion reads it) times its rule, beside the truth.
T, PE = d[:, 4:16], d[:, 16:28].sum(1); RE = runoff(d[:, 16:28], T)
print('\n%-18s %12s %14s %14s %16s %12s' % ('km from the sea', 'engine rain', 'rain x rule', 'engine runoff', 'truth (runoff)', 'rule wanted'))
b0 = None
for lo, hi in ((1, 1), (2, 2), (3, 3), (4, 4), (5, 6), (7, 9), (10, 99)):
    m = ok & (hop >= lo) & (hop <= hi); a = area[m].sum(); km = ((hop[m]-1)*cellkm*area[m]).sum()/a
    pe = (PE[m]*area[m]).sum()/a; rule = (PE[m]*np.maximum(0.02, np.exp(-(hop[m]-1)*cellkm/800))*area[m]).sum()/a; re = (RE[m]*area[m]).sum()/a; tr = (R[m]*area[m]).sum()/a
    if b0 is None: b0 = (pe, rule, re, tr)
    print('%-18.0f %12.2f %14.2f %14.2f %16.2f %12.2f' % (km, pe/b0[0], rule/b0[1], re/b0[2], tr/b0[3], (tr/b0[3])/(pe/b0[0])))
# The same with the rain the plate history's erosion really reads (the past climate's, coarser: paleo-rain.ts), if given.
if len(sys.argv) > 3:
    PP = np.fromfile(sys.argv[3], '<f4').astype(float)
    print('\n%-18s %12s %14s %16s %12s' % ('km from the sea', 'history rain', 'rain x rule', 'truth (runoff)', 'rule wanted')); b0 = None
    for lo, hi in ((1, 1), (2, 2), (3, 3), (4, 4), (5, 6), (7, 9), (10, 99)):
        m = ok & (hop >= lo) & (hop <= hi); a = area[m].sum(); km = ((hop[m]-1)*cellkm*area[m]).sum()/a
        pe = (PP[m]*area[m]).sum()/a; rule = (PP[m]*np.maximum(0.02, np.exp(-(hop[m]-1)*cellkm/800))*area[m]).sum()/a; tr = (R[m]*area[m]).sum()/a
        if b0 is None: b0 = (pe, rule, tr)
        print('%-18.0f %12.2f %14.2f %16.2f %12.2f' % (km, pe/b0[0], rule/b0[1], tr/b0[2], (tr/b0[2])/(pe/b0[0])))
