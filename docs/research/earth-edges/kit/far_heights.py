"""The shipped heights of the whole Earth (data/terrain/earth-4096.bin, 4,096 x 2,048, about 10 km) with both ends made again from
GEBCO_2026 (gebco.py): every cell the mean of its heights, the ice's surface where there is ice, the sea floor to both poles.
North from 60.5 N, blended in from 59.2 N; south from 61 S, blended in from 60 S; the rest of the grid is left as it was.
Around Antarctica land and floating ice are the SCAR Antarctic Digital Database's (polar_masks.py): where a shelf has broken off since, the sea floor under it.
usage: python3 -I far_heights.py <work folder> <the grid as int16, from heights.mts> <out.i16>     (then mmt1.mts)"""
import sys, time
import numpy as np
from pyproj import Transformer
w, src, out = sys.argv[1].rstrip('/'), sys.argv[2], sys.argv[3]; W, H, G = 4096, 2048, 86400; t0 = time.time()
a = np.fromfile(src, dtype='<i2').reshape(H, W).astype(np.float64); old = a.copy()
cap = {'n': np.memmap(w + '/gebco-n.i16', dtype='<i2', mode='r').reshape(-1, G), 's': np.memmap(w + '/gebco-s.i16', dtype='<i2', mode='r').reshape(-1, G)}
under = np.memmap(w + '/gebco-sub.i16', dtype='<i2', mode='r').reshape(-1, G); M = 17000; code = np.memmap(w + '/south.u8', dtype=np.uint8, mode='r', shape=(M, M)); T = Transformer.from_crs(4326, 3031, always_xy=True)
ss = lambda x, lo, hi: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - lo) / (hi - lo))))
edges = np.arange(W + 1) * G / W; e0 = np.minimum(np.floor(edges).astype(int), G - 1); ef = edges - e0; col = np.arange(0, G, 4) + 2
def means(r):                                        # a row of the fine grid, meaned over the far grid's columns
    c = np.concatenate([[0], np.cumsum(r)]); v = c[e0] + ef * r[e0]; return np.diff(v) * W / G
for j in range(H):
    n, s = 90 - j * 180 / H, 90 - (j + 1) * 180 / H; mid = (n + s) / 2
    k = ss(mid, 59.2, 60.5) if mid > 0 else ss(-mid, 60, 61)
    if k <= 0: continue
    g, top = (cap['n'], 90.0) if mid > 0 else (cap['s'], -59.0); r0, r1 = (top - n) * 240, (top - s) * 240; tot, wt = np.zeros(W), 0
    for r in range(int(np.floor(r0)), int(np.ceil(r1))):
        q = min(r + 1, r1) - max(r, r0)
        if q <= 0 or r >= g.shape[0] or r < 0: continue
        v = np.asarray(g[r]).astype(np.float64)
        if mid < 0:
            la = top - (r + 0.5) / 240; x, y = T.transform(-180 + (col + 0) / 240, np.full(len(col), la)); land = np.repeat(code[np.clip(((M * 200 - y) / 400).astype(int), 0, M - 1), np.clip(((x + M * 200) / 400).astype(int), 0, M - 1)] > 0, 4)
            if la > -60: land = v > 0
            sea = ~land & (v >= 0); v[land & (v <= 0)] = 30
            if sea.any(): d = np.asarray(under[r]).astype(np.float64) if r < under.shape[0] else np.full(G, -300.0); v[sea] = np.where(d[sea] < 0, d[sea], -100)
        tot += q * means(v); wt += q
    a[j] = old[j] * (1 - k) + tot / wt * k
np.round(a).astype('<i2').tofile(out); d = np.abs(a - old); print('rows changed', int((d.max(axis=1) > 0.5).sum()), 'lowest', a.min(), 'highest', a.max(), round(time.time() - t0), 's')
