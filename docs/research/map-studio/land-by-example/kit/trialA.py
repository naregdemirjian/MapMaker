# Trial A: the three ways, on the Alps (1 km, told the roughness) and on Europe (10 km).
#   python3 -I kit/trialA.py alps|europe [add anchor scale mix]     (the 54 regions of sources.py in LBE_OUT; the Earth in LBE_EARTH)
import sys, os, glob, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, dress2 as D, shade, rivers
OUT = os.environ.get('LBE_OUT', 'out').rstrip('/') + '/'; V = OUT
what = sys.argv[1]
if what == 'alps':
    SIG, B, O, C = 25, 160, 40, 20; skip = ('alps', 'apennines', 'dinarides', 'pyrenees'); P = np.load(OUT + 'src-alps.npy')
    src = [(os.path.basename(p)[4:-4], np.load(p)) for p in sorted(glob.glob(OUT + 'src-*.npy')) if os.path.basename(p)[4:-4] not in skip]
    lib = D.library(src, SIG, B, C); rug = D.rugged(P - D.gaussian_filter(P, SIG, mode='nearest'), C); cell = 1.0
    def report(name, a):
        Z, acc = rivers.run(a); print(f'  {name:8s} slopes {D.slopes(a)}  hollows {rivers.hollows(a, Z)}  pools {D.pools(a, 1.0)}  land {float((a > 0).mean()):.3f}', flush=True)
    for mode in (sys.argv[2:] or ['add', 'anchor', 'scale']):
        t0 = time.time(); H, G = D.dress(P, lib, SIG, B, O, C, rug=rug, wr=1.5, mode=mode); n = H.shape[0]
        if mode in ('add', 'mix'): report('truth', P[:n, :n]); shade.shade(P[:n, :n], 1.0).save(V + 'A-alps-truth.png')
        print(mode, round(time.time() - t0, 1), 's'); report(mode, H); shade.shade(H, 1.0).save(V + f'A-alps-{mode}.png'); H.astype(np.float32).tofile(V + f'A-alps-{mode}.f32')
else:
    import earth10 as E
    SIG, B, O, C = 10, 64, 16, 8; lon, lat = 15.0, 42.0; P = E.local(lon, lat, 2480); src = []
    for lo, la in E.centres():
        if E.far(lon, lat, lo, la) <= 5000 or (la >= 60 and -65 < lo < -15): continue
        S = E.local(lo, la, 1000)
        if float((S > 0).mean()) >= 0.12: src.append((f'{lo:.0f},{la:.0f}', S))
    lib = D.library(src, SIG, B, C)
    def report(name, a): print(f'  {name:8s} land {float((a > 0).mean()):.3f}  coast {D.coast(a) * 10} km  islands {D.islands(a)}  pools {D.pools(a, 10.0)}  slopes {D.slopes(a, 10)}', flush=True)
    for mode in (sys.argv[2:] or ['add', 'anchor', 'scale']):
        t0 = time.time(); H, G = D.dress(P, lib, SIG, B, O, C, mode=mode); n = H.shape[0]
        if mode in ('add', 'mix'): report('truth', P[:n, :n]); report('smoothed', G); shade.shade(P[:n, :n], 10.0).resize((n * 2, n * 2), 3).save(V + 'A-eu-truth.png')
        print(mode, round(time.time() - t0, 1), 's'); report(mode, H); shade.shade(H, 10.0).resize((n * 2, n * 2), 3).save(V + f'A-eu-{mode}.png'); H.astype(np.float32).tofile(V + f'A-eu-{mode}.f32')
