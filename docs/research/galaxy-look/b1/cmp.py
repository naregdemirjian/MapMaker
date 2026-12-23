# One picture of the app's making against the kit's, cell by cell:  python3 cmp.py <folder> <kit's .bin> <mine .bin> [cells=3072] [numbers a cell=1] [picture.png] [x y size of the picture's piece]
import sys, numpy as np
from PIL import Image
D, a, b = sys.argv[1:4]; N = int(sys.argv[4]) if len(sys.argv) > 4 else 3072; C = int(sys.argv[5]) if len(sys.argv) > 5 else 1
k = np.fromfile(D + '/' + a, np.float32).reshape(-1, C); m = np.fromfile(D + '/' + b, np.float32).reshape(-1, C); assert k.shape == m.shape, (k.shape, m.shape)
for c in range(C):
    x, y = k[:, c].astype(float), m[:, c].astype(float); on = np.abs(x) > 0.2 * np.abs(x).mean(); r = np.abs(y[on] - x[on]) / np.abs(x[on])
    print('number %d: sum %.6g against %.6g (%.5f); alike %.6f; spread %.4g against %.4g; most %.4g against %.4g; off by (half, nine in ten, 99 in 100): %.4f %.4f %.4f' % (c, y.sum(), x.sum(), y.sum() / x.sum(), np.corrcoef(x, y)[0, 1], y.std(), x.std(), y.max(), x.max(), *np.percentile(r, [50, 90, 99])))
if len(sys.argv) > 6:
    X, Y, S = [int(v) for v in sys.argv[7:10]] if len(sys.argv) > 9 else (N // 4, N // 4, N // 4); t = lambda v, f: (255 * np.clip(1 - np.exp(-f(v) / f(np.percentile(np.abs(k[:, 0]), 97))), 0, 1)).astype(np.uint8)
    p = [t(v[:, 0].reshape(N, N)[Y:Y + S, X:X + S], lambda q: q) for v in (k, m)]; Image.fromarray(np.hstack([p[0], np.full((S, 6), 255, np.uint8), p[1]])[::-1]).save(sys.argv[6])
