# Trial C: the planet's broad heights brought to the Earth's proportions before dressing.
#   python3 -I kit/trialC.py A B     (planet 11's continents as LBE_OUT/p11-A.f32 and so on: squares of 4,960 km at 10 km)
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, dress2 as D, earth10 as E, shade
from scipy.ndimage import gaussian_filter
OUT = os.environ.get('LBE_OUT', 'out').rstrip('/') + '/'; V = OUT
SIG, B, O, C = 10, 64, 16, 8; src = []
for lo, la in E.centres():
    if la >= 60 and -65 < lo < -15: continue
    S = E.local(lo, la, 1000)
    if float((S > 0).mean()) >= 0.12: src.append((f'{lo:.0f},{la:.0f}', S))
lib = D.library(src, SIG, B, C)
qs = np.r_[np.linspace(0, 0.9, 19), np.linspace(0.91, 0.99, 9), 0.995, 0.999, 1.0]
el = np.concatenate([s[2][20:-20, 20:-20][s[2][20:-20, 20:-20] > 0].ravel() for s in lib[0]]); QE = np.quantile(el, qs)
Ps = {k: np.fromfile(OUT + f'p11-{k}.f32', np.float32).reshape(496, 496) for k in sys.argv[1:]}
Gs = {k: gaussian_filter(P, SIG, mode='nearest') for k, P in Ps.items()}
pl = np.concatenate([np.fromfile(OUT + f'p11-{k}.f32', np.float32).reshape(496, 496) for k in ('A', 'B', 'C')]); pl = gaussian_filter(pl, SIG, mode='nearest'); QP = np.quantile(pl[pl > 0], qs)
print('share of land    ', ' '.join(f'{q*100:5.1f}' for q in qs[[4, 9, 14, 18, 23, 27, 28, 29, 30]]))
print('the Earth, metres', ' '.join(f'{v:5.0f}' for v in QE[[4, 9, 14, 18, 23, 27, 28, 29, 30]]))
print('planet 11, metres', ' '.join(f'{v:5.0f}' for v in QP[[4, 9, 14, 18, 23, 27, 28, 29, 30]]))
for k, P in Ps.items():
    G = Gs[k]; G2 = np.where(G > 0, np.interp(G, QP, QE), G)
    for tag, g in (('asis', G), ('earthlike', G2)):
        picks = []; t0 = time.time(); H, _ = D.dress(P, lib, SIG, B, O, C, mode='scale', G=g.astype(np.float32), picks=picks); n = H.shape[0]
        top = {}; 
        for p in picks: top[p[2]] = top.get(p[2], 0) + 1
        print(f'{k} {tag:9s} {round(time.time() - t0, 1)} s  land {float((H > 0).mean()):.3f}  coast {D.coast(H) * 10} km  islands {D.islands(H)}  highest {int(H.max())} m  land over 3 km {100 * float((H > 3000).sum()) / max(1, int((H > 0).sum())):.1f} %  slopes {D.slopes(H, 10)}  from {len(top)} regions, most used {sorted(top.items(), key=lambda kv: -kv[1])[:4]}', flush=True)
        shade.shade(H, 10.0).resize((n * 2, n * 2), 3).save(V + f'C-{k}-{tag}.png'); H.astype(np.float32).tofile(V + f'C-{k}-{tag}.f32')
    shade.shade(P, 10.0).resize((992, 992), 3).save(V + f'C-{k}-today.png')
