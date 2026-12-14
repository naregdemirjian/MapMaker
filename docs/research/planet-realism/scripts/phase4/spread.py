# How evenly the rain and the runoff are spread over the land: the measured climate (and the engine's own balance on
# it) beside the engine's climate on the Earth as test planet, and bench planets' ground sources.
#   python -I spread.py <cells-climate.f32 of the Earth test> [<cells-climate.f32 of a planet> ...]
import sys, numpy as np
OMEGA = 2.6; DAYS = 30.4375
def F(x): return 1+x-(1+x**OMEGA)**(1/OMEGA)
def runoff(p, t, sun):
    pp = p.sum(1); e = (0.0023*(sun*86400/2.45e6)*np.maximum(0, t+17.8)*np.sqrt(12)*DAYS).sum(1); phi = e/np.maximum(1e-9, pp)
    return np.maximum(0, pp-np.where((pp > 0) & (e > 0), pp*F(phi), 0))
def spread(v, a):
    o = np.argsort(v); v, a = v[o], a[o]; ca = np.cumsum(a)/a.sum(); cv = np.cumsum(v*a)/(v*a).sum(); mean = (v*a).sum()/a.sum()
    pct = lambda q: v[np.searchsorted(ca, q)]
    return [mean, pct(0.25), pct(0.5), pct(0.75), pct(0.9), 100*pct(0.5)/mean, 100*(1-cv[np.searchsorted(ca, 0.9)]), 100*a[v < 100].sum()/a.sum(), 100*a[v > 2000].sum()/a.sum()]
def show(name, v, a): print('%-34s' % name + ' '.join('%7.0f' % x for x in spread(v, a)))
print('%-34s' % '' + ' '.join('%7s' % s for s in ('mean', '25 %', 'middle', '75 %', '90 %', 'mid/mean', 'top 10%', '<100mm', '>2000mm')))
f = sys.argv[1]; d = np.fromfile(f, '<f4').reshape(-1, 40).astype(float); area = d[:, 2]; T, P, SUN = d[:, 4:16], d[:, 16:28], d[:, 28:40]
m_ = np.load(f.replace('.f32', '-measured.npz')); RP, RT, both = m_['RP'], m_['RT'], m_['both']
ice = lambda t: t.max(1) < 0   # (land under ice all the year is left out: Greenland)
ok = both & ~ice(RT) & ~ice(T)
print('Rain and snow, mm a year (the Earth\'s land without its ice):')
show('measured', RP.sum(1)[ok], area[ok]); show('measured, gauges made good', (RP*(1+0.05+0.25*np.clip((2-RT)/4, 0, 1))).sum(1)[ok], area[ok]); show('the engine on the Earth', P.sum(1)[ok], area[ok])
print('Runoff by the engine\'s balance, mm a year:')
show('on the measured climate', runoff(RP, RT, SUN)[ok], area[ok]); show('gauges made good', runoff(RP*(1+0.05+0.25*np.clip((2-RT)/4, 0, 1)), RT, SUN)[ok], area[ok]); show('the engine on the Earth', runoff(P, T, SUN)[ok], area[ok])
rr, rp = [], []
for f in sys.argv[2:]:
    d = np.fromfile(f, '<f4').reshape(-1, 40).astype(float); a = d[:, 2]; land = d[:, 3] > 0; T, P, SUN = d[:, 4:16], d[:, 16:28], d[:, 28:40]; ok = land & (T.max(1) >= 0)
    rp.append(spread(P.sum(1)[ok], a[ok])); rr.append(spread(runoff(P, T, SUN)[ok], a[ok]))
if rr:
    print('The planets (the middle of %d): rain, then runoff' % len(rr)); print('%-34s' % 'rain' + ' '.join('%7.0f' % x for x in np.median(np.array(rp), 0))); print('%-34s' % 'runoff' + ' '.join('%7.0f' % x for x in np.median(np.array(rr), 0)))
