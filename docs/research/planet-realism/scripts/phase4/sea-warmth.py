# The engine's sea surface over the Earth beside the measured (NOAA OISST v2, the long-term means of 1991 to 2020 by
# month, 1 degree: as sst-months.npy with lat.npy and lon.npy), by belt of latitude and month, and at some warm seas.
#   python -I sea-warmth.py <cells-climate.f32> <folder with sst-months.npy>
import sys, numpy as np
from scipy.spatial import cKDTree
cells, sf = sys.argv[1:3]
d = np.fromfile(cells, '<f4').reshape(-1, 40).astype(float); lon, lat, area, land = d[:, 0], d[:, 1], d[:, 2], d[:, 3] > 0; T = d[:, 4:16]; n = lon.size
sst = np.load(sf+'/sst-months.npy'); la = np.load(sf+'/lat.npy'); lo = np.load(sf+'/lon.npy'); lo = np.where(lo > 180, lo-360, lo); LO, LA = np.meshgrid(lo, la)
rad = np.radians; cxyz = np.c_[np.cos(rad(lat))*np.cos(rad(lon)), np.cos(rad(lat))*np.sin(rad(lon)), np.sin(rad(lat))]
ok = np.isfinite(sst[0]); bxyz = np.c_[np.cos(rad(LA[ok]))*np.cos(rad(LO[ok])), np.cos(rad(LA[ok]))*np.sin(rad(LO[ok])), np.sin(rad(LA[ok]))]
near = cKDTree(cxyz).query(bxyz)[1]; w = np.cos(rad(LA[ok])); cnt = np.bincount(near, weights=w, minlength=n)
M = np.stack([np.bincount(near, weights=w*sst[m][ok], minlength=n) for m in range(12)], 1)/np.maximum(1e-9, cnt)[:, None]
sea = ~land & (cnt > 0.5*cnt.max()*np.cos(rad(lat)))
mean = lambda v, m: (v[m]*area[m]).sum()/max(1e-9, area[m].sum())
print('%-14s' % 'belt' + ''.join('%16s' % s for s in ('January', 'April', 'July', 'October', 'the year', 'warmest month', 'coldest')) + '   (measured, the engine)')
for lo_, hi in ((-60, -45), (-45, -30), (-30, -15), (-15, 0), (0, 15), (15, 30), (30, 45), (45, 60)):
    m = sea & (lat >= lo_) & (lat < hi)
    cols = [(mean(M[:, k], m), mean(T[:, k], m)) for k in (0, 3, 6, 9)] + [(mean(M.mean(1), m), mean(T.mean(1), m)), (mean(M.max(1), m), mean(T.max(1), m)), (mean(M.min(1), m), mean(T.min(1), m))]
    print('%-14s' % ('%d to %d' % (lo_, hi)) + ''.join('%8.1f %6.1f ' % c for c in cols))
print('\nwarm seas (the warmest month; the year): measured, the engine')
for name, w_, e, s, n_ in (('Arabian Sea', 55, 72, 8, 22), ('Bay of Bengal', 82, 95, 8, 20), ('South China Sea', 108, 120, 8, 20), ('Gulf of Mexico', -97, -83, 21, 29), ('Caribbean', -85, -62, 11, 20), ('Sargasso Sea', -75, -55, 24, 34), ('west Pacific 20-30N', 125, 150, 20, 30), ('south-west Atlantic 20-35S', -48, -30, -35, -20), ('Mozambique Channel', 35, 45, -25, -12), ('east Pacific cold tongue', -110, -85, -5, 5), ('north-east Atlantic 45-55N', -25, -10, 45, 55)):
    m = sea & (lon >= w_) & (lon < e) & (lat >= s) & (lat < n_)
    print('%-28s %6.1f %6.1f   %6.1f %6.1f   (%d cells)' % (name, mean(M.max(1), m), mean(T.max(1), m), mean(M.mean(1), m), mean(T.mean(1), m), m.sum()))
# For trials (rain-given.ts): each cell's measured months, the sea's from OISST where the cell is sea, else NaN.
if len(sys.argv) > 3: np.where(sea[:, None], M, np.nan).astype('<f4').tofile(sys.argv[3])
