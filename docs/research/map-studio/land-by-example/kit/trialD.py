# Trial D: larger first pieces. The map's own shape is trusted only above some 600 km (a planet's foundation knows nothing finer
# than two of its cells); pieces of 1,280 km bring everything below. Beside the 640 km pieces of the first trials.
#   python3 -I kit/trialD.py A     (as trialC: LBE_OUT/p11-A.f32)
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, dress2 as D, earth10 as E, shade
OUT = os.environ.get('LBE_OUT', 'out').rstrip('/') + '/'; V = OUT
def lib_for(SIG, B, C, half, keep):
    src = []
    for lo, la in E.centres():
        if not keep(lo, la) or (la >= 60 and -65 < lo < -15): continue
        S = E.local(lo, la, half)
        if float((S > 0).mean()) >= 0.12: src.append((f'{lo:.0f},{la:.0f}', S))
    return D.library(src, SIG, B, C)
SETS = {'640': (10, 64, 16, 8, 1000, 5000), '1280': (20, 128, 32, 16, 1500, 5700)}
lon, lat = 15.0, 42.0; PE = E.local(lon, lat, 2480)
def report(name, a): print(f'  {name:14s} land {float((a > 0).mean()):.3f}  coast {D.coast(a) * 10} km  islands {D.islands(a)}  pools {D.pools(a, 10.0)}  slopes {D.slopes(a, 10)}', flush=True)
report('Europe, truth', PE[:496, :496])
for tag, (SIG, B, O, C, half, farr) in SETS.items():
    t0 = time.time(); lib = lib_for(SIG, B, C, half, lambda lo, la: E.far(lon, lat, lo, la) > farr); t1 = time.time()
    H, G = D.dress(PE, lib, SIG, B, O, C, mode='scale'); print(tag, 'Europe:', len(lib[0]), 'regions,', len(lib[1]), 'windows; library', round(t1 - t0, 1), 's, laid in', round(time.time() - t1, 1), 's')
    report('smoothed', G); report('rebuilt', H); shade.shade(H, 10.0).resize((H.shape[1] * 2, H.shape[0] * 2), 3).save(V + f'D-eu-{tag}.png')
    lib = lib_for(SIG, B, C, half, lambda lo, la: True)
    for k in sys.argv[1:]:
        P = np.fromfile(OUT + f'p11-{k}.f32', np.float32).reshape(496, 496); picks = []; t1 = time.time(); H, G = D.dress(P, lib, SIG, B, O, C, mode='scale', picks=picks)
        print(tag, 'planet', k, 'laid in', round(time.time() - t1, 1), 's from', len(set(p[2] for p in picks)), 'regions'); report('today', P[:H.shape[0], :H.shape[1]]); report('rebuilt', H)
        shade.shade(H, 10.0).resize((H.shape[1] * 2, H.shape[0] * 2), 3).save(V + f'D-{k}-{tag}.png'); shade.shade(G, 10.0).resize((H.shape[1] * 2, H.shape[0] * 2), 3).save(V + f'D-{k}-{tag}-guide.png')
