# Quick score of trials of the engine's rain over the Earth's land (rain-trial.ts) against the measured rain (the
# gauges' loss made good): the rain of each part as a share of the measured, the error over all cells, and the
# runoff the engine's balance makes of it in the belts.   python -I rain-quick.py <cells-climate.f32> name=<rain.f32> ...
import sys, numpy as np
cells = sys.argv[1]; trials = [a.split('=', 1) for a in sys.argv[2:]]; DAYS = 30.4375; OMEGA = 2.6
d = np.fromfile(cells, '<f4').reshape(-1, 40).astype(float); lon, lat, area = d[:, 0], d[:, 1], d[:, 2]; T, P0, SUN = d[:, 4:16], d[:, 16:28], d[:, 28:40]
m_ = np.load(cells.replace('.f32', '-measured.npz')); RP, RT, both = m_['RP'], m_['RT'], m_['both']; GP = RP*(1+0.05+0.25*np.clip((2-RT)/4, 0, 1))
def F(x): return 1+x-(1+x**OMEGA)**(1/OMEGA)
def runoff(p, t):
    pp = p.sum(1); e = (0.0023*(SUN*86400/2.45e6)*np.maximum(0, t+17.8)*np.sqrt(12)*DAYS).sum(1); phi = e/np.maximum(1e-9, pp); return np.maximum(0, pp-np.where((pp > 0) & (e > 0), pp*F(phi), 0))
ok = both & (RT.max(1) >= 0); mean = lambda v, m: (v[m]*area[m]).sum()/max(1e-9, area[m].sum()); al = abs(lat)
sub = ok & (al >= 15) & (al < 35)
east = ((lon >= 95) & (lon < 125) & (lat > 0)) | ((lon >= -100) & (lon < -75) & (lat > 0)) | ((lon >= -62) & (lon < -40) & (lat < 0)) | ((lon >= 25) & (lon < 40) & (lat < 0)) | ((lon >= 140) & (lon < 155) & (lat < 0))
india = (lon >= 70) & (lon < 95) & (lat > 0)
box = lambda w, e, s, n: ok & (lon >= w) & (lon < e) & (lat >= s) & (lat < n)
parts = [('0-15', ok & (al < 15)), ('15-35', sub), (' east', sub & east), (' India', sub & india), (' rest', sub & ~east & ~india), ('35-55', ok & (al >= 35) & (al < 55)), ('55-90', ok & (al >= 55)),
         ('Sahel', box(-15, 40, 10, 18)), ('Sahara', box(-10, 32, 19, 30)), ('Amazon', box(-75, -50, -12, 3)), ('EAfr', box(36, 50, -12, 10)), ('Eur', box(-10, 40, 44, 56)), ('SE US', box(-100, -77, 29, 38))]
truth = runoff(GP, RT)
print('%-30s' % 'rain, % of the measured' + ' '.join('%6s' % p[0] for p in parts) + '  lnRMS | runoff mm: 0-15 15-35 35-55 55-90 | land rain')
print('%-30s' % 'measured, mm' + ' '.join('%6.0f' % mean(GP.sum(1), m) for _, m in parts) + '        | ' + ' '.join('%5.0f' % mean(truth, m) for _, m in (parts[0], parts[1], parts[5], parts[6])) + ' | %5.0f' % mean(GP.sum(1), ok))
for name, path in [('today', None)] + trials:
    P = P0 if path is None else np.fromfile(path, '<f4').reshape(-1, 12).astype(float); A = P.sum(1)
    e = np.log((A+50)/(GP.sum(1)+50)); rms = np.sqrt((e[ok]**2*area[ok]).sum()/area[ok].sum()); R = runoff(P, T)
    print('%-30s' % name + ' '.join('%6.0f' % (100*mean(A, m)/mean(GP.sum(1), m)) for _, m in parts) + '  %5.3f | ' % rms + ' '.join('%5.0f' % mean(R, m) for _, m in (parts[0], parts[1], parts[5], parts[6])) + ' | %5.0f' % mean(A, ok))
