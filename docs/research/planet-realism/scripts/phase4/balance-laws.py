# Which water balance gives the Earth's runoff from the Earth's climate? The engine's (the year's rain against the
# year's evaporation that could be, Fu's curve) beside Fu's curve month by month with a store of snow and of soil water
# (Zhang and others 2008, J. Hydrol. 360), each run on the measured climate (WorldClim; as measured, and with the
# gauges' known loss made good) and on the engine's own, against the runoff of the mapped rivers.
#   python -I balance-laws.py <cells-climate.f32> <runoff-grid.npz>      (after climate-vs-earth.py)
import sys, os, numpy as np
cells, gridf = sys.argv[1:3]; DAYS = 30.4375
SOIL = float(os.environ.get('SOIL', 150)); MELT = float(os.environ.get('MELT', 3)); OMEGA = float(os.environ.get('OMEGA', 2.6))
d = np.fromfile(cells, '<f4').reshape(-1, 40).astype(float); lon, lat, area, land = d[:, 0], d[:, 1], d[:, 2], d[:, 3] > 0
T, P, SUN = d[:, 4:16], d[:, 16:28], d[:, 28:40]; n = lon.size
m_ = np.load(cells.replace('.f32', '-measured.npz')); RP, RT, both = m_['RP'], m_['RT'], m_['both']
def F(x, w=OMEGA): return 1+x-(1+x**w)**(1/w)
def pet_months(t): return 0.0023*(SUN*86400/2.45e6)*np.maximum(0, t+17.8)*np.sqrt(12)*DAYS
def annual(p, t):
    pp, e = p.sum(1), pet_months(t).sum(1); phi = e/np.maximum(1e-9, pp)
    return np.maximum(0, pp-np.where((pp > 0) & (e > 0), pp*F(phi), 0))
def snow_share(t): return np.clip((2-t)/4, 0, 1)
def monthly(p, t, form='zhang'):
    E = pet_months(t); snow = np.zeros(n); soil = np.full(n, SOIL/2); run = np.zeros(n)
    for y in range(6):
        run = np.zeros(n)
        for m in range(12):
            sf = snow_share(t[:, m]); snow += p[:, m]*sf
            melt = np.minimum(snow, MELT*np.maximum(0, t[:, m])*DAYS); snow -= melt
            w = np.maximum(1e-9, p[:, m]*(1-sf)+melt); e = np.maximum(1e-9, E[:, m])
            if form == 'zhang':
                X = w*F((e+SOIL-soil)/w); direct = w-X; W = np.maximum(1e-9, X+soil)
                Y = W*F((e+SOIL)/W); aet = W*F(e/W); soil = np.clip(Y-aet, 0, SOIL); run += direct+(W-Y)
            else:   # no soil store at all: each month's water against that month's evaporation
                run += w-w*F(e/w)
    return run
def gauges(p, t):   # the gauges' loss made good: rain a twentieth more, snow three tenths more (Legates and Willmott 1990; Adam and Lettenmaier 2003: a ninth over all the land)
    sf = snow_share(t); return p*(1+0.05*(1-sf)+0.30*sf)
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
GP = gauges(RP, RT)
print('rain and snow over the land, mm a year: measured %.0f, with the gauges\' loss made good %.0f, the engine %.0f' % tuple((x.sum(1)[both]*area[both]).sum()/area[both].sum() for x in (RP, GP, P)))
cols = [('year', annual(RP, RT)), ('months', monthly(RP, RT)), ('no soil', monthly(RP, RT, 'none')), ('year', annual(GP, RT)), ('months', monthly(GP, RT)), ('year', annual(P, T)), ('months', monthly(P, T))]
print('Water made on the land, thousand m3/s (soil %g mm, melt %g mm a degree a day, omega %g)' % (SOIL, MELT, OMEGA))
print('%-28s %7s | %24s | %16s | %16s' % ('', '', 'measured climate', 'gauges made good', 'the engine\'s climate'))
print('%-28s %7s | ' % ('', 'Earth') + ' '.join('%7s' % c[0] for c in cols[:3]) + ' |  ' + ' '.join('%7s' % c[0] for c in cols[3:5]) + ' |  ' + ' '.join('%7s' % c[0] for c in cols[5:]))
q = lambda r, m: (r[m]*area[m]).sum()/31557.6/1e3
err = np.zeros(len(cols)); k_ = 0
for name, cm, gm in groups:
    m = cm & both; v = [q(c[1], m) for c in cols]; real = eq[gm].sum()/1e3
    if name != 'All' and 'km' not in name and 'latitude' not in name: err += np.abs(np.array(v)-real)
    print('%-28s %7.0f | ' % (name, real) + ' '.join('%7.0f' % x for x in v[:3]) + ' |  ' + ' '.join('%7.0f' % x for x in v[3:5]) + ' |  ' + ' '.join('%7.0f' % x for x in v[5:]))
print('%-28s %7s | ' % ('missed, the regions summed', '') + ' '.join('%7.0f' % x for x in err[:3]) + ' |  ' + ' '.join('%7.0f' % x for x in err[3:5]) + ' |  ' + ' '.join('%7.0f' % x for x in err[5:]))
np.savez(cells.replace('.f32', '-runoff.npz'), year=cols[5][1], months=cols[6][1], real_year=cols[3][1], real_months=cols[4][1])
