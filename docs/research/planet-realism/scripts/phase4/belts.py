# Rain and runoff by belt of latitude (either side of the equator) over the Earth's land: measured (WorldClim, the
# gauges' loss made good; the runoff by the engine's own balance on it) beside the engine's climate, by month for the
# belt of 15 to 35 degrees.   python -I belts.py <cells-climate.f32>      (after climate-vs-earth.py)
import sys, numpy as np
cells = sys.argv[1]; DAYS = 30.4375; OMEGA = 2.6
d = np.fromfile(cells, '<f4').reshape(-1, 40).astype(float); lon, lat, area = d[:, 0], d[:, 1], d[:, 2]; T, P, SUN = d[:, 4:16], d[:, 16:28], d[:, 28:40]
m_ = np.load(cells.replace('.f32', '-measured.npz')); RP, RT, both = m_['RP'], m_['RT'], m_['both']; GP = RP*(1+0.05+0.25*np.clip((2-RT)/4, 0, 1))
def F(x): return 1+x-(1+x**OMEGA)**(1/OMEGA)
def pet(t): return (0.0023*(SUN*86400/2.45e6)*np.maximum(0, t+17.8)*np.sqrt(12)*DAYS).sum(1)
def runoff(p, t):
    pp = p.sum(1); e = pet(t); phi = e/np.maximum(1e-9, pp); return np.maximum(0, pp-np.where((pp > 0) & (e > 0), pp*F(phi), 0))
ok = both & (RT.max(1) >= 0); mean = lambda v, m: (v[m]*area[m]).sum()/max(1e-9, area[m].sum())
print('%-12s %8s %8s %6s | %8s %8s %6s | %7s %7s | %7s %7s | %s' % ('belt', 'rain m.', 'engine', '%', 'runoff m.', 'engine', '%', 'T m.', 'engine', 'PET m.', 'engine', 'land drier than 250 mm, %: measured, engine; wetter than 1,000: measured, engine'))
for lo, hi in ((0, 15), (15, 35), (35, 55), (55, 90)):
    m = ok & (abs(lat) >= lo) & (abs(lat) < hi); a = area[m].sum()
    print('%-12s %8.0f %8.0f %6.0f | %8.0f %8.0f %6.0f | %7.1f %7.1f | %7.0f %7.0f | %5.0f %5.0f %5.0f %5.0f' % ('%d to %d' % (lo, hi), mean(GP.sum(1), m), mean(P.sum(1), m), 100*mean(P.sum(1), m)/mean(GP.sum(1), m),
          mean(runoff(GP, RT), m), mean(runoff(P, T), m), 100*mean(runoff(P, T), m)/mean(runoff(GP, RT), m), mean(RT.mean(1), m), mean(T.mean(1), m), mean(pet(RT), m), mean(pet(T), m),
          100*area[m & (GP.sum(1) < 250)].sum()/a, 100*area[m & (P.sum(1) < 250)].sum()/a, 100*area[m & (GP.sum(1) > 1000)].sum()/a, 100*area[m & (P.sum(1) > 1000)].sum()/a))
print('\nThe belt of 15 to 35 degrees, rain by month counted from midwinter (mm): measured, then the engine')
m = ok & (abs(lat) >= 15) & (abs(lat) < 35); sh = np.where(lat[:, None] < 0, np.roll(GP, 6, 1), GP); se = np.where(lat[:, None] < 0, np.roll(P, 6, 1), P)
print(' '.join('%5.0f' % mean(sh[:, k], m) for k in range(12))); print(' '.join('%5.0f' % mean(se[:, k], m) for k in range(12)))
for name, w, e in (('east sides (within 1,500 km of an east coast... by longitude: 95 to 125 E, 100 to 75 W, 60 to 40 W south, 25 to 40 E south, 140 to 155 E south)', None, None),):
    east = ((lon >= 95) & (lon < 125) & (lat > 0)) | ((lon >= -100) & (lon < -75) & (lat > 0)) | ((lon >= -62) & (lon < -40) & (lat < 0)) | ((lon >= 25) & (lon < 40) & (lat < 0)) | ((lon >= 140) & (lon < 155) & (lat < 0))
    for nm, mm in (('the continents\' east sides', m & east), ('India (70 to 95 E)', m & (lon >= 70) & (lon < 95) & (lat > 0)), ('the rest', m & ~east & ~((lon >= 70) & (lon < 95) & (lat > 0)))):
        print('%-28s land %4.1f M km2: rain measured %5.0f, engine %5.0f; runoff by the balance %4.0f, engine %4.0f' % (nm, area[mm].sum()/1e6, mean(GP.sum(1), mm), mean(P.sum(1), mm), mean(runoff(GP, RT), mm), mean(runoff(P, T), mm)))
