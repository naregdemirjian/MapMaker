# Trial 2: the country-sized layer. The planet (or the real Earth, as the test) at 10 km, its shapes under some
# 300 km replaced by whole blocks of real land of 640 km from the app's own Earth.
#   python3 -I kit/trial2.py planet <planet.f32> <side> <prefix> [domain]      |   earth <lon> <lat> <prefix> [domain]
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, dress as D, earth10 as E, shade
OUT = os.environ.get('LBE_OUT', 'out').rstrip('/') + '/'
SIG, B, O, C = 10, 64, 16, 8
mode = sys.argv[1]
if mode == 'planet':
    P = np.fromfile(sys.argv[2], np.float32).reshape(int(sys.argv[3]), int(sys.argv[3])); pre = sys.argv[4]; dom = sys.argv[5] if len(sys.argv) > 5 else 'lin'; keep = lambda lo, la: True
else:
    lon, lat = float(sys.argv[2]), float(sys.argv[3]); pre = sys.argv[4]; dom = sys.argv[5] if len(sys.argv) > 5 else 'lin'
    P = E.local(lon, lat, 2480); keep = lambda lo, la: E.far(lon, lat, lo, la) > 5000
t0 = time.time(); src = []
for lo, la in E.centres():
    if not keep(lo, la) or (la >= 60 and -65 < lo < -15): continue
    S = E.local(lo, la, 1000); land = float((S > 0).mean())
    if land >= 0.12: src.append((f'{lo:.0f},{la:.0f}', S))
lib = D.library(src, SIG, B, C, dom); print(len(src), 'real regions,', len(lib[1]), 'windows;', round(time.time() - t0, 1), 's')
t0 = time.time(); picks = []; H, G = D.dress(P, lib, SIG, B, O, C, domain=dom, picks=picks); n = H.shape[0]
print('dressed in', round(time.time() - t0, 1), 's;', len(picks), 'blocks from', len(set(p[2] for p in picks)), 'regions')
P2 = P[:n, :n]
def coast(h): 
    l = h > 0; return int((l[1:] != l[:-1]).sum() + (l[:, 1:] != l[:, :-1]).sum())
def islands(h):
    from scipy.ndimage import label
    lab, k = label(h > 0); sizes = np.bincount(lab.ravel())[1:]; return int((sizes < 400).sum())
for name, a in (('today', P2), ('smoothed', G), ('dressed', H)): print(f'{name:9s} land {float((a > 0).mean()):.3f}  coast {coast(a) * 10} km  islands {islands(a)}  slopes {D.slopes(a, 10)}')
H.astype(np.float32).tofile(OUT + pre + '-dressed.f32'); open(OUT + pre + '-picks.txt', 'w').write('\n'.join(' '.join(map(str, p)) for p in picks))
for name, a in (('today', P2), ('guide', G), ('dressed', H)): shade.shade(a, 10.0).resize((n * 2, n * 2), 3).save(OUT + f'{pre}-{name}.png')
