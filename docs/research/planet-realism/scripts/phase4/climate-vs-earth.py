# The engine's climate on the Earth as test planet beside the Earth's measured climate (WorldClim 2.1, 10 minutes,
# 1970 to 2000: rain and snow, mean temperature, by month), and the engine's own water balance run on each.
#   python -I climate-vs-earth.py <cells-climate.f32> <folder of WorldClim tifs> <runoff-grid.npz> [days in a month]
import sys, numpy as np
from PIL import Image
from scipy.spatial import cKDTree
cells, wc, gridf = sys.argv[1:4]; DAYS = float(sys.argv[4]) if len(sys.argv) > 4 else 30.4375
d = np.fromfile(cells, '<f4').reshape(-1, 40).astype(float); lon, lat, area, land = d[:, 0], d[:, 1], d[:, 2], d[:, 3] > 0
T, P, SUN = d[:, 4:16], d[:, 16:28], d[:, 28:40]; n = lon.size
rad = np.radians; cxyz = np.c_[np.cos(rad(lat))*np.cos(rad(lon)), np.cos(rad(lat))*np.sin(rad(lon)), np.sin(rad(lat))]
# The measured grids, brought to the cells: each 10 minute box of land goes to its nearest cell.
H, W = 1080, 2160; blat = 90-(np.arange(H)+0.5)/6; blon = -180+(np.arange(W)+0.5)/6; BLO, BLA = np.meshgrid(blon, blat)
barea = (111.195/6)**2*np.cos(rad(BLA))
rp = np.stack([np.array(Image.open('%s/wc2.1_10m_prec_%02d.tif' % (wc, m+1))).astype(float) for m in range(12)])
rt = np.stack([np.array(Image.open('%s/wc2.1_10m_tavg_%02d.tif' % (wc, m+1))).astype(float) for m in range(12)])
valid = (rp[0] > -1000) & (rt[0] > -1e30) & (BLA > -60)
bxyz = np.c_[np.cos(rad(BLA[valid]))*np.cos(rad(BLO[valid])), np.cos(rad(BLA[valid]))*np.sin(rad(BLO[valid])), np.sin(rad(BLA[valid]))]
near = cKDTree(cxyz).query(bxyz)[1]; w = barea[valid]
ra = np.bincount(near, weights=w, minlength=n)                                    # the measured land in each cell, km2
RP = np.stack([np.bincount(near, weights=w*rp[m][valid], minlength=n) for m in range(12)], 1)/np.maximum(1e-9, ra)[:, None]
RT = np.stack([np.bincount(near, weights=w*rt[m][valid], minlength=n) for m in range(12)], 1)/np.maximum(1e-9, ra)[:, None]
both = land & (ra > 0.3*area) & (lat > -60)
print('land of the cells %.1f million km2, measured land %.1f, in both %.1f' % (area[land & (lat > -60)].sum()/1e6, w.sum()/1e6, area[both].sum()/1e6))
OMEGA = 2.6
def budyko(p, e):
    phi = e/np.maximum(1e-9, p); return np.where((p > 0) & (e > 0), p*(1+phi-(1+phi**OMEGA)**(1/OMEGA)), 0)
def pet(t): return (0.0023*(SUN*86400/2.45e6)*np.maximum(0, t+17.8)*np.sqrt(12)*DAYS).sum(1)
def runoff(p, t): pp = p.sum(1); return np.maximum(0, pp-budyko(pp, pet(t)))
g = np.load(gridf); eq, far = g['eq'], g['far']; GH, GW = eq.shape; G = 360.0/GW
gi = np.clip(((lon+180)/G).astype(int), 0, GW-1); gj = np.clip(((90-lat)/G).astype(int), 0, GH-1); cfar = far[gj, gi]
glat = 90-(np.arange(GH)+0.5)*G; glon = -180+(np.arange(GW)+0.5)*G; LO, LA = np.meshgrid(glon, glat)
REGIONS = [('South America', -82, -34, -56, 13), ('North America', -170, -52, 13, 75), ('Africa', -18, 52, -35, 37), ('Europe', -11, 60, 37, 72),
           ('North Asia', 60, 180, 45, 78), ('South and East Asia', 60, 150, -11, 45), ('Australia', 110, 180, -48, -11)]
def region(lon, lat):
    r = np.full(lon.shape, -1)
    for k, (_, w_, e, s, n_) in enumerate(REGIONS): r[(r < 0) & (lon >= w_) & (lon < e) & (lat >= s) & (lat < n_)] = k
    return r
creg, greg = region(lon, lat), region(LO, LA)
groups = [(name, creg == k, greg == k) for k, (name, *_) in enumerate(REGIONS)] + [('All', np.ones(n, bool), LA > -60)]
groups += [('%d to %d km from the sea' % (lo, hi) if hi < 1e9 else 'beyond %d km' % lo, (cfar >= lo) & (cfar < hi), g['landg'] & (far >= lo) & (far < hi)) for lo, hi in ((0, 300), (300, 800), (800, 1500), (1500, 9e9))]
groups += [('latitude %d to %d' % (lo, hi), (lat >= lo) & (lat < hi), (LA >= lo) & (LA < hi)) for lo, hi in ((-60, -30), (-30, -10), (-10, 10), (10, 30), (30, 50), (50, 80))]
mean = lambda v, m: (v[m]*area[m]).sum()/max(1e-9, area[m].sum())
print('\nRain and snow (mm a year over the land), the year\'s mean temperature, the warmest and coldest month (C): measured, the engine')
print('%-28s %7s %7s %6s   %6s %6s   %6s %6s   %6s %6s' % ('', 'rain', 'engine', 'share', 'T', 'engine', 'warm', 'engine', 'cold', 'engine'))
for name, cm, _ in groups:
    m = cm & both
    print('%-28s %7.0f %7.0f %5.0f %%   %6.1f %6.1f   %6.1f %6.1f   %6.1f %6.1f' % (name, mean(RP.sum(1), m), mean(P.sum(1), m), 100*mean(P.sum(1), m)/mean(RP.sum(1), m),
          mean(RT.mean(1), m), mean(T.mean(1), m), mean(RT.max(1), m), mean(T.max(1), m), mean(RT.min(1), m), mean(T.min(1), m)))
print('\nWater made on the land, thousand m3/s: the real Earth (mapped rivers); the engine\'s balance on the engine\'s climate; on measured rain;')
print('on measured temperature; on both measured (and what could evaporate, mm a year: measured T, the engine\'s T)')
print('%-28s %8s %8s %8s %8s %8s   %7s %7s' % ('', 'Earth', 'engine', 'm. rain', 'm. temp', 'm. both', 'PET m.', 'PET e.'))
q = lambda r, m: (r[m]*area[m]).sum()/31557.6/1e3
R = [runoff(P, T), runoff(RP, T), runoff(P, RT), runoff(RP, RT)]
for name, cm, gm in groups:
    m = cm & both
    print('%-28s %8.0f %8.0f %8.0f %8.0f %8.0f   %7.0f %7.0f' % (name, eq[gm].sum()/1e3, q(R[0], m), q(R[1], m), q(R[2], m), q(R[3], m), mean(pet(RT), m), mean(pet(T), m)))
np.savez(cells.replace('.f32', '-measured.npz'), RP=RP, RT=RT, ra=ra, both=both)
