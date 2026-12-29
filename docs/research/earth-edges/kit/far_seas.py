"""The few false flats of the sea floor in the shipped heights of the whole Earth (data/terrain/earth-4096.bin, about 10 km; between 61 N and 61 S):
cells wholly sea that lie over -8 m and whose colour is more than 8 (of 255) off GEBCO_2026's get GEBCO's mean depth, and their neighbours where
those too are more than 6 off. Nothing else of the grid changes.
usage: python3 -I far_seas.py <the grid as int16, from mmt1.mts back> <sea_mends.py's .npz> <out .i16>     (then mmt1.mts, 4096 2048 1)"""
import sys
import numpy as np
from scipy.ndimage import binary_dilation
src, npz, out = sys.argv[1:4]; W, H, w, h, N = 4096, 2048, 21600, 7320, (90 - 61) * 60; a = np.fromfile(src, dtype='<i2').reshape(H, W).astype(np.float64); q = np.load(npz)
def means(v, n, m):                                    # columns of v (n of them) meaned over m
    e = np.arange(m + 1) * n / m; i = np.minimum(np.floor(e).astype(int), n - 1); f = e - i; c = np.concatenate([np.zeros((v.shape[0], 1)), np.cumsum(v, axis=1)], axis=1); return np.diff(c[:, i] + f * v[:, i], axis=1) * m / n
def far(v): f = np.zeros((10800, w)); f[N:N + h] = v; return means(means(f, w, W).T, 10800, H).T
sea, g = far(q['sea'].astype(np.float64)) > 0.999, far(q['z'].astype(np.float64)); st = [(-11000, '071624'), (-6000, '0c2335'), (-3000, '14324a'), (-1000, '1a3f5b'), (-200, '22506f'), (0, '2d6283')]
xs = [p for p, _ in st]; cs = np.array([[int(c[k:k + 2], 16) for k in (0, 2, 4)] for _, c in st]); D = np.sqrt(sum((np.interp(np.minimum(a, 0), xs, cs[:, k]) - np.interp(np.minimum(g, 0), xs, cs[:, k])) ** 2 for k in range(3)))
f = sea & (D > 8) & (a > -8); m = f | (binary_dilation(f, structure=np.ones((3, 3))) & sea & (D > 6)); o = np.where(m, np.round(g), a); print('false flats', int(f.sum()), 'cells, changed', int(m.sum())); o.astype('<i2').tofile(out)
