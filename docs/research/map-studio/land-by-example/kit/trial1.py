# Trial 1 and its tests: the fine layer (cells of 1 km; whole blocks of 160 km of real land under a handover of some 60 km).
#   planet <planet.f32> <side> <prefix>   |   region <name> <prefix> <skip,skip>   |   layer <coarse.f32> <side> <x0> <y0> <cells> <prefix>
import sys, glob, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, dress as D, shade, rivers
OUT = os.environ.get('LBE_OUT', 'out').rstrip('/') + '/'
SIG, B, O, C = 25, 160, 40, 20
mode = sys.argv[1]; skip = ()
if mode == 'planet': P = np.fromfile(sys.argv[2], np.float32).reshape(int(sys.argv[3]), -1); pre = sys.argv[4]
elif mode == 'region': P = np.load(OUT + f'src-{sys.argv[2]}.npy'); pre = sys.argv[3]; skip = tuple(sys.argv[4].split(','))
else:
    from scipy.ndimage import zoom
    A = np.fromfile(sys.argv[2], np.float32).reshape(int(sys.argv[3]), -1); x0, y0, k = int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6]); pre = sys.argv[7]
    P = zoom(A[y0:y0 + k, x0:x0 + k], 10, order=3)
src = [(os.path.basename(p)[4:-4], np.load(p)) for p in sorted(glob.glob(OUT + 'src-*.npy')) if os.path.basename(p)[4:-4] not in skip]
t0 = time.time(); lib = D.library(src, SIG, B, C); picks = []; kind = os.environ.get('KIND', ''); rug = None
if kind == 'true':                                  # the test on the real Earth: the roughness the real place has
    rug = D.rugged(D.split(P.astype(np.float32), SIG, 'lin')[1], C)
elif kind:                                          # 'gentle' / 'middle' / 'sharp': among real lands of this height, the gentle fifth ... the sharp fifth
    q = {'gentle': 0.2, 'middle': 0.5, 'sharp': 0.85, 'sharpest': 0.95}[kind]; Tg = D.blockmean(D.split(P.astype(np.float32), SIG, 'lin')[0], C)
    edges = np.array([-200, -30, 0, 8, 14, 20, 26, 32, 38, 45, 52, 60, 70, 200.0]); F0, R0 = lib[1].ravel()[::7], lib[3].ravel()[::7]; rug = np.zeros_like(Tg)
    for a, b in zip(edges[:-1], edges[1:]):
        m = (F0 >= a) & (F0 < b); v = np.quantile(R0[m], q) if m.sum() > 50 else np.quantile(R0, q); rug[(Tg >= a) & (Tg < b)] = v
    from scipy.ndimage import gaussian_filter; rug = gaussian_filter(rug, 1.0, mode='nearest')
H, G = D.dress(P, lib, SIG, B, O, C, picks=picks, rug=rug, wr=float(os.environ.get('WR', '1.5'))); n = H.shape[0]; P2 = P[:n, :n]
print(mode, pre, ':', len(src), 'real regions;', len(picks), 'blocks from', len(set(p[2] for p in picks)), 'of them;', round(time.time() - t0, 1), 's')
open(OUT + pre + '-picks.txt', 'w').write('\n'.join(' '.join(map(str, p)) for p in picks)); H.astype(np.float32).tofile(OUT + pre + '-dressed.f32')
for name, a in (('today', P2), ('guide', G), ('dressed', H)):
    t0 = time.time(); Z, acc = rivers.run(a); im = shade.shade(a, 1.0); im.save(OUT + f'{pre}-{name}.png'); rivers.draw(im, acc, a).save(OUT + f'{pre}-{name}-rivers.png')
    print(f'  {name:8s} slopes (middle, steep tenth) {D.slopes(a)} degrees; land in hollows over 10 m: {rivers.hollows(a, Z)[0]} %, mean fill {rivers.hollows(a, Z)[1]} m; rivers {round(time.time() - t0, 1)} s')
